
<script setup lang="ts">
import { computed, onMounted, ref, watch } from "vue";
import StoryReader from "./components/StoryReader.vue";
import MotionReveal from "./components/MotionReveal.vue";
import { freezeLeavingItem, restoreEnteringItem } from "./utils/motion";
import { chapterProgress } from "./utils/storyProgress";
import { savedStoryLocation, storyUrl } from "./utils/storyLocation";
import AppIcon from "./components/AppIcon.vue";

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

type Screen = "auth" | "account-error" | "profile" | "activities" | "story";
type AuthMode = "sign-in" | "register" | "recover" | "reset";
type ProfileTab = "background" | "exploration" | "interests";

const screen = ref<Screen>("auth");

const account = ref<string | null>(null);
const profile = ref<Profile | null>(null);

const username = ref("");
const email = ref("");
const password = ref("");
const confirmPassword = ref("");
const resetToken = ref("");
const authMode = ref<AuthMode>("sign-in");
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

const search = ref("");
const loading = ref(false);
const initializing = ref(true);
const readerBusy = ref(false);
const navigationBusy = computed(() => loading.value || initializing.value || readerBusy.value);
const profileReturnScreen = ref<Screen>("activities");
const error = ref("");
const message = ref("");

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

  return explored.map((activity, index) => {
    const angle = (index / explored.length) * Math.PI * 2 - Math.PI / 2;
    const radius = 39;

    return {
      ...activity,
      x: 50 + Math.cos(angle) * radius,
      y: 50 + Math.sin(angle) * radius,
    };
  });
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
  return storiesResponse.stories;
}

function rememberStory(storyId: string | null) {
  window.history.replaceState(window.history.state, "", storyUrl(new URL(window.location.href), storyId));
}

async function loadInterestProgress(stories: StorySummary[]) {
  const revision = ++progressRevision;
  const user = account.value;
  const results = await Promise.allSettled(stories.filter(story => savedSubjects.value.has(story.activity))
    .map(async story => {
      if (story.format === "progressive") {
        const data = await api.getProgressiveStory(story.story);
        const latest = data.chapters.at(-1);
        const progress = chapterProgress(latest?.stage);
        return [story.activity, { percent: progress.percent, description: `Chapter ${latest?.position ?? 1}: ${progress.label}` }] as const;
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
    if (!editing || profileReturnScreen.value === "activities") await loadCatalog();
    screen.value = editing ? profileReturnScreen.value : "activities";
    message.value = "Profile saved. New adventures will use these details.";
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

function switchAuthMode(mode: AuthMode) {
  if (loading.value || authMode.value === mode) return;
  authMode.value = mode;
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
  password.value = "";
  confirmPassword.value = "";
  authMode.value = "sign-in";
  clearResetLink();
  selectedStory.value = null;
  startedStories.value = {};
  explorations.value = [];
  interestProgress.value = {};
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
    await api.requestRecovery(email.value.trim());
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

    selectedStory.value = null;
    selectedActivityName.value = "";
    search.value = "";

    screen.value = "auth";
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
  await run(async () => {
    const result = await api.generateSuggestions();
    suggestions.value = result.suggestions;
    message.value = result.suggestions.length
      ? "New ideas are ready to explore."
      : "No new suggestions right now. Try saving an interest or starting an activity.";
  });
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
  await run(async () => {
    selectedActivityName.value = activity.name;

    const existing =
      startedStories.value[activity.activity];

    if (existing) {
      selectedStory.value = existing;
      rememberStory(existing);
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
    screen.value = "story";
  });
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
  if (account.value && profile.value) {
    await backToActivities();
  } else {
    error.value = "";
    message.value = "";
    screen.value = account.value ? "profile" : "auth";
  }
}

async function editProfile() {
  if (navigationBusy.value || !profile.value) return;
  profileReturnScreen.value = screen.value;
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
  screen.value = profileReturnScreen.value;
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
    <header class="site-header">
      <a class="brand" href="/" :aria-disabled="navigationBusy" @click.prevent="goHome">
        <span class="brand-icon"><AppIcon name="sparkles" :size="27" /></span>
        Ask Jordan
      </a>

      <div v-if="account" class="account-menu">
        <span>
          Hi, {{ profile?.name || account }}!
        </span>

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

    <aside v-if="screen === 'story' && profile" class="story-profile" aria-label="Your saved profile">
      <div class="story-profile-content">
        <strong>{{ profile.name }}</strong>
        <p tabindex="0">{{ profile.about || "No description saved yet." }}</p>
      </div>
    </aside>

    <main class="main-content">
      <MotionReveal :show="Boolean(error) && screen !== 'auth' && screen !== 'account-error'">
      <div
        class="notification error"
        role="alert"
      >
        {{ error }}
      </div>
      </MotionReveal>

      <MotionReveal :show="Boolean(message)">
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
        <h2>Getting your adventure ready...</h2>
        <p>Just a moment!</p>
      </section>

      <section v-else-if="screen === 'account-error'" key="account-error" class="initial-loading">
        <h1>We couldn’t open Ask Jordan</h1>
        <p>We couldn’t load your profile and adventures right now. Check your connection, then try again.</p>
        <div class="recovery-actions">
          <button class="button button-primary" :disabled="navigationBusy" @click="restoreAccount">Try again</button>
          <a class="button button-light" href="/" @click.prevent="returnToMainPage">Back to main page</a>
        </div>
      </section>

      <!-- LOGIN / REGISTER -->
      <section
        v-else-if="screen === 'auth'"
        key="auth"
        class="welcome"
      >
        <div class="welcome-copy">
          <span class="eyebrow">
            YOUR JOURNEY STARTS HERE
          </span>

          <h1>
            Discover what
            <span>makes you curious.</span>
          </h1>


        </div>

        <div class="auth-card">
          <div
            v-if="authMode === 'sign-in' || authMode === 'register'"
            class="auth-modes"
            :class="{ 'is-register': authMode === 'register' }"
            role="group"
            aria-label="Account access"
          >
            <button
              type="button"
              class="auth-mode"
              :aria-pressed="authMode === 'sign-in'"
              :disabled="loading"
              @click="switchAuthMode('sign-in')"
            >Sign in</button>
            <button
              type="button"
              class="auth-mode"
              :aria-pressed="authMode === 'register'"
              :disabled="loading"
              @click="switchAuthMode('register')"
            >Create account</button>
          </div>

          <div
            class="auth-form-stage"
            :class="{ 'is-register': authMode === 'register' }"
            :style="authFormHeight === undefined ? undefined : { height: `${authFormHeight}px` }"
          >
            <Transition name="auth-slide" @before-enter="element => element.removeAttribute('inert')" @before-leave="element => element.setAttribute('inert', '')">
              <form
                :key="authMode"
                ref="authForm"
                class="auth-form"
                :aria-label="authMode === 'register' ? 'Create account' : authMode === 'recover' ? 'Reset password' : authMode === 'reset' ? 'Choose a new password' : 'Sign in'"
                :novalidate="authMode !== 'sign-in'"
                @submit.prevent="authMode === 'recover' ? sendRecovery() : authMode === 'reset' ? submitReset() : authenticate(authMode)"
              >
                <MotionReveal :show="Boolean(error)">
                  <div class="notification error" role="alert">{{ error }}</div>
                </MotionReveal>
                <MotionReveal :show="Boolean(message)">
                  <div class="notification success" role="status">{{ message }}</div>
                </MotionReveal>

                <template v-if="authMode === 'sign-in' || authMode === 'register'">
                  <label for="username">Username</label>
                  <input
                    id="username"
                    v-model="username"
                    autocomplete="username"
                    placeholder="Your username"
                    required
                  />
                </template>

                <template v-if="authMode === 'register' || authMode === 'recover'">
                  <label for="email">Email</label>
                  <input
                    id="email"
                    v-model="email"
                    type="email"
                    autocomplete="email"
                    placeholder="you@example.com"
                    required
                  />
                </template>

                <template v-if="authMode === 'sign-in' || authMode === 'register' || authMode === 'reset'">
                  <label for="password">{{ authMode === 'reset' ? 'New password' : 'Password' }}</label>
                  <input
                    id="password"
                    v-model="password"
                    type="password"
                    :autocomplete="authMode === 'sign-in' ? 'current-password' : 'new-password'"
                    :placeholder="authMode === 'reset' ? 'Choose a new password' : 'Your password'"
                    required
                  />
                </template>

                <template v-if="authMode === 'register' || authMode === 'reset'">
                  <label for="confirm-password">Confirm password</label>
                  <input
                    id="confirm-password"
                    v-model="confirmPassword"
                    type="password"
                    autocomplete="new-password"
                    placeholder="Enter your password again"
                    required
                  />
                </template>

                <button
                  v-if="authMode === 'sign-in'"
                  class="auth-link"
                  type="button"
                  :disabled="loading"
                  @click="switchAuthMode('recover')"
                >Forgot password?</button>

                <button
                  class="button button-primary"
                  type="submit"
                  :disabled="loading"
                >
                  {{ loading ? "Please wait..." : authMode === "register" ? "Create account" : authMode === "recover" ? "Send reset link" : authMode === "reset" ? "Save new password" : "Sign in" }}
                </button>
                <button
                  v-if="authMode === 'recover' || authMode === 'reset'"
                  class="auth-link"
                  type="button"
                  :disabled="loading"
                  @click="authMode === 'reset' ? leaveReset() : switchAuthMode('sign-in')"
                >Back to sign in</button>
              </form>
            </Transition>
          </div>
        </div>
      </section>

      <!-- PROFILE -->
      <section
        v-else-if="screen === 'profile'"
        key="profile"
        class="profile-page"
      >
        <h1>Your profile</h1>

        <div class="profile-workspace">
          <nav class="profile-tabs" role="tablist" aria-label="Profile sections" @keydown="handleProfileTabKeydown">
            <button id="profile-tab-background" class="profile-tab" role="tab" type="button"
              :aria-selected="activeProfileTab === 'background'" aria-controls="profile-panel-background"
              :tabindex="activeProfileTab === 'background' ? 0 : -1" @click="activeProfileTab = 'background'">
              <span aria-hidden="true">👤</span> Background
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
                <label for="profile-name">Your Name</label>
                <input id="profile-name" v-model="profileName" placeholder="Your name" maxlength="80" required />
                <label for="profile-about">What's your life story? (optional)</label>
                <textarea id="profile-about" v-model="profileAbout"
                  placeholder="I like soccer, music, drawing, movies..." rows="5"
                  aria-describedby="profile-guidance"></textarea>
                <p id="profile-guidance" class="profile-guidance">Saved changes apply only to new adventures.</p>
                <button class="button button-primary" type="submit" :disabled="loading || !profileName.trim()">
                  {{ loading ? "Saving profile..." : profile ? "Save profile" : "Let's explore!" }}
                  <AppIcon v-if="!loading && !profile" name="arrow-right" />
                </button>
                <button v-if="profile" class="button button-light" type="button"
                  :disabled="navigationBusy" @click="cancelProfile">Cancel</button>
              </form>
            </section>

            <section id="profile-panel-exploration" v-show="activeProfileTab === 'exploration'"
              class="exploration-map" role="tabpanel" aria-labelledby="profile-tab-exploration" tabindex="0">
              <div class="exploration-map-heading">
                <h2>Your exploration map</h2>
                <span>{{ exploredActivities.length }} {{ exploredActivities.length === 1 ? "interest" : "interests" }} explored</span>
              </div>
              <div v-if="exploredActivities.length" class="exploration-map-canvas">
                <svg class="exploration-map-spokes" viewBox="0 0 1000 1000" aria-hidden="true">
                  <line v-for="activity in exploredActivities" :key="activity.activity"
                    x1="500" y1="500" :x2="activity.x * 10" :y2="activity.y * 10" />
                </svg>
                <div class="exploration-map-center" aria-label="You">
                  <span aria-hidden="true">🧭</span>
                  <strong>{{ profileName || profile?.name }}</strong>
                </div>
                <div class="exploration-map-branches" aria-label="Explored interests">
                  <button v-for="activity in exploredActivities" :key="activity.activity"
                    class="exploration-map-node" :style="{ left: `${activity.x}%`, top: `${activity.y}%` }"
                    type="button" :disabled="navigationBusy" @click="openStory(activity)">
                    <span class="exploration-map-icon" aria-hidden="true">{{ activityEmoji(activity.name) }}</span>
                    <span class="exploration-map-name">{{ activity.name }}</span>
                    <span class="exploration-map-status" :class="{ completed: activity.status === 'completed' }">
                      {{ activity.status === "completed" ? "Completed" : "In progress" }}
                    </span>
                  </button>
                </div>
              </div>
              <p v-else class="profile-empty-state">Your map will grow as you start exploring activities.</p>
            </section>

            <section id="profile-panel-interests" v-show="activeProfileTab === 'interests'"
              class="profile-interests" role="tabpanel" aria-labelledby="profile-tab-interests" tabindex="0">
              <h2>Your Interests</h2>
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
              <p v-else class="profile-empty-state">Save activities you like and they’ll show up here.</p>
            </section>
          </div>
        </div>

        <section v-if="account" class="account-danger" aria-label="Account deletion">
          <button v-if="!showDeleteAccount" class="button button-danger-outline" type="button"
            :disabled="navigationBusy" @click="toggleDeleteAccount">Delete account</button>
          <MotionReveal :show="showDeleteAccount">
            <form class="delete-account-form" @submit.prevent="deleteAccount">
              <MotionReveal :show="Boolean(deleteError)">
                <div class="notification error" role="alert">{{ deleteError }}</div>
              </MotionReveal>
              <label for="delete-confirmation">Type your username, <strong>{{ account }}</strong>, to confirm</label>
              <input id="delete-confirmation" v-model="deleteConfirmation" autocomplete="off" :disabled="loading" required />
              <label for="delete-password">Your password</label>
              <input id="delete-password" v-model="deletePassword" type="password" autocomplete="current-password" :disabled="loading" required />
              <div class="delete-account-actions">
                <button class="button button-light" type="button" :disabled="loading" @click="toggleDeleteAccount">Cancel</button>
                <button class="button button-primary" type="submit"
                  :disabled="navigationBusy || deleteConfirmation !== account || !deletePassword">
                  {{ loading ? "Deleting account…" : "Permanently delete account" }}
                </button>
              </div>
            </form>
          </MotionReveal>
        </section>
      </section>

      <!-- ACTIVITIES -->
      <section
        v-else-if="screen === 'activities'"
        key="activities"
        class="explore-page"
      >
        <h1>What are you curious about?</h1>

        <div class="search-bar">
          <AppIcon name="search" :size="23" />

          <input
            v-model="search"
            placeholder="Search activities..."
            aria-label="Search activities"
          />
        </div>

        <section class="suggestions-section" aria-labelledby="suggestions-heading">
          <div class="suggestions-heading">
            <div>
              <h2 id="suggestions-heading">Suggested for you</h2>
              <p>Explore a new direction, or dismiss ideas you’re not interested in.</p>
            </div>
            <button
              class="button button-light"
              type="button"
              :disabled="loading"
              @click="generateSuggestions"
            >
              {{ loading ? "Finding ideas..." : suggestedActivities.length ? "Refresh suggestions" : "Get suggestions" }}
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
              <div class="activity-card-actions suggestion-actions">
                <button
                  class="button button-light"
                  type="button"
                  :disabled="loading"
                  @click="dismissSuggestion(suggestion)"
                >
                  Not for me
                </button>
                <button
                  class="button button-primary"
                  type="button"
                  :disabled="loading"
                  @click="openStory(suggestion)"
                >
                  Explore
                  <AppIcon v-if="!loading" name="arrow-right" />
                </button>
              </div>
            </article>
          </TransitionGroup>
          <p v-else class="suggestions-empty">
            Get a few ideas based on your interests and activities you’ve started.
          </p>
        </section>

        <div class="section-heading">
          <h2>Explore</h2>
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

            <div class="activity-card-actions">
              <button
                class="button"
                :class="
                  savedSubjects.has(activity.activity)
                    ? 'button-saved'
                    : 'button-light'
                "
                :disabled="loading"
                :aria-pressed="savedSubjects.has(activity.activity)"
                @click="saveInterest(activity)"
              >
                <AppIcon :name="savedSubjects.has(activity.activity) ? 'check' : 'plus'" :size="18" />
                {{
                  savedSubjects.has(activity.activity)
                    ? "Interested"
                    : "I'm interested"
                }}
              </button>

              <button
                class="button button-primary"
                :disabled="loading"
                @click="openStory(activity)"
              >
                {{
                  loading
                    ? "Loading..."
                    : startedStories[activity.activity]
                      ? "Continue story"
                      : "Start adventure"
                }}
                <AppIcon v-if="!loading" name="arrow-right" />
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
        @back="backToActivities"
        @busy="readerBusy = $event"
      />
      </div>
      </Transition>
    </main>
  </div>
</template>
