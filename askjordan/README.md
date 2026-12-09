# Ask Jordan Beta

Ask Jordan helps students explore eight activities through interactive adventures guided by Jordan. A student creates an account, saves a profile, and picks an activity. In each new chapter, the student makes two decisions, reads the outcome, and gets a practical challenge to try. Saving a reflection unlocks the next chapter. Students who started an adventure in the original three-chapter format can still reopen and finish it.

## Run locally

Use Bun 1.3.4 or newer and Podman with Compose. From the project directory, run `bun install`, then copy `.env.example` to `.env`. Set `MONGODB_URL` in `.env` to your MongoDB connection URL.

Run `bun run dev` to start MongoDB, the backend, and the frontend together. To run them separately, start MongoDB with `bun run db:up`, then run `bun run dev:backend` and `bun run dev:frontend` in separate terminals. Open [http://127.0.0.1:8080](http://127.0.0.1:8080).

The development frontend redirects `localhost:8080` to `127.0.0.1:8080` so the browser origin matches `PUBLIC_ORIGIN`. Some browsers reject secure cookies over HTTP. To support local testing, the frontend uses a loopback-only HTTP proxy that translates between a local session cookie and the backend’s secure cookie name. The local cookie uses `HttpOnly` and `SameSite=Strict`. In production, serve the backend over HTTPS and set `PUBLIC_ORIGIN` to the origin students will visit. The production backend issues `Secure` cookies with the `__Host-` prefix.

To try the production build locally, run `bun run preview` and open the same address, `http://127.0.0.1:8080`. It uses the local session proxy so registration and sign-in also work over HTTP. Stop the development servers before starting preview. `bun run up` is an alias for `bun run dev`; `bun run down` stops MongoDB, and `bun run logs` shows its logs. Application logs appear in the terminal running dev or preview.

## Accounts and profiles

Create an account on your first visit. The app has no default account. A parent or guardian supplies a contact email and chooses a student username of 3–32 characters using letters, numbers, underscores, or hyphens. The app generates the student's password and displays copyable credentials. Save them before continuing, then use the student username and generated password to sign in. Several students can share a guardian email. This course prototype does not verify email ownership or guardian consent.

The app uses the guardian email address only for password resets. Enter the student username and guardian email in **Forgot password** to select the right account. When `RESEND_API_KEY` and `RESEND_FROM` are configured, it emails a one-time reset link. Without those settings, local development prints the link in the backend log.

After signing in, enter a display name and, if you like, a short description. You might mention what interests you, what you’ve already tried, or what materials you have available. You can edit these details under **Profile** or cancel your changes before saving. Each new story uses the description you last saved. An existing story keeps the description it started with, even after you edit your profile or the server restores the story.

## Choosing and reading an adventure

Browse the eight activities or mark one **Interested** to save it under **Your Interests**. Click its row to open it, or click the interest button again to remove it from the list. Each student can have one story per activity across both story formats. Returning to an activity reopens that story.

Your saved name and description stay visible in a sticky panel as you read. The reader shows your chapter progress, and **Your Interests** shows a small progress line for adventures you’ve started. Click **Ask Jordan** in the header to return to the activities.

In a progressive chapter, answer two decisions to see how the scene turns out. After the conclusion, you can try the practical challenge and save a reflection. Earlier chapters remain available in full through the story history. An original story ends when you reach its third chapter. In both formats, completing the exploration is a separate action. Reaching the ending or saving work leaves the exploration open.

Refreshing the page reopens the story at its URL after the app verifies that it belongs to the signed-in student. The reader loads accepted answers, passages, endings, and challenges from MongoDB. It discards unsubmitted drafts on refresh. Returning to Activities or signing out clears the story URL.

## Suggestions

**Get suggestions** returns at most three activities using your latest saved **About you** description and saved interests. Direct matches come first, followed by activities with a clear connection to what you enjoy. It can return fewer results instead of adding unrelated activities for variety. It skips anything you have already started, dismissed, or marked not interested. If model generation is unavailable, a profile with no matching catalog activities produces no suggestions. Dismissing a suggestion does not change your saved interests. Opening one starts its story, and if every activity has been started or dismissed, the list is empty.

## Completing an exploration

A reflection unlocks the next chapter. You can mark the exploration complete only after three chapters have each been reflected. 

## Exploration map

The map shows saved interests, stories in progress, and completed explorations. It does not store its own copy. Back returns to the page that opened the story.

## Avatar

The face is one companion plus one top, one pair of glasses, one hat, and one prop. New accounts start with a plain avatar and no unlocked accessories. The jersey, cap, explorer hat, camera, clapperboard, reading glasses, visor goggles, and headphones unlock only when their corresponding activity is completed. The human avatar has basic hair. Companion and outfit changes are previewed in the avatar editor and saved in the browser for that account only when **Save avatar** is selected; leaving the editor discards unsaved changes. `equip` still stores one held item on the head or the body.

## Saving reflections and photos

Beneath the final activity, you can save text, photos, or both. A reflection can contain up to 5,000 characters after trimming and up to three JPEG, PNG, or WebP photos. Each saved photo can be up to 1 MiB. The browser fits larger phone photos within that limit without cropping them.

After a successful save, the button briefly reads **Saved**. You can reopen your private work and edit it on the same reflection page. Each save replaces the photo list with the photos currently shown, so removing a photo takes effect when you save.

The server fully decodes each image to verify that it is readable and matches its declared format. It rejects images over 16 million pixels, as well as animated or multiframe PNG and WebP files. Each JSON request is limited to 5 MiB.

## Story generation

Keep `OPENAI_API_KEY` on the backend. `OPENAI_STORY_MODEL` defaults to `gpt-4.1-mini`. The original and progressive story formats have separate generation settings.

| Mode             | `STORY_GENERATION_MODE`                                                 | `PROGRESSIVE_GENERATION_MODE`                                                  |
| ---------------- | ----------------------------------------------------------------------- | ------------------------------------------------------------------------------ |
| `auto` (default) | Uses OpenAI when a key is configured and prepared stories otherwise.    | Uses OpenAI when a key is configured and prepared learning chapters otherwise. |
| `prepared`       | Uses prepared stories even when a key is present. Makes no model calls. | Uses prepared learning chapters. Makes no model calls.                         |
| `live`           | Explicitly attempts OpenAI generation.                                  | Requires a key and attempts OpenAI generation.                                 |
| `disabled`       | Unsupported.                                                            | Refuses generation requests.                                                   |

If `PROGRESSIVE_GENERATION_MODE` is unset, setting `STORY_GENERATION_MODE=prepared` also selects prepared learning chapters.

Prepared stories cover all eight activities, with a generic adventure for an unrecognized activity. A student’s answers determine which consequences appear in later scenes. Prepared learning chapters reuse the activity’s adventure and add a short overview of what the student will plan, test, and reflect on.

Both live prompts ask for 100–150 words per narrative passage, short paragraphs, and separate paragraphs when the speaker changes. Learning overviews use one or two short sentences. The reader also breaks up dense passages in older stories for display while preserving the saved text. Animations share the same easing and respect the reader’s reduced-motion preference.

Live generation treats the profile and answers as bounded input data. The model’s output can still vary, so the generator checks the chapter structure and retries malformed content once. OpenAI errors, timeouts, and unusable output fall back to the same prepared generator used in production. For progressive stories, fallback applies independently to the introduction, each decision’s consequence, and subsequent chapters. A timeout while generating one consequence can therefore be handled with prepared content for that scene.

Prepared questions that ask *why* accept a written response. For a closed decision, live generation may offer two to four choices. If those choices are invalid, the generator uses a prepared scene with a coherent decision. When restoring an older prepared chapter, the app upgrades recognized unanswered prompts to the current *why* questions. Chapters the student already answered keep their original questions and accepted answers.

## Persistence and retries

The server identifies the student through the session cookie. MongoDB stores profiles, preferences, story chapters, accepted answers, and exploration state. Reflection pages are stored separately from the application snapshot so uploaded photos do not all count toward one snapshot document’s size limit. Before either reflection route reads or writes work, it resolves the session and checks that the student owns the story and has reached its final activity. A database failure returns an unavailable error, including on reads, so a failed load cannot appear to be an empty reflection.

If a story fails to load, retry the read. If the connection drops just after you submit an answer, the server may already have accepted it. The reader checks saved state before enabling another submission. For API callers, story continuation accepts an optional `expectedChapter` guard and rejects stale or repeated guarded answers. Omitting the field defaults it to `null` for legacy callers. Fetch the story after an uncertain response to see which answer was saved. Story generation and exploration creation are coordinated actions without a shared database transaction.

If a reflection save receives an uncertain response, reopen the saved work to check what reached the server. A replacement retry uses the same authorized combination of student, story, and final chapter, preserving the reflection page’s identity. If two replacements succeed, the last write wins.

## Deleting an account

The deletion control is on the **About you** tab. The authenticated `POST /api/account/delete` route requires the current password and an exact match for the username. It deletes the student’s profile, interests, stories in both formats, explorations, reflections and photos, avatar records, cached suggestions, credentials, password-reset links, and all sessions. Other students’ records and the shared activity catalog remain intact.

During deletion, the host temporarily blocks new API requests and waits for in-flight requests to finish. This prevents an earlier story generation or save from writing the student’s data back after cleanup. Local Compose runs standalone MongoDB, so deletion across collections is not transactional. If storage fails partway through, cleanup can be retried. The route reports success only after every step finishes.

## Validation

With MongoDB running and `MONGODB_URL` set, run `bun test` and `bun run check`. The tests use isolated temporary MongoDB databases. `bun run check` checks source agreement, validates generated artifacts, and runs backend and frontend TypeScript checks. Use `bun run check:design` to validate all active authored contracts. The unimplemented guardian-verification proposal is retained under `design/drafts/`, outside the active contracts.

To check the frontend production build without writing build output, run the installed Vite API directly.

```
bun -e 'import { build } from "vite"; import vue from "@vitejs/plugin-vue"; await build({ root: "web", plugins: [vue()], build: { write: false } });'
```

When an approved design or composition change requires updated contracts, regenerate them with `bun run generate`. Make edits in the authored sources and let the generator update the artifacts.
