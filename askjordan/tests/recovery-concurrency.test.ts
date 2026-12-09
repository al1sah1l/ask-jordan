import { afterAll, beforeAll, expect, test } from "bun:test";
import { AuthenticatingConcept, InvalidRecovery } from "../src/concepts/Authenticating.ts";
import { openTestDb, type TestDb } from "./test-db.ts";

let testDb: TestDb;
beforeAll(async () => { testDb = await openTestDb(); });
afterAll(async () => { await testDb?.close(); });

test("a reset link is single-use even when two requests arrive together", async () => {
  const first = new AuthenticatingConcept(testDb.db);
  const second = new AuthenticatingConcept(testDb.db);
  await first.register({ username: "sam", email: "sam@example.com", password: "old-password" });
  const { token } = await first.requestRecovery({ email: "sam@example.com", username: "sam" });
  const passwords = ["new-password-one", "new-password-two"];
  const results = await Promise.allSettled([
    first.resetPassword({ token, password: passwords[0]! }),
    second.resetPassword({ token, password: passwords[1]! }),
  ]);
  expect(results.filter(result => result.status === "fulfilled")).toHaveLength(1);
  const loser = results.find(result => result.status === "rejected") as PromiseRejectedResult;
  expect(loser.reason).toBeInstanceOf(InvalidRecovery);
  const winner = results.findIndex(result => result.status === "fulfilled");
  expect(await first.authenticate({ username: "sam", password: passwords[winner]! })).toEqual({ account: "sam" });
});
