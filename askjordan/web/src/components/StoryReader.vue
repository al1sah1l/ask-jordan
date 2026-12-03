
<script setup lang="ts">
import { ref, watch } from "vue";
import LegacyStoryReader from "./LegacyStoryReader.vue";
import ProgressiveStoryReader from "./ProgressiveStoryReader.vue";
import AppIcon from "./AppIcon.vue";
import { api, ApiError, friendlyError } from "../api/client";

const props = defineProps<{ storyId: string; activityName: string }>();
const emit = defineEmits<{ back: []; home: []; busy: [value: boolean] }>();

type ReaderMode = "loading" | "legacy" | "progressive" | "error";

const mode = ref<ReaderMode>("loading");
const error = ref("");
const readerBusy = ref(false);

function setBusy(value: boolean) {
  readerBusy.value = value;
  emit("busy", value);
}

async function detectStory() {
  mode.value = "loading";
  error.value = "";
  setBusy(true);

  try {
    // A progressive story has its own read endpoint.
    await api.getProgressiveStory(props.storyId);
    mode.value = "progressive";
  } catch (err) {
    if (err instanceof ApiError && err.status === 404) {
      // Not a progressive story: verify that the legacy story exists.
      try {
        await api.getStory(props.storyId);
        mode.value = "legacy";
      } catch (legacyError) {
        error.value = friendlyError(legacyError, "Couldn't load your story.");
        mode.value = "error";
      }
    } else {
      error.value = friendlyError(err, "Couldn't load your story.");
      mode.value = "error";
    }
  } finally {
    setBusy(false);
  }
}

watch(() => props.storyId, () => { void detectStory(); }, { immediate: true });
</script>

<template>
  <Transition name="app-screen" mode="out-in" @before-enter="element => element.removeAttribute('inert')" @before-leave="element => element.setAttribute('inert', '')">
  <section v-if="mode === 'loading'" class="story-reader">
    <p class="story-loading" role="status">Loading story…</p>
  </section>

  <section v-else-if="mode === 'error'" class="story-reader">
    <div class="notification error" role="alert">{{ error }}</div>
    <div class="reader-recovery-actions">
      <button class="button button-light back-button" type="button" aria-label="Back" title="Back" @click="emit('back')"><AppIcon name="arrow-left" /></button>
      <button class="button button-light" type="button" @click="detectStory">Try again</button>
    </div>
  </section>

  <ProgressiveStoryReader
    v-else-if="mode === 'progressive'"
    :story-id="storyId"
    :activity-name="activityName"
    @back="emit('back')"
    @busy="setBusy"
  />

  <LegacyStoryReader
    v-else
    :story-id="storyId"
    :activity-name="activityName"
    @back="emit('back')"
    @home="emit('home')"
    @busy="setBusy"
  />
  </Transition>
</template>
