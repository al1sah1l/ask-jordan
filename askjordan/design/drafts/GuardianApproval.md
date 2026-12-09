
# GuardianApproval

Draft proposal, not an active contract. The deployed course prototype collects
guardian contact information without implementing this verification workflow.

## Purpose

Require verified guardian approval before activating a child's account,
while allowing one guardian email to be associated with multiple children.

## Principle

A child starts registration by providing a guardian email and a desired
username. The system creates a temporary request and contacts the guardian.

The request cannot authorize account creation until the guardian has
provided valid, verifiable consent. An approved request can be claimed
only once by its original registration flow.

Requests expire, and declined or expired requests cannot activate an
account. A guardian may approve multiple distinct child accounts.

## Types

```types
opaque Secret
  A securely generated secret represented by a non-recoverable verifier
  when stored.

opaque ApprovalEvidence
  A record produced by an approved guardian-consent verification method,
  including the consent scope and verification result.

external Account
  The account created through Authenticating.
```

## State

```state
a set of RegistrationRequests with
  a unique request String
  a desiredUsername String
  a guardianEmail String
  a continuationVerifier Secret
  a guardianTokenVerifier Secret
  a status in { pending, approved, declined, claimed, expired }
  a createdAt DateTime
  an expiresAt DateTime
  an optional approvalEvidence ApprovalEvidence
  an optional approvedAt DateTime
  an optional account Account

a set of GuardianConsents with
  a unique account Account
  a guardianEmail String
  an approvalEvidence ApprovalEvidence
  an approvedAt DateTime
  a status in { active, revoked }
```

## Actions

```actions
requestApproval (
  desiredUsername: String,
  guardianEmail: String,
  continuationSecret: String,
  guardianToken: String
) : returns (request: String)

  where desiredUsername is invalid or guardianEmail is invalid
  then
    refuses INVALID_REGISTRATION

  where a matching active request already exists
  then
    refuses REQUEST_ALREADY_PENDING

  where the input is valid
  then
    create a pending request with an expiration time
    store only verifiers for the continuation and guardian tokens
    returns request


approve (
  guardianToken: String,
  evidence: ApprovalEvidence
) : returns (request: String)

  where the token is invalid, expired, or already consumed
  then
    refuses INVALID_APPROVAL

  where the evidence does not establish valid consent for this request
  then
    refuses APPROVAL_NOT_VERIFIED

  where the request is pending and consent is verified
  then
    record the evidence and consent scope
    mark the request approved
    invalidate the guardian token
    returns request


decline (guardianToken: String) : returns (request: String)

  where the token does not identify a pending request
  then
    refuses INVALID_APPROVAL

  where the request is pending
  then
    mark the request declined
    invalidate the guardian token
    returns request


claimApproval (
  request: String,
  continuationSecret: String
) : returns (
  desiredUsername: String,
  guardianEmail: String,
  approvalEvidence: ApprovalEvidence
)

  where the continuation secret does not verify
  then
    refuses INVALID_REGISTRATION

  where the request is pending
  then
    refuses APPROVAL_PENDING

  where the request is declined, expired, or already claimed
  then
    refuses APPROVAL_UNAVAILABLE

  where the request is approved and unclaimed
  then
    reserve the request for one account-creation operation
    returns desiredUsername, guardianEmail, approvalEvidence


finalizeApproval (
  request: String,
  account: Account
) : returns (account: Account)

  where the request has not been successfully claimed
  then
    refuses APPROVAL_UNAVAILABLE

  where the request has been claimed for account creation
  then
    mark the request claimed
    record an active guardian consent for the account
    returns account


revokeConsent (
  account: Account,
  verifiedGuardianAuthorization: Secret
) : returns (account: Account)

  where guardian authorization is invalid
  then
    refuses UNAUTHORIZED_GUARDIAN

  where active consent exists and authorization is valid
  then
    mark the consent revoked
    returns account
```

## Queries

```queries
getRegistrationStatus (
  request: String,
  continuationSecret: String
) : returns (status: String)

  where the continuation secret does not verify
  then
    refuses INVALID_REGISTRATION

  where the request is known
  then
    returns its current status


getConsentStatus (
  account: Account
) : returns (status: String)

  where no guardian consent exists
  then
    returns "none"

  where guardian consent exists
  then
    returns its status
```

## Invariants

- A pending, declined, or expired request cannot create an active account.
- Approval evidence must be verified before a request becomes approved.
- A registration request cannot activate more than one account.
- Multiple accounts may have the same guardian email.
- Guardian approval and child authentication are distinct operations.
- A revoked consent must prevent further protected child activity.
- Pending requests must be deleted after an appropriate retention period.
- Secret tokens must not be stored in plaintext.
