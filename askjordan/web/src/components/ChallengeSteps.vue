<script setup lang="ts">
import { computed } from "vue";
import { activitySteps } from "../utils/narrative";

const props = defineProps<{ text: string }>();
const steps = computed(() => activitySteps(props.text));
</script>

<template>
  <ol class="challenge-steps">
    <li v-for="(step, index) in steps" :key="index">{{ step }}</li>
  </ol>
</template>
