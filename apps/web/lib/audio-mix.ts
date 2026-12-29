export const AUDIO_GROUPS = [
  "actions",
  "warnings",
  "music",
  "menuMusic",
] as const;
export type AudioGroup = (typeof AUDIO_GROUPS)[number];
export type AudioMix = Record<AudioGroup, number>;
export const gainFromDb = (db: number) => 10 ** (db / 20);
export const DEFAULT_AUDIO_MIX: AudioMix = {
  actions: 1,
  warnings: 1,
  music: 1,
  menuMusic: 0.4,
};

export function readAudioMix(value: unknown): AudioMix {
  const mix = { ...DEFAULT_AUDIO_MIX };
  if (value && typeof value === "object") {
    for (const group of AUDIO_GROUPS) {
      const level = (value as Partial<AudioMix>)[group];
      if (typeof level === "number" && Number.isFinite(level))
        mix[group] = Math.max(0, Math.min(1, level));
    }
  }
  return mix;
}

export function audioGroup(key: string): AudioGroup {
  switch (key.replaceAll("-", "_")) {
    case "menu_music":
      return "menuMusic";
    case "match_start":
    case "game_won":
    case "game_lost":
    case "game_draw":
    case "game_end":
    case "corp_turn":
    case "runner_turn":
    case "turn":
      return "music";
    case "tag_or_damage":
    case "gain_tag":
    case "damage":
    case "damage_core":
    case "damage_net":
    case "damage_meat":
    case "flatline":
    case "shield":
    case "trace":
    case "trace_lock":
    case "trace_escape":
    case "credit_loss":
      return "warnings";
    default:
      return "actions";
  }
}

// All playing and scheduled sources share the same live volume controls.
const buses = new Map<AudioGroup, GainNode>();
let levels = DEFAULT_AUDIO_MIX;

export function setAudioMix(mix: AudioMix, enabled: boolean, master = 1) {
  const gain = enabled ? master : 0;
  levels = {
    actions: mix.actions * gain,
    warnings: mix.warnings * gain,
    music: mix.music * gain,
    menuMusic: mix.menuMusic * gain,
  };
  for (const [group, bus] of buses)
    bus.gain.setTargetAtTime(levels[group], bus.context.currentTime, 0.008);
}

export function audioOutput(context: AudioContext, key: string): AudioNode {
  const group = audioGroup(key);
  const existing = buses.get(group);
  if (existing?.context === context) return existing;
  const bus = context.createGain();
  bus.gain.setValueAtTime(levels[group], context.currentTime);
  bus.connect(context.destination);
  buses.set(group, bus);
  return bus;
}

// Keep the join envelope upstream of the live slider and background mute.
// The loop may still be decoding when the host hears the first call.
let menuBed: GainNode | undefined;
const MENU_LEVEL = gainFromDb(-3);

export function menuMusicInput(context: AudioContext): GainNode {
  if (menuBed?.context === context) return menuBed;
  menuBed = context.createGain();
  menuBed.gain.setValueAtTime(MENU_LEVEL, context.currentTime);
  menuBed.connect(audioOutput(context, "menu-music"));
  return menuBed;
}

export function lowerMenuForJoin(context: AudioContext): void {
  if (!levels.music || !levels.menuMusic) return;
  const { gain } = menuMusicInput(context);
  const now = context.currentTime;
  gain.cancelScheduledValues(now);
  gain.setTargetAtTime(MENU_LEVEL * gainFromDb(-9), now, 0.012);
  gain.setTargetAtTime(MENU_LEVEL, now + 1.25, 0.16);
}
