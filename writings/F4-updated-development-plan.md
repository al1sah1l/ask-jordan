# Updated Development Plan

## Progress

In the MVP, we moved a lot of progress from our initial design. The biggest changes are that we went from a series of concepts to an initial product that has a functioning backend and frontend. We successfully wrote concepts for all 9 of the concepts that we designed.

The concepts we focused on implementing for our MVP are Account, **Authenticating**, **InterestCollection**, **ExplorationTracking**, **Sessioning**, and **StoryGeneration**. We implemented these concepts both on the backend and the frontend.

## Changes

We changed our ExplorationTracking and InterestCollection concept between problem framing and the completion of our MVP stage.

In InterestCollection, we modified the concept to have two distinct categories, Topic and Activity, rather than just Interest. This gives us a more flexible way to organize and represent a user's interests. An example of this modification is that a Topic can be Music, with Activities such as Songwriting and Music Production. This lets us capture user interests at a more specific level while still keeping realted activities grouped together. It also gives our application better context when prompting an LLM to generate new interests for our users to explore.

We also simplified ExplorationTracking. Originally, we planned to track both Interests and Stories, but we decided to make Stories the primary unit of tracking. The purpose of EplorationTracking is to help users see which stories they've spent time exploring. Since each Story already contains information about its assoicated intrest, we can access that information when needed without maintaining a separate tracking system for interests. This keeps the concept simpler and avoids duplicating information.

## Progress for F5

Our app is deployed at [https://ask-jordan.mit-sdg.dev/](https://ask-jordan.mit-sdg.dev/) 

Users can register, sign in, maintatin a profile, choose an activity from the catalog, read a story, and save a reflecting using text and/or photos. Saving a reflectiong does not automatically complete an exploration; user can continue exploring until they explicitly mark it as complete.

We've also made improvements to authentication and account security. Our sign-in page now verifies both the username and password. During registration, we collect and store an email address which is used for password recovery. Password-reset links are single use and expire within 5 minutes from time of request. Reset requests also return the same response regardless of whether an account exists for the submitted email address, helping prevent account enumeration.

Profile creating, updating, and retrieval are now tied to the user's session cookie. These routes only allow a signed=in user to access and modify their own account information. When an account isd eleted, any unused password-reset links associated with that account are deleted as well.

Password-recovery emails are sent from **Ask Jordan [support@askjordan.me](mailto:support@askjordan.me)** and our domain (from Namecheap) has been verified via Resend.

## Remaining work

Our remaining milestones are:

- 12/03: Beta
- 12/07: User Testing
- 12/09: Project Fair

For the final demo, we want to show a complete user journey from registering an account, creating a profile, choosing an interest, reading a generated story, saving a reflecting, and marking the exploration as complete.

We also accounted for potential issues with LLM models, specifically using prepared stories that StoryGeneration can fall back to if LLM calls fail.

**Remaining dev work:**

**Suggestions:** The generateSuggestions function takes the user's saved preferences, the catalog, existing connections, and activities they've already started into account. It generates suggestions and stores each one with either a pending or dismissed status. When a user accepts a suggestion, it is saved through InterestCollection.setPreference. The backend logic is in place, but the frontend screen for displaying and interacting with suggestions still needs to be completed.

**Interest Map:** We still need to build the map that visualizes a user's saved interests and completed explorations. The underlying data is already available through the existing concepts. Completing an exploration does not require a separate write to the map; the map can derive its information from the saved interests and completed explorations.

**Exploration Completion:** We need to finish the frontend functionality that lets a user mark an exploration as complete after reaching the third chapter of a story. The server-side completeExploration function is already implemented and ensures that completion is recorded for the correct user. What's left is connecting this functionality to the story interface. Importantly, saving a reflection alone will not mark an exploration as complete.

**Story Experience:** We need to finalize how stories are generated and presented to users. Chapters, answers, and endings can already be reopened using data stored in MongoDB. However, when generating a new story, we still need to incorporate the user's saved profile description. The user's name and profile description should also remain visible throughout the experience. We need to update the story specification to reflect these requirements.

**End-to-End Testing:** We need to write one complete journey test covering the demo flow, from registration through exploration completion. We'll also document the command for running this test in the README.

**Workflow tasks:**

- Sarah: Suggestions and Interest Map
- Sofia: The story experience and how stories are generated and presented
- Alisa: Explorationg completion and end-to-end user journey test
- Elvis: Authentication, password recovery, development plan, and deployment

## How our plan changed

Our initial development plan changed to better reflect our remaining time and priorities.

We've decided to keep **AvatarCustomizing** in our overall concept set, but defer avatar rewards until a later version. Currently, grant has no caller, and none of our existing actions returns an item that the user can equip. If we add the reward system now, we would introduce additional work without contributing to the core MVP experience. Users will still be able to complete stories and save reflections.

In a future version, we can connect grant to the exploration-completion flow. When a user marks an exploration as complete, we can call grant with an item ID associated with that activity, allowing the user to earn and equip rewards.

We've also clarified the separation of responsibilities within our interest system. Saved interests will continue to live in InterestCollection, while InterestGeneration will handle generating and storing suggestions and dismissals. Rather than maintaining a second copy of the user's preferences, InterestGeneration receives the current preferences as an argument whenever it generates suggestions. This keeps the data model simpler and avoids unnecessary duplication.

For authentication, we've settled on using a username and password for sign-in. Email addresses are collected during registration and stored specifically to support password recovery.

Finally, we've adjusted our user-testing contingency plan. Our goal is to conduct testing with middle-school students by December 7. If we haven't been able to schedule a middle-school participant by then, we'll run the same testing flow with an older student instead. Regardless of the participant, we will not create or store a profile for a child under 13 without parental consent.
