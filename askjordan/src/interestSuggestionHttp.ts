import type { Db } from "mongodb";
import {
  getPersistenceConcepts,
  type assembleApplication,
} from "./assembly.ts";
import { NoActivitiesAvailable, SuggestionNotFound } from "./concepts/InterestGeneration.ts";
import { SessioningConcept, UnknownSession } from "./concepts/Sessioning.ts";
import { AccountConcept, NoProfile } from "./concepts/Account.ts";
import { ApplicationPersistence } from "./persistence.ts";

type Application = ReturnType<typeof assembleApplication>;

const BASE = "/api/interests/suggestions";
const GET_PATH = BASE;
const GENERATE_PATH = `${BASE}/generate`;
const DISMISS_PATH = `${BASE}/dismiss`;
const COOKIE_NAME = "__Host-ask-jordan-session";
const MAX_BODY_BYTES = 10_000;

function json(body: unknown, status = 200): Response {
  return Response.json(body, {
    status,
    headers: { "Cache-Control": "no-store" },
  });
}

function sessionCookie(request: Request): string | null {
  const header = request.headers.get("cookie");
  if (!header) return null;

  for (const part of header.split(";")) {
    const [name, ...value] = part.trim().split("=");
    if (name === COOKIE_NAME) return value.join("=") || null;
  }

  return null;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function validSuggestion(value: unknown): value is { suggestion: string } {
  return isRecord(value) &&
    typeof value.suggestion === "string" &&
    value.suggestion.trim().length > 0 &&
    value.suggestion.length <= 200;
}

export function createInterestSuggestionHttpHandler(
  application: Application,
  database: Db,
  persistence = new ApplicationPersistence(database),
) {
  const sessioning = new SessioningConcept(database);
  const accounts = new AccountConcept(database);

  async function saveState(): Promise<boolean> {
    try {
      await persistence.save(application);
      return true;
    } catch (error) {
      console.error("Failed to persist interest suggestions:", error);
      return false;
    }
  }

  return async function handleInterestSuggestions(request: Request): Promise<Response> {
    const path = new URL(request.url).pathname;
    if (![GET_PATH, GENERATE_PATH, DISMISS_PATH].includes(path)) {
      return json({ error: "NOT_FOUND" }, 404);
    }
    if (request.method !== "POST") {
      return json({ error: "METHOD_NOT_ALLOWED" }, 405);
    }

    const expectedOrigin = process.env.PUBLIC_ORIGIN ?? "http://127.0.0.1:8080";
    if (request.headers.get("origin") !== expectedOrigin) {
      return json({ error: "FORBIDDEN" }, 403);
    }

    const session = sessionCookie(request);
    if (!session) return json({ error: "UNAUTHORIZED" }, 401);

    let user: string;
    try {
      user = (await sessioning.current({ session })).user;
    } catch (error) {
      if (error instanceof UnknownSession) return json({ error: "UNAUTHORIZED" }, 401);
      console.error("Suggestion session validation failed:", error);
      return json({ error: "INTERNAL_ERROR" }, 500);
    }

    if (!request.headers.get("content-type")?.toLowerCase().startsWith("application/json")) {
      return json({ error: "INVALID_REQUEST" }, 400);
    }

    let input: unknown;
    try {
      const contentLength = Number(request.headers.get("content-length"));
      if (Number.isFinite(contentLength) && contentLength > MAX_BODY_BYTES) {
        return json({ error: "INVALID_REQUEST" }, 400);
      }

      const body = await request.text();
      if (Buffer.byteLength(body) > MAX_BODY_BYTES) {
        return json({ error: "INVALID_REQUEST" }, 400);
      }
      input = JSON.parse(body);
    } catch {
      return json({ error: "INVALID_REQUEST" }, 400);
    }

    const { interests, stories, suggestions } =
      getPersistenceConcepts(application);

    if (path === GET_PATH) {
      return json({
        suggestions: suggestions._getSuggestions({ user }).map(
          ({ suggestion, activity }) => ({ suggestion, activity }),
        ),
      });
    }

    if (path === GENERATE_PATH) {
      if (!isRecord(input) || Object.keys(input).length !== 0) {
        return json({ error: "INVALID_REQUEST" }, 400);
      }

      try {
        let profileAbout = "";
        try {
          profileAbout = (await accounts.getProfile({ user })).about;
        } catch (error) {
          if (!(error instanceof NoProfile)) throw error;
        }
        await suggestions.generateSuggestions({
          user,
          profileAbout,
          preferences: interests._preferences({ user }),
          activities: interests._activities({}),
          connections: interests._connections({}),
          startedActivities: stories.getStories({ user }).stories.map(
            (story) => story.activity,
          ),
        });

        if (!(await saveState())) return json({ error: "PERSISTENCE_FAILED" }, 503);
        return json({
          suggestions: suggestions._getSuggestions({ user }).map(
            ({ suggestion, activity }) => ({ suggestion, activity }),
          ),
        });
      } catch (error) {
        if (error instanceof NoActivitiesAvailable) {
          return json({ error: "NO_ACTIVITIES_AVAILABLE" }, 400);
        }
        console.error("Interest suggestion generation failed:", error);
        return json({ error: "GENERATION_FAILED" }, 503);
      }
    }

    if (!validSuggestion(input)) return json({ error: "INVALID_REQUEST" }, 400);

    try {
      const result = suggestions.dismissSuggestion({
        user,
        suggestion: input.suggestion,
      });
      if (!(await saveState())) return json({ error: "PERSISTENCE_FAILED" }, 503);
      return json(result);
    } catch (error) {
      if (error instanceof SuggestionNotFound) return json({ error: "NOT_FOUND" }, 404);
      console.error("Interest suggestion dismissal failed:", error);
      return json({ error: "INTERNAL_ERROR" }, 500);
    }
  };
}
