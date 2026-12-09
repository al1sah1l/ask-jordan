import type { Db } from "mongodb";
import {
  AuthenticatingConcept,
  InvalidUsername,
  InvalidEmail,
  UsernameTaken,
  EmailTaken,
} from "./concepts/Authenticating.ts";
import { SessioningConcept } from "./concepts/Sessioning.ts";

const ORIGIN = () => (process.env.PUBLIC_ORIGIN ?? "http://127.0.0.1:8080").replace(/\/$/, "");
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

function generatePassword(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  const words = Array.from(bytes.subarray(0, 5), (byte) => WORDS[byte & 63]);
  const suffix = Array.from(bytes.subarray(5), byte => byte.toString(16).padStart(2, "0")).join("");
  return `${words.join("-")}-${suffix}`;
}

function json(body: object, status = 200, cookie?: string): Response {
  return Response.json(body, {
    status,
    headers: {
      "Cache-Control": "no-store",
      ...(cookie ? { "Set-Cookie": cookie } : {}),
    },
  });
}

function sessionCookie(session: string, expiresAt: Date): string {
  return `__Host-ask-jordan-session=${encodeURIComponent(session)}` +
    `; HttpOnly; SameSite=Strict; Path=/; Secure; Expires=${expiresAt.toUTCString()}`;
}

/**
 * Course prototype: a guardian supplies their contact email and chooses a
 * student username; the server generates the student password. No email
 * ownership verification is performed. Do not use for real child enrollment.
 */
export function createOpenRegistrationHandler(database: Db) {
  const authenticating = new AuthenticatingConcept(database);
  const sessions = new SessioningConcept(database);

  return async (request: Request): Promise<Response> => {
    if (request.method !== "POST") return json({ error: "METHOD_NOT_ALLOWED" }, 405);
    if (request.headers.get("origin") !== ORIGIN()) return json({ error: "FORBIDDEN" }, 403);
    if (new URL(request.url).pathname !== "/api/auth/register") return json({ error: "NOT_FOUND" }, 404);

    let input: unknown;
    try {
      if (request.headers.get("content-type")?.split(";")[0]?.trim().toLowerCase() !== "application/json") {
        return json({ error: "INVALID_REQUEST" }, 400);
      }
      const raw = await request.text();
      if (raw.length > 4096) return json({ error: "INVALID_REQUEST" }, 400);
      input = JSON.parse(raw);
    } catch {
      return json({ error: "INVALID_REQUEST" }, 400);
    }

    if (!input || typeof input !== "object" || Array.isArray(input)) {
      return json({ error: "INVALID_REQUEST" }, 400);
    }
    const data = input as Record<string, unknown>;
    if (typeof data.username !== "string" || typeof data.guardianEmail !== "string") {
      return json({ error: "INVALID_REQUEST" }, 400);
    }

    const password = generatePassword();
    try {
      const { account } = await authenticating.register({
        username: data.username.trim(),
        email: data.guardianEmail,
        password,
      });
      const { session, expiresAt } = await sessions.start({ user: account });
      return json({ account, password }, 200, sessionCookie(session, expiresAt));
    } catch (error) {
      if (error instanceof UsernameTaken) return json({ error: "USERNAME_TAKEN" }, 409);
      if (error instanceof EmailTaken) return json({ error: "EMAIL_TAKEN" }, 409);
      if (error instanceof InvalidUsername || error instanceof InvalidEmail) {
        return json({ error: "INVALID_REQUEST" }, 400);
      }
      console.error("Guardian-led student registration failed:", error);
      return json({ error: "REGISTRATION_UNAVAILABLE" }, 503);
    }
  };
}
