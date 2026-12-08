
<script setup lang="ts">
import { computed, onMounted, ref, watch } from "vue";
import StoryReader from "./components/StoryReader.vue";
import MotionReveal from "./components/MotionReveal.vue";
import { freezeLeavingItem, restoreEnteringItem } from "./utils/motion";
import { chapterProgress, explorationPercent } from "./utils/storyProgress";
import { savedStoryLocation, storyUrl } from "./utils/storyLocation";
import AppIcon from "./components/AppIcon.vue";
import AvatarRenderer from "./components/AvatarRenderer.vue";
import ItemThumb from "./components/ItemThumb.vue";
import RewardBadge from "./components/RewardBadge.vue";
import { emptyEquipped, FACE_ITEMS, isMascotId, MASCOT_BASES, MASCOT_OPTIONS, mascotWearsTops, rewardViewBox, type FaceSlot, type MascotId } from "./avatar/faceItems";

import {
  api,
  ApiError,
  friendlyError,
  type Activity,
  type Exploration,
  type InterestSuggestion,
  type Preference,
  type Profile,
  type StorySummary,
} from "./api/client";

type Screen = "auth" | "account-error" | "profile" | "activities" | "story" | "avatar";
type AuthMode = "sign-in" | "register" | "recover" | "reset" | "guardian-approve";
type RegisterStep = "email" | "username" | "pending" | "credentials";
type ProfileTab = "background" | "exploration" | "interests";

const screen = ref<Screen>("auth");
type Place = { screen: "profile" | "activities" | "story" | "avatar"; profileTab: ProfileTab };
const trail = ref<Place[]>([]);

const account = ref<string | null>(null);
const profile = ref<Profile | null>(null);

const username = ref("");
const email = ref("");
const password = ref("");
const confirmPassword = ref("");
const resetToken = ref("");
const authMode = ref<AuthMode>("sign-in");
const registerStep = ref<RegisterStep>("email");
const registrationRequest = ref("");
const continuationSecret = ref("");
const generatedStudentPassword = ref("");
const guardianApprovalToken = ref("");
const showDeleteAccount = ref(false);
const deletePassword = ref("");
const deleteConfirmation = ref("");
const deleteError = ref("");
const authForm = ref<HTMLFormElement | null>(null);
const authFormHeight = ref<number>();

// Measure the active form so adding confirmation or errors never snaps the card.
watch(authForm, (form, _previous, onCleanup) => {
  if (!form) return;
  const measure = () => { authFormHeight.value = form.offsetHeight; };
  const observer = new ResizeObserver(measure);
  observer.observe(form);
  measure();
  onCleanup(() => observer.disconnect());
}, { flush: "post" });

const profileName = ref("");
const profileAbout = ref("");
const activeProfileTab = ref<ProfileTab>("background");
const profileTabs: ProfileTab[] = ["background", "exploration", "interests"];

function handleProfileTabKeydown(event: KeyboardEvent) {
  const directions = ["ArrowLeft", "ArrowUp", "ArrowRight", "ArrowDown"];
  if (!directions.includes(event.key)) return;

  const enabledTabs = profileTabs.filter((tab) => tab === "background" || Boolean(profile.value));
  const currentIndex = enabledTabs.indexOf(activeProfileTab.value);
  const movingForward = event.key === "ArrowRight" || event.key === "ArrowDown";
  const nextIndex = (currentIndex + (movingForward ? 1 : enabledTabs.length - 1)) % enabledTabs.length;
  const nextTab = enabledTabs[nextIndex];
  if (!nextTab) return;

  event.preventDefault();
  activeProfileTab.value = nextTab;
  document.getElementById(`profile-tab-${nextTab}`)?.focus();
}

const activities = ref<Activity[]>([]);
const preferences = ref<Preference[]>([]);
const explorations = ref<Exploration[]>([]);
const suggestions = ref<InterestSuggestion[]>([]);
const refreshingSuggestions = ref(false);

const search = ref("");
const loading = ref(false);
const openingActivity = ref<string | null>(null);
const initializing = ref(true);
const readerBusy = ref(false);
const navigationBusy = computed(() => loading.value || initializing.value || readerBusy.value);
const error = ref("");
const message = ref("");

const equippedFace = ref(emptyEquipped());
const bareEquipped = emptyEquipped();
const selectedMascot = ref<MascotId>("human");
const draftMascot = ref<MascotId>("human");
const draftEquipped = ref(emptyEquipped());
const avatarHasChanges = computed(() => draftMascot.value !== selectedMascot.value ||
  (Object.keys(draftEquipped.value) as FaceSlot[]).some(slot => draftEquipped.value[slot] !== equippedFace.value[slot]));
const avatarPulse = ref(false);
const avatarReady = ref(false);
let knownUnlocked = new Set<string>();

const selectedStory = ref<string | null>(null);
const selectedActivityName = ref("");

// This map is reconstructed from MongoDB-backed API data.
const startedStories = ref<Record<string, string>>({});
const interestProgress = ref<Record<string, { percent: number; description: string }>>({});
let progressRevision = 0;

const filteredActivities = computed(() =>
  activities.value.filter((activity) =>
    `${activity.name} ${activity.description}`
      .toLowerCase()
      .includes(search.value.toLowerCase()),
  ),
);

const savedSubjects = computed(
  () =>
    new Set(
      preferences.value
        .filter((preference) =>
          preference.status === "interested",
        )
        .map((preference) => preference.subject),
    ),
);

const interestedActivities = computed(() =>
  activities.value.filter((activity) => savedSubjects.value.has(activity.activity)),
);

const exploredActivities = computed(() => {
  const activityByStory = new Map(
    startedStories.value
      ? Object.entries(startedStories.value).map(([activity, story]) => [story, activity] as const)
      : [],
  );

  const statusByActivity = new Map<string, "started" | "completed">();
  for (const exploration of explorations.value) {
    const activity = activityByStory.get(exploration.story);
    if (!activity) continue;

    const previous = statusByActivity.get(activity);
    if (exploration.status === "completed" || !previous) {
      statusByActivity.set(activity, exploration.status === "completed" ? "completed" : "started");
    }
  }

  const explored = activities.value
    .filter((activity) => statusByActivity.has(activity.activity))
    .map((activity) => ({
      ...activity,
      status: statusByActivity.get(activity.activity)!,
    }));

  return explored.map((activity) => ({
    ...activity,
    status: activity.status as "saved" | "started" | "completed",
  }));
});

const mapActivities = computed(() => {
  const byId = new Map<string, (typeof exploredActivities.value)[number]>();
  for (const activity of interestedActivities.value) {
    byId.set(activity.activity, { ...activity, status: "saved" });
  }
  for (const activity of exploredActivities.value) byId.set(activity.activity, activity);
  return [...byId.values()].map((activity, index, items) => {
    const angle = (index / items.length) * Math.PI * 2 - Math.PI / 2;
    const radius = 39;
    return {
      ...activity,
      x: 50 + Math.cos(angle) * radius,
      y: 50 + Math.sin(angle) * radius,
    };
  });
});

const mapFocusId = ref<string | null>(null);
const mapFocus = computed(() =>
  mapActivities.value.find((activity) => activity.activity === mapFocusId.value) ?? mapActivities.value[0] ?? null,
);
const mapDetail = computed(() => {
  const activity = mapFocus.value;
  if (!activity) return "";
  const reward = FACE_ITEMS[activity.name]?.name;
  const state = activity.status === "completed"
    ? "Completed."
    : activity.status === "started"
      ? "In progress."
      : "Saved.";
  if (!reward) return state;
  return activity.status === "completed"
    ? `${state} ${reward} unlocked.`
    : `${state} Complete to unlock ${reward}.`;
});

const mapProgress = computed(() => {
  const activity = mapFocus.value;
  if (!activity) return null;
  if (activity.status === "completed") return { percent: 100, description: "Completed" };
  if (activity.status === "saved") return { percent: 0, description: "Not started" };
  return interestProgress.value[activity.activity] ?? null;
});

const suggestedActivities = computed(() =>
  suggestions.value.flatMap((suggestion) => {
    const activity = activities.value.find(
      (item) => item.activity === suggestion.activity,
    );
    if (!activity || startedStories.value[activity.activity]) return [];
    return [{ ...activity, suggestion: suggestion.suggestion }];
  }),
);

function isRewardUnlocked(name: string) {
  return exploredActivities.value.some((activity) => activity.name === name && activity.status === "completed");
}

function activityEmoji(name: string): string {
  if (name.includes("Photo")) return "📷";
  if (name.includes("Film")) return "🎬";
  if (name.includes("Writing")) return "✍️";
  if (name.includes("Music")) return "🎵";
  if (name.includes("Robot")) return "🤖";
  if (name.includes("Game")) return "🎮";
  if (name.includes("Sports")) return "⚽";
  return "✨";
}

async function run(action: () => Promise<void>) {
  if (loading.value) return;

  loading.value = true;
  error.value = "";
  message.value = "";

  try {
    await action();
  } catch (err) {
    error.value = friendlyError(err, "Something went wrong. Please try again.");
    if (err instanceof ApiError && err.status === 401) {
      account.value = null;
      profile.value = null;
      screen.value = "auth";
    }
  } finally {
    loading.value = false;
  }
}

async function loadCatalog() {
  const [
    activitiesResponse,
    preferencesResponse,
    storiesResponse,
    explorationsResponse,
    suggestionsResponse,
  ] = await Promise.all([
    api.getActivities(),
    api.getPreferences(),
    api.getStories(),
    api.getExplorations(),
    api.getSuggestions(),
  ]);

  activities.value = activitiesResponse.activities;
  preferences.value = preferencesResponse.preferences;
  explorations.value = explorationsResponse.explorations;
  suggestions.value = suggestionsResponse.suggestions;

  startedStories.value = Object.fromEntries(
    storiesResponse.stories.map((story) => [
      story.activity,
      story.story,
    ]),
  );
  void loadInterestProgress(storiesResponse.stories);
  syncAvatarUnlocks();
  return storiesResponse.stories;
}

function rememberStory(storyId: string | null) {
  window.history.replaceState(window.history.state, "", storyUrl(new URL(window.location.href), storyId));
}

async function loadInterestProgress(stories: StorySummary[]) {
  const revision = ++progressRevision;
  const user = account.value;
  const results = await Promise.allSettled(stories
    .map(async story => {
      if (story.format === "progressive") {
        const data = await api.getProgressiveStory(story.story);
        const latest = data.chapters.at(-1);
        const progress = chapterProgress(latest?.stage);
        return [story.activity, { percent: explorationPercent(data.chapters), description: `Chapter ${latest?.position ?? 1}: ${progress.label}` }] as const;
      }
      const { chapters } = await api.getStory(story.story);
      return [story.activity, { percent: Math.min(100, Math.round(chapters.length / 3 * 100)), description: `${chapters.length} of 3 chapters` }] as const;
    }));
  if (revision !== progressRevision || account.value !== user) return;
  interestProgress.value = Object.fromEntries(results.flatMap(result => result.status === "fulfilled" ? [result.value] : []));
}

async function loadProfileAndNavigate() {
  try {
    const result = await api.getProfile();

    profile.value = result;
    profileName.value = result.name;
    profileAbout.value = result.about;

    const stories = await loadCatalog();
    const saved = savedStoryLocation(new URL(window.location.href), stories, activities.value);
    selectedStory.value = saved?.storyId ?? null;
    selectedActivityName.value = saved?.activityName ?? "";
    rememberStory(selectedStory.value);
    screen.value = saved ? "story" : "activities";
  } catch (err) {
    if (
      err instanceof ApiError &&
      (err.code === "NOT_FOUND" || err.code === "NO_PROFILE")
    ) {
      profile.value = null;
      profileName.value = "";
      profileAbout.value = "";
      screen.value = "profile";
      return;
    }

    throw err;
  }
}

async function saveProfile() {
  await run(async () => {
    const name = profileName.value.trim();
    const about = profileAbout.value.trim();

    if (!name) {
      throw new ApiError("BLANK_NAME", 400, "Please enter a display name.");
    }

    const editing = Boolean(profile.value);
    const result = editing
      ? await api.updateProfile(name, about)
      : await api.createProfile(name, about);
    // Remember the successful mutation even if the next catalog read fails.
    profile.value = { profile: result.profile, name, about };
    profileName.value = name;
    profileAbout.value = about;
    const place = editing ? trail.value.at(-1) ?? { screen: "activities" as const, profileTab: activeProfileTab.value } : null;
    if (!place || place.screen === "activities") await loadCatalog();
    if (place) {
      trail.value.pop();
      activeProfileTab.value = place.profileTab;
      screen.value = place.screen;
    } else {
      screen.value = "activities";
    }
    message.value = "Profile saved.";
  });
}

function emailProblem(value: string): string | null {
  const address = value.trim();
  if (!address) return "Enter an email address.";
  if (address.length > 254 || !/^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$/.test(address)) {
    return "Enter a valid email address.";
  }
  return null;
}

function passwordProblems(confirm: boolean): string[] {
  const problems: string[] = [];
  if (!password.value.length) {
    problems.push("Enter a password.");
  } else if (password.value.length < 8) {
    problems.push("Your password is too short. Use at least 8 characters.");
  } else if (password.value.length > 128) {
    problems.push("Your password is too long. Use no more than 128 characters.");
  } else if (confirm && !confirmPassword.value) {
    problems.push("Confirm your password.");
  } else if (confirm && password.value !== confirmPassword.value) {
    problems.push("Your passwords don't match. Enter the same password in both fields.");
  }
  return problems;
}

async function startChildRegistration() {
  await run(async () => {
    const usernameIssues = usernameProblems();
    const emailIssue = emailProblem(email.value);
    if (emailIssue || usernameIssues.length) {
      throw new ApiError("INVALID_REQUEST", 400, [emailIssue, ...usernameIssues].filter(Boolean).join(" "));
    }
    const created = await api.startChildRegistration(username.value.trim(), email.value.trim());
    registrationRequest.value = created.request;
    continuationSecret.value = created.continuationSecret;
    registerStep.value = "pending";
    message.value = "We sent your parent or guardian a registration request.";
  });
}

async function checkChildApproval() {
  await run(async () => {
    const status = await api.childRegistrationStatus(registrationRequest.value, continuationSecret.value);
    if (status.status !== "approved") {
      message.value = status.status === "pending" ? "Still waiting for guardian approval." : "This request is no longer available.";
      return;
    }
    const completed = await api.finishChildRegistration(registrationRequest.value, continuationSecret.value);
    username.value = completed.account;
    generatedStudentPassword.value = completed.password;
    registerStep.value = "credentials";
    message.value = "Your account is ready. Save these sign-in details before continuing.";
  });
}

async function approveGuardianDemo() {
  await run(async () => {
    await api.approveGuardianDemo(guardianApprovalToken.value);
    message.value = "Development email confirmation recorded. Return to the child's registration page.";
    guardianApprovalToken.value = "";
    const url = new URL(window.location.href);
    url.searchParams.delete("guardianApproval");
    window.history.replaceState(window.history.state, "", `${url.pathname}${url.search}${url.hash}`);
  });
}

async function copyStudentLogin() {
  try { await navigator.clipboard.writeText(`${username.value} / ${generatedStudentPassword.value}`); }
  catch { message.value = "Please write down your username and password."; }
}

function switchAuthMode(mode: AuthMode) {
  if (loading.value || authMode.value === mode) return;
  authMode.value = mode;
  if (mode === "register") registerStep.value = "email";
  password.value = "";
  confirmPassword.value = "";
  error.value = "";
  message.value = "";
}

function clearResetLink() {
  resetToken.value = "";
  const url = new URL(window.location.href);
  if (!url.searchParams.has("reset")) return;
  url.searchParams.delete("reset");
  window.history.replaceState(window.history.state, "", `${url.pathname}${url.search}${url.hash}`);
}

function leaveReset() {
  clearResetLink();
  switchAuthMode("sign-in");
}

async function enterAccount(nextAccount: string) {
  account.value = nextAccount;
  profile.value = null;
  profileName.value = "";
  profileAbout.value = "";
  activeProfileTab.value = "background";
  trail.value = [];
  password.value = "";
  confirmPassword.value = "";
  authMode.value = "sign-in";
  clearResetLink();
  selectedStory.value = null;
  selectedActivityName.value = "";
  preferences.value = [];
  suggestions.value = [];
  startedStories.value = {};
  explorations.value = [];
  interestProgress.value = {};
  equippedFace.value = emptyEquipped();
  selectedMascot.value = "human";
  draftMascot.value = "human";
  draftEquipped.value = emptyEquipped();
  avatarPulse.value = false;
  avatarReady.value = false;
  knownUnlocked = new Set();
  showDeleteAccount.value = false;
  deletePassword.value = "";
  deleteConfirmation.value = "";
  deleteError.value = "";
  search.value = "";
  progressRevision++;
  try {
    await loadProfileAndNavigate();
  } catch (err) {
    screen.value = "account-error";
    throw err;
  }
}

function usernameProblems(): string[] {
  const name = username.value.trim();
  if (!name) return ["Enter a username."];
  if (name.length < 3) return ["Your username is too short. Use at least 3 characters."];
  if (name.length > 32) return ["Your username is too long. Use no more than 32 characters."];
  if (!/^[A-Za-z0-9_-]+$/.test(name)) {
    return ["Your username contains unsupported characters. Use only letters, numbers, underscores, or hyphens."];
  }
  return [];
}

async function authenticate(mode: "sign-in" | "register") {
  await run(async () => {
    const problems = [...usernameProblems()];
    if (mode === "register") {
      const address = emailProblem(email.value);
      if (address) problems.push(address);
      problems.push(...passwordProblems(true));
    }
    if (problems.length) throw new ApiError("INVALID_REQUEST", 400, problems.join(" "));

    const result = mode === "register"
      ? await api.register(username.value.trim(), email.value.trim(), password.value)
      : await api.signIn(username.value.trim(), password.value);
    await enterAccount(result.account);
  });
}

async function sendRecovery() {
  await run(async () => {
    const problem = emailProblem(email.value);
    if (problem) throw new ApiError("INVALID_REQUEST", 400, problem);
    await api.requestRecovery(email.value.trim(), username.value.trim() || undefined);
    message.value = "If an account uses that email, we sent a reset link. It expires in 5 minutes.";
  });
}

async function submitReset() {
  await run(async () => {
    const problems = passwordProblems(true);
    if (problems.length) throw new ApiError("INVALID_REQUEST", 400, problems.join(" "));
    const result = await api.resetPassword(resetToken.value, password.value);
    await enterAccount(result.account);
  });
}

async function signOut() {
  await run(async () => {
    await api.signOut();
    clearAccountState();
  });
}

function clearAccountState() {
    rememberStory(null);
    account.value = null;
    profile.value = null;

    username.value = "";
    email.value = "";
    password.value = "";
    confirmPassword.value = "";
    clearResetLink();
    authMode.value = "sign-in";
    profileName.value = "";
    profileAbout.value = "";

    activities.value = [];
    preferences.value = [];
    suggestions.value = [];
    startedStories.value = {};
    explorations.value = [];
    interestProgress.value = {};
    progressRevision++;

    equippedFace.value = emptyEquipped();
    selectedMascot.value = "human";
    draftMascot.value = "human";
    draftEquipped.value = emptyEquipped();
    avatarPulse.value = false;
    avatarReady.value = false;
    knownUnlocked = new Set();
    selectedStory.value = null;
    selectedActivityName.value = "";
    search.value = "";

    screen.value = "auth";
    trail.value = [];
    showDeleteAccount.value = false;
    deletePassword.value = "";
    deleteConfirmation.value = "";
    deleteError.value = "";
}

function toggleDeleteAccount() {
  if (loading.value) return;
  showDeleteAccount.value = !showDeleteAccount.value;
  deletePassword.value = "";
  deleteConfirmation.value = "";
  deleteError.value = "";
}

async function deleteAccount() {
  if (navigationBusy.value || !showDeleteAccount.value) return;
  loading.value = true;
  deleteError.value = "";
  try {
    await api.deleteAccount(deletePassword.value, deleteConfirmation.value);
    clearAccountState();
    error.value = "";
    message.value = "Your account has been deleted.";
  } catch (err) {
    if (err instanceof ApiError && err.status === 401) {
      clearAccountState();
      error.value = "Your session has ended. Please sign in again to manage your account.";
    } else {
      deleteError.value = friendlyError(err, "We couldn't finish deleting your account. Please try again.");
    }
  } finally {
    loading.value = false;
  }
}

async function saveInterest(activity: Activity) {
  await run(async () => {
    const removing = savedSubjects.value.has(activity.activity);
    await api.setPreference(
      activity.activity,
      removing ? "notInterested" : "interested",
    );

    const result = await api.getPreferences();
    preferences.value = result.preferences;

    message.value = removing ? "Interest removed." : "Interest saved.";
  });
}

async function generateSuggestions() {
  if (loading.value) return;
  refreshingSuggestions.value = true;
  try {
    await run(async () => {
      const result = await api.generateSuggestions();
      suggestions.value = result.suggestions;
      message.value = result.suggestions.length ? "Suggestions updated." : "No matching suggestions.";
    });
  } finally {
    refreshingSuggestions.value = false;
  }
}

async function dismissSuggestion(suggestion: InterestSuggestion) {
  await run(async () => {
    await api.dismissSuggestion(suggestion.suggestion);
    suggestions.value = suggestions.value.filter(
      (item) => item.suggestion !== suggestion.suggestion,
    );
    message.value = "Suggestion dismissed. We won't suggest it again.";
  });
}

async function openStory(activity: Activity) {
  if (loading.value) return;
  openingActivity.value = activity.activity;
  try {
    await run(async () => {
      selectedActivityName.value = activity.name;

      const existing =
        startedStories.value[activity.activity];

      if (existing) {
        selectedStory.value = existing;
        rememberStory(existing);
        rememberHere();
        screen.value = "story";
        return;
      }

      const result = await api.startStory(
        activity.activity,
      );

      startedStories.value = {
        ...startedStories.value,
        [activity.activity]: result.story,
      };

      selectedStory.value = result.story;
      rememberStory(result.story);
      rememberHere();
      screen.value = "story";
    });
  } finally {
    openingActivity.value = null;
  }
}

function currentPlace(): Place {
  const here = screen.value;
  return {
    screen: here === "profile" || here === "story" || here === "avatar" ? here : "activities",
    profileTab: activeProfileTab.value,
  };
}

function rememberHere() {
  trail.value.push(currentPlace());
}

function leaveTo(place: Place) {
  activeProfileTab.value = place.profileTab;
  screen.value = place.screen;
}

async function goBack() {
  if (navigationBusy.value) return;
  const place = trail.value.pop() ?? { screen: "activities" as const, profileTab: "background" as const };
  const leavingStory = screen.value === "story";
  if (leavingStory) {
    rememberStory(null);
    selectedStory.value = null;
    selectedActivityName.value = "";
  }
  error.value = "";
  message.value = "";
  leaveTo(place);
  if (leavingStory) {
    await run(async () => {
      await loadCatalog();
    });
  }
}

async function backToActivities() {
  rememberStory(null);
  selectedStory.value = null;
  selectedActivityName.value = "";
  error.value = "";
  message.value = "";

  screen.value = "activities";

  await run(async () => {
    // Refresh the source of truth when returning
    // from the story reader.
    await loadCatalog();
  });
}

async function goHome() {
  if (navigationBusy.value) return;
  if (screen.value === "account-error") {
    returnToMainPage();
    return;
  }
  trail.value = [];
  if (account.value && profile.value) {
    await backToActivities();
  } else {
    error.value = "";
    message.value = "";
    screen.value = account.value ? "profile" : "auth";
  }
}

const unlockedFaceItems = computed(() =>
  exploredActivities.value.flatMap((activity) => {
    if (activity.status !== "completed") return [];
    const item = FACE_ITEMS[activity.name];
    return item ? [{ ...item, sectionId: activity.activity, activityName: activity.name }] : [];
  }),
);

function describeAvatar(mascot: MascotId, equipped: Record<FaceSlot, string | null>) {
  const companion = MASCOT_BASES[mascot].name;
  const worn = (Object.entries(equipped) as [FaceSlot, string | null][])
    .flatMap(([slot, name]) => name && (slot !== "shirt" || mascotWearsTops(mascot)) ? [`${FACE_ITEMS[name]?.name ?? name} on the ${slot}`] : []);
  if (worn.length) return `${companion}, with ${worn.join(", ")}`;
  return mascotWearsTops(mascot) ? `${companion}, wearing the plain shirt` : companion;
}
const avatarLabel = computed(() => describeAvatar(selectedMascot.value, equippedFace.value));
const draftAvatarLabel = computed(() => describeAvatar(draftMascot.value, draftEquipped.value));

function faceStorageKey() {
  return account.value ? `ask-jordan-face:${account.value}` : "";
}

function loadFaceState() {
  const equipped = emptyEquipped();
  let mascot: MascotId = "human";
  const key = faceStorageKey();
  const stored = key ? window.localStorage.getItem(key) : null;
  if (!stored) return { equipped, mascot };
  try {
    const parsed = JSON.parse(stored) as {
      selectedMascotId?: string;
      equipped?: Partial<Record<FaceSlot, string | null>>;
    } & Partial<Record<FaceSlot, string | null>>;
    if (typeof parsed.selectedMascotId === "string" && isMascotId(parsed.selectedMascotId)) {
      mascot = parsed.selectedMascotId;
    }
    const slots = parsed.equipped ?? parsed;
    for (const slot of Object.keys(equipped) as FaceSlot[]) {
      const name = slots[slot];
      if (typeof name === "string" && FACE_ITEMS[name]?.slot === slot && isRewardUnlocked(name)) equipped[slot] = name;
    }
  } catch {
    return { equipped: emptyEquipped(), mascot: "human" as MascotId };
  }
  return { equipped, mascot };
}

function saveEquipped() {
  const key = faceStorageKey();
  if (!key) return;
  window.localStorage.setItem(key, JSON.stringify({
    selectedMascotId: selectedMascot.value,
    equipped: equippedFace.value,
  }));
}

function pulseAvatar() {
  avatarPulse.value = false;
  requestAnimationFrame(() => {
    avatarPulse.value = true;
    window.setTimeout(() => { avatarPulse.value = false; }, 1600);
  });
}

function syncAvatarUnlocks() {
  if (!account.value) return;
  const items = unlockedFaceItems.value;
  const next = new Set(items.map((item) => item.sectionId));
  if (!avatarReady.value) {
    avatarReady.value = true;
    const stored = loadFaceState();
    equippedFace.value = stored.equipped;
    selectedMascot.value = stored.mascot;
    for (const item of items) {
      if (!equippedFace.value[item.slot]) equippedFace.value[item.slot] = item.activityName;
    }
    knownUnlocked = next;
    saveEquipped();
    return;
  }
  let changed = false;
  for (const item of items) {
    if (!knownUnlocked.has(item.sectionId)) {
      equippedFace.value = { ...equippedFace.value, [item.slot]: item.activityName };
      changed = true;
    }
  }
  knownUnlocked = next;
  if (changed) {
    saveEquipped();
    pulseAvatar();
  }
}

const wardrobeSections: { slot: FaceSlot; title: string; empty: string }[] = [
  { slot: "shirt", title: "Tops", empty: "No tops unlocked." },
  { slot: "eyewear", title: "Glasses", empty: "No glasses unlocked." },
  { slot: "hat", title: "Hats", empty: "No hats unlocked." },
  { slot: "prop", title: "Accessories", empty: "No accessories unlocked." },
];

function itemsInSlot(slot: FaceSlot) {
  const seen = new Set<string>();
  const rows: { id: string; name: string; slot: FaceSlot; sectionId: string; activityName: string; svg: string; locked: boolean }[] = [];
  for (const [activityName, item] of Object.entries(FACE_ITEMS)) {
    if (item.slot !== slot || seen.has(item.id)) continue;
    seen.add(item.id);
    rows.push({
      id: item.id,
      name: item.name,
      slot: item.slot,
      sectionId: activityName,
      activityName,
      svg: item.svg,
      locked: !canWear(activityName),
    });
  }
  return rows;
}

function isWorn(activityName: string) {
  const item = FACE_ITEMS[activityName];
  if (!item) return false;
  const worn = draftEquipped.value[item.slot];
  return worn === activityName || (!!worn && FACE_ITEMS[worn]?.id === item.id);
}

function canWear(activityName: string) {
  const item = FACE_ITEMS[activityName];
  if (!item) return false;
  if (item.slot === "shirt" && !mascotWearsTops(draftMascot.value)) return false;
  return isRewardUnlocked(activityName);
}

const visibleWardrobeSections = computed(() =>
  wardrobeSections.filter((section) => section.slot !== "shirt" || mascotWearsTops(draftMascot.value)),
);

function selectMascot(id: MascotId) {
  draftMascot.value = id;
  message.value = "";
}

function toggleFaceItem(activityName: string) {
  const item = FACE_ITEMS[activityName];
  if (!item || !canWear(activityName)) return;
  draftEquipped.value = {
    ...draftEquipped.value,
    [item.slot]: isWorn(activityName) ? null : activityName,
  };
  message.value = "";
}

function saveAvatar() {
  if (!account.value || navigationBusy.value) return;
  const key = faceStorageKey();
  try {
    window.localStorage.setItem(key, JSON.stringify({
      selectedMascotId: draftMascot.value,
      equipped: draftEquipped.value,
    }));
    selectedMascot.value = draftMascot.value;
    equippedFace.value = { ...draftEquipped.value };
    error.value = "";
    message.value = "Avatar saved.";
  } catch {
    error.value = "Your avatar couldn't be saved. Please try again.";
  }
}

function openAvatar() {
  if (navigationBusy.value || !account.value || screen.value === "avatar") return;
  rememberHere();
  draftMascot.value = selectedMascot.value;
  draftEquipped.value = { ...equippedFace.value };
  error.value = "";
  message.value = "";
  screen.value = "avatar";
}

async function editProfile() {
  if (navigationBusy.value || !profile.value || screen.value === "profile") return;
  rememberHere();
  activeProfileTab.value = "background";
  profileName.value = profile.value.name;
  profileAbout.value = profile.value.about;
  error.value = "";
  message.value = "";
  screen.value = "profile";
  await run(async () => {
    const [storiesResponse, explorationsResponse] = await Promise.all([
      api.getStories(),
      api.getExplorations(),
    ]);

    startedStories.value = Object.fromEntries(
      storiesResponse.stories.map((story) => [story.activity, story.story]),
    );
    explorations.value = explorationsResponse.explorations;
    void loadInterestProgress(storiesResponse.stories);
  });
}

function cancelProfile() {
  if (navigationBusy.value || !profile.value) return;
  profileName.value = profile.value.name;
  profileAbout.value = profile.value.about;
  error.value = "";
  leaveTo(trail.value.pop() ?? { screen: "activities", profileTab: "background" });
}

async function restoreAccount() {
  initializing.value = true;
  error.value = "";
  try {
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        const result = await api.currentUser();
        account.value = result.account;
        await loadProfileAndNavigate();
        break;
      } catch (err) {
        const temporary = err instanceof ApiError &&
          (err.status >= 500 || err.status === 0 || err.code === "INVALID_RESPONSE");
        if (!temporary || attempt === 1) throw err;
        // Read-only recovery tolerates a brief local server restart.
        await new Promise(resolve => setTimeout(resolve, 400));
      }
    }
  } catch (err) {
    if (err instanceof ApiError && (err.status === 401 || err.code === "INVALID_INPUT")) {
      account.value = null;
      profile.value = null;
      screen.value = "auth";
    } else {
      screen.value = "account-error";
      error.value = friendlyError(err, "We couldn't load your account. Please try again.");
    }
  } finally {
    initializing.value = false;
  }
}

function returnToMainPage() {
  if (navigationBusy.value) return;
  clearAccountState();
  error.value = "";
  message.value = "";
}

onMounted(() => {
  const guardianToken = new URLSearchParams(window.location.search).get("guardianApproval");
  if (guardianToken) {
    guardianApprovalToken.value = guardianToken;
    authMode.value = "guardian-approve";
    screen.value = "auth";
    initializing.value = false;
    return;
  }
  const reset = new URLSearchParams(window.location.search).get("reset");
  if (reset) {
    resetToken.value = reset;
    authMode.value = "reset";
    screen.value = "auth";
    initializing.value = false;
    return;
  }
  void restoreAccount();
});
</script>

<template>
  <div class="app-shell">
    <a class="skip-link" href="#main-content">Skip to content</a>
    <header class="site-header">
      <a class="brand" href="/" :aria-disabled="navigationBusy" @click.prevent="goHome">
        <span class="brand-icon"><AppIcon name="sparkles" :size="27" /></span>
        Ask Jordan
      </a>

      <div v-if="account" class="account-menu">
        <span>
          {{ profile?.name || account }}
        </span>
        <button
          class="nav-avatar"
          type="button"
          aria-label="Your avatar"
          :disabled="navigationBusy"
          @click="openAvatar"
        >
          <AvatarRenderer :mascot-id="selectedMascot" :equipped-items="equippedFace" :size="36" :label="avatarLabel" />
        </button>

        <button v-if="profile && screen !== 'profile'" class="button button-light" :disabled="navigationBusy" @click="editProfile">Profile</button>
        <button
          class="sign-out-icon"
          aria-label="Sign out"
          title="Sign out"
          :disabled="navigationBusy"
          @click="signOut"
        >
          <AppIcon name="sign-out" :size="23" />
        </button>
      </div>
    </header>

    <main id="main-content" class="main-content" tabindex="-1">
      <MotionReveal :show="Boolean(error) && screen !== 'auth' && screen !== 'account-error'">
      <div
        class="notification error"
        role="alert"
      >
        {{ error }}
      </div>
      </MotionReveal>

      <MotionReveal :show="Boolean(message) && screen !== 'auth'">
      <div
        class="notification success"
        role="status"
      >
        {{ message }}
      </div>
      </MotionReveal>

      <Transition name="app-screen" mode="out-in" @before-enter="element => element.removeAttribute('inert')" @before-leave="element => element.setAttribute('inert', '')">
      <section
        v-if="initializing"
        key="loading"
        class="initial-loading"
      >
        <p role="status">Loading…</p>
      </section>

      <section v-else-if="screen === 'account-error'" key="account-error" class="initial-loading">
        <h1>Couldn’t load your account</h1>
        <p>Check your connection and try again.</p>
        <div class="recovery-actions">
          <button class="button button-primary" :disabled="navigationBusy" @click="restoreAccount">Try again</button>
          <a class="button button-light" href="/" @click.prevent="returnToMainPage">Back to main page</a>
        </div>
      </section>

      <!-- LOGIN / CHILD REGISTRATION -->
      <section v-else-if="screen === 'auth'" key="auth" class="welcome">
        <div class="welcome-copy"><h1>Explore <span>your interests.</span></h1></div>
        <div class="auth-card">
          <div v-if="authMode === 'sign-in' || authMode === 'register'" class="auth-modes" :class="{ 'is-register': authMode === 'register' }" role="group" aria-label="Account access">
            <button class="auth-mode" type="button" :aria-pressed="authMode === 'sign-in'" :disabled="loading" @click="switchAuthMode('sign-in')">Sign in</button>
            <button class="auth-mode" type="button" :aria-pressed="authMode === 'register'" :disabled="loading" @click="switchAuthMode('register')">Create account</button>
          </div>
          <form v-if="authMode === 'sign-in'" class="auth-form" @submit.prevent="authenticate('sign-in')">
            <h2>Welcome back!</h2>
            <label for="signin-username">Student username</label>
            <input id="signin-username" v-model="username" autocomplete="username" required />
            <label for="signin-password">Password</label>
            <input id="signin-password" v-model="password" type="password" autocomplete="current-password" required />
            <button class="button button-primary" type="submit" :disabled="loading">Sign in</button>
            <button class="auth-link" type="button" @click="switchAuthMode('recover')">Forgot password?</button>
          </form>
          <div v-else-if="authMode === 'register'" class="auth-form">
            <template v-if="registerStep === 'email'">
              <h2>Let's get started</h2>
              <p>First, enter your parent or guardian's email address.</p>
              <label for="parent-email">Parent or guardian email</label>
              <input id="parent-email" v-model="email" type="email" autocomplete="email" required />
              <button class="button button-primary" type="button" :disabled="loading" @click="() => { const problem = emailProblem(email); if (problem) { error = problem; } else { error = ''; registerStep = 'username'; } }">Next</button>
            </template>
            <template v-else-if="registerStep === 'username'">
              <h2>Choose your student username</h2>
              <p>This is what you'll use to sign in.</p>
              <label for="student-username">Username</label>
              <input id="student-username" v-model="username" autocomplete="username" required />
              <button class="button button-primary" type="button" :disabled="loading" @click="startChildRegistration">Send approval request</button>
              <button class="auth-link" type="button" @click="registerStep = 'email'">Back</button>
            </template>
            <template v-else-if="registerStep === 'pending'">
              <h2>Waiting for your parent</h2>
              <p>Ask your parent or guardian to check their inbox and review the request.</p>
              <button class="button button-primary" type="button" :disabled="loading" @click="checkChildApproval">I've got approval — check again</button>
            </template>
            <template v-else>
              <h2>Your student login</h2>
              <p>Save these details. Your password is shown only now.</p>
              <label>Username</label><p><strong>{{ username }}</strong></p>
              <label>Suggested password</label><p><strong>{{ generatedStudentPassword }}</strong></p>
              <button class="button button-light" type="button" @click="copyStudentLogin">Copy login details</button>
              <button class="button button-primary" type="button" @click="enterAccount(username)">I've saved it — continue</button>
            </template>
          </div>
          <form v-else-if="authMode === 'recover'" class="auth-form" @submit.prevent="sendRecovery">
            <h2>Reset student password</h2>
            <label for="recover-user">Student username</label><input id="recover-user" v-model="username" autocomplete="username" required />
            <label for="recover-email">Parent email</label><input id="recover-email" v-model="email" type="email" autocomplete="email" required />
            <button class="button button-primary" type="submit" :disabled="loading">Send reset link</button>
            <button class="auth-link" type="button" @click="switchAuthMode('sign-in')">Back to sign in</button>
          </form>
          <form v-else-if="authMode === 'reset'" class="auth-form" @submit.prevent="submitReset">
            <h2>New password</h2>
            <label for="reset-password">New password</label><input id="reset-password" v-model="password" type="password" autocomplete="new-password" required />
            <label for="reset-confirm">Confirm password</label><input id="reset-confirm" v-model="confirmPassword" type="password" autocomplete="new-password" required />
            <button class="button button-primary" type="submit" :disabled="loading">Save new password</button>
            <button class="auth-link" type="button" @click="leaveReset">Back to sign in</button>
          </form>
          <div v-else class="auth-form">
            <h2>Guardian confirmation — development demo</h2>
            <p>This email-confirmation demo is NOT verifiable parental consent and is disabled in production.</p>
            <button class="button button-primary" type="button" :disabled="loading || !guardianApprovalToken" @click="approveGuardianDemo">Confirm for local demo</button>
          </div>
          <MotionReveal :show="Boolean(error)"><div class="notification error" role="alert">{{ error }}</div></MotionReveal>
          <MotionReveal :show="Boolean(message)"><div class="notification success" role="status">{{ message }}</div></MotionReveal>
        </div>
      </section>

      <!-- PROFILE -->
      <section
        v-else-if="screen === 'profile'"
        key="profile"
        class="profile-page"
      >
        <h1>Profile</h1>

        <div class="profile-workspace">
          <nav class="profile-tabs" role="tablist" aria-label="Profile sections" @keydown="handleProfileTabKeydown">
            <button id="profile-tab-background" class="profile-tab" role="tab" type="button"
              :aria-selected="activeProfileTab === 'background'" aria-controls="profile-panel-background"
              :tabindex="activeProfileTab === 'background' ? 0 : -1" @click="activeProfileTab = 'background'">
              <span aria-hidden="true">👤</span> About you
            </button>
            <button id="profile-tab-exploration" class="profile-tab" role="tab" type="button"
              :aria-selected="activeProfileTab === 'exploration'" aria-controls="profile-panel-exploration"
              :tabindex="activeProfileTab === 'exploration' ? 0 : -1" :disabled="!profile"
              @click="activeProfileTab = 'exploration'">
              <span aria-hidden="true">🧭</span> Exploration map
            </button>
            <button id="profile-tab-interests" class="profile-tab" role="tab" type="button"
              :aria-selected="activeProfileTab === 'interests'" aria-controls="profile-panel-interests"
              :tabindex="activeProfileTab === 'interests' ? 0 : -1" :disabled="!profile"
              @click="activeProfileTab = 'interests'">
              <span aria-hidden="true">✨</span> Interests
            </button>
          </nav>

          <div class="profile-panel">
            <section id="profile-panel-background" v-show="activeProfileTab === 'background'"
              role="tabpanel" aria-labelledby="profile-tab-background" tabindex="0">
              <form class="profile-card" @submit.prevent="saveProfile">
                <label for="profile-name">Name</label>
                <input id="profile-name" name="name" autocomplete="name" v-model="profileName" placeholder="Your name…" maxlength="80" required />
                <label for="profile-about">About you (optional)</label>
                <textarea id="profile-about" v-model="profileAbout"
                  name="about" placeholder="I like soccer, music, drawing, movies…" rows="5"
                  @keydown.meta.enter.prevent="saveProfile" @keydown.ctrl.enter.prevent="saveProfile"
                  aria-describedby="profile-guidance"></textarea>
                <p id="profile-guidance" class="profile-guidance">Used for new stories and suggestions.</p>
                <div class="profile-form-actions">
                  <button class="button button-primary" type="submit" :disabled="loading">
                    {{ loading ? "Saving…" : profile ? "Save profile" : "Save and continue" }}
                    <AppIcon v-if="!loading && !profile" name="arrow-right" />
                  </button>
                  <button v-if="profile" class="button button-light" type="button"
                    :disabled="navigationBusy" @click="cancelProfile">Cancel</button>
                </div>
              </form>
              <section v-if="account" class="account-danger" aria-label="Account deletion">
                <div class="account-danger-heading">
                  <button class="button button-danger-outline" type="button"
                    :aria-expanded="showDeleteAccount" aria-controls="delete-account-panel"
                    :disabled="navigationBusy" @click="toggleDeleteAccount">{{ showDeleteAccount ? "Close" : "Delete account" }}</button>
                </div>
                <MotionReveal :show="showDeleteAccount">
                  <form id="delete-account-panel" class="delete-account-form" @submit.prevent="deleteAccount">
                    <p class="delete-account-warning">This deletes your account and all saved data. It cannot be undone.</p>
                    <MotionReveal :show="Boolean(deleteError)">
                      <div class="notification error" role="alert">{{ deleteError }}</div>
                    </MotionReveal>
                    <label for="delete-confirmation">Type your username, <strong>{{ account }}</strong>, to confirm</label>
                    <input id="delete-confirmation" v-model="deleteConfirmation" autocomplete="off" :disabled="loading" required />
                    <label for="delete-password">Your password</label>
                    <input id="delete-password" v-model="deletePassword" type="password" autocomplete="current-password" :disabled="loading" required />
                    <div class="delete-account-actions">
                      <button class="button button-light" type="button" :disabled="loading" @click="toggleDeleteAccount">Cancel</button>
                      <button class="button button-danger" type="submit"
                        :disabled="navigationBusy || deleteConfirmation !== account || !deletePassword">
                        {{ loading ? "Deleting account…" : "Permanently delete account" }}
                      </button>
                    </div>
                  </form>
                </MotionReveal>
              </section>
            </section>

            <section id="profile-panel-exploration" v-show="activeProfileTab === 'exploration'"
              class="exploration-map" role="tabpanel" aria-labelledby="profile-tab-exploration" tabindex="0">
              <div class="exploration-map-heading">
                <h2>Exploration map</h2>
                <span>{{ mapActivities.length }} {{ mapActivities.length === 1 ? "activity" : "activities" }}</span>
              </div>
              <div class="exploration-map-canvas">
                <svg v-if="mapActivities.length" class="exploration-map-spokes" viewBox="0 0 1000 1000" aria-hidden="true">
                  <line v-for="activity in mapActivities" :key="activity.activity"
                    x1="500" y1="500" :x2="activity.x * 10" :y2="activity.y * 10" />
                </svg>
                <button
                  class="exploration-map-center"
                  :class="{ pulse: avatarPulse }"
                  type="button"
                  :disabled="navigationBusy"
                  aria-label="Open your avatar"
                  @click="openAvatar"
                >
                  <AvatarRenderer :mascot-id="selectedMascot" :equipped-items="equippedFace" :size="160" label="" />
                </button>
                <div v-if="mapActivities.length" class="exploration-map-branches" aria-label="Your interests">
                  <button v-for="activity in mapActivities" :key="activity.activity"
                    class="exploration-map-node"
                    :class="{ picked: mapFocus?.activity === activity.activity }"
                    :style="{ left: `${activity.x}%`, top: `${activity.y}%` }"
                    type="button" :disabled="navigationBusy"
                    @mouseenter="mapFocusId = activity.activity"
                    @focus="mapFocusId = activity.activity"
                    @click="openStory(activity)">
                    <span class="exploration-map-icon" aria-hidden="true">{{ activityEmoji(activity.name) }}</span>
                    <span class="exploration-map-name">{{ activity.name }}</span>
                    <span class="exploration-map-status" :class="activity.status">
                      {{ activity.status === "completed" ? "Completed" : activity.status === "started" ? "In progress" : "Saved" }}
                    </span>
                  </button>
                </div>
              </div>
              <div v-if="mapFocus" class="exploration-map-detail">
                <div class="exploration-map-summary">
                  <h3>{{ mapFocus.name }}</h3>
                  <p>{{ mapDetail }}</p>
                  <div v-if="mapProgress" class="map-progress-row">
                    <span class="interest-progress-track map-progress-track" role="progressbar"
                      :aria-label="`${mapFocus.name} progress`" :aria-valuenow="mapProgress.percent"
                      :aria-valuetext="mapProgress.description" aria-valuemin="0" aria-valuemax="100"
                      :title="mapProgress.description">
                      <span :style="{ width: `${mapProgress.percent}%` }"></span>
                    </span>
                    <span class="map-progress-value">{{ mapProgress.percent }}%</span>
                  </div>
                </div>
                <button class="button button-primary" type="button" :disabled="navigationBusy" @click="openStory(mapFocus)">
                  {{ mapFocus.status === "started" ? "Continue" : mapFocus.status === "completed" ? "Open" : "Start" }}
                </button>
              </div>
              <p v-else class="profile-empty-state">No activities saved or started.</p>
            </section>

            <section id="profile-panel-interests" v-show="activeProfileTab === 'interests'"
              class="profile-interests" role="tabpanel" aria-labelledby="profile-tab-interests" tabindex="0">
              <h2>Interests</h2>
              <ul v-if="interestedActivities.length" class="interest-list">
                <li v-for="activity in interestedActivities" :key="activity.activity">
                  <button class="interest-row" type="button" :disabled="navigationBusy"
                    :aria-label="interestProgress[activity.activity] ? `${activity.name}. ${interestProgress[activity.activity].description}` : activity.name"
                    @click="openStory(activity)">
                    <span class="interest-row-icon" aria-hidden="true">{{ activityEmoji(activity.name) }}</span>
                    <span class="interest-row-body">
                      <span>{{ activity.name }}</span>
                      <span v-if="interestProgress[activity.activity]" class="interest-progress-track" aria-hidden="true"
                        :title="interestProgress[activity.activity].description">
                        <span :style="{ width: `${interestProgress[activity.activity].percent}%` }"></span>
                      </span>
                    </span>
                    <AppIcon class="interest-row-arrow" name="arrow-right" :size="23" />
                  </button>
                </li>
              </ul>
              <p v-else class="profile-empty-state">No saved interests.</p>
            </section>
          </div>
        </div>
      </section>

      <!-- AVATAR -->
      <section v-else-if="screen === 'avatar'" key="avatar" class="avatar-page">
        <button class="button button-light back-button" type="button" aria-label="Back" title="Back" :disabled="navigationBusy" @click="goBack">
          <AppIcon name="arrow-left" />
        </button>
        <div class="avatar-heading">
          <h1>Avatar</h1>
          <button class="button button-primary" type="button" :disabled="navigationBusy || !avatarHasChanges" @click="saveAvatar">
            <AppIcon name="check" :size="18" /> Save avatar
          </button>
        </div>
        <div class="avatar-layout">
          <div class="avatar-preview">
            <div class="map-node-preview">
              <AvatarRenderer :mascot-id="draftMascot" :equipped-items="draftEquipped" :size="160" :label="draftAvatarLabel" />
            </div>
            <p v-if="avatarHasChanges" role="status">Unsaved changes</p>
          </div>
          <div class="avatar-wardrobe">
            <section class="wardrobe-section">
              <h2>Character</h2>
              <div class="wardrobe-icons">
                <button
                  v-for="mascot in MASCOT_OPTIONS"
                  :key="mascot.id"
                  class="wardrobe-icon companion"
                  type="button"
                  :class="{ active: draftMascot === mascot.id }"
                  :aria-label="mascot.name"
                  :aria-pressed="draftMascot === mascot.id"
                  :title="mascot.name"
                  @click="selectMascot(mascot.id)"
                >
                  <AvatarRenderer :mascot-id="mascot.id" :equipped-items="bareEquipped" :size="52" label="" />
                </button>
              </div>
            </section>
            <section v-for="section in visibleWardrobeSections" :key="section.slot" class="wardrobe-section">
              <h2>{{ section.title }}</h2>
              <p v-if="!itemsInSlot(section.slot).some(item => !item.locked)">{{ section.empty }}</p>
              <div class="wardrobe-icons">
                <button
                  v-for="item in itemsInSlot(section.slot)"
                  :key="item.id"
                  class="wardrobe-icon"
                  type="button"
                  :class="{ active: isWorn(item.activityName), locked: item.locked }"
                  :aria-label="item.locked ? `${item.name}, locked` : item.name"
                  :aria-pressed="isWorn(item.activityName)"
                  :aria-disabled="item.locked"
                  :title="item.locked ? `${item.name} is locked` : item.name"
                  @click="toggleFaceItem(item.activityName)"
                >
                  <ItemThumb :markup="item.svg" :viewBox="rewardViewBox(item.slot)" />
                  <span v-if="item.locked" class="wardrobe-lock" aria-hidden="true">
                    <svg viewBox="0 0 24 24">
                      <rect x="5" y="10" width="14" height="10" rx="2" fill="#1d3557" stroke="#ffffff" stroke-width="1.6" />
                      <path d="M8 10V7a4 4 0 0 1 8 0v3" fill="none" stroke="#ffffff" stroke-width="4" />
                      <path d="M8 10V7a4 4 0 0 1 8 0v3" fill="none" stroke="#1d3557" stroke-width="2" />
                    </svg>
                  </span>
                </button>
              </div>
            </section>
          </div>
        </div>
      </section>

      <!-- ACTIVITIES -->
      <section
        v-else-if="screen === 'activities'"
        key="activities"
        class="explore-page"
      >
        <h1>Activities</h1>

        <div class="search-bar">
          <AppIcon name="search" :size="23" />

          <input
            v-model="search"
            placeholder="Search activities…"
            aria-label="Search activities"
          />
        </div>

        <section class="suggestions-section" :class="{ 'is-empty': !suggestedActivities.length }" aria-labelledby="suggestions-heading">
          <div class="suggestions-heading">
            <div>
              <h2 id="suggestions-heading">Suggested for you</h2>
            </div>
            <button
              class="button button-light"
              :class="{ 'suggestions-refresh': suggestedActivities.length }"
              type="button"
              :aria-label="suggestedActivities.length ? 'Refresh suggestions' : undefined"
              :title="suggestedActivities.length ? 'Refresh suggestions' : undefined"
              :aria-busy="refreshingSuggestions"
              :disabled="loading"
              @click="generateSuggestions"
            >
              <AppIcon v-if="suggestedActivities.length" name="refresh" :class="{ 'refresh-spinning': refreshingSuggestions }" />
              <template v-else>{{ refreshingSuggestions ? "Finding ideas…" : "Get suggestions" }}</template>
            </button>
          </div>

          <TransitionGroup
            v-if="suggestedActivities.length"
            name="motion-list"
            tag="div"
            class="activity-grid suggestion-grid"
            @before-enter="restoreEnteringItem"
            @before-leave="freezeLeavingItem"
          >
            <article
              v-for="suggestion in suggestedActivities"
              :key="suggestion.suggestion"
              class="activity-card suggestion-card"
            >
              <div class="activity-icon" aria-hidden="true">
                {{ activityEmoji(suggestion.name) }}
              </div>
              <h3>{{ suggestion.name }}</h3>
              <p>{{ suggestion.description }}</p>
              <RewardBadge :activity-name="suggestion.name" :unlocked="isRewardUnlocked(suggestion.name)" />
              <div class="activity-card-actions suggestion-actions">
                <button
                  class="button button-light"
                  type="button"
                  @click="dismissSuggestion(suggestion)"
                >
                  Dismiss
                </button>
                <button
                  class="button button-primary"
                  type="button"
                  :disabled="openingActivity === suggestion.activity"
                  @click="openStory(suggestion)"
                >
                  {{ openingActivity === suggestion.activity ? "Loading…" : "Start" }}
                  <AppIcon v-if="openingActivity !== suggestion.activity" name="arrow-right" />
                </button>
              </div>
            </article>
          </TransitionGroup>
        </section>

        <div class="section-heading">
          <h2>All activities</h2>
          <span aria-hidden="true">·</span>
          <span>{{ filteredActivities.length }} activities</span>
        </div>

        <TransitionGroup name="motion-list" tag="div" class="activity-grid" @before-enter="restoreEnteringItem" @before-leave="freezeLeavingItem">
          <article
            v-for="activity in filteredActivities"
            :key="activity.activity"
            class="activity-card"
          >
            <div class="activity-icon">
              {{ activityEmoji(activity.name) }}
            </div>

            <h3>{{ activity.name }}</h3>

            <p>{{ activity.description }}</p>
            <RewardBadge :activity-name="activity.name" :unlocked="isRewardUnlocked(activity.name)" />

            <div class="activity-card-actions">
              <button
                class="button"
                :class="
                  savedSubjects.has(activity.activity)
                    ? 'button-saved'
                    : 'button-light'
                "
                :aria-pressed="savedSubjects.has(activity.activity)"
                @click="saveInterest(activity)"
              >
                <AppIcon :name="savedSubjects.has(activity.activity) ? 'check' : 'plus'" :size="18" />
                {{
                  savedSubjects.has(activity.activity)
                    ? "Saved"
                    : "Save interest"
                }}
              </button>

              <button
                class="button button-primary"
                :disabled="openingActivity === activity.activity"
                @click="openStory(activity)"
              >
                {{
                  openingActivity === activity.activity
                    ? "Loading…"
                    : startedStories[activity.activity]
                      ? "Continue"
                      : "Start"
                }}
                <AppIcon v-if="openingActivity !== activity.activity" name="arrow-right" />
              </button>
            </div>
          </article>
        </TransitionGroup>

        <p
          v-if="filteredActivities.length === 0"
          class="empty-state"
        >
          No activities found.
          Try a different search!
        </p>
      </section>

      <!-- STORY READER -->
      <div
        v-else-if="
          screen === 'story' &&
          selectedStory
        "
        :key="`story:${selectedStory}`"
      >
      <StoryReader
        :key="selectedStory"
        :story-id="selectedStory"
        :activity-name="selectedActivityName"
        @back="goBack"
        @home="goHome"
        @busy="readerBusy = $event"
      />
      </div>
      </Transition>
    </main>
  </div>
</template>
