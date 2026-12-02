export type FaceSlot = "shirt" | "eyewear" | "hat" | "prop";

export type FaceItem = {
  id: string;
  name: string;
  slot: FaceSlot;
  svg: string;
};

const shirt = `
  <path d="M 32 198 C 34 156, 66 142, 100 142 C 134 142, 166 156, 168 198 Z" fill="#ef4444"/>
  <path d="M 78 144 L 100 164 L 122 144" fill="none" stroke="#ffffff" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/>
  <rect x="96" y="164" width="8" height="34" fill="#ffffff"/>
`;

const glasses = `
  <g>
    <circle cx="81" cy="91" r="16" fill="#dbeafe" fill-opacity="0.45" stroke="#162b40" stroke-width="3.5"/>
    <circle cx="119" cy="91" r="16" fill="#dbeafe" fill-opacity="0.45" stroke="#162b40" stroke-width="3.5"/>
    <path d="M97 91 H103 M65 91 H56 M135 91 H144" fill="none" stroke="#162b40" stroke-width="3.5" stroke-linecap="round"/>
  </g>
`;

const goggles = `
  <g>
    <rect x="62" y="80" width="32" height="22" rx="7" fill="#67e8f9" fill-opacity="0.8" stroke="#162b40" stroke-width="3.5"/>
    <rect x="106" y="80" width="32" height="22" rx="7" fill="#67e8f9" fill-opacity="0.8" stroke="#162b40" stroke-width="3.5"/>
    <path d="M94 91 H106 M62 88 H50 M138 88 H150" fill="none" stroke="#162b40" stroke-width="3.5" stroke-linecap="round"/>
  </g>
`;

const cap = `
  <g>
    <path d="M 56 64 C 56 30, 144 30, 144 64 Z" fill="#ef4444"/>
    <path d="M 96 36 L 104 36 L 102 64 L 98 64 Z" fill="#fca5a5" opacity="0.6"/>
    <path d="M 54 63 Q 106 54 162 68 Q 158 76 144 74 Q 102 66 54 69 Z" fill="#dc2626"/>
    <circle cx="100" cy="35" r="4.5" fill="#fef08a"/>
  </g>
`;

const explorer = `
  <g>
    <ellipse cx="100" cy="60" rx="64" ry="12" fill="#d97706"/>
    <ellipse cx="100" cy="58" rx="62" ry="10" fill="#f59e0b"/>
    <path d="M 62 58 C 64 26, 136 26, 138 58 Z" fill="#fbbf24"/>
    <rect x="63" y="48" width="74" height="8" rx="3" fill="#0f766e"/>
  </g>
`;

function headphoneCups(left: number, right: number, y: number) {
  return `
    <rect x="${left}" y="${y}" width="18" height="28" rx="8" fill="#10b981" stroke="#162b40" stroke-width="3"/>
    <rect x="${left + 4}" y="${y + 6}" width="10" height="16" rx="4" fill="#6ee7b7"/>
    <rect x="${right}" y="${y}" width="18" height="28" rx="8" fill="#10b981" stroke="#162b40" stroke-width="3"/>
    <rect x="${right + 4}" y="${y + 6}" width="10" height="16" rx="4" fill="#6ee7b7"/>
  `;
}

function headphoneBand(d: string) {
  return `<path d="${d}" fill="none" stroke="#162b40" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/>`;
}

const headphones = `
  <g>
    ${headphoneBand("M 49 86 C 52 46, 72 24, 100 22 C 128 24, 148 46, 151 86")}
    ${headphoneCups(40, 142, 84)}
  </g>
`;

export function headphonesFor(mascot: MascotId) {
  const bands: Record<MascotId, string> = {
    human: headphoneBand("M 49 86 C 52 46, 72 24, 100 22 C 128 24, 148 46, 151 86") + headphoneCups(40, 142, 84),
    fox: headphoneBand("M 55 90 C 62 54, 78 40, 100 38 C 122 40, 138 54, 145 90") + headphoneCups(46, 136, 86),
    robot: headphoneBand("M 47 80 L 47 58 Q 56 34, 78 34 L 122 34 Q 144 34, 153 58 L 153 80") + headphoneCups(38, 144, 78),
    owl: headphoneBand("M 54 92 C 56 50, 74 28, 100 26 C 126 28, 144 50, 146 92") + headphoneCups(40, 142, 80),
  };
  return `<g>${bands[mascot]}</g>`;
}

const camera = `
  <g transform="translate(128, 142)">
    <rect width="48" height="32" rx="6" fill="#ffffff" stroke="#162b40" stroke-width="3"/>
    <circle cx="24" cy="18" r="8" fill="#dbeafe" stroke="#162b40" stroke-width="3"/>
    <rect x="30" y="-6" width="14" height="8" rx="2" fill="#162b40"/>
  </g>
`;

const clapper = `
  <g transform="translate(124, 140)">
    <rect y="12" width="52" height="34" rx="3" fill="#ffffff" stroke="#162b40" stroke-width="3"/>
    <path d="M0 12 L10 0 H52 L42 12 Z" fill="#162b40"/>
    <path d="M8 12 L16 0 M22 12 L30 0 M36 12 L44 0" stroke="#ffffff" stroke-width="3"/>
  </g>
`;

const sweater = `
  <path d="M 32 198 C 34 156, 66 142, 100 142 C 134 142, 166 156, 168 198 Z" fill="#059669"/>
  <path d="M 78 144 L 100 164 L 122 144" fill="none" stroke="#d1fae5" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/>
`;

const beanie = `
  <g>
    <circle cx="100" cy="18" r="11" fill="#fbbf24"/>
    <path d="M 55 64 C 55 24, 145 24, 145 64 Z" fill="#10b981"/>
    <rect x="52" y="54" width="96" height="16" rx="8" fill="#059669"/>
    <line x1="66" y1="62" x2="134" y2="62" stroke="#6ee7b7" stroke-width="2.5" stroke-dasharray="6 6" stroke-linecap="round"/>
  </g>
`;

const basketball = `
  <g transform="translate(146, 150)">
    <circle cx="18" cy="18" r="18" fill="#f97316" stroke="#162b40" stroke-width="2.5"/>
    <path d="M18 0 V36 M0 18 H36" fill="none" stroke="#162b40" stroke-width="2"/>
    <path d="M4 6 Q18 18 4 30 M32 6 Q18 18 32 30" fill="none" stroke="#162b40" stroke-width="2"/>
  </g>
`;

const pen = `
  <g transform="translate(152, 142) rotate(28 6 22)">
    <rect width="10" height="32" rx="2" fill="#1d4ed8"/>
    <rect y="32" width="10" height="6" fill="#fbbf24"/>
    <polygon points="0,38 10,38 5,50" fill="#162b40"/>
    <rect y="6" width="10" height="3" fill="#93c5fd"/>
  </g>
`;

export const DEFAULT_SHIRT = `
  <path d="M 32 198 C 34 156, 66 142, 100 142 C 134 142, 166 156, 168 198 Z" fill="url(#shirtGrad)"/>
  <path d="M 78 144 L 100 164 L 122 144" fill="none" stroke="#93c5fd" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/>
`;

export const FACE_ITEMS: Record<string, FaceItem> = {
  "Sports Photography": { id: "camera", name: "Camera", slot: "prop", svg: camera },
  "Sports Commentary": { id: "cap", name: "Sporty cap", slot: "hat", svg: cap },
  Filmmaking: { id: "clapper", name: "Clapperboard", slot: "prop", svg: clapper },
  "Creative Writing": { id: "glasses", name: "Reading glasses", slot: "eyewear", svg: glasses },
  "Game Design": { id: "explorer", name: "Explorer hat", slot: "hat", svg: explorer },
  Robotics: { id: "goggles", name: "Visor goggles", slot: "eyewear", svg: goggles },
  "Music Production": { id: "headphones", name: "Headphones", slot: "hat", svg: headphones },
  "Sports Analytics": { id: "jersey", name: "Sports jersey", slot: "shirt", svg: shirt },
  "starter-sweater": { id: "sweater", name: "Cozy sweater", slot: "shirt", svg: sweater },
  "starter-beanie": { id: "beanie", name: "Cozy beanie", slot: "hat", svg: beanie },
  "starter-ball": { id: "basketball", name: "Basketball", slot: "prop", svg: basketball },
  "starter-pen": { id: "pen", name: "Fountain pen", slot: "prop", svg: pen },
};

export const STARTER_ITEM_KEYS = [
  "Sports Analytics",
  "starter-sweater",
  "Sports Commentary",
  "Game Design",
  "starter-beanie",
  "starter-ball",
  "starter-pen",
];

export function mascotWearsTops(mascot: MascotId) {
  return mascot === "human" || mascot === "robot" || mascot === "fox" || mascot === "owl";
}

export function clothingFor(mascot: "fox" | "owl", kind: "plain" | "jersey" | "sweater") {
  const fill = kind === "jersey" ? "#ef4444" : kind === "sweater" ? "#059669" : "url(#shirtGrad)";
  const trim = kind === "jersey" ? "#ffffff" : kind === "sweater" ? "#d1fae5" : "#93c5fd";
  if (mascot === "fox") {
    return `
      <path d="M 82 124 C 76 150, 78 176, 84 198 L 116 198 C 122 176, 124 150, 118 124 Q 100 136 82 124 Z" fill="${fill}"/>
      <path d="M 90 128 L 100 146 L 110 128" fill="none" stroke="${trim}" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>
      ${kind === "jersey" ? `<rect x="97" y="148" width="6" height="40" fill="#ffffff"/>` : ""}
      <ellipse cx="88" cy="194" rx="9" ry="5" fill="#ea580c"/>
      <ellipse cx="112" cy="194" rx="9" ry="5" fill="#ea580c"/>
    `;
  }
  return `
    <ellipse cx="100" cy="162" rx="34" ry="32" fill="${fill}"/>
    <path d="M 86 148 L 100 164 L 114 148" fill="none" stroke="${trim}" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>
    ${kind === "jersey" ? `<rect x="97" y="164" width="6" height="22" rx="2" fill="#ffffff"/>` : ""}
    <path d="M 84 188 L 80 198 M 90 190 L 88 198 M 110 190 L 112 198 M 116 188 L 120 198" fill="none" stroke="#fbbf24" stroke-width="2.6" stroke-linecap="round"/>
  `;
}

const REWARD_VIEWBOX: Record<FaceSlot, string> = {
  shirt: "24 136 152 64",
  eyewear: "46 74 108 36",
  hat: "36 10 128 70",
  prop: "118 132 82 68",
};

export function rewardForActivity(name: string) {
  const item = FACE_ITEMS[name];
  if (!item) return null;
  return { itemId: item.id, label: item.name, iconSvg: item.svg, slot: item.slot };
}

export function rewardViewBox(slot: FaceSlot) {
  return REWARD_VIEWBOX[slot];
}

export const FACE_SLOTS: FaceSlot[] = ["shirt", "eyewear", "hat", "prop"];

export function emptyEquipped(): Record<FaceSlot, string | null> {
  return { shirt: null, eyewear: null, hat: null, prop: null };
}

export type MascotId = "human" | "fox" | "robot" | "owl";

export type MascotBase = {
  id: MascotId;
  name: string;
  body: string;
  head: string;
};

const eyes = `
  <circle cx="81" cy="91" r="6.5" fill="#162b40" />
  <circle cx="119" cy="91" r="6.5" fill="#162b40" />
  <circle cx="83.2" cy="88.8" r="2.2" fill="#ffffff" />
  <circle cx="121.2" cy="88.8" r="2.2" fill="#ffffff" />
`;

export const MASCOT_BASES: Record<MascotId, MascotBase> = {
  human: {
    id: "human",
    name: "Human",
    body: `<rect x="84" y="122" width="32" height="28" rx="12" fill="#eab082" />`,
    head: `
      <circle cx="52" cy="96" r="11" fill="#f5b889" />
      <circle cx="148" cy="96" r="11" fill="#f5b889" />
      <rect x="56" y="42" width="88" height="98" rx="44" fill="url(#skinGrad)" />
      <ellipse cx="73" cy="107" rx="8" ry="5" fill="#fb7185" opacity="0.45" />
      <ellipse cx="127" cy="107" rx="8" ry="5" fill="#fb7185" opacity="0.45" />
      <path d="M 72 78 Q 82 72 90 77" fill="none" stroke="#162b40" stroke-width="4" stroke-linecap="round" />
      <path d="M 110 77 Q 118 72 128 78" fill="none" stroke="#162b40" stroke-width="4" stroke-linecap="round" />
      ${eyes}
      <path d="M 85 112 Q 100 125 115 112" fill="none" stroke="#162b40" stroke-width="4.2" stroke-linecap="round" />
    `,
  },
  fox: {
    id: "fox",
    name: "Explorer Fox",
    body: `
      <path d="M 72 150 C 40 162, 36 188, 54 198 C 68 188, 74 172, 82 160 Z" fill="#ea580c" />
      <ellipse cx="52" cy="196" rx="8" ry="5" fill="#fff7ed" />
      <path d="M 82 124 C 76 150, 78 176, 84 198 L 116 198 C 122 176, 124 150, 118 124 Q 100 136 82 124 Z" fill="#f97316" />
      <ellipse cx="100" cy="168" rx="14" ry="20" fill="#fff7ed" />
      <ellipse cx="88" cy="194" rx="9" ry="5" fill="#ea580c" />
      <ellipse cx="112" cy="194" rx="9" ry="5" fill="#ea580c" />
    `,
    head: `
      <polygon points="52,54 63,24 74,54" fill="#ea580c" />
      <polygon points="59,50 63,32 69,50" fill="#fff7ed" />
      <polygon points="126,54 137,24 148,54" fill="#ea580c" />
      <polygon points="131,50 137,32 141,50" fill="#fff7ed" />
      <rect x="58" y="46" width="84" height="76" rx="40" fill="#f97316" />
      <ellipse cx="72" cy="112" rx="16" ry="12" fill="#fff7ed" />
      <ellipse cx="128" cy="112" rx="16" ry="12" fill="#fff7ed" />
      <ellipse cx="100" cy="112" rx="18" ry="13" fill="#fff7ed" />
      ${eyes}
      <ellipse cx="100" cy="102" rx="5" ry="4" fill="#162b40" />
      <path d="M 93 112 Q 100 118 107 112" fill="none" stroke="#ea580c" stroke-width="2.5" stroke-linecap="round" />
    `,
  },
  robot: {
    id: "robot",
    name: "Buddy Bot",
    body: `
      <path d="M 48 198 C 50 156, 72 142, 100 142 C 128 142, 150 156, 152 198 Z" fill="#94a3b8" />
      <rect x="86" y="122" width="28" height="26" rx="6" fill="#cbd5e1" stroke="#64748b" stroke-width="3" />
    `,
    head: `
      <line x1="100" y1="42" x2="100" y2="28" stroke="#64748b" stroke-width="4" stroke-linecap="round" />
      <circle cx="100" cy="24" r="5.5" fill="#22d3ee" stroke="#64748b" stroke-width="2.5" />
      <rect x="56" y="42" width="88" height="96" rx="28" fill="#cbd5e1" stroke="#64748b" stroke-width="4" />
      <circle cx="50" cy="91" r="7" fill="#94a3b8" stroke="#64748b" stroke-width="3" />
      <circle cx="50" cy="91" r="2.4" fill="#64748b" />
      <circle cx="150" cy="91" r="7" fill="#94a3b8" stroke="#64748b" stroke-width="3" />
      <circle cx="150" cy="91" r="2.4" fill="#64748b" />
      <circle cx="81" cy="91" r="8" fill="#22d3ee" />
      <circle cx="119" cy="91" r="8" fill="#22d3ee" />
      <circle cx="83" cy="89" r="2.6" fill="#ecfeff" />
      <circle cx="121" cy="89" r="2.6" fill="#ecfeff" />
      <rect x="88" y="112" width="24" height="7" rx="3.5" fill="#64748b" />
    `,
  },
  owl: {
    id: "owl",
    name: "Wise Owl",
    body: `
      <ellipse cx="58" cy="156" rx="16" ry="22" fill="#818cf8" transform="rotate(-24 58 156)" />
      <ellipse cx="142" cy="156" rx="16" ry="22" fill="#818cf8" transform="rotate(24 142 156)" />
      <ellipse cx="100" cy="162" rx="34" ry="32" fill="#4f46e5" />
      <ellipse cx="100" cy="170" rx="20" ry="20" fill="#e0e7ff" />
      <path d="M 84 188 L 80 198 M 90 190 L 88 198 M 110 190 L 112 198 M 116 188 L 120 198" fill="none" stroke="#fbbf24" stroke-width="2.6" stroke-linecap="round" />
    `,
    head: `
      <polygon points="62,58 74,28 86,56" fill="#4f46e5" />
      <polygon points="114,56 126,28 138,58" fill="#818cf8" />
      <ellipse cx="100" cy="84" rx="48" ry="40" fill="#4f46e5" />
      <ellipse cx="100" cy="90" rx="34" ry="28" fill="#e0e7ff" />
      <circle cx="81" cy="91" r="13" fill="#ffffff" />
      <circle cx="119" cy="91" r="13" fill="#ffffff" />
      <circle cx="81" cy="91" r="6" fill="#162b40" />
      <circle cx="119" cy="91" r="6" fill="#162b40" />
      <circle cx="83.4" cy="88.6" r="2.4" fill="#ffffff" />
      <circle cx="121.4" cy="88.6" r="2.4" fill="#ffffff" />
      <polygon points="94,96 106,96 100,108" fill="#fbbf24" />
    `,
  },
};

export const MASCOT_OPTIONS: MascotBase[] = [
  MASCOT_BASES.human,
  MASCOT_BASES.fox,
  MASCOT_BASES.robot,
  MASCOT_BASES.owl,
];

export function isMascotId(value: string): value is MascotId {
  return value in MASCOT_BASES;
}
