
export interface Profile {
  profile: string;
  name: string;
  about: string;
}

export interface Activity {
  activity: string;
  name: string;
  description: string;
}

export interface Topic {
  topic: string;
  name: string;
  description: string;
}

export interface Chapter {
  chapter: string;
  story: string;
  position: number;
  text: string;
  question?: string;
  choices?: string[];
  answer?: string;
  suggestedActivity?: string;
}

export interface ReflectionLimits {
  maxImages: number;
  maxImageBytes: number;
  maxTextCharacters: number;
  acceptedMimeTypes: string[];
  requestBodyBytes: number;
}

export interface WorkEntry {
  page: string;
  story: string;
  chapter: string;
  text: string;
  images: string[];
}

export interface WorkResponse {
  entry: WorkEntry | null;
  limits: ReflectionLimits;
}

export interface StorySummary {
  story: string;
  user: string;
  activity: string;
  format?: "legacy" | "progressive";
}

export interface Exploration {
  exploration: string;
  story: string;
  status: string;
}

export interface Preference {
  preference: string;
  subject: string;
  status: string;
}

export interface InterestSuggestion {
  suggestion: string;
  activity: string;
}

export type ProgressiveStage =
  | "first-choice"
  | "second-choice"
  | "awaiting-reflection"
  | "reflected";

export interface ProgressiveQuestion {
  prompt: string;
  options?: string[];
}

export interface ProgressiveChapter {
  chapter: string;
  story: string;
  position: number;
  theory: {
    topic: string;
    explanation: string;
    keyTerms: string[];
  };
  introduction: string;
  firstQuestion: ProgressiveQuestion;
  firstDecision?: { question: string; answer: string };
  secondScene?: string;
  secondQuestion?: ProgressiveQuestion;
  secondDecision?: { question: string; answer: string };
  conclusion?: string;
  practicalChallenge?: string;
  stage: ProgressiveStage;
  reflectionPage?: string;
}

export interface ProgressiveStoryResponse {
  story: string;
  activity: string;
  format: "progressive";
  chapters: ProgressiveChapter[];
  explorationStatus: "started" | "completed";
}

export class ApiError extends Error {
  constructor(
    public readonly code: string,
    public readonly status: number,
    message: string,
  ) {
    super(message);
    this.name = "ApiError";
  }
}

export function friendlyError(error: unknown, fallback: string): string {
  return error instanceof ApiError ? error.message : fallback;
}

function messageFor(code: string, status: number): string {
  if (status === 401) {
    return "Your session has ended or your sign-in details were not accepted. Please sign in again.";
  }

  const messages: Record<string, string> = {
    INVALID_REQUEST: "Please check the details you entered and try again.",
    INVALID_INPUT: "Some required details are missing. Please check the form and try again.",
    CONFLICT: "This has changed or already exists. Reload your saved information.",
    NOT_FOUND: "We couldn't find the saved information. Please try loading it again.",
    NO_PROFILE: "Please create your profile before starting an adventure.",
    BLANK_NAME: "Please enter a display name.",
    INVALID_STORY_ANSWER: "Write a short answer before continuing.",
    STORY_CANNOT_CONTINUE: "This story has changed. Reload it to see your saved chapters.",
    STORY_ALREADY_EXISTS: "You already have this adventure. Return to activities to reopen it.",
    STALE_STORY_CHAPTER: "This chapter has changed. Reload the story before answering.",
    ACTIVITY_NOT_REACHED: "Reach the final activity before saving your work.",
    SAVE_NO_ENTRY: "Add a reflection or photo before saving.",
    SAVE_TOO_MANY_IMAGES: "Choose up to three photos.",
    SAVE_IMAGE_TOO_LARGE: "This photo is too large. Try a smaller version.",
    SAVE_INVALID_IMAGE: "Choose a valid JPEG, PNG, or WebP photo.",
    SAVE_TEXT_TOO_LONG: "Keep your reflection within 5,000 characters.",
    REFLECTION_UNAVAILABLE: "Your saved work is unavailable. Please try again.",
    STORY_NOT_FOUND: "This story isn't available to your account. Return to activities and try again.",
    GENERATION_FAILED: "We couldn't generate your story right now. Please retry.",
    PERSISTENCE_FAILED: "We couldn't confirm that your progress was saved. Reload before trying again.",
    INTERNAL_ERROR: "Something went wrong. Please try again.",
    NOT_HOLDING: "You can only wear an item you have been given.",
    INVALID_SLOT: "An item can be worn on your head or your body.",
    NOT_WEARING: "Nothing is worn there.",
    FORBIDDEN: "This request is not allowed from this page.",
    DELETE_CONFIRMATION_REQUIRED: "Type your username exactly to confirm account deletion.",
    DELETE_PASSWORD_REQUIRED: "Enter your password to delete your account.",
    DELETE_PASSWORD_INCORRECT: "That password isn't correct. Your account hasn't been deleted.",
    INVALID_EMAIL: "Enter a valid email address.",
    GUARDIAN_VERIFICATION_NOT_CONFIGURED: "New student registration is temporarily unavailable. Please contact the Ask Jordan team.",
    EMAIL_UNAVAILABLE: "We couldn't send the guardian email. Please try again later.",
    APPROVAL_PENDING: "Your parent or guardian hasn't confirmed the request yet.",
    APPROVAL_UNAVAILABLE: "This registration request has already been used or is no longer available.",
    INVALID_APPROVAL: "This confirmation link is invalid or has expired.",
    USERNAME_TAKEN: "This username is already taken. Please choose another.",
    INVALID_RECOVERY: "That reset link is invalid or has expired. Request a new one.",
    WEAK_PASSWORD: "Your password must contain 8 to 128 characters.",
    RECOVERY_UNAVAILABLE: "We couldn't send the reset link. Please try again.",
    ACCOUNT_DELETION_UNAVAILABLE: "We couldn't finish deleting your account. Please try again. If your session has ended, sign in again to retry.",
  };

  return messages[code] ?? "We couldn't complete that request. Please try again.";
}

async function post<T>(path: string, body: Record<string, unknown> = {}): Promise<T> {
  let response: Response;

  try {
    response = await fetch(`/api${path}`, {
      method: "POST",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
  } catch {
    throw new ApiError(
      "NETWORK_ERROR",
      0,
      "We couldn't connect. Check your connection, then try again.",
    );
  }

  let result: unknown;

  try {
    result = await response.json();
  } catch {
    if (!response.ok) {
      throw new ApiError("SERVER_UNAVAILABLE", response.status,
        "Ask Jordan is temporarily unavailable. Please try again in a moment.");
    }
    throw new ApiError(
      "INVALID_RESPONSE",
      response.status,
      "We couldn't load that information. Please try again.",
    );
  }

  if (!response.ok) {
    const code = typeof result === "object" && result !== null &&
      "error" in result && typeof result.error === "string"
      ? result.error
      : "SERVER_ERROR";

    throw new ApiError(code, response.status, messageFor(code, response.status));
  }

  if (typeof result !== "object" || result === null || Array.isArray(result)) {
    throw new ApiError(
      "INVALID_RESPONSE",
      response.status,
      "The server sent an incomplete response. Please try loading again.",
    );
  }

  return result as T;
}

// Progressive is the default for NEW stories.
// Set VITE_PROGRESSIVE_STORIES=false to explicitly use the legacy creation flow.
// Existing stories remain readable in their original format.
export const progressiveEnabled = import.meta.env.VITE_PROGRESSIVE_STORIES !== "false";

export const api = {
  deleteAccount(password: string, confirmation: string) {
    return post<{ deleted: boolean }>("/account/delete", { password, confirmation });
  },
  register(username: string, email: string, password: string) {
    return post<{ account: string }>("/auth/register", { username, email, password });
  },

  signIn(username: string, password: string) {
    return post<{ account: string }>("/auth/sign-in", { username, password });
  },

  requestRecovery(email: string, username?: string) {
    return post<{ accepted: boolean }>("/auth/recover", { email, username });
  },
  startChildRegistration(username: string, guardianEmail: string) {
    return post<{ request: string; continuationSecret: string }>(
      "/auth/registration/start", { username, guardianEmail });
  },
  childRegistrationStatus(request: string, continuationSecret: string) {
    return post<{ status: "pending" | "approved" | "claimed" | "declined" }>(
      "/auth/registration/status", { request, continuationSecret });
  },
  finishChildRegistration(request: string, continuationSecret: string) {
    return post<{ account: string; password: string }>(
      "/auth/registration/finish", { request, continuationSecret });
  },
  approveGuardianDemo(token: string) {
    return post<{ approved: boolean }>("/auth/registration/approve-demo", { token });
  },

  resetPassword(token: string, password: string) {
    return post<{ account: string }>("/auth/reset", { token, password });
  },

  currentUser() {
    return post<{ account: string }>("/auth/current");
  },

  signOut() {
    return post<{ ended: string }>("/auth/sign-out");
  },

  getProfile() {
    return post<Profile>("/account/profile");
  },

  createProfile(name: string, about: string) {
    return post<{ profile: string }>("/account/create", { name, about });
  },

  updateProfile(name: string, about: string) {
    return post<{ profile: string }>("/account/update", { name, about });
  },

  getTopics() {
    return post<{ topics: Topic[] }>("/interests/topics");
  },

  getActivities() {
    return post<{ activities: Activity[] }>("/interests/activities");
  },

  getPreferences() {
    return post<{ preferences: Preference[] }>("/interests/preferences");
  },

  getSuggestions() {
    return post<{ suggestions: InterestSuggestion[] }>("/interests/suggestions");
  },

  generateSuggestions() {
    return post<{ suggestions: InterestSuggestion[] }>(
      "/interests/suggestions/generate",
      {},
    );
  },

  dismissSuggestion(suggestion: string) {
    return post<{ suggestion: string }>(
      "/interests/suggestions/dismiss",
      { suggestion },
    );
  },

  setPreference(subject: string, status: string) {
    return post<{ preference: string }>("/interests/preference", { subject, status });
  },

  startStory(activity: string) {
    if (progressiveEnabled) {
      return post<{ story: string; chapter: string }>("/stories/progressive/start", { activity });
    }

    return post<{ story: string; chapter: string }>("/stories/start", { activity });
  },

  getStory(story: string) {
    return post<{ chapters: Chapter[] }>("/stories/get", { story });
  },

  getStories() {
    return post<{ stories: StorySummary[] }>("/stories/list");
  },

  continueStory(story: string, answer: string, expectedChapter?: string) {
    return post<{ chapter: string }>("/stories/continue", { story, answer, expectedChapter });
  },

  getReflection(story: string) {
    return post<WorkResponse>("/stories/reflection/get", { story });
  },

  saveReflection(story: string, text: string, images: string[]) {
    return post<WorkResponse>("/stories/reflection/save", { story, text, images });
  },

  getProgressiveStory(story: string) {
    return post<ProgressiveStoryResponse>("/stories/progressive/get", { story });
  },

  submitProgressiveChoice(
    story: string,
    chapter: string,
    answer: string,
    expectedStage: "first-choice" | "second-choice",
  ) {
    return post<{ story: string; chapter: string; stage: ProgressiveStage }>(
      "/stories/progressive/choice",
      { story, chapter, answer, expectedStage },
    );
  },

  getProgressiveReflection(story: string, chapter: string) {
    return post<{ entry: WorkEntry | null }>(
      "/stories/progressive/reflection/get",
      { story, chapter },
    );
  },

  saveProgressiveReflection(
    story: string,
    chapter: string,
    text: string,
    images: string[],
  ) {
    return post<{
      story: string;
      chapter: string;
      page: string;
      stage: "reflected";
    }>("/stories/progressive/reflection/save", {
      story, chapter, text, images,
    });
  },

  nextProgressiveChapter(story: string, chapter: string) {
    return post<{ story: string; chapter: string; position: number }>(
      "/stories/progressive/next",
      { story, chapter },
    );
  },

  completeProgressiveExploration(story: string, chapter: string) {
    return post<{ story: string; exploration: string; status: "completed"; item: string | null }>(
      "/stories/progressive/complete", { story, chapter },
    );
  },

  avatarWardrobe() {
    return post<{ holdings: string[]; worn: { slot: "HEAD" | "BODY"; item: string }[] }>("/avatar/wardrobe");
  },

  equipAvatarItem(item: string, slot: "HEAD" | "BODY") {
    return post<{ user: string; slot: "HEAD" | "BODY"; item: string }>("/avatar/equip", { item, slot });
  },

  clearAvatarSlot(slot: "HEAD" | "BODY") {
    return post<{ user: string; slot: "HEAD" | "BODY" }>("/avatar/clear", { slot });
  },

  getExplorations() {
    return post<{ explorations: Exploration[] }>("/explorations/history");
  },
};
