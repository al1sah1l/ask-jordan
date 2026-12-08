import { seedTestAccount } from "./helpers/auth-fixture.ts";
import { expect, test } from "bun:test";
import { createGateway } from "@mit-sdg/sync-engine/boundary";
import { createHttpHandler } from "@mit-sdg/sync-engine-http/handler";
import { assembleApplication, getPersistenceConcepts } from "../src/assembly.ts";
import { seedCatalog } from "../src/catalog.ts";
import { policy } from "../src/http.ts";
import { createProgressiveHttpHandler } from "../src/learning/progressiveHttp.ts";
import { ApplicationPersistence } from "../src/persistence.ts";
import { openTestDb } from "./test-db.ts";
import type { ProgressiveContentGenerator } from "../src/learning/ProgressiveStoryEngine.ts";

const generator: ProgressiveContentGenerator = {
  async beginChapter({ position, context }) {
    return {
      theory: {
        topic: `Introduction to photography ${position}`,
        explanation: "A wide shot shows the scene and its surroundings.",
        keyTerms: ["wide shot"],
      },
      introduction: `Jordan explores photography in chapter ${position}. ${context}`,
      firstQuestion: {
        prompt: "Which camera shot should Jordan use?",
        options: ["Wide shot", "Close-up"],
      },
    };
  },
  async afterFirstChoice({ answer }) {
    return {
      scene: `Jordan tries a ${answer.toLowerCase()}.`,
      question: { prompt: "What next?", options: ["Adjust lighting", "Try another angle"] },
    };
  },
  async afterSecondChoice({ answer }) {
    return {
      conclusion: `Jordan chooses to ${answer.toLowerCase()} and finishes the scene.`,
      practicalChallenge: "Take three photos and reflect on the result.",
    };
  },
};

test("Beta full HTTP journey: register, profile, interest, progressive story, reflection, completion", async () => {
  const database = await openTestDb();
  try {
    const app = assembleApplication(database.db, undefined, {
      ProgressiveContentGenerator: generator,
    });
    const catalog = await seedCatalog(app);
    const persistence = new ApplicationPersistence(database.db);
    const standard = createHttpHandler({
      application: app,
      gateway: createGateway({ application: app }),
      policy,
    });
    const progressive = createProgressiveHttpHandler(app, database.db, persistence);

    async function post(
      path: string,
      body: Record<string, unknown> = {},
      cookie?: string,
      standardHandler = standard,
      progressiveHandler = progressive,
    ) {
      const request = new Request(`http://127.0.0.1:3000/api${path}`, {
        method: "POST",
        headers: {
          Origin: "http://127.0.0.1:8080",
          "Content-Type": "application/json",
          ...(cookie ? { Cookie: cookie } : {}),
        },
        body: JSON.stringify(body),
      });
      const handler = path.startsWith("/stories/progressive/")
        ? progressiveHandler : standardHandler;
      const response = await handler(request);
      return {
        status: response.status,
        body: await response.json() as Record<string, any>,
        cookie: response.headers.get("set-cookie"),
      };
    }

    // Seed test credentials directly, then verify the real HTTP sign-in boundary.
    await seedTestAccount(database.db, "student", "strong-password-123", "student@example.com");
    const registered = await post("/auth/sign-in", {
      username: "student",
      password: "strong-password-123",
    });
    expect(registered.status).toBe(200);
    expect(registered.body.account).toBe("student");
    expect(registered.cookie).toBeTruthy();
    const cookie = registered.cookie!.split(";")[0]!;

    const profile = await post("/account/create", {
      name: "Sam",
      about: "I enjoy taking pictures of sports.",
    }, cookie);
    expect(profile.status).toBe(200);

    const activities = await post("/interests/activities", {}, cookie);
    expect(activities.status).toBe(200);
    expect(activities.body.activities.length).toBeGreaterThan(0);
    const activity = catalog.activities[0]!.activity;

    const interested = await post("/interests/preference", {
      subject: activity,
      status: "interested",
    }, cookie);
    expect(interested.status).toBe(200);

    const started = await post("/stories/progressive/start", { activity }, cookie);
    expect(started.status).toBe(200);
    const story = started.body.story as string;
    let chapter = started.body.chapter as string;

    let history = await post("/explorations/history", {}, cookie);
    expect(history.status).toBe(200);
    expect(history.body.explorations).toEqual(expect.arrayContaining([
      expect.objectContaining({ story, status: "started" }),
    ]));

    const firstRead = await post("/stories/progressive/get", { story }, cookie);
    expect(firstRead.status).toBe(200);
    expect(firstRead.body.chapters[0].introduction).toContain(
      "I enjoy taking pictures of sports.",
    );
    expect(firstRead.body.explorationStatus).toBe("started");

    for (let position = 1; position <= 3; position++) {
      const choice1 = await post("/stories/progressive/choice", {
        story, chapter, answer: "Wide shot", expectedStage: "first-choice",
      }, cookie);
      expect(choice1.status).toBe(200);
      expect(choice1.body.stage).toBe("second-choice");

      const choice2 = await post("/stories/progressive/choice", {
        story, chapter, answer: "Adjust lighting", expectedStage: "second-choice",
      }, cookie);
      expect(choice2.status).toBe(200);
      expect(choice2.body.stage).toBe("awaiting-reflection");

      const reflected = await post("/stories/progressive/reflection/save", {
        story,
        chapter,
        text: `Reflection ${position}: I practiced framing.`,
        images: [],
      }, cookie);
      expect(reflected.status).toBe(200);
      expect(reflected.body.stage).toBe("reflected");

      const savedReflection = await post("/stories/progressive/reflection/get", {
        story, chapter,
      }, cookie);
      expect(savedReflection.status).toBe(200);
      expect(savedReflection.body.entry.text).toContain(`Reflection ${position}`);

      if (position < 3) {
        const tooEarly = await post("/stories/progressive/complete", {
          story, chapter,
        }, cookie);
        expect(tooEarly.status).toBe(409);

        const next = await post("/stories/progressive/next", { story, chapter }, cookie);
        expect(next.status).toBe(200);
        chapter = next.body.chapter as string;
      }
    }

    const completed = await post("/stories/progressive/complete", {
      story, chapter,
    }, cookie);
    expect(completed.status).toBe(200);
    expect(completed.body.status).toBe("completed");
    expect(completed.body.item).toBe(activity);

    history = await post("/explorations/history", {}, cookie);
    expect(history.body.explorations).toEqual(expect.arrayContaining([
      expect.objectContaining({ story, status: "completed" }),
    ]));

    const finished = await post("/stories/progressive/get", { story }, cookie);
    expect(finished.status).toBe(200);
    expect(finished.body.explorationStatus).toBe("completed");
    expect(finished.body.chapters).toHaveLength(3);
    expect(finished.body.chapters.every((c: { stage: string }) => c.stage === "reflected")).toBe(true);
    expect(finished.body.chapters[2].secondDecision.answer).toBe("Adjust lighting");
    expect((await post("/stories/progressive/next", { story, chapter }, cookie)).status).toBe(409);

    // Simulate restart, including authenticated reading through the HTTP boundary.
    const restarted = assembleApplication(database.db, undefined, {
      ProgressiveContentGenerator: generator,
    });
    expect(await persistence.restore(restarted)).toBe(true);
    const restoredHandler = createProgressiveHttpHandler(restarted, database.db, persistence);
    const restoredStandard = createHttpHandler({
      application: restarted,
      gateway: createGateway({ application: restarted }),
      policy,
    });
    const reread = await post("/stories/progressive/get", { story }, cookie,
      restoredStandard, restoredHandler);
    expect(reread.status).toBe(200);
    expect(reread.body.explorationStatus).toBe("completed");
    expect(reread.body.chapters).toEqual(finished.body.chapters);
    expect(getPersistenceConcepts(restarted).explorations._get({
      user: "student", story,
    })[0]?.status).toBe("completed");
  } finally {
    await database.close();
  }
});
