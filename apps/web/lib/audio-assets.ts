import {
  PREMIUM_AUDIO_MANIFEST,
  actionCueGap,
  type PremiumAudioCueKey,
} from "./audio-manifest";
import { audioGroup, gainFromDb } from "./audio-mix";

const MAX_MASTER_VOLUME = 0.8;
const MAX_ACTIVE_SOURCES = 8;
const HIT_INTERVAL = 0.14;
const DRAW_INTERVAL = 0.084;
const BURST_INTERVAL = 0.32;
const BURST_LEVELS = [1, gainFromDb(-1.5), gainFromDb(-3), gainFromDb(-4.5)];
const TAIL_LEVEL = gainFromDb(-10);
const ROUTINE_CUES = new Set<PremiumAudioCueKey>(["credit", "draw", "advance", "access"]);
const DAMAGE_CUES = new Set<PremiumAudioCueKey>([
  "damage-net",
  "damage-meat",
  "damage-core",
]);

type ActiveSource = {
  cue: PremiumAudioCueKey;
  source: AudioBufferSourceNode;
  ordered: boolean;
  start: number;
  end: number;
};

type OrderedImpulse = {
  cue: PremiumAudioCueKey;
  start: number;
  end: number;
  gain: AudioParam;
  level: number;
  step: number;
};

export type AudioAssetEngineDependencies = {
  context: () => AudioContext | null;
  output?: (context: AudioContext, cue: PremiumAudioCueKey) => AudioNode;
  fetchAsset?: typeof fetch;
  now?: () => number;
};

export type AudioAssetPlayOptions = {
  forceFallback?: boolean;
  intensity?: number;
  delay?: number;
  preview?: boolean;
};

export function clampAudioVolume(volume: number): number {
  if (!Number.isFinite(volume)) return 0;
  return Math.min(MAX_MASTER_VOLUME, Math.max(0, volume));
}

export function boundedDamageImpulseCount(amount: number): number {
  if (!Number.isFinite(amount) || amount <= 1) return 1;
  if (amount < 3) return 2;
  return 3;
}

export class AudioAssetEngine {
  private readonly bufferCache = new Map<string, Promise<AudioBuffer>>();
  private readonly lastRequestedAt = new Map<PremiumAudioCueKey, number>();
  private readonly lastPreviewAt = new Map<PremiumAudioCueKey, number>();
  private readonly roundRobin = new Map<PremiumAudioCueKey, number>();
  private readonly activeSources: ActiveSource[] = [];
  private readonly fetchAsset: typeof fetch;
  private readonly now: () => number;
  private pumpStep = 0;
  private lastOrdered: OrderedImpulse | undefined;
  private timeline = { ready: Promise.resolve(), next: 0 };

  constructor(private readonly dependencies: AudioAssetEngineDependencies) {
    this.fetchAsset = dependencies.fetchAsset ?? ((...args) => fetch(...args));
    this.now = dependencies.now ?? Date.now;
  }

  preloadImportant(): Promise<void> {
    const context = this.dependencies.context();
    if (!context) return Promise.resolve();
    const loads = Object.entries(PREMIUM_AUDIO_MANIFEST)
      .filter(([, definition]) => definition.preload)
      .flatMap(([, definition]) => definition.files)
      .map((path) =>
        this.loadBuffer(context, path)
          .then(() => undefined)
          .catch(() => undefined),
      );
    return Promise.all(loads).then(() => undefined);
  }

  async play(
    cue: PremiumAudioCueKey,
    volume: number,
    options: AudioAssetPlayOptions = {},
  ): Promise<boolean> {
    const safeVolume = clampAudioVolume(volume);
    if (safeVolume <= 0 || options.forceFallback) return false;
    const context = this.dependencies.context();
    if (!context) return false;
    const definition = PREMIUM_AUDIO_MANIFEST[cue];
    const damage = DAMAGE_CUES.has(cue);
    const gap = options.preview ? undefined : matchCueGap(cue);
    const requestedAt = this.now();
    const requests = options.preview ? this.lastPreviewAt : this.lastRequestedAt;
    const previousRequest = requests.get(cue);
    if (
      (gap === undefined || cue === "match-start" || cue === "flatline" || definition.category === "result") &&
      previousRequest !== undefined &&
      requestedAt - previousRequest < definition.cooldownMs
    )
      return true;
    if (cue === "flatline" && !options.preview) this.resetTimeline();
    requests.set(cue, requestedAt);

    const intensity = options.intensity ?? 1;
    const count = damage
      ? boundedDamageImpulseCount(intensity)
      : cue === "draw" && Number.isFinite(intensity)
        ? Math.max(1, Math.min(5, Math.floor(intensity)))
        : 1;
    const first = this.roundRobin.get(cue) ?? 0;
    this.roundRobin.set(cue, first + count);
    if (cue === "run-start" || cue === "ice-rez") {
      requests.delete("pump");
    } else if (cue === "pump") {
      this.pumpStep =
        previousRequest !== undefined && requestedAt - previousRequest < 1200
          ? Math.min(3, this.pumpStep + 1)
          : 0;
    }
    const step = cue === "pump" ? this.pumpStep : 0;
    const requestedStart = context.currentTime + (options.delay ?? 0);
    // Load in parallel, then schedule in event order, even on a cold cache.
    // Only the scheduling step waits for its predecessor, never playback.
    const loading = Promise.all(
      Array.from({ length: count }, (_, i) =>
        this.loadBuffer(
          context,
          definition.files[(first + i) % definition.files.length]!,
        ),
      ),
    ).catch(() => null);
    const timeline = this.timeline;
    const ready = gap === undefined
      ? loading
      : Promise.all([loading, timeline.ready]).then(([buffers]) => buffers);
    if (gap !== undefined) timeline.ready = ready.then(() => undefined);
    const buffers = await ready;
    if (gap !== undefined && timeline !== this.timeline) return true;
    if (!buffers) {
      if (requests.get(cue) === requestedAt)
        requests.delete(cue);
      return false;
    }
    const start = Math.max(
      requestedStart, context.currentTime, gap === undefined ? 0 : timeline.next,
    );
    // A fan of drawn cards has tighter spacing inside the gesture. Leave
    // a full gap after its last card for the next action or payout.
    const interval = damage ? HIT_INTERVAL : DRAW_INTERVAL;
    if (gap !== undefined) timeline.next = start + (count - 1) * interval + gap;
    // Measure separate actions on the playback clock. A hand of cards is
    // one gesture even when the network delivers the entire turn at once.
    const previous = gap !== undefined ? this.lastOrdered : undefined;
    const burst = previous?.cue === cue && ROUTINE_CUES.has(cue) && start <= previous.start + BURST_INTERVAL
      ? Math.min(previous.step + 1, BURST_LEVELS.length - 1)
      : 0;
    if (previous && previous.end > start) {
      const { category } = PREMIUM_AUDIO_MANIFEST[previous.cue];
      if (
        previous.cue === "run-start" || previous.cue === "ice-rez" ||
        (definition.category === "result" && (category === "agenda" || previous.cue === "flatline"))
      ) {
        previous.gain.setTargetAtTime(previous.level * TAIL_LEVEL, start, 0.028);
      }
    }
    buffers.forEach((buffer, index) => {
      const level =
        cue === "draw"
          ? [1, 0.82, 0.74, 0.69, 0.65][index]!
          : damage
            ? Math.pow(0.84, index)
            : 1 - step * 0.125;
      const at = start + index * interval;
      const voice = this.startBuffer(
        context,
        cue,
        buffer,
        safeVolume * definition.gain * level * BURST_LEVELS[burst]!,
        at,
        1 + step * 0.045,
        gap !== undefined,
      );
      if (gap !== undefined)
        this.lastOrdered = { cue, start: at, step: burst, ...voice };
    });
    return true;
  }

  resetTimeline(): void {
    this.timeline = { ready: Promise.resolve(), next: 0 };
    this.lastOrdered = undefined;
    for (const active of [...this.activeSources]) {
      if (active.ordered && active.end > 0) {
        active.source.stop();
        active.end = 0;
      }
    }
    this.lastRequestedAt.clear();
    this.roundRobin.delete("break_subroutine");
    this.roundRobin.delete("credit");
    this.roundRobin.delete("draw");
    for (const cue of DAMAGE_CUES) this.roundRobin.delete(cue);
  }

  clearCache(): void {
    this.bufferCache.clear();
  }

  cachedAssetCount(): number {
    return this.bufferCache.size;
  }

  private loadBuffer(
    context: AudioContext,
    path: string,
  ): Promise<AudioBuffer> {
    const cached = this.bufferCache.get(path);
    if (cached) return cached;
    const pending = this.fetchAsset(path, {
      cache: "default",
      credentials: "same-origin",
    })
      .then((response) => {
        if (!response.ok) throw new Error(`Audio asset unavailable: ${path}`);
        return response.arrayBuffer();
      })
      .then((encoded) => context.decodeAudioData(encoded.slice(0)))
      .catch((error) => {
        this.bufferCache.delete(path);
        throw error;
      });
    this.bufferCache.set(path, pending);
    return pending;
  }

  private startBuffer(
    context: AudioContext,
    cue: PremiumAudioCueKey,
    buffer: AudioBuffer,
    gainValue: number,
    start: number,
    rate: number,
    ordered: boolean,
  ) {
    const end = start + buffer.duration / rate;
    this.makeRoom(start, end);
    const source = context.createBufferSource();
    const gain = context.createGain();
    source.buffer = buffer;
    if (rate !== 1) source.playbackRate.setValueAtTime(rate, start);
    const level = Math.max(0.0001, Math.min(MAX_MASTER_VOLUME, gainValue));
    gain.gain.setValueAtTime(level, start);
    source.connect(gain);
    gain.connect(
      this.dependencies.output?.(context, cue) ?? context.destination,
    );
    const active = { cue, source, start, end, ordered };
    this.activeSources.push(active);
    source.onended = () => {
      const index = this.activeSources.indexOf(active);
      if (index >= 0) this.activeSources.splice(index, 1);
      source.disconnect();
      gain.disconnect();
    };
    source.start(start);
    return { end, gain: gain.gain, level };
  }

  private makeRoom(start: number, end: number): void {
    if (this.activeSources.length < MAX_ACTIVE_SOURCES) return;
    // Concurrency can only increase at a start, including a future one
    // already scheduled before a long, immediate sound arrived.
    const overlap = this.activeSources.filter(s => s.start < end && s.end > start);
    if (overlap.length < MAX_ACTIVE_SOURCES) return;
    const times = overlap.map(s => Math.max(start, s.start)).sort((a, b) => a - b);
    for (const at of new Set(times)) {
      const playing = overlap.filter(s => s.start <= at && s.end > at);
      if (playing.length < MAX_ACTIVE_SOURCES) continue;
      const victim =
        playing.find(s => s.cue === "pump" || s.cue === "draw") ??
        playing.find(s => !s.ordered) ??
        playing.find(s => audioGroup(s.cue) === "actions") ??
        playing.find(s => PREMIUM_AUDIO_MANIFEST[s.cue].category !== "result") ??
        playing[0]!;
      victim.source.stop(at);
      victim.end = at;
    }
  }
}

function matchCueGap(cue: PremiumAudioCueKey): number | undefined {
  if (DAMAGE_CUES.has(cue)) return HIT_INTERVAL;
  if (cue === "flatline") return 0.55;
  const { category } = PREMIUM_AUDIO_MANIFEST[cue];
  if (category === "match") return 1.48;
  if (category === "turn") return 0.26;
  if (category === "result") return 0;
  return actionCueGap(cue);
}
