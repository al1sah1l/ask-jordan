# Project Report: Ask Jordan

## Problem and Motivation

Middle school students are often limited in their exposure to new activities by their immediate environment, school offerings, and social circles. Even when information about an activity is accessible, it can be difficult to determine whether they would enjoy it without experiencing it themselves.

We built Ask Jordan to help students discover unfamiliar interests through personalized storytelling, practical challenges, and reflection. Rather than evaluating students' abilities or recommending what they should pursue, we give them the tools to explore activities and form their own opinions.

## Final Product

[Open Ask Jordan](https://ask-jordan.mit-sdg.dev/)

Students create a profile, browse a catalog of activities, and receive personalized suggestions based on their interests and profile information.

Each activity is explored through an interactive story. Every chapter introduces educational material, presents two decisions with consequences, and ends with a practical challenge and reflection. The challenges progressively build on one another. After three chapters, students can complete the exploration or continue for as many chapters as they want.

Completing an exploration unlocks an activity-specific avatar item. The exploration map allows students to revisit saved activities, resume unfinished stories, and review completed explorations.

## Design Evolution and Implementation

### Progressive Storytelling

Our initial design consisted of three-chapter stories with a single reflection at the end. This limited how deeply students could explore an activity and disconnected reflection from individual challenges.

We introduced a reflection after each chapter and separated saving a reflection from completing an exploration. Saving a reflection unlocks the next chapter, while completing an exploration becomes an explicit choice after three reflections.

This gives students control over the depth of their exploration rather than having the application decide when they have learned enough.

To ensure reliability, we use prepared chapters as a fallback when model generation fails, allowing students to continue their exploration without interruption.

### Personalized Suggestions

Activity suggestions are based on students' saved interests and their *About you* responses. `InterestGeneration` tracks previous suggestions and dismissals. Accepted suggestions are saved to the student's profile through the same mechanism used when selecting activities from the catalog.

If the model is unavailable, the application searches for catalog matches in the student's profile. If no match exists, it returns no suggestions. We deliberately avoid random recommendations, as these would undermine the purpose of personalization.

### Exploration Tracking and Rewards

The exploration map is implemented as a view over existing profile, story, and completion records. Rather than maintaining a separate representation of student progress, it reads directly from the records updated during exploration.

At alpha, students could complete an exploration without receiving an avatar reward. Although the `grant` action had been implemented, it was not connected to exploration completion.

We resolved this by triggering `grant` whenever a student completes an activity. Students start with activity-specific items locked and progressively unlock companions, tops, glasses, hats, and props.

Regular team meetings and discussions with our TA helped us identify these integration gaps, refine concept behavior, and prioritize the core user experience.

## Registration and Guardian Consent

Our original registration design required a parent or guardian to approve their child's account through an email verification link.

Although we successfully delivered emails using Resend during local testing, we did not complete the production verification flow. Remaining challenges included secure verification tokens, pending account states, expired links, and failed email delivery.

More fundamentally, access to an email inbox does not establish whether someone is the child's parent or guardian.

Given our limited development time and the fact that we were testing with adults, we simplified registration for the prototype. The form collects a guardian's email address and a username, then generates a password without verifying the email.

A complete guardian verification and consent process remains a prerequisite for deploying Ask Jordan to middle school students.

## User Testing and Improvements

We conducted usability studies with two adult participants, R and C. Both created accounts, completed profiles, worked through explorations, and customized their avatars. The sessions revealed several issues that we had overlooked during internal testing.

After user testing, we implemented a profile navigation fix and improved the registration screen's credential-copying instructions. The navigation fix directly addressed participant feedback; the registration change was an additional usability refinement made after the sessions.

### Navigation

Neither participant knew how to leave the profile page. We had assumed that clicking the Ask Jordan logo to return to activities would be intuitive.

R suggested an explicit *Activities* button, while C had successfully used the back arrow within a story. After testing, we added the same back arrow to the profile page for students with a saved profile, making the way back visible and consistent with story navigation.

The arrow now discards unsaved profile changes and returns students to their previous page, preserving their exploration progress.

### Avatar Customization

Both participants responded positively to wearing items they had earned through exploration.

This highlighted the potential value of avatar rewards beyond visual customization: they give students a tangible representation of their progress and an additional incentive to explore activities.

### Activity Selection

C browsed all eight activities but only expressed interest in Music Production. She understood how to save activities; the issue was the limited selection of activities she wanted to explore.

This highlighted that an intuitive discovery interface is insufficient without a relevant and sufficiently diverse activity catalog.

### Registration

C paused during registration to ask a parent which email address to enter. While making the field optional would reduce friction, it would leave the consent question unresolved. We therefore retained the guardian email requirement.

After testing, we also renamed *Copy login details* to *Copy username and password*. The copied text now labels the student username and password on separate lines, and the confirmation explicitly tells users to save them in a private, secure place. This clarifies what the button copies and how to keep the generated credentials for future logins.

## Limitations and Future Work

Both participants successfully completed the core user journey, from registration and exploration to reflection and avatar customization. However, testing with two adults does not establish whether Ask Jordan achieves its intended educational outcomes for middle school students.

Once guardian consent is properly implemented, our priorities are to:

- Expand the activity catalog and evaluate the relevance of personalized suggestions.
- Investigate whether students complete practical challenges outside the application.
- Observe whether students continue exploring after their third reflection.
- Evaluate how avatar rewards influence motivation.

Ultimately, the success of Ask Jordan should be measured not by the number of completed stories or unlocked avatar items, but by whether students discover and pursue interests they might not otherwise have considered.
