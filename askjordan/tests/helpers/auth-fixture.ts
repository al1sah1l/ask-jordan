
import type { Db } from "mongodb";
import { AuthenticatingConcept } from "../../src/concepts/Authenticating.ts";

/**
 * Creates a test account directly in an isolated test database.
 *
 * This helper is intentionally NOT an HTTP endpoint.
 * It must never be imported by production code.
 *
 * Guardian approval is tested separately in
 * child-registration.http.test.ts.
 */
export async function seedTestAccount(
  db: Db,
  username: string,
  password: string,
  email = `${username}@example.com`,
): Promise<void> {
  const auth = new AuthenticatingConcept(db);

  await auth.register({
    username,
    email,
    password,
  });
}
