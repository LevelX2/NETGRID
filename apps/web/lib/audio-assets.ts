import {
  PREMIUM_AUDIO_MANIFEST,
  type PremiumAudioCueKey,
} from "./audio-manifest";

const MAX_MASTER_VOLUME = 0.8;
const MAX_ACTIVE_SOURCES = 8;
const DAMAGE_CUES = new Set<PremiumAudioCueKey>([
  "damage-net",
  "damage-meat",
  "damage-core",
]);

type ActiveSource = {
  cue: PremiumAudioCueKey;
  source: AudioBufferSourceNode;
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
  private readonly roundRobin = new Map<PremiumAudioCueKey, number>();
  private readonly activeSources: ActiveSource[] = [];
  private readonly fetchAsset: typeof fetch;
  private readonly now: () => number;
  private damageEpoch = 0;
  private pumpStep = 0;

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
    const requestedAt = this.now();
    const previousRequest = this.lastRequestedAt.get(cue);
    if (
      previousRequest !== undefined &&
      requestedAt - previousRequest < definition.cooldownMs
    )
      return true;
    this.lastRequestedAt.set(cue, requestedAt);
    if (cue === "flatline") {
      this.damageEpoch += 1;
      this.stopActiveDamageSources();
    }
    const damageEpoch = this.damageEpoch;

    const damage = DAMAGE_CUES.has(cue);
    const intensity = options.intensity ?? 1;
    const count = damage
      ? boundedDamageImpulseCount(intensity)
      : cue === "draw" && Number.isFinite(intensity)
        ? Math.max(1, Math.min(5, Math.floor(intensity)))
        : 1;
    const first = this.roundRobin.get(cue) ?? 0;
    this.roundRobin.set(cue, first + count);
    if (cue === "pump") {
      this.pumpStep =
        previousRequest !== undefined && requestedAt - previousRequest < 1200
          ? Math.min(3, this.pumpStep + 1)
          : 0;
    }
    const step = cue === "pump" ? this.pumpStep : 0;
    const requestedStart = context.currentTime + (options.delay ?? 0);
    let buffers: AudioBuffer[];
    try {
      buffers = await Promise.all(
        Array.from({ length: count }, (_, i) =>
          this.loadBuffer(
            context,
            definition.files[(first + i) % definition.files.length]!,
          ),
        ),
      );
    } catch {
      this.lastRequestedAt.delete(cue);
      return false;
    }
    if (damage && damageEpoch !== this.damageEpoch) return true;
    const start = Math.max(requestedStart, context.currentTime);
    buffers.forEach((buffer, index) => {
      const level =
        cue === "draw"
          ? [1, 0.82, 0.74, 0.69, 0.65][index]!
          : damage
            ? Math.pow(0.84, index)
            : 1 - step * 0.125;
      this.startBuffer(
        context,
        cue,
        buffer,
        safeVolume * definition.gain * level,
        start + index * (damage ? 0.14 : 0.084),
        1 + step * 0.045,
      );
    });
    return true;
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
  ): void {
    while (this.activeSources.length >= MAX_ACTIVE_SOURCES) {
      const oldest = this.activeSources.shift();
      try {
        oldest?.source.stop();
      } catch {
        // A source that already ended needs no further cleanup.
      }
    }
    const source = context.createBufferSource();
    const gain = context.createGain();
    source.buffer = buffer;
    if (rate !== 1) source.playbackRate.setValueAtTime(rate, start);
    gain.gain.setValueAtTime(Math.max(0.0001, Math.min(0.8, gainValue)), start);
    source.connect(gain);
    gain.connect(
      this.dependencies.output?.(context, cue) ?? context.destination,
    );
    const active = { cue, source };
    this.activeSources.push(active);
    source.onended = () => {
      const index = this.activeSources.indexOf(active);
      if (index >= 0) this.activeSources.splice(index, 1);
      source.disconnect();
      gain.disconnect();
    };
    source.start(start);
  }

  private stopActiveDamageSources(): void {
    for (const active of [...this.activeSources]) {
      if (!DAMAGE_CUES.has(active.cue)) continue;
      try {
        active.source.stop();
      } catch {
        // A source that already ended needs no further cleanup.
      }
    }
  }
}
