<script setup lang="ts">
import { computed, onMounted, ref, watch } from "vue";
import { rewardForActivity, rewardViewBox } from "../avatar/faceItems";

const props = defineProps<{
  activityName: string;
  unlocked: boolean;
}>();

const reward = computed(() => rewardForActivity(props.activityName));
const thumb = ref<SVGSVGElement | null>(null);

function paint() {
  if (thumb.value && reward.value) thumb.value.innerHTML = reward.value.iconSvg;
}

onMounted(paint);
watch(() => [props.activityName, props.unlocked], paint, { flush: "post" });
</script>

<template>
  <span v-if="reward" class="reward-pill" :class="{ unlocked }">
    <svg
      v-if="!unlocked"
      ref="thumb"
      class="reward-thumb"
      :viewBox="rewardViewBox(reward.slot)"
      aria-hidden="true"
    />
    <span v-else class="reward-check" aria-hidden="true">✓</span>
    {{ unlocked ? `Unlocked: ${reward.label}` : `Unlocks: ${reward.label}` }}
  </span>
</template>
