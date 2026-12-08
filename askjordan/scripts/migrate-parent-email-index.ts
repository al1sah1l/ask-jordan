/**
 * One-time migration before enabling multiple child accounts per guardian email.
 * Run ONLY after backing up your MongoDB and deploying code that no longer
 * re-creates a unique index named account_email.
 *
 * Dry run: bun run scripts/migrate-parent-email-index.ts
 * Apply:   RUN_EMAIL_INDEX_MIGRATION=true bun run scripts/migrate-parent-email-index.ts
 */
import { client, db } from "../src/db.ts";

try {
  const collection = db.collection("authenticating.accounts");
  const indexes = await collection.indexes();
  const previous = indexes.find(index => index.name === "account_email");
  console.log("Existing account_email index:", previous ? JSON.stringify(previous) : "none");
  if (process.env.RUN_EMAIL_INDEX_MIGRATION !== "true") {
    console.log("DRY RUN. Set RUN_EMAIL_INDEX_MIGRATION=true to apply.");
  } else {
    if (previous) await collection.dropIndex("account_email");
    await collection.createIndex({ email: 1 }, { name: "guardian_email_lookup" });
    console.log("Migration complete. Guardian email is no longer unique.");
  }
} finally {
  await client.close();
}
