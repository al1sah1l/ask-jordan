<script setup lang="ts">
import { onMounted, ref, watch } from "vue";

const props = defineProps<{
  head?: string;
  body?: string;
  label: string;
}>();

const headLayer = ref<SVGGElement | null>(null);
const bodyLayer = ref<SVGGElement | null>(null);

const ink = `fill="none" stroke="#162b40" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"`;

const items: Record<string, { head: string; body: string }> = {
  "Creative Writing": {
    head: `
      <g transform="translate(82, 24) rotate(-15)">
        <rect x="0" y="12" width="36" height="10" rx="2" fill="#facc15" stroke="#162b40" stroke-width="2.5"/>
        <polygon points="36,12 46,17 36,22" fill="#fde68a" stroke="#162b40" stroke-width="2.5" stroke-linejoin="round"/>
        <polygon points="43,15.5 46,17 43,18.5" fill="#162b40"/>
      </g>`,
    body: `
      <g transform="translate(88, 178)">
        <path d="M 0 22 L 4 14 L 18 0 L 24 6 L 10 20 Z" fill="#e2e8f0" stroke="#162b40" stroke-width="2.5" stroke-linejoin="round"/>
        <line x1="0" y1="24" x2="26" y2="24" stroke="#162b40" stroke-width="2.5" stroke-linecap="round"/>
      </g>`,
  },
  Filmmaking: {
    head: `
      <g transform="translate(70, 28)">
        <rect x="0" y="0" width="28" height="22" rx="2" fill="#fff" stroke="#162b40" stroke-width="2.5"/>
        <path d="M28 2 L52 8 V16 L28 20 Z" fill="#e2e8f0" stroke="#162b40" stroke-width="2.5" stroke-linejoin="round"/>
        <path d="M0 0 L10 10 M10 0 L0 10 M14 0 L24 10 M24 0 L14 10" ${ink}/>
      </g>`,
    body: `
      <g transform="translate(78, 175)">
        <rect x="0" y="0" width="44" height="32" rx="3" fill="#fff" stroke="#162b40" stroke-width="2.5"/>
        <path d="M0 8 H44 M0 24 H44 M14 0 V32 M30 0 V32" ${ink}/>
      </g>`,
  },
  "Sports Photography": {
    head: `
      <g transform="translate(74, 30)">
        <rect x="0" y="6" width="48" height="28" rx="6" fill="#fff" stroke="#162b40" stroke-width="2.5"/>
        <circle cx="24" cy="20" r="8" fill="#dbeafe" stroke="#162b40" stroke-width="2.5"/>
        <rect x="30" y="0" width="14" height="8" rx="2" fill="#162b40"/>
      </g>`,
    body: `
      <g transform="translate(86, 176)">
        <circle cx="14" cy="14" r="14" fill="#dbeafe" stroke="#162b40" stroke-width="2.5"/>
        <circle cx="14" cy="14" r="6" fill="#fff" stroke="#162b40" stroke-width="2.5"/>
      </g>`,
  },
  "Sports Commentary": {
    head: `
      <g transform="translate(62, 48)">
        <path d="M8 20 a28 28 0 0 1 60 0" ${ink}/>
        <circle cx="8" cy="20" r="6" fill="#facc15" stroke="#162b40" stroke-width="2.5"/>
        <circle cx="68" cy="20" r="6" fill="#facc15" stroke="#162b40" stroke-width="2.5"/>
        <path d="M68 26 v16 h-8" ${ink}/>
      </g>`,
    body: `
      <g transform="translate(84, 174)">
        <rect x="8" y="0" width="10" height="28" rx="5" fill="#e2e8f0" stroke="#162b40" stroke-width="2.5"/>
        <circle cx="13" cy="32" r="8" fill="#dbeafe" stroke="#162b40" stroke-width="2.5"/>
      </g>`,
  },
  "Game Design": {
    head: `
      <g transform="translate(78, 22)">
        <path d="M6 18 h32 a8 8 0 0 1 0 16 H6 a8 8 0 0 1 0-16 Z" fill="#dbeafe" stroke="#162b40" stroke-width="2.5"/>
        <path d="M14 22 v8 M10 26 h8 M32 24 h.01 M38 30 h.01" ${ink}/>
      </g>`,
    body: `
      <g transform="translate(82, 176)">
        <rect x="0" y="4" width="36" height="24" rx="6" fill="#fff" stroke="#162b40" stroke-width="2.5"/>
        <path d="M10 16 h8 M14 12 v8 M26 14 h.01 M30 20 h.01" ${ink}/>
      </g>`,
  },
  Robotics: {
    head: `
      <g transform="translate(96, 18)">
        <line x1="4" y1="0" x2="4" y2="18" stroke="#162b40" stroke-width="2.5" stroke-linecap="round"/>
        <circle cx="4" cy="0" r="4" fill="#facc15" stroke="#162b40" stroke-width="2.5"/>
      </g>`,
    body: `
      <g transform="translate(86, 174)">
        <circle cx="14" cy="14" r="14" fill="#fff" stroke="#162b40" stroke-width="2.5"/>
        <circle cx="14" cy="14" r="4" fill="#162b40"/>
        <path d="M14 2 v4 M14 22 v4 M2 14 h4 M22 14 h4" ${ink}/>
      </g>`,
  },
  "Music Production": {
    head: `
      <g transform="translate(64, 46)">
        <path d="M6 18 a30 22 0 0 1 60 0" ${ink}/>
        <rect x="0" y="16" width="12" height="20" rx="3" fill="#162b40"/>
        <rect x="60" y="16" width="12" height="20" rx="3" fill="#162b40"/>
      </g>`,
    body: `
      <g transform="translate(90, 170)">
        <path d="M8 28 V8 l16-4 v20" ${ink}/>
        <circle cx="8" cy="28" r="6" fill="#facc15" stroke="#162b40" stroke-width="2.5"/>
        <circle cx="24" cy="24" r="6" fill="#facc15" stroke="#162b40" stroke-width="2.5"/>
      </g>`,
  },
  "Sports Analytics": {
    head: `
      <g transform="translate(68, 36)">
        <path d="M4 16 Q32 -6 60 16" fill="#dbeafe" stroke="#162b40" stroke-width="2.5"/>
        <path d="M16 16 v8 M48 16 v8" ${ink}/>
      </g>`,
    body: `
      <g transform="translate(80, 176)">
        <path d="M4 28 V8 M16 28 V16 M28 28 V4" ${ink}/>
        <path d="M0 28 H36" stroke="#162b40" stroke-width="2.5" stroke-linecap="round"/>
      </g>`,
  },
};

function markup(slot: "head" | "body", name?: string) {
  if (!name) return "";
  return items[name]?.[slot] ?? `
    <g transform="translate(${slot === "head" ? 88 : 90}, ${slot === "head" ? 28 : 178})">
      <polygon points="12,0 15,9 24,9 17,14 20,24 12,18 4,24 7,14 0,9 9,9" fill="#facc15" stroke="#162b40" stroke-width="2.5" stroke-linejoin="round"/>
    </g>`;
}

function paint() {
  if (headLayer.value) headLayer.value.innerHTML = markup("head", props.head);
  if (bodyLayer.value) bodyLayer.value.innerHTML = markup("body", props.body);
}

onMounted(paint);
watch(() => [props.head, props.body], paint);
</script>

<template>
  <figure class="avatar-figure">
    <svg width="200" height="260" viewBox="0 0 200 260" role="img" :aria-label="label">
      <g>
        <path d="M 45 240 L 45 165 C 45 135, 155 135, 155 165 L 155 240 Z" fill="#ffffff" stroke="#162b40" stroke-width="4" stroke-linejoin="round" />
        <circle cx="100" cy="85" r="36" fill="#f8cfa9" stroke="#162b40" stroke-width="4" />
      </g>
      <g ref="bodyLayer" />
      <g ref="headLayer" />
    </svg>
  </figure>
</template>
