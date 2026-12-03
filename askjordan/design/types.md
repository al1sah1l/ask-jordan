# Ask Jordan application types

A user is the account Authenticating returned. A session, a profile, and an avatar use that account. InterestCollection owns activities. StoryGeneration owns stories, and ExplorationTracking uses those stories. Reflecting uses those stories and their chapters for private work. An avatar item is an activity identifier. Completing a progressive exploration grants that activity through AvatarCustomizing.grant.

```instances
instantiate Authenticating

instantiate Sessioning with
  User is Authenticating.Account

instantiate Account with
  User is Authenticating.Account

instantiate AvatarCustomizing with
  User is Authenticating.Account

instantiate InterestCollection with
  User is Authenticating.Account

instantiate ExplorationTracking with
  User is Authenticating.Account
  Story is StoryGeneration.Story

instantiate InterestGeneration with
  User is Authenticating.Account
  Activity is InterestCollection.Activity

instantiate StoryGeneration with
  User is Authenticating.Account
  Activity is InterestCollection.Activity
instantiate Reflecting with
  User is Authenticating.Account
  Story is StoryGeneration.Story
  Chapter is StoryGeneration.Chapter
```
