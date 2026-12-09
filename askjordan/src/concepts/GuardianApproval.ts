
import type { Collection, Db } from "mongodb";

export type ApprovalStatus =
  | "pending"
  | "approved"
  | "claimed"
  | "declined";

type Registration = {
  _id: string;
  username: string;
  guardianEmail: string;
  continuationHash: string;
  guardianTokenHash: string;
  status: ApprovalStatus;
  expiresAt: Date;
  consentMethod?: string;
  approvedAt?: Date;
  account?: string;
};

const TTL = 30 * 60 * 1000;
const USERNAME = /^[A-Za-z0-9_-]{3,32}$/;
const EMAIL = /^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$/;

export function normalizedGuardianEmail(
  email: string,
): string | null {
  if (typeof email !== "string") return null;

  const value = email.trim().toLowerCase();

  return value.length <= 254 && EMAIL.test(value)
    ? value
    : null;
}

export function hashApprovalSecret(value: string): string {
  return new Bun.CryptoHasher("sha256")
    .update(value)
    .digest("hex");
}

export class InvalidRegistration extends Error {}
export class InvalidApproval extends Error {}
export class ApprovalPending extends Error {}
export class ApprovalUnavailable extends Error {}

/**
 * Stores pending student registrations and demo guardian approval.
 *
 * This email confirmation is for development/testing only.
 * It is NOT verifiable parental consent under COPPA.
 */
export class GuardianApprovalConcept {
  private readonly requests: Collection<Registration>;

  constructor(
    private readonly db: Db,
    private readonly clock = () => new Date(),
  ) {
    this.requests = db.collection<Registration>(
      "guardianapproval.requests",
    );

    void this.requests
      .createIndex(
        { expiresAt: 1 },
        { expireAfterSeconds: 0 },
      )
      .catch(console.error);
  }

  async requestApproval(input: {
    username: string;
    guardianEmail: string;
    continuationSecret: string;
    guardianToken: string;
  }): Promise<{ request: string }> {
    const email = normalizedGuardianEmail(
      input.guardianEmail,
    );

    if (
      !USERNAME.test(input.username) ||
      !email ||
      input.continuationSecret.length < 30 ||
      input.guardianToken.length < 30
    ) {
      throw new InvalidRegistration(
        "Invalid registration details.",
      );
    }

    const request = crypto.randomUUID();

    await this.requests.insertOne({
      _id: request,
      username: input.username,
      guardianEmail: email,
      continuationHash: hashApprovalSecret(
        input.continuationSecret,
      ),
      guardianTokenHash: hashApprovalSecret(
        input.guardianToken,
      ),
      status: "pending",
      expiresAt: new Date(
        this.clock().getTime() + TTL,
      ),
    });

    return { request };
  }

  async approveForDevelopment(
    guardianToken: string,
  ): Promise<{ request: string }> {
    const deployedDemo =
      process.env.NODE_ENV === "production" &&
      process.env.DEMO_REGISTRATION_ENABLED === "true" &&
      !!normalizedGuardianEmail(
        process.env.DEMO_GUARDIAN_EMAIL ?? "",
      );

    const localDemo =
      process.env.NODE_ENV !== "production" &&
      process.env.ALLOW_DEMO_GUARDIAN_APPROVAL === "true";

    if (!deployedDemo && !localDemo) {
      throw new InvalidApproval(
        "A verified guardian-consent provider is required.",
      );
    }

    if (
      typeof guardianToken !== "string" ||
      guardianToken.length < 20 ||
      guardianToken.length > 200
    ) {
      throw new InvalidApproval(
        "Invalid guardian approval token.",
      );
    }

    const result = await this.requests.findOneAndUpdate(
      {
        guardianTokenHash:
          hashApprovalSecret(guardianToken),
        status: "pending",
        expiresAt: { $gt: this.clock() },

        ...(deployedDemo
          ? {
              guardianEmail: normalizedGuardianEmail(
                process.env.DEMO_GUARDIAN_EMAIL!,
              )!,
            }
          : {}),
      },
      {
        $set: {
          status: "approved",
          approvedAt: this.clock(),
          consentMethod:
            "LOCAL_DEMO_EMAIL_CONFIRMATION_NOT_VPC",
        },
        $unset: {
          guardianTokenHash: "",
        },
      },
      {
        returnDocument: "after",
      },
    );

    if (!result) {
      throw new InvalidApproval(
        "Invalid or expired approval link.",
      );
    }

    return { request: result._id };
  }

  async getRegistrationStatus(input: {
    request: string;
    continuationSecret: string;
  }) {
    const found = await this.requireContinuation(input);

    return { status: found.status };
  }

  private async requireContinuation(input: {
    request: string;
    continuationSecret: string;
  }) {
    if (
      typeof input.request !== "string" ||
      typeof input.continuationSecret !== "string"
    ) {
      throw new InvalidRegistration(
        "Invalid registration continuation.",
      );
    }

    const found = await this.requests.findOne({
      _id: input.request,
      continuationHash: hashApprovalSecret(
        input.continuationSecret,
      ),
      expiresAt: { $gt: this.clock() },
    });

    if (!found) {
      throw new InvalidRegistration(
        "Registration link is invalid or expired.",
      );
    }

    return found;
  }

  async claimApproval(input: {
    request: string;
    continuationSecret: string;
  }) {
    const found = await this.requireContinuation(input);

    if (found.status === "pending") {
      throw new ApprovalPending(
        "Awaiting guardian approval.",
      );
    }

    if (found.status !== "approved") {
      throw new ApprovalUnavailable(
        "Registration already used.",
      );
    }

    const result = await this.requests.findOneAndUpdate(
      {
        _id: found._id,
        status: "approved",
        continuationHash: found.continuationHash,
      },
      {
        $set: { status: "claimed" },
      },
      {
        returnDocument: "after",
      },
    );

    if (!result) {
      throw new ApprovalUnavailable(
        "Registration already claimed.",
      );
    }

    return {
      username: result.username,
      guardianEmail: result.guardianEmail,
    };
  }

  async finalizeApproval(
    request: string,
    account: string,
  ) {
    await this.requests.updateOne(
      {
        _id: request,
        status: "claimed",
      },
      {
        $set: { account },
      },
    );

    await this.db
      .collection<{
        _id: string;
        account: string;
        status: string;
        recordedAt: Date;
        method: string;
      }>("guardianapproval.consents")
      .updateOne(
        { _id: account },
        {
          $set: {
            account,
            status: "active",
            recordedAt: this.clock(),
            method:
              "LOCAL_DEMO_EMAIL_CONFIRMATION_NOT_VPC",
          },
        },
        { upsert: true },
      );
  }

  async releaseFailedClaim(request: string) {
    await this.requests.updateOne(
      {
        _id: request,
        status: "claimed",
        account: { $exists: false },
      },
      {
        $set: { status: "approved" },
      },
    );
  }
}
