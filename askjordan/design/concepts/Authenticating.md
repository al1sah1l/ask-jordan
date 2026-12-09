# Authenticating

## Purpose

Establish an account using a unique student username and a password, while allowing multiple child accounts to share a guardian email address.

## Principle

A user account has a unique username and a guardian email. Multiple accounts may share the same email. The password is stored only as a salted verifier. A username and the correct password authenticate the account, while incorrect credentials are refused. A single-use recovery token may change the password, after which the previous password no longer authenticates. The prototype's registration workflow collects guardian contact information without verifying email ownership or consent.

## Types

```types
opaque Secret
  A password verifier or token hash that includes no recoverable secret; its representation is the implementer's choice.
```

## State

```state
a set of Accounts with
  a unique username String
  an email String
  a passwordVerifier Secret

a set of Recoveries with
  a tokenHash Secret
  an account Account
  a createdAt DateTime
  an expiresAt DateTime
```

## Actions

```actions
register (username: String, email: String, password: String) : returns (account: Account)
  where username is not 3 to 32 letters, digits, underscores, or hyphens
  then
    refuses INVALID_USERNAME "A username must contain 3 to 32 letters, numbers, underscores, or hyphens."
  where email is not a valid email address
  then
    refuses INVALID_EMAIL "Enter a valid email address."
  where password is shorter than 8 characters or longer than 128 characters
  then
    refuses WEAK_PASSWORD "A password must contain 8 to 128 characters."
  where username is already registered
  then
    refuses USERNAME_TAKEN "That username is already registered."
  where username, email, and password are accepted
  then
    add a new account with username, email, and a salted verifier derived from password
    returns account

authenticate (username: String, password: String) : returns (account: Account)
  where username is unknown or password does not verify
  then
    refuses INVALID_CREDENTIALS "The username or password is incorrect."
  where password verifies
  then
    returns account

requestRecovery (email: String, username?: String) : returns (token: String)
  where email is not a valid email address
  then
    refuses INVALID_EMAIL "Enter a valid email address."
  where no account matches the supplied email and optional username, or the email alone matches several accounts, or a reset was just requested
  then
    returns token
  where the email and optional username identify exactly one account
  then
    replace any previous reset for that account with a new single-use token that expires in 5 minutes
    returns token

resetPassword (token: String, password: String) : returns (account: Account)
  where token is unknown, expired, or already used
  then
    refuses INVALID_RECOVERY "That reset link is invalid or has expired."
  where password is shorter than 8 characters or longer than 128 characters
  then
    refuses WEAK_PASSWORD "A password must contain 8 to 128 characters."
  where token is valid and password is accepted
  then
    replace that account's password verifier and discard the token
    returns account
```

## Queries

```queries
```
