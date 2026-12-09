import type { Db } from "mongodb";
import { AuthenticatingConcept, UsernameTaken, EmailTaken } from "./concepts/Authenticating.ts";
import {
  GuardianApprovalConcept,
  InvalidApproval,
  InvalidRegistration,
  ApprovalPending,
  ApprovalUnavailable,
  normalizedGuardianEmail,
} from "./concepts/GuardianApproval.ts";
import { SessioningConcept } from "./concepts/Sessioning.ts";
import { sendGuardianEmail } from "./guardianMail.ts";

const BASE = "/api/auth/registration";
const ORIGIN = () => (process.env.PUBLIC_ORIGIN ?? "http://127.0.0.1:8080").replace(/\/$/, "");
const COOKIE = "__Host-ask-jordan-session";

/** Deployed demo is for a team-controlled test address, not COPPA parental consent. */
function testEmail(): string | null {
  return normalizedGuardianEmail(process.env.DEMO_GUARDIAN_EMAIL ?? "");
}

function deployedDemoEnabled(): boolean {
  return process.env.DEMO_REGISTRATION_ENABLED === "true" && testEmail() !== null;
}

function productionDemoAllowed(): boolean {
  return process.env.NODE_ENV === "production" && deployedDemoEnabled();
}

const WORDS = [
  "apple", "beach", "berry", "bird", "blue", "boat", "book", "bunny",
  "candy", "cat", "cloud", "comet", "coral", "dance", "daisy", "dream",
  "eagle", "earth", "fairy", "field", "flame", "flower", "forest", "fox",
  "frost", "game", "garden", "globe", "grape", "green", "happy", "heart",
  "island", "jelly", "joyful", "kite", "lemon", "light", "lily", "lion",
  "magic", "maple", "melon", "moon", "mouse", "music", "ocean", "orange",
  "panda", "peach", "pearl", "pixel", "planet", "plum", "puppy", "river",
  "robot", "rocket", "rose", "snow", "spark", "star", "sunny", "tiger",
] as const;

function generatedPassword(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(9));
  const words = Array.from(bytes.subarray(0, 5), byte => WORDS[byte & 63]);
  const numeric = Array.from(bytes.subarray(5, 9), byte => (byte % 100).toString().padStart(2, "0")).join("");
  return `${words.join("-")}-${numeric}`;
}

function result(body: object, status = 200, cookie?: string): Response {
  return Response.json(body, {
    status,
    headers: { "Cache-Control": "no-store", ...(cookie ? { "Set-Cookie": cookie } : {}) },
  });
}

async function inputJson(req: Request): Promise<Record<string, unknown>> {
  if (req.headers.get("content-type")?.split(";")[0]?.trim().toLowerCase() !== "application/json") throw Error();
  const content = await req.text();
  if (content.length > 4096) throw Error();
  const data: unknown = JSON.parse(content);
  if (!data || typeof data !== "object" || Array.isArray(data)) throw Error();
  return data as Record<string, unknown>;
}

function secret(): string {
  return Buffer.from(crypto.getRandomValues(new Uint8Array(32))).toString("base64url");
}

export function createChildRegistrationHandler(
  db: Db,
  mail: (to: string, link: string) => Promise<void> = sendGuardianEmail,
) {
  const approvals = new GuardianApprovalConcept(db);
  const auth = new AuthenticatingConcept(db);
  const sessions = new SessioningConcept(db);

  return async function childRegistration(req: Request): Promise<Response> {
    if (req.method !== "POST") return result({ error: "METHOD_NOT_ALLOWED" }, 405);
    if (req.headers.get("origin") !== ORIGIN()) return result({ error: "FORBIDDEN" }, 403);

    // Demo is blocked on ordinary production deployments.
    if (process.env.NODE_ENV === "production" && !productionDemoAllowed()) {
      return result({ error: "GUARDIAN_VERIFICATION_NOT_CONFIGURED" }, 503);
    }

    const path = new URL(req.url).pathname;
    let data: Record<string, unknown>;
    try { data = await inputJson(req); }
    catch { return result({ error: "INVALID_REQUEST" }, 400); }

    try {
      if (path === `${BASE}/start`) {
        if (typeof data.username !== "string" || typeof data.guardianEmail !== "string") {
          return result({ error: "INVALID_REQUEST" }, 400);
        }
        const email = normalizedGuardianEmail(data.guardianEmail);
        if (process.env.NODE_ENV === "production" && email !== testEmail()) {
          return result({ error: "GUARDIAN_VERIFICATION_NOT_CONFIGURED" }, 503);
        }
        const continuationSecret = secret();
        const guardianToken = secret();
        const { request } = await approvals.requestApproval({
          username: data.username.trim(), guardianEmail: data.guardianEmail,
          continuationSecret, guardianToken,
        });
        const link = `${ORIGIN()}/?guardianApproval=${encodeURIComponent(guardianToken)}`;
        try { await mail(data.guardianEmail.trim().toLowerCase(), link); }
        catch { return result({ error: "EMAIL_UNAVAILABLE" }, 503); }
        return result({ request, continuationSecret });
      }
      if (path === `${BASE}/approve-demo`) {
        if (typeof data.token !== "string") return result({ error: "INVALID_REQUEST" }, 400);
        await approvals.approveForDevelopment(data.token);
        return result({ approved: true });
      }
      if (path === `${BASE}/status`) {
        if (typeof data.request !== "string" || typeof data.continuationSecret !== "string") {
          return result({ error: "INVALID_REQUEST" }, 400);
        }
        return result(await approvals.getRegistrationStatus({ request: data.request, continuationSecret: data.continuationSecret }));
      }
      if (path === `${BASE}/finish`) {
        if (typeof data.request !== "string" || typeof data.continuationSecret !== "string") {
          return result({ error: "INVALID_REQUEST" }, 400);
        }
        const registration = await approvals.claimApproval({ request: data.request, continuationSecret: data.continuationSecret });
        if (process.env.NODE_ENV === "production" && registration.guardianEmail !== testEmail()) {
          await approvals.releaseFailedClaim(data.request);
          return result({ error: "APPROVAL_UNAVAILABLE" }, 409);
        }
        const password = generatedPassword();
        try {
          await auth.register({ username: registration.username, email: registration.guardianEmail, password });
          await approvals.finalizeApproval(data.request, registration.username);
          const { session, expiresAt } = await sessions.start({ user: registration.username });
          const cookie = `${COOKIE}=${encodeURIComponent(session)}; HttpOnly; SameSite=Strict; Secure; Path=/; Expires=${expiresAt.toUTCString()}`;
          return result({ account: registration.username, password }, 200, cookie);
        } catch (error) {
          if (error instanceof UsernameTaken) {
            await approvals.releaseFailedClaim(data.request);
            return result({ error: "USERNAME_TAKEN" }, 409);
          }
          if (error instanceof EmailTaken) {
            await approvals.releaseFailedClaim(data.request);
            return result({ error: "REGISTRATION_UNAVAILABLE" }, 503);
          }
          console.error("Child registration finalization failed.", error);
          return result({ error: "REGISTRATION_UNAVAILABLE" }, 503);
        }
      }
      return result({ error: "NOT_FOUND" }, 404);
    } catch (error) {
      if (error instanceof InvalidRegistration) return result({ error: "INVALID_REQUEST" }, 400);
      if (error instanceof ApprovalPending) return result({ error: "APPROVAL_PENDING" }, 409);
      if (error instanceof ApprovalUnavailable) return result({ error: "APPROVAL_UNAVAILABLE" }, 409);
      if (error instanceof InvalidApproval) return result({ error: "INVALID_APPROVAL" }, 400);
      console.error("Child registration request failed:", error);
      return result({ error: "REGISTRATION_UNAVAILABLE" }, 503);
    }
  };
}
