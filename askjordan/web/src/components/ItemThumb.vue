<script setup lang="ts">
import { onMounted, ref, watch } from "vue";

const props = defineProps<{
  markup: string;
  viewBox?: string;
}>();

const root = ref<SVGSVGElement | null>(null);

function paint() {
  if (root.value) root.value.innerHTML = props.markup;
}

onMounted(paint);
watch(() => props.markup, paint);
</script>

<template>
  <svg ref="root" class="item-thumb" :viewBox="viewBox || '0 0 200 200'" aria-hidden="true" />
</template>
