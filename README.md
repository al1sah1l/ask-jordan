# Ask Jordan

### tl;dr : Interactive Interest Exploration for Middle School Students

Ask Jordan is an AI-powered interactive storytelling application designed to help middle school students (ages 11–14) discover and explore new interests.

Many students limit themselves to activities they already know or those popular among their peers. Ask Jordan encourages students to explore unfamiliar possibilities through personalized stories, meaningful decisions, and small real-world challenges.

Our goal is not to assess students' abilities or recommend a single career path. Instead, we want to help them discover what they genuinely enjoy.

## F7: Project report

**Public URL:** [https://ask-jordan.mit-sdg.dev/](https://ask-jordan.mit-sdg.dev/)

[Project report](writings/F7-project-report.md)

### Changes implemented:

- Guardian-led registration with generated, copyable student credentials (no email verification in this prototype).
- Multiple students can share a guardian email; password recovery uses the student username.
- Profile back button returns to activities or the current story.
- Updated registration tests, user-testing lessons, and final project report.

## F6: User Testing

[Task List](./usertesting/usertestingtasklist.md)

[Study Reports](./usertesting/usertestingreports.md)

[Summary of Lessons](./usertesting/summaryoflessons.md)

### An Aside About User Testing Recordings

Due to technical challenges when screen recording, the user testing recordings have no audio from the testers themselves, but has video of both the proctor and the testers, as well as audio of the proctor.

## F5: Beta Checkpoint

**Status:** Beta

### Deployed Application

**Public URL:** https://ask-jordan.mit-sdg.dev/

Register a new account, then sign in with your username and password. The email address collected during registration is used only for password recovery.

### Screen Recording

**Beta demo:** [Ask Jordan beta demo](https://www.loom.com/share/0e756a9f0d4b4cc3b14530f4b283a38f).

### Beta Features

The beta builds on the alpha's interactive stories, educational content, decisions, challenges, and private reflections with:

- **Accounts and password recovery:** Username-and-password sign-in, persistent profiles, and email reset links.
- **Personalized suggestions:** Get up to three activities ranked by saved interests and connections to related activities. Suggestions exclude activities already started, dismissed, or marked not interested. Dismissing a suggestion leaves saved interests unchanged; opening one starts its story. The list can be empty when no eligible activities remain.
- **Progressive exploration:** Saving a reflection unlocks the next chapter. After reflecting on three chapters, students can explicitly mark the exploration complete.
- **Exploration map:** View saved interests, stories in progress, and completed explorations directly from saved records.
- **Avatar customization and rewards:** Open the avatar from the face in the map's center. Customize a companion with a top, glasses, a hat, and a prop, with activity rewards unlocked through exploration completion.
- **Saved progress and navigation:** Reopen stories and reflections, and return to the page that opened a story, including the profile tab.

Saving a reflection and completing an exploration are separate actions. Completion grants the activity as an avatar item.

### Beta User Journey

1. Register or sign in with a username and password.
2. Create or update a profile describing interests and experiences.
3. Browse activities, save interests, or ask Jordan for suggestions.
4. Choose an activity to start or reopen its story.
5. Read the introduction and educational content, then answer both chapter decisions.
6. Try the practical challenge and save a reflection with text and/or photographs.
7. Continue exploring, saving a reflection for each chapter.
8. After reflecting on three chapters, mark the exploration complete to earn its activity reward.
9. Review progress on the exploration map and customize the avatar.

### Beta Design and Documentation

- [Application Source Code](askjordan/)
- [Updated Concept Design](writings/F4-updated-concept-design.md)
- [Concept Specifications](askjordan/design/concepts/)
- [Composition Specifications](askjordan/design/compositions/)
- [Development Plan, including F5 Progress](writings/F4-updated-development-plan.md)
- [Application Setup and Technical Documentation](askjordan/README.md)

### Beta Tests

The [automated test suite](askjordan/tests/) includes concept tests and HTTP integration tests. The complete journey test covers registration, profile setup, saving an interest, three chapters with decisions and reflections, exploration completion, and persistence after restart.

See [Testing](#testing) below for validation commands and the focused completion and journey tests. Follow the [local setup instructions](askjordan/README.md#run-locally) first; database-backed tests require MongoDB to be running and `MONGODB_URL` to be set.

## F4: Alpha Checkpoint

**Status:** Functional MVP

### Deployed Application

**Public URL:** https://ask-jordan.mit-sdg.dev/

### Screen Recording

**Narrated alpha demo:** [Watch the Ask Jordan demo on Loom](https://www.loom.com/share/670242d05c6d45268af0f5a433f2b172).

### Alpha Features

The current application supports:

- **User accounts:** Registration, sign-in, and persistent profiles.
- **Interest exploration:** Browse and select activities from a predefined catalog.
- **AI-generated stories:** Personalized interactive chapters about the chosen activity.
- **Educational content:** Each chapter introduces relevant theory and key terms.
- **Interactive decisions:** Two decisions per chapter, with consequences reflected in the narrative.
- **Practical challenges:** Small activities that students can attempt outside the app.
- **Reflections:** Save text, photographs, or both after each challenge.
- **Progressive learning:** Completing a reflection unlocks another chapter.
- **Saved progress:** Reopen adventures and review completed chapters, decisions, and reflections.
- **Photo viewing:** Enlarge uploaded photographs to review work.

Existing stories using the original three-chapter format remain supported.

### Alpha User Journey

1. Register or sign in.
2. Create a profile describing interests and experiences.
3. Choose an activity to explore.
4. Read the AI-generated introduction and educational theory.
5. Make the first decision and observe its consequences.
6. Make the second decision and reach the chapter conclusion.
7. Try the suggested real-world challenge.
8. Save a reflection with text and/or photographs.
9. Continue to the next chapter or revisit previous chapters.

### Alpha Design and Documentation

- [F4: Updated Concept Design](writings/F4-updated-concept-design.md)
- [F4: Updated Development Plan](writings/F4-updated-development-plan.md)
- [Original F3: Concept Design](writings/conceptdesign.md)
- [Application Setup and Technical Documentation](askjordan/README.md)

The Alpha design introduces progressive learning chapters while preserving compatibility with the original story implementation.

The updated development plan documents our implementation progress, changes since F3, remaining work, and priorities for Beta.

## Technical Overview

Ask Jordan is built using:

- **Frontend:** Vue 3 and TypeScript
- **Backend:** Bun and TypeScript
- **Database:** MongoDB
- **AI:** OpenAI API for personalized story generation
- **Application design:** MIT Sync Engine concepts and compositions

The application includes session-based authentication, persistent story progress, and private chapter reflections.

The source code and local setup instructions are available in the [application directory](askjordan/).

## Testing

The application includes automated tests covering authentication, story generation, progressive chapter transitions, reflection persistence, access control, and compatibility with existing stories.

To run validation from the `askjordan/` directory:

```bash
bun run check
bun run check:design
bun run vue-tsc --noEmit -p web/tsconfig.json
bun test
```

### Progressive exploration end-to-end test

The Beta HTTP integration test covers registration, profile setup, saving an interest, creating a Progressive Story, answering both questions and saving a reflection in each of three chapters, completing the exploration, and verifying persistence after restart.

From the `askjordan/` directory:

```bash
bun test tests/progressive-journey.http.test.ts
```

To run the focused Completion tests:

```bash
bun test tests/progressive-completion.http.test.ts
bun test tests/progressive-journey.http.test.ts
```

## Development Roadmap

### F4 — Alpha (November 23, 2026)

Deliver a functional MVP demonstrating personalized interest exploration through progressive stories, decisions, challenges, and reflections.

### F5 — Beta (December 2, 2026)

Improve application reliability, AI content quality, usability, and overall completeness.

### F6 — User Testing (December 7, 2026)

Complete user testing, document observations, and identify areas for improvement.

### F7 — Final Demo and Report (December 9, 2026)

Present the completed application, demonstrate the user journey, and report on design decisions, implementation, and testing.

## Previous Submissions

- [F2: Problem Framing](writings/F2.md)
- [F3: Design Document](writings/F3.md)
- [F3: Concept Design](writings/conceptdesign.md)

## Visual Design Study

- [Colors Study 1](visualdesignstudy/colors1.jpg)
- [Colors Study 2](visualdesignstudy/colors2.jpg)
- [Typography Study](visualdesignstudy/typescripts.jpg)
- [Layouts Study](visualdesignstudy/layouts.jpg)
- [Color Research](visualdesignstudy/sourcesaboutcolors.jpg)

---

**MIT 6.1040 — Software Design, Fall 2026**

**Team:** Alisa, Sofia, Sarah, Elvis
