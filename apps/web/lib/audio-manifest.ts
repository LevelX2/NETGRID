import { gainFromDb } from "./audio-mix";

const actionClip = (names: [string, ...string[]], cooldownMs = 65, db = 0) => ({
  files: names.map((name) => `/audio/netgrid/actions/${name}.wav`) as [
    string,
    ...string[],
  ],
  gain: gainFromDb(db),
  cooldownMs,
  preload: true,
  category: "action" as const,
});

const ACTION_CLIPS = {
  credit: actionClip(["coin", "coin2"], 0),
  draw: actionClip(["slide0", "slide1", "slide2"], 0),
  install_hidden: actionClip(["slot"], 0),
  install_known: actionClip(["open"], 0),
  advance: actionClip(["advance"], 0),
  rez_card: actionClip(["rez"]),
  pump: actionClip(["pump"], 0),
  break_subroutine: actionClip(["break", "break2"], 0, -1.5),
  jack_out: actionClip(["exit"]),
  remove_tag: actionClip(["clean"]),
  trash: actionClip(["trash2"]),
  play: actionClip(["play2"]),
  ability: actionClip(["ability"]),
  repair: actionClip(["repair"]),
  credit_loss: actionClip(["loss"]),
  shield: actionClip(["shield"], 65, -0.75),
  run_stopped: actionClip(["stop"], 65, -4),
  run_success: actionClip(["success"]),
  trace: actionClip(["trace"]),
  trace_lock: actionClip(["lock"], 65, -0.5),
  trace_escape: actionClip(["escape"]),
  purge: actionClip(["purge"]),
};

export type ActionClip = keyof typeof ACTION_CLIPS;
export function isActionClip(key: string): key is ActionClip {
  return Object.hasOwn(ACTION_CLIPS, key);
}

export const PREMIUM_AUDIO_CUE_KEYS = [
  "match-start",
  "runner-turn",
  "corp-turn",
  "run-start",
  "ice-rez",
  "access",
  "gain-tag",
  "agenda-runner",
  "agenda-corp",
  "damage-net",
  "damage-meat",
  "damage-core",
  "flatline",
  "game-won",
  "game-lost",
  "game-draw",
  ...(Object.keys(ACTION_CLIPS) as ActionClip[]),
] as const;

export type PremiumAudioCueKey = (typeof PREMIUM_AUDIO_CUE_KEYS)[number];

// Minimum gaps between confirmed impulses in a burst, in seconds.
// The web event names use underscores, some WAV keys use hyphens.
const actionGaps = new Map<string, number>([
  ["play", 0.14],
  ["credit", 0.14],
  ["credit_loss", 0.14],
  ["draw", 0.14],
  ["install_hidden", 0.16],
  ["install_known", 0.16],
  ["advance", 0.18],
  ["rez_card", 0.18],
  ["ability", 0.12],
  ["repair", 0.16],
  ["trash", 0.19],
  ["agenda_corp", 0.55],
  ["trace", 0.26],
  ["trace_lock", 0.25],
  ["trace_escape", 0.24],
  ["gain_tag", 0.28],
  ["remove_tag", 0.2],
  ["shield", 0.22],
  ["purge", 0.28],
  ["run_start", 0.24],
  ["ice_rez", 0.22],
  ["pump", 0.12],
  ["break_subroutine", 0.16],
  ["run_success", 0.18],
  ["access", 0.14],
  ["agenda_runner", 0.55],
  ["jack_out", 0.24],
  ["run_stopped", 0.24],
]);

export function actionCueGap(key: string): number | undefined {
  return actionGaps.get(key.replaceAll("-", "_"));
}

export type PremiumAudioCueDefinition = {
  files: readonly [string, ...string[]];
  gain: number;
  cooldownMs: number;
  preload: boolean;
  category:
    | "action"
    | "match"
    | "turn"
    | "run"
    | "security"
    | "access"
    | "agenda"
    | "damage"
    | "result";
};

const ROOT = "/audio/netgrid";

export const PREMIUM_AUDIO_MANIFEST = {
  "match-start": {
    files: [`${ROOT}/match/match-start.wav`],
    gain: gainFromDb(-1),
    cooldownMs: 2200,
    preload: true,
    category: "match",
  },
  "runner-turn": {
    files: [`${ROOT}/turns/runner-turn.wav`],
    gain: 1,
    cooldownMs: 500,
    preload: true,
    category: "turn",
  },
  "corp-turn": {
    files: [`${ROOT}/turns/corp-turn.wav`],
    gain: 1,
    cooldownMs: 500,
    preload: true,
    category: "turn",
  },
  "run-start": {
    files: [`${ROOT}/run/run-start.wav`],
    gain: gainFromDb(-3),
    cooldownMs: 300,
    preload: true,
    category: "run",
  },
  "ice-rez": {
    files: [`${ROOT}/security/ice-rez.wav`],
    gain: gainFromDb(-3.5),
    cooldownMs: 220,
    preload: true,
    category: "security",
  },
  access: {
    files: [`${ROOT}/access/access.wav`],
    gain: 1,
    cooldownMs: 120,
    preload: true,
    category: "access",
  },
  "gain-tag": {
    files: [`${ROOT}/security/gain-tag.wav`],
    gain: 1,
    cooldownMs: 180,
    preload: true,
    category: "security",
  },
  "agenda-runner": {
    files: [`${ROOT}/agenda/agenda-stolen-descent.wav`],
    gain: gainFromDb(-4.5),
    cooldownMs: 700,
    preload: true,
    category: "agenda",
  },
  "agenda-corp": {
    files: [`${ROOT}/agenda/agenda-corp.wav`],
    gain: gainFromDb(-1.5),
    cooldownMs: 700,
    preload: true,
    category: "agenda",
  },
  "damage-net": {
    files: [`${ROOT}/damage/damage-net.wav`, `${ROOT}/damage/damage-net2.wav`],
    gain: 1,
    cooldownMs: 90,
    preload: true,
    category: "damage",
  },
  "damage-meat": {
    files: [`${ROOT}/damage/damage-meat.wav`, `${ROOT}/damage/damage-meat2.wav`],
    gain: 1,
    cooldownMs: 110,
    preload: true,
    category: "damage",
  },
  "damage-core": {
    files: [`${ROOT}/damage/damage-core.wav`, `${ROOT}/damage/damage-core2.wav`],
    gain: gainFromDb(-0.75),
    cooldownMs: 140,
    preload: true,
    category: "damage",
  },
  flatline: {
    files: [`${ROOT}/damage/flatline.wav`],
    gain: gainFromDb(-1),
    cooldownMs: 1400,
    preload: true,
    category: "damage",
  },
  "game-won": {
    files: [`${ROOT}/results/game-won-fanfare.wav`],
    gain: gainFromDb(-1.75),
    cooldownMs: 3600,
    preload: true,
    category: "result",
  },
  "game-lost": {
    files: [`${ROOT}/results/game-lost.wav`],
    gain: gainFromDb(-0.5),
    cooldownMs: 2500,
    preload: true,
    category: "result",
  },
  "game-draw": {
    files: [`${ROOT}/results/game-draw.wav`],
    gain: 1,
    cooldownMs: 1250,
    preload: true,
    category: "result",
  },
  ...ACTION_CLIPS,
} as const satisfies Record<PremiumAudioCueKey, PremiumAudioCueDefinition>;

export function isLocalPremiumAudioPath(path: string): boolean {
  return (
    path.startsWith(`${ROOT}/`) &&
    path.endsWith(".wav") &&
    !path.includes("..") &&
    !path.includes("://")
  );
}
