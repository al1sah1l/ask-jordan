<script setup lang="ts">
import { onMounted, ref, watch } from "vue";
import { clothingFor, DEFAULT_SHIRT, FACE_ITEMS, MASCOT_BASES, headphonesFor, type FaceSlot, type MascotId } from "../avatar/faceItems";

const props = withDefaults(defineProps<{
  mascotId: MascotId;
  equippedItems: Record<FaceSlot, string | null>;
  size?: number;
  label?: string;
}>(), {
  size: 160,
  label: "Avatar",
});

const root = ref<SVGSVGElement | null>(null);
const uid = `face${Math.random().toString(36).slice(2, 8)}`;

function paintMarkup(markup: string) {
  return markup.replaceAll("url(#shirtGrad)", `url(#${uid}-shirt)`).replaceAll("url(#skinGrad)", `url(#${uid}-skin)`);
}

function shirtMarkup() {
  const name = props.equippedItems.shirt;
  const item = name ? FACE_ITEMS[name] : undefined;
  const kind = item?.id === "jersey" || item?.id === "sweater" ? item.id : "plain";
  if (props.mascotId === "fox" || props.mascotId === "owl") return paintMarkup(clothingFor(props.mascotId, kind));
  if (item) return paintMarkup(item.svg);
  return paintMarkup(DEFAULT_SHIRT);
}

function slotMarkup(slot: FaceSlot) {
  if (slot === "shirt") return shirtMarkup();
  const name = props.equippedItems[slot];
  const item = name ? FACE_ITEMS[name] : undefined;
  if (item?.id === "headphones") return paintMarkup(headphonesFor(props.mascotId));
  return item ? paintMarkup(item.svg) : "";
}

function paint() {
  const svg = root.value;
  if (!svg) return;
  const base = MASCOT_BASES[props.mascotId] ?? MASCOT_BASES.human;
  svg.innerHTML = `
    <defs>
      <linearGradient id="${uid}-shirt" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stop-color="#3b82f6" />
        <stop offset="100%" stop-color="#6366f1" />
      </linearGradient>
      <linearGradient id="${uid}-skin" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="#ffd5b0" />
        <stop offset="100%" stop-color="#f5b889" />
      </linearGradient>
    </defs>
    <g id="layer-base">
      <g id="layer-base-body">${paintMarkup(base.body)}</g>
      <g id="layer-base-head">${paintMarkup(base.head)}</g>
    </g>
    <g id="layer-shirt">${slotMarkup("shirt")}</g>
    <g id="layer-eyewear">${slotMarkup("eyewear")}</g>
    <g id="layer-hat">${slotMarkup("hat")}</g>
    <g id="layer-prop">${slotMarkup("prop")}</g>
  `;
}

onMounted(paint);
watch(() => [props.equippedItems, props.mascotId], paint, { deep: true });
</script>

<template>
  <span
    class="avatar-renderer"
    :style="{ '--avatar-size': `${size}px` }"
    :role="label ? 'img' : undefined"
    :aria-label="label || undefined"
    :aria-hidden="label ? undefined : true"
  >
    <svg ref="root" viewBox="0 0 200 200" />
  </span>
</template>
