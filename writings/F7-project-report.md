# Project report

We built Ask Jordan for middle school students who want to try an activity they haven’t done before. A student picks an activity and works through a story one chapter at a time. Each chapter gives them two decisions to make, a small challenge to try, and space to write about how it went. The challenges build on each other. If the model fails to generate a chapter, we use one we’ve already prepared so the student can keep going.

The exploration map gives students a place to find an activity they saved, pick up a story where they left off, or look back at what they finished. We built the map as a view over the profile, story, and completion records. When a student marks an exploration complete, the map reads that same record.

[Open Ask Jordan](https://ask-jordan.mit-sdg.dev/)

## Design changes

In F3, a story ended after three chapters, and the student wrote a reflection at the end. That worked while every story had a fixed ending. Once we added a reflection to each chapter, we had to work out what should happen when someone saved their third reflection. They’d done enough to finish the exploration, but they might still want to see chapter four. We now let the student make that call. Saving a reflection opens the next chapter. Once they’ve written three reflections, they can mark the exploration complete or keep going for as many chapters as they want.

We use the interests a student has saved and what they wrote in *About you* to suggest other activities. `InterestGeneration` keeps track of what we suggested and whether the student dismissed it. If they accept, we save the activity to their profile the same way we would if they clicked *Interested* in the catalog. We also had to decide what to show if the model was down. In that case, we look for a catalog match in their *About you* text. If nothing matches, *Get suggestions* comes back empty. We didn’t want to pick an activity at random and leave the student wondering what in their profile made us suggest it.

At alpha, a student could finish a whole exploration, go back to their avatar, and still have nothing new to wear. We’d written the `grant` action, but nothing called it. Completing an exploration now calls `grant` with the activity the student finished. A new account starts with all activity-specific pieces locked. As students unlock pieces, they can equip one item in each category: a companion, a top, glasses, a hat, and a prop.

## Registration

Our original plan was for a parent or guardian to enter their email address and follow a link to approve the child’s account. We got Resend to deliver the email in local testing. We didn’t get the full flow working in production. We still needed to configure delivery, issue secure verification tokens, and keep track of accounts waiting for approval, including what to do when an email never arrived or a link expired.

There was also a question the email itself couldn’t settle. Someone could open the link and approve the account, and all we’d know for sure was that they had access to that inbox. We’d still need a way to establish that they were the child’s parent or guardian.

Since we were testing with adults and had limited time, we simplified sign-up for the prototype. The form asks for a guardian’s email address and a username for the child, then gives the person signing up a generated password. It accepts the address without verifying it. Before using Ask Jordan with middle school students, we’d need to finish the registration flow and work out how to obtain and keep a record of guardian consent.

## User tests

We tested with R and C, both adults. Each created an account, filled out a profile, and worked through an exploration. Both liked being able to wear something on their avatar that they’d earned by finishing an activity. The individual study reports and our summary of lessons have the full notes.

Neither R nor C could tell how to leave the profile page. We’d made the Ask Jordan logo in the corner take students back to the activities, but neither tester thought to click it. R asked for an *Activities* button in the top bar. C had already used the back arrow to leave a story, which gave us a control we could reuse on the profile.

We added the arrow to the profile page once a student has a saved profile. It works the same way as *Cancel*. If a student opens their profile halfway through a story, edits their name, then clicks back, they return to the story and keep their old name. The same applies to edits in *About you*. If they came from the activity list, the arrow takes them back there. On their first visit, they leave the page by saving their profile.

C looked through all eight activities and only wanted to save Music Production. She’d found the *Interested* button and used it. What she couldn’t find was a second activity she wanted to try. She also paused during sign-up to ask a parent which email address to enter. Making the field optional would have made that step easier for our adult testers, but it would have left the consent question open. We kept the guardian email field in the prototype.

## Limitations

R and C both saved reflections, marked an exploration complete, found it on the map, and wore the piece they’d unlocked. We’ve only seen two adults do that. Once we have a way to verify guardian consent, we’d like to watch middle school students choose from the catalog and try the challenges themselves. In particular, we’d like to see what they choose to do after their third reflection, when they can finish the activity or open another chapter.
