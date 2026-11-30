
import { expect, test } from "bun:test";

import {
  assembleApplication,
  getPersistenceConcepts,
} from "../src/assembly.ts";

import { AccountConcept } from "../src/concepts/Account.ts";
import { SessioningConcept } from "../src/concepts/Sessioning.ts";
import { seedCatalog } from "../src/catalog.ts";
import { createProgressiveHttpHandler } from "../src/learning/progressiveHttp.ts";
import { ApplicationPersistence } from "../src/persistence.ts";
import { openTestDb } from "./test-db.ts";

import type {
  ProgressiveContentGenerator,
} from "../src/learning/ProgressiveStoryEngine.ts";

const generator: ProgressiveContentGenerator = {
  async beginChapter({ position }) {
    return {
      theory: {
        topic: `Photography lesson ${position}`,
        explanation: "A wide shot establishes context.",
        keyTerms: ["wide shot"],
      },
      introduction: `Jordan begins chapter ${position}.`,
      firstQuestion: {
        prompt: "Which shot would you choose?",
        options: ["Wide shot", "Close-up"],
      },
    };
  },

  async afterFirstChoice() {
    return {
      scene: "Jordan tries the selected shot.",
      question: {
        prompt: "What should happen next?",
      },
    };
  },

  async afterSecondChoice() {
    return {
      conclusion: "Jordan finishes the scene.",
      practicalChallenge: "Take three photographs.",
    };
  },
};

test("complete a progressive exploration after three reflections", async () => {
  const database = await openTestDb();

  try {
    const app = assembleApplication(
      database.db,
      undefined,
      { ProgressiveContentGenerator: generator },
    );

    const catalog = await seedCatalog(app);
    const activity = catalog.activities[0]!.activity;

    const accounts = new AccountConcept(database.db);

    await accounts.createAccount({
      user: "george",
      name: "George",
      about: "I enjoy photography.",
    });

    const sessions = new SessioningConcept(database.db);
    const owner = await sessions.start({ user: "george" });
    const stranger = await sessions.start({ user: "sarah" });

    const persistence = new ApplicationPersistence(database.db);
    const handle = createProgressiveHttpHandler(
      app,
      database.db,
      persistence,
    );

    async function post(
      path: string,
      body: Record<string, unknown>,
      session = owner.session,
      handler = handle,
    ) {
      const response = await handler(
        new Request(
          `http://127.0.0.1:3000/api/stories/progressive/${path}`,
          {
            method: "POST",
            headers: {
              Origin: "http://127.0.0.1:8080",
              "Content-Type": "application/json",
              Cookie: `__Host-ask-jordan-session=${session}`,
            },
            body: JSON.stringify(body),
          },
        ),
      );

      return {
        status: response.status,
        body: await response.json() as Record<string, any>,
      };
    }

    // Start an exploration.
    const started = await post("start", { activity });

    expect(started.status).toBe(200);

    const story = started.body.story as string;
    let chapter = started.body.chapter as string;

    const { explorations } = getPersistenceConcepts(app);

    expect(explorations._get({
      user: "george",
      story,
    })[0]?.status).toBe("started");

    // Completion requires at least three reflected chapters.
    expect((await post("complete", {
      story,
      chapter,
    })).status).toBe(409);

    // Another user cannot complete this story.
    expect((await post("complete", {
      story,
      chapter,
    }, stranger.session)).status).toBe(404);

    for (let position = 1; position <= 3; position++) {
      const first = await post("choice", {
        story,
        chapter,
        answer: "Wide shot",
        expectedStage: "first-choice",
      });

      expect(first.status).toBe(200);

      const second = await post("choice", {
        story,
        chapter,
        answer: "Continue the scene",
        expectedStage: "second-choice",
      });

      expect(second.status).toBe(200);

      const reflected = await post("reflection/save", {
        story,
        chapter,
        text: `Reflection for chapter ${position}`,
        images: [],
      });

      expect(reflected.status).toBe(200);
      expect(reflected.body.stage).toBe("reflected");

      if (position < 3) {
        // Finishing 1 or 2 chapters is not enough.
        expect((await post("complete", {
          story,
          chapter,
        })).status).toBe(409);

        const next = await post("next", {
          story,
          chapter,
        });

        expect(next.status).toBe(200);
        chapter = next.body.chapter as string;
      }
    }

    // The student explicitly completes the exploration.
    const completed = await post("complete", {
      story,
      chapter,
    });

    expect(completed.status).toBe(200);
    expect(completed.body.status).toBe("completed");

    expect(explorations._get({
      user: "george",
      story,
    })[0]?.status).toBe("completed");

    // Completion cannot happen twice.
    expect((await post("complete", {
      story,
      chapter,
    })).status).toBe(409);

    // A completed exploration cannot generate another chapter.
    expect((await post("next", {
      story,
      chapter,
    })).status).toBe(409);

    // Historical content remains readable.
    const saved = await post("get", { story });

    expect(saved.status).toBe(200);
    expect(saved.body.explorationStatus).toBe("completed");
    expect(saved.body.chapters).toHaveLength(3);

    // Simulate a backend restart.
    const restarted = assembleApplication(
      database.db,
      undefined,
      { ProgressiveContentGenerator: generator },
    );

    expect(await persistence.restore(restarted)).toBe(true);

    const restartedHandler = createProgressiveHttpHandler(
      restarted,
      database.db,
      persistence,
    );

    const reopened = await post(
      "get",
      { story },
      owner.session,
      restartedHandler,
    );

    expect(reopened.status).toBe(200);
    expect(reopened.body.explorationStatus).toBe("completed");
    expect(reopened.body.chapters).toHaveLength(3);

    expect(getPersistenceConcepts(restarted)
      .explorations._get({
        user: "george",
        story,
      })[0]?.status).toBe("completed");

    // Completion must remain enforced after restarting.
    expect((await post(
      "next",
      { story, chapter },
      owner.session,
      restartedHandler,
    )).status).toBe(409);
  } finally {
    await database.close();
  }
});
