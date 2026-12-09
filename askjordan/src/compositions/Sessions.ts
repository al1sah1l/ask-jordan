
/**
 * Signing in, signing out, and resolving the current user.
 *
 * Guardian-led prototype registration is handled separately by the host's
 * open-registration handler, without email or consent verification.
 *
 * Authenticating verifies credentials.
 * Sessioning manages the user's session.
 */

import { endpoint, receive, respond } from "@mit-sdg/sync-engine/boundary";
import { concepts } from "../concepts.ts";

const { Authenticating, Sessioning } = concepts;

const SignIn = endpoint(
  "/auth/sign-in",
  ({ username, password, account, session, expiresAt }) =>
    receive({ username, password })
      .then(
        Authenticating.authenticate({
          username,
          password,
        }).responds({ account }),
      )
      .then(
        Sessioning.start({
          user: account,
        }).responds({ session, expiresAt }),
      )
      .then(respond({ account, session, expiresAt })),
  { input: { required: ["username", "password"] } },
);

const CurrentUser = endpoint(
  "/auth/current",
  ({ session, account }) =>
    receive({ session })
      .then(
        Sessioning.current({
          session,
        }).responds({ user: account }),
      )
      .then(respond({ account })),
  { input: { required: ["session"] } },
);

const SignOut = endpoint(
  "/auth/sign-out",
  ({ session, ended }) =>
    receive({ session })
      .then(
        Sessioning.end({
          session,
        }).responds({ ended }),
      )
      .then(respond({ ended })),
  { input: { required: ["session"] } },
);

export const composition = {
  EnteringApplication: { SignIn },
  CurrentAccount: { CurrentUser },
  LeavingApplication: { SignOut },
};
