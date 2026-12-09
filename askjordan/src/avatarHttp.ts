import type { Db } from "mongodb";
import {
  AvatarCustomizingConcept,
  InvalidSlot,
  NotHolding,
  NotWearing,
} from "./concepts/AvatarCustomizing.ts";
import { SessioningConcept, UnknownSession } from "./concepts/Sessioning.ts";

const ORIGIN = () => (process.env.PUBLIC_ORIGIN ?? "http://127.0.0.1:8080").replace(/\/$/, "");
const COOKIE = "__Host-ask-jordan-session";

function json(body: object, status = 200): Response {
  return Response.json(body, { status, headers: { "Cache-Control": "no-store" } });
}

function sessionValue(request: Request): string | null {
  const header = request.headers.get("cookie");
  if (!header) return null;
  const matches = header.split(";").map(part => part.trim()).filter(part => part.startsWith(`${COOKIE}=`));
  if (matches.length !== 1) return null;
  return matches[0]!.slice(COOKIE.length + 1) || null;
}

async function smallJson(request: Request): Promise<unknown> {
  if (request.headers.get("content-type")?.split(";")[0]?.trim().toLowerCase() !== "application/json") {
    throw new Error("Invalid body");
  }
  if (!request.body) throw new Error("Missing body");
  const chunks: Uint8Array[] = [];
  let size = 0;
  const reader = request.body.getReader();
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > 4096) {
        await reader.cancel();
        throw new Error("Body too large");
      }
      chunks.push(value);
    }
  } finally { reader.releaseLock(); }
  return JSON.parse(Buffer.concat(chunks).toString("utf8"));
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

export function createAvatarHandler(database: Db) {
  const avatars = new AvatarCustomizingConcept(database);
  const sessions = new SessioningConcept(database);

  return async (request: Request): Promise<Response> => {
    if (request.method !== "POST") return json({ error: "METHOD_NOT_ALLOWED" }, 405);
    if (request.headers.get("origin") !== ORIGIN()) return json({ error: "FORBIDDEN" }, 403);

    const session = sessionValue(request);
    if (!session) return json({ error: "UNAUTHORIZED" }, 401);

    let user: string;
    try {
      user = (await sessions.current({ session })).user;
    } catch (error) {
      if (error instanceof UnknownSession) return json({ error: "UNAUTHORIZED" }, 401);
      console.error("Avatar session check failed:", error);
      return json({ error: "INTERNAL_ERROR" }, 500);
    }

    let input: unknown;
    try { input = await smallJson(request); }
    catch { return json({ error: "INVALID_REQUEST" }, 400); }
    if (!isRecord(input)) return json({ error: "INVALID_REQUEST" }, 400);

    const path = new URL(request.url).pathname;
    try {
      if (path === "/api/avatar/wardrobe") return await wardrobe(avatars, user);
      if (path === "/api/avatar/equip") return await equip(avatars, user, input);
      if (path === "/api/avatar/clear") return await clear(avatars, user, input);
      return json({ error: "NOT_FOUND" }, 404);
    } catch (error) {
      if (error instanceof NotHolding) return json({ error: "NOT_HOLDING" }, 400);
      if (error instanceof InvalidSlot) return json({ error: "INVALID_SLOT" }, 400);
      if (error instanceof NotWearing) return json({ error: "NOT_WEARING" }, 400);
      console.error("Avatar request failed:", error);
      return json({ error: "INTERNAL_ERROR" }, 500);
    }
  };
}

async function wardrobe(avatars: AvatarCustomizingConcept, user: string): Promise<Response> {
  const { holdings } = await avatars.listHoldings({ user });
  if (holdings.length === 0) return json({ holdings, worn: [] });
  const { worn } = await avatars.getEquipped({ user });
  return json({ holdings, worn });
}

async function equip(
  avatars: AvatarCustomizingConcept,
  user: string,
  input: Record<string, unknown>,
): Promise<Response> {
  if (typeof input.item !== "string" || typeof input.slot !== "string") {
    return json({ error: "INVALID_REQUEST" }, 400);
  }
  const worn = await avatars.equip({ user, item: input.item, slot: input.slot });
  return json(worn);
}

async function clear(
  avatars: AvatarCustomizingConcept,
  user: string,
  input: Record<string, unknown>,
): Promise<Response> {
  if (typeof input.slot !== "string") return json({ error: "INVALID_REQUEST" }, 400);
  const cleared = await avatars.clear({ user, slot: input.slot });
  return json(cleared);
}
