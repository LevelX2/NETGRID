import { describe, expect, it, vi } from "vitest";
import { createHash } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

import {
  AudioAssetEngine,
  boundedDamageImpulseCount,
  clampAudioVolume,
} from "./audio-assets";
import {
  PREMIUM_AUDIO_CUE_KEYS,
  PREMIUM_AUDIO_MANIFEST,
  isLocalPremiumAudioPath,
} from "./audio-manifest";

describe("premium audio manifest", () => {
  it("maps every required cue to a valid local WAV path", () => {
    expect(new Set(Object.keys(PREMIUM_AUDIO_MANIFEST))).toEqual(
      new Set(PREMIUM_AUDIO_CUE_KEYS),
    );
    for (const definition of Object.values(PREMIUM_AUDIO_MANIFEST)) {
      expect(definition.files.length).toBeGreaterThan(0);
      expect(definition.files.every(isLocalPremiumAudioPath)).toBe(true);
      for (const path of definition.files) {
        const localPath = fileURLToPath(
          new URL(`../public${path}`, import.meta.url),
        );
        expect(existsSync(localPath), localPath).toBe(true);
      }
    }
  });

  it("binds local WAVs to their provenance and checks the formerly truncated clips", () => {
    const { assets } = JSON.parse(
      readFileSync(
        new URL(
          "../public/audio/netgrid/audio-provenance.json",
          import.meta.url,
        ),
        "utf8",
      ),
    ) as {
      assets: Array<{ cueKey: string; filename: string; sha256: string }>;
    };
    for (const [cue, entry] of Object.entries(PREMIUM_AUDIO_MANIFEST)) {
      for (const path of entry.files) {
        const data = readFileSync(new URL(`../public${path}`, import.meta.url));
        expect(assets).toContainEqual(
          expect.objectContaining({
            cueKey: cue,
            filename: path.slice("/audio/netgrid/".length),
            sha256: createHash("sha256").update(data).digest("hex"),
          }),
        );
        if (
          entry.category === "action" || entry.category === "damage" || cue === "gain-tag" ||
          entry.category === "match" || entry.category === "result" ||
          [
            "corp-turn",
            "runner-turn",
            "access",
          ].includes(cue)
        ) {
          expect(data.toString("ascii", 0, 4)).toBe("RIFF");
          expect(data.readUInt32LE(24)).toBe(48000);
          expect(data.readUInt16LE(34)).toBe(16);
          expect(
            data.subarray(44 + 4800).some((byte) => byte !== 0),
            cue,
          ).toBe(true);
        }
      }
    }
  });

  it("clamps volume to the safe master range", () => {
    expect(clampAudioVolume(-1)).toBe(0);
    expect(clampAudioVolume(0.45)).toBe(0.45);
    expect(clampAudioVolume(5)).toBe(0.8);
    expect(clampAudioVolume(Number.NaN)).toBe(0);
  });

  it.each([
    [1, 1],
    [2, 2],
    [3, 3],
    [20, 3],
  ])("limits %i damage to %i controlled impulses", (amount, expected) => {
    expect(boundedDamageImpulseCount(amount)).toBe(expected);
  });
});

describe("AudioAssetEngine", () => {
  it.each(["credit", "draw", "advance", "access"] as const)(
    "softens a dense %s burst by playback time and leaves previews independent", async cue => {
      const context = new FakeAudioContext();
      const engine = new AudioAssetEngine({
        context: () => context as unknown as AudioContext,
        fetchAsset: async () => audioResponse(), now: () => 0,
      });
      await Promise.all(Array.from({ length: 5 }, () => engine.play(cue, 1)));
      await engine.play(cue, 1, { preview: true });
      context.currentTime = 6;
      await engine.play(cue, 1);
      await engine.play("ability", 1);
      await engine.play(cue, 1);
      engine.resetTimeline();
      await engine.play(cue, 1);
      const levels = context.gains.map(node => node.gain.value);
      expect(levels[0]).toBeCloseTo(0.8);
      for (const [i, db] of [0, -1.5, -3, -4.5, -4.5, 0, 0].entries())
        expect(levels[i]).toBeCloseTo(levels[0]! * 10 ** (db / 20), 5);
      expect(levels.slice(-2)).toEqual([levels[0], levels[0]]);
    },
  );

  it("counts a fan as one draw and measures the next draw from the last card", async () => {
    const context = new FakeAudioContext();
    const engine = new AudioAssetEngine({
      context: () => context as unknown as AudioContext, fetchAsset: async () => audioResponse(),
    });
    await engine.play("draw", 1, { intensity: 5 });
    context.currentTime = context.sources[4]!.startedAt! + 0.32;
    await engine.play("draw", 1);
    context.currentTime += 0.321;
    await engine.play("draw", 1);
    const levels = context.gains.map(node => node.gain.value);
    expect(levels[4]).toBeCloseTo(0.8 * 0.65, 5);
    expect(levels[5]).toBeCloseTo(0.8 * 10 ** (-1.5 / 20), 5);
    expect(levels[6]).toBe(levels[0]);
  });

  it("reduces only the overlapping run and agenda tails at the next scheduled onset", async () => {
    const context = new FakeAudioContext();
    const engine = new AudioAssetEngine({
      context: () => context as unknown as AudioContext, fetchAsset: async () => audioResponse(),
    });
    const cues = ["run-start", "ice-rez", "pump", "access", "agenda-runner", "game-won"] as const;
    await Promise.all(cues.map(cue => engine.play(cue, 1)));
    const targets = context.gains.map(({ gain }) => gain.setTargetAtTime.mock.calls);
    expect(targets.map(calls => calls.length)).toEqual([1, 1, 0, 0, 1, 0]);
    for (const i of [0, 1, 4]) {
      const [target, start, timeConstant] = targets[i]![0]!;
      expect(start).toBe(context.sources[i + 1]!.startedAt);
      expect(target / context.gains[i]!.gain.value).toBeCloseTo(10 ** (-10 / 20), 5);
      expect(timeConstant).toBeGreaterThan(0);
    }
    context.currentTime = 10;
    await engine.play("agenda-corp", 1);
    await engine.play("game-lost", 1, { preview: true });
    context.currentTime = 13;
    await engine.play("game-lost", 1);
    expect(context.gains[6]!.gain.setTargetAtTime).not.toHaveBeenCalled();
  });

  it("protects the ordered warning and result when a preview fills the last voice", async () => {
    const context = new FakeAudioContext();
    const engine = new AudioAssetEngine({
      context: () => context as unknown as AudioContext, fetchAsset: async () => audioResponse(),
    });
    await engine.play("flatline", 1);
    await engine.play("game-lost", 1);
    for (let i = 0; i < 7; i++) await engine.play("credit", 1, { preview: true });
    expect(context.sources.filter(s => s.stopped)).toEqual([context.sources[2]]);
  });

  it("keeps the opening, both handovers and the mandatory draw ordered on a cold start", async () => {
    const context = new FakeAudioContext();
    let release!: (response: Response) => void;
    const first = new Promise<Response>(resolve => { release = resolve; });
    const fetchAsset = vi.fn<typeof fetch>().mockImplementationOnce(() => first)
      .mockResolvedValue(audioResponse());
    const engine = new AudioAssetEngine({
      context: () => context as unknown as AudioContext, fetchAsset, now: () => 0,
    });
    const order = ["match-start", "corp-turn", "draw", "runner-turn", "corp-turn", "draw"] as const;
    const pending = order.map(cue => engine.play(cue, 1));
    await vi.waitFor(() => expect(context.decodeAudioData).toHaveBeenCalledTimes(4));
    expect(context.sources).toHaveLength(0);
    release(audioResponse());
    await Promise.all(pending);
    expect(starts(context)).toEqual([4000, 5480, 5740, 5880, 6140, 6400]);
    engine.resetTimeline();
    await engine.play("match-start", 1);
    expect(context.sources.slice(0, -1).every(source => source.stopped)).toBe(true);
    expect(context.sources.at(-1)?.startedAt).toBe(4);
  });

  it.each(["game-won", "game-lost", "game-draw"] as const)(
    "keeps %s after the decisive agenda independently of previews", async cue => {
      const context = new FakeAudioContext();
      const engine = new AudioAssetEngine({
        context: () => context as unknown as AudioContext, fetchAsset: async () => audioResponse(), now: () => 0,
      });
      await engine.play(cue, 1, { preview: true });
      await engine.play(cue, 1, { preview: true });
      await Promise.all([engine.play("agenda-runner", 1), engine.play(cue, 1), engine.play(cue, 1)]);
      expect(starts(context)).toEqual([4000, 4000, 4550]);
      engine.resetTimeline();
      expect(context.sources.map(source => source.stopped)).toEqual([false, true, true]);
    },
  );

  it.each(["damage-net", "damage-meat", "damage-core"] as const)(
    "alternates %s contacts without changing the three-hit rhythm", async cue => {
      const context = new FakeAudioContext();
      const engine = new AudioAssetEngine({
        context: () => context as unknown as AudioContext, fetchAsset: async () => audioResponse(),
      });
      await engine.play(cue, 0.5, { intensity: 8 });
      const [a, b, c] = context.sources.map(s => s.buffer);
      expect(b).not.toBe(a);
      expect(c).toBe(a);
      expect(starts(context)).toEqual([4000, 4140, 4280]);
      engine.resetTimeline();
      await engine.play(cue, 0.5);
      expect(context.sources.at(-1)?.buffer).toBe(a);
    },
  );

  it("orders the bid, lock, protection, residual hit and release across cold loads", async () => {
    const context = new FakeAudioContext();
    let release!: (response: Response) => void;
    const first = new Promise<Response>(resolve => { release = resolve; });
    const fetchAsset = vi.fn<typeof fetch>().mockImplementationOnce(() => first)
      .mockResolvedValue(audioResponse());
    const engine = new AudioAssetEngine({
      context: () => context as unknown as AudioContext, fetchAsset,
    });
    const cues = ["trace", "trace_lock", "shield", "damage-net", "gain-tag", "remove_tag", "purge"] as const;
    const queued = cues.map(cue => engine.play(cue, 1));
    await vi.waitFor(() => expect(context.decodeAudioData).toHaveBeenCalledTimes(6));
    expect(context.sources).toHaveLength(0);
    release(audioResponse());
    await Promise.all(queued);
    expect(starts(context)).toEqual([4000, 4260, 4510, 4730, 4870, 5150, 5350]);
  });

  it("keeps a play, three draws, a payout and the next action in order on first load", async () => {
    const context = new FakeAudioContext();
    let release!: (response: Response) => void;
    const first = new Promise<Response>(resolve => { release = resolve; });
    const fetchAsset = vi.fn<typeof fetch>()
      .mockImplementationOnce(() => first)
      .mockResolvedValue(audioResponse());
    const engine = new AudioAssetEngine({
      context: () => context as unknown as AudioContext, fetchAsset,
    });
    const queued = [
      engine.play("play", 1),
      engine.play("draw", 1, { intensity: 3 }),
      engine.play("credit", 1, { intensity: 9 }),
      engine.play("install_hidden", 1),
    ];
    await vi.waitFor(() => expect(context.decodeAudioData).toHaveBeenCalledTimes(5));
    expect(context.sources).toHaveLength(0);
    release(audioResponse());
    await Promise.all(queued);
    expect(starts(context)).toEqual([4000, 4140, 4224, 4308, 4448, 4588]);
  });

  it("alternates the tokens per payout, independently of amount, and restarts on a new timeline", async () => {
    const context = new FakeAudioContext();
    const fetchAsset = vi.fn<typeof fetch>().mockResolvedValue(audioResponse());
    const engine = new AudioAssetEngine({
      context: () => context as unknown as AudioContext, fetchAsset, now: () => 0,
    });
    for (const intensity of [1, 9, 2, 1]) await engine.play("credit", 1, { intensity });
    expect(starts(context)).toEqual([4000, 4140, 4280, 4420]);
    expect(fetchAsset.mock.calls.map(([url]) => url)).toEqual(PREMIUM_AUDIO_MANIFEST.credit.files);
    const [a, b, c, d] = context.sources.map(s => s.buffer);
    expect(a).not.toBe(b);
    expect(c).toBe(a);
    expect(d).toBe(b);
    await engine.play("credit", 1);
    engine.resetTimeline();
    await engine.play("credit", 1);
    expect(context.sources.at(-1)?.buffer).toBe(a);
  });

  it("leaves space for scoring after advancement and before a win", async () => {
    const context = new FakeAudioContext();
    const engine = new AudioAssetEngine({
      context: () => context as unknown as AudioContext, fetchAsset: async () => audioResponse(),
    });
    await Promise.all([
      engine.play("advance", 1), engine.play("agenda-corp", 1), engine.play("game-won", 1),
    ]);
    expect(starts(context)).toEqual([4000, 4180, 4730]);
  });

  it("preloads the complete run including both breaks and every outcome", async () => {
    const context = new FakeAudioContext();
    const fetchAsset = vi.fn<typeof fetch>().mockResolvedValue(audioResponse());
    const engine = new AudioAssetEngine({
      context: () => context as unknown as AudioContext, fetchAsset,
    });
    await engine.preloadImportant();
    const requests = fetchAsset.mock.calls.length;
    for (const cue of [
      "run-start", "ice-rez", "pump", "break_subroutine", "break_subroutine",
      "run_success", "access", "agenda-runner", "jack_out", "run_stopped",
    ] as const) {
      await engine.play(cue, 1);
    }
    expect(fetchAsset).toHaveBeenCalledTimes(requests);
    expect(context.sources).toHaveLength(10);
  });

  it("keeps a cold run in order, even when the first request finishes last", async () => {
    const context = new FakeAudioContext();
    let release!: (response: Response) => void;
    const first = new Promise<Response>((resolve) => { release = resolve; });
    const fetchAsset = vi.fn<typeof fetch>()
      .mockImplementationOnce(() => first)
      .mockResolvedValue(audioResponse());
    const engine = new AudioAssetEngine({
      context: () => context as unknown as AudioContext, fetchAsset, now: () => 0,
    });
    const run = [
      "run-start", "ice-rez", "pump", "pump", "pump", "pump",
      "break_subroutine", "break_subroutine", "run_success", "access", "agenda-runner", "game-won",
    ] as const;
    const queued = run.map(cue => engine.play(cue, 1));
    await vi.waitFor(() => expect(context.decodeAudioData).toHaveBeenCalledTimes(8));
    expect(context.sources).toHaveLength(0);
    expect(fetchAsset.mock.calls.slice(3, 5).map(([file]) => file)).toEqual(
      PREMIUM_AUDIO_MANIFEST.break_subroutine.files,
    );
    context.currentTime = 5;
    release(audioResponse());
    await Promise.all(queued);
    expect(starts(context)).toEqual([
      5000, 5240, 5460, 5580, 5700, 5820, 5940, 6100, 6260, 6440, 6580, 7130,
    ]);
    expect(context.sources.some(source => source.stopped)).toBe(false);
    context.currentTime = 11;
    await engine.play("run-start", 1);
    expect(context.sources.at(-1)?.startedAt).toBe(11);
  });

  it("spaces mixed hits consistently on first load and from cache", async () => {
    const context = new FakeAudioContext();
    const engine = new AudioAssetEngine({
      context: () => context as unknown as AudioContext, fetchAsset: async () => audioResponse(),
    });
    for (const time of [4, 6]) {
      context.currentTime = time;
      await Promise.all([
        engine.play("damage-core", 1),
        engine.play("damage-net", 1, { intensity: 2 }),
        engine.play("damage-meat", 1),
      ]);
    }
    expect(starts(context)).toEqual([4000, 4140, 4280, 4420, 6000, 6140, 6280, 6420]);
  });

  it("cancels pending loads and scheduled sources on undo without delaying the next run", async () => {
    const context = new FakeAudioContext();
    const engine = new AudioAssetEngine({
      context: () => context as unknown as AudioContext, fetchAsset: async () => audioResponse(),
    });
    await engine.play("run-start", 1);
    await engine.play("ice-rez", 1);
    const pending = engine.play("run_stopped", 1);
    engine.resetTimeline();
    await Promise.all([pending, engine.play("jack_out", 1)]);
    expect(starts(context)).toEqual([4000, 4240, 4000]);
    expect(context.sources.map(s => s.stopped)).toEqual([true, true, false]);
  });

  it("keeps distinct accesses while previews retain their cooldown", async () => {
    const context = new FakeAudioContext();
    const engine = new AudioAssetEngine({
      context: () => context as unknown as AudioContext, fetchAsset: async () => audioResponse(),
      now: () => 0,
    });
    await engine.play("access", 1, { preview: true });
    await engine.play("access", 1, { preview: true });
    await engine.play("access", 1);
    await engine.play("access", 1);
    expect(starts(context)).toEqual([4000, 4000, 4140]);
  });

  it("prioritizes flatline over a queued run, then leaves space before the result", async () => {
    const context = new FakeAudioContext();
    const engine = new AudioAssetEngine({
      context: () => context as unknown as AudioContext, fetchAsset: async () => audioResponse(),
      now: () => 0,
    });
    await engine.play("access", 1);
    await engine.play("damage-net", 1, { intensity: 2 });
    await Promise.all([engine.play("flatline", 1), engine.play("game-lost", 1)]);
    expect(context.sources.map(s => s.stopped)).toEqual([true, true, true, false, false]);
    expect(starts(context).slice(-2)).toEqual([4000, 4550]);
    const flatline = context.gains[3]!.gain;
    expect(flatline.setTargetAtTime).toHaveBeenCalledWith(
      flatline.value * 10 ** (-10 / 20), context.sources[4]!.startedAt, 0.028,
    );
    engine.resetTimeline();
    await engine.play("game-lost", 1);
    expect(context.sources.at(-1)?.startedAt).toBe(4);
  });

  it("only preempts voices that coincide and favors a run outcome over a boost", async () => {
    const context = new FakeAudioContext();
    const engine = new AudioAssetEngine({
      context: () => context as unknown as AudioContext, fetchAsset: async () => audioResponse(),
    });
    await engine.play("run_success", 1);
    await engine.play("pump", 1);
    for (let i = 0; i < 7; i++) await engine.play("credit", 1, { preview: true });
    expect(context.sources.filter(s => s.stopped)).toEqual([context.sources[1]]);
  });

  it("caches a decoded asset across later playback", async () => {
    const context = new FakeAudioContext();
    const fetchAsset = vi.fn<typeof fetch>(async () => audioResponse());
    let now = 1000;
    const engine = new AudioAssetEngine({
      context: () => context as unknown as AudioContext,
      fetchAsset: fetchAsset as unknown as typeof fetch,
      now: () => now,
    });

    expect(await engine.play("access", 0.5)).toBe(true);
    now += 1000;
    expect(await engine.play("access", 0.5)).toBe(true);

    expect(fetchAsset.mock.calls.map(([url]) => url)).toEqual([
      "/audio/netgrid/access/access.wav",
    ]);
    expect(context.sources).toHaveLength(2);
    expect(context.sources.every((source) => source.startedAt !== null)).toBe(
      true,
    );
    expect(context.sources[0]!.buffer).toBe(context.sources[1]!.buffer);
    expect(context.decodeAudioData).toHaveBeenCalledTimes(1);
    expect(engine.cachedAssetCount()).toBe(1);
  });

  it("reports a missing asset so the caller can use the synthetic fallback", async () => {
    const context = new FakeAudioContext();
    const engine = new AudioAssetEngine({
      context: () => context as unknown as AudioContext,
      fetchAsset: vi.fn(async () =>
        audioResponse(false),
      ) as unknown as typeof fetch,
    });

    expect(await engine.play("access", 0.5)).toBe(false);
    expect(engine.cachedAssetCount()).toBe(0);
  });

  it("reports a decode error so the caller can use the synthetic fallback", async () => {
    const context = new FakeAudioContext();
    context.decodeAudioData.mockRejectedValueOnce(new Error("bad wav"));
    const engine = new AudioAssetEngine({
      context: () => context as unknown as AudioContext,
      fetchAsset: vi.fn(async () => audioResponse()) as unknown as typeof fetch,
    });

    expect(await engine.play("damage-net", 0.5, { intensity: 2 })).toBe(false);
    expect(context.sources).toHaveLength(0);
  });

  it("does not start the match cue twice inside its cooldown", async () => {
    const context = new FakeAudioContext();
    const engine = new AudioAssetEngine({
      context: () => context as unknown as AudioContext,
      fetchAsset: vi.fn(async () => audioResponse()) as unknown as typeof fetch,
      now: () => 1000,
    });

    expect(await engine.play("match-start", 0.5)).toBe(true);
    expect(await engine.play("match-start", 0.5)).toBe(true);
    expect(context.sources).toHaveLength(1);
  });

  it("uses at most three sources for high damage values", async () => {
    const context = new FakeAudioContext();
    const engine = new AudioAssetEngine({
      context: () => context as unknown as AudioContext,
      fetchAsset: vi.fn(async () => audioResponse()) as unknown as typeof fetch,
    });

    expect(await engine.play("damage-core", 0.5, { intensity: 20 })).toBe(true);
    expect(context.sources).toHaveLength(3);
  });

  it("softens rapid boosts, raises their pitch and resets after a pause", async () => {
    const context = new FakeAudioContext();
    let now = 0;
    const engine = new AudioAssetEngine({
      context: () => context as unknown as AudioContext,
      fetchAsset: async () => audioResponse(),
      now: () => now,
    });
    for (const t of [0, 250, 500, 750, 1000, 2500]) {
      now = t;
      await engine.play("pump", 0.5);
    }
    expect(context.gains.map((g) => g.gain.value)).toEqual([
      0.5, 0.4375, 0.375, 0.3125, 0.3125, 0.5,
    ]);
    expect(context.sources[3]?.playbackRate.value).toBeCloseTo(1.135);
    expect(context.sources[5]?.playbackRate.value).toBe(1);
  });

  it("spreads a delayed draw and rotates through the three paper recordings", async () => {
    const context = new FakeAudioContext();
    const fetchAsset = vi.fn(async (_url: RequestInfo | URL) =>
      audioResponse(),
    );
    const engine = new AudioAssetEngine({
      context: () => context as unknown as AudioContext,
      fetchAsset,
    });
    await engine.play("draw", 0.45, { intensity: 2, delay: 0.14 });
    await engine.play("draw", 0.45);
    expect(fetchAsset.mock.calls.map(([url]) => url)).toEqual(
      PREMIUM_AUDIO_MANIFEST.draw.files,
    );
    expect(context.sources[0]?.startedAt).toBeCloseTo(4.14);
    expect(context.sources[1]?.startedAt).toBeCloseTo(4.224);
  });

  it("lets flatline stop active damage and suppress a pending damage load", async () => {
    const context = new FakeAudioContext();
    let resolveFirstFetch: ((response: Response) => void) | undefined;
    const firstFetch = new Promise<Response>((resolve) => {
      resolveFirstFetch = resolve;
    });
    const fetchAsset = vi
      .fn<typeof fetch>()
      .mockImplementationOnce(() => firstFetch)
      .mockResolvedValue(audioResponse());
    let now = 1000;
    const engine = new AudioAssetEngine({
      context: () => context as unknown as AudioContext,
      fetchAsset,
      now: () => now,
    });

    const pendingDamage = engine.play("damage-net", 0.5, { intensity: 3 });
    now += 1000;
    expect(await engine.play("flatline", 0.5)).toBe(true);
    resolveFirstFetch?.(audioResponse());
    expect(await pendingDamage).toBe(true);

    expect(context.sources).toHaveLength(1);
    expect(context.sources[0]!.startedAt).not.toBeNull();
    expect(fetchAsset.mock.calls.map(([url]) => url)).toEqual([
      ...PREMIUM_AUDIO_MANIFEST["damage-net"].files,
      ...PREMIUM_AUDIO_MANIFEST.flatline.files,
    ]);
  });
});

function starts(context: FakeAudioContext) {
  return context.sources.map(s => Math.round(s.startedAt! * 1000));
}

function audioResponse(ok = true): Response {
  return {
    ok,
    arrayBuffer: async () => new ArrayBuffer(8),
  } as Response;
}

class FakeAudioParam {
  value = 1;
  setTargetAtTime = vi.fn<(value: number, time: number, constant: number) => void>();
  setValueAtTime(value: number) {
    this.value = value;
  }
}

class FakeGain {
  gain = new FakeAudioParam();
  connect() {}
  disconnect() {}
}

class FakeSource {
  playbackRate = new FakeAudioParam();
  buffer: AudioBuffer | null = null;
  onended: (() => void) | null = null;
  startedAt: number | null = null;
  stopped = false;
  connect() {}
  disconnect() {}
  start(at: number) {
    this.startedAt = at;
  }
  stop() {
    this.stopped = true;
  }
}

class FakeAudioContext {
  currentTime = 4;
  destination = {};
  sources: FakeSource[] = [];
  gains: FakeGain[] = [];
  decodeAudioData = vi.fn(async () => ({ duration: 1 }) as AudioBuffer);

  createBufferSource() {
    const source = new FakeSource();
    this.sources.push(source);
    return source;
  }

  createGain() {
    const gain = new FakeGain();
    this.gains.push(gain);
    return gain;
  }
}
