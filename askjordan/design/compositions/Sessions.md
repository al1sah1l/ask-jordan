# Sessions

Sessions connect an accepted account to an opaque session. Later requests carry
that session, and `current` turns it back into the account Authenticating
returned, so a caller cannot choose which user they are.

Registration is handled by the host's `/api/auth/register` route. A guardian
supplies a contact email and student username; the host generates a password,
creates the account, and starts its session. This prototype does not verify
guardian email ownership or consent.

[Signing in checks the username and password and starts a new session](reaction:Sessions.EnteringApplication.SignIn).
The session's user is the account that came back from Authenticating. A
forgotten password is replaced through a recovery link, which is not one of
these session routes.

```endpoints
Sessions.EnteringApplication.SignIn at /auth/sign-in
```

An [active session resolves to its account](reaction:Sessions.CurrentAccount.CurrentUser).
An unknown, ended, or expired session is refused.

```endpoints
Sessions.CurrentAccount.CurrentUser at /auth/current
```

[Signing out ends the session](reaction:Sessions.LeavingApplication.SignOut),
after which it no longer grants access to anything.

```endpoints
Sessions.LeavingApplication.SignOut at /auth/sign-out
```
