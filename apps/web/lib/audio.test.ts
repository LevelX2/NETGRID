import { afterEach, describe, expect, it, vi } from "vitest";

import { playMatchStartJingle } from "./audio";

describe("playMatchStartJingle", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("keeps the boot pulse, rising notes, and final chord as asset fallback", async () => {
    const oscillators: FakeOscillator[] = [];

    class FakeAudioContext {
      currentTime = 10;
      state = "running";
      destination = {};

      createOscillator() {
        const oscillator = new FakeOscillator();
        oscillators.push(oscillator);
        return oscillator;
      }

      createGain() {
        return new FakeGain();
      }
    }

    vi.stubGlobal("window", { AudioContext: FakeAudioContext });
    const fetchAsset = vi.fn<typeof fetch>(async () => {
      throw new Error("missing test asset");
    });
    vi.stubGlobal("fetch", fetchAsset);

    playMatchStartJingle(0.5);

    await vi.waitFor(() => expect(oscillators).toHaveLength(9));
    // The jingle requests its own asset first; the shared engine also preloads other cues.
    expect(fetchAsset.mock.calls[0]?.[0]).toBe(
      "/audio/netgrid/match/match-start.wav",
    );
    expect(
      oscillators.map((oscillator) => oscillator.frequency.initial),
    ).toEqual([146.83, 293.66, 440, 587.33, 880, 293.66, 440, 587.33, 880]);
    expect(oscillators[0]?.frequency.ramp).toEqual({
      value: 73.42,
      at: 10.3,
    });
    expect(
      oscillators.slice(5).map((oscillator) => oscillator.startedAt),
    ).toEqual([10.74, 10.74, 10.74, 10.74]);
  });
});

describe("action sound playback", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it.each([
    ["won", "game-won-fanfare.wav"],
    ["lost", "game-lost.wav"],
    ["draw", "game-draw.wav"],
  ] as const)("plays the %s result once on the match bus and respects mute", async (outcome, file) => {
    vi.resetModules();
    const context = testAudioContext();
    vi.stubGlobal("window", { AudioContext: context.AudioContext });
    const fetch = vi.fn(async () => ({ ok: true, arrayBuffer: async () => new ArrayBuffer(8) }));
    vi.stubGlobal("fetch", fetch);
    const { playResultSound } = await import("./audio");
    playResultSound(outcome, 0);
    expect(fetch).not.toHaveBeenCalled();
    playResultSound(outcome, 1);
    playResultSound(outcome, 1);
    await vi.waitFor(() => expect(context.sources).toHaveLength(1));
    expect(fetch.mock.calls[0]).toContain(`/audio/netgrid/results/${file}`);
    expect(context.oscillators).toHaveLength(0);
  });

  it("plays a single local coin cluster regardless of amount and respects mute", async () => {
    vi.resetModules();
    const context = testAudioContext();
    vi.stubGlobal("window", { AudioContext: context.AudioContext });
    const fetch = vi.fn(async () => ({
      ok: true,
      arrayBuffer: async () => new ArrayBuffer(8),
    }));
    vi.stubGlobal("fetch", fetch);
    const { playActionCueSound } = await import("./audio");

    playActionCueSound("credit", 0, 100);
    expect(fetch).not.toHaveBeenCalled();
    playActionCueSound("credit", 0.5, 100);
    await vi.waitFor(() => expect(context.sources).toHaveLength(1));
    expect(fetch.mock.calls[0]).toContain("/audio/netgrid/actions/coin.wav");
    expect(context.gains[0]?.gain.initial).toBe(0.5);
  });

  it("signals a lobby join with two rising calls and respects mute and volume", async () => {
    vi.resetModules();
    const context = testAudioContext();
    vi.stubGlobal("window", { AudioContext: context.AudioContext });
    const { playLobbyJoined } = await import("./audio");
    playLobbyJoined(0);
    expect(context.oscillators).toHaveLength(0);
    expect(context.gains).toHaveLength(0);
    playLobbyJoined(1);
    const bed = context.gains.find(node => node.gain.setTargetAtTime.mock.calls.length);
    expect(bed?.gain.cancelScheduledValues).toHaveBeenCalledWith(10);
    const changes = bed!.gain.setTargetAtTime.mock.calls;
    expect(changes).toHaveLength(2);
    const [duck, restore] = changes;
    expect(duck![1]).toBe(10);
    expect(restore![1]).toBeGreaterThan(10.86);
    expect(restore![0]).toBeCloseTo(10 ** (-3 / 20));
    expect(duck![0] / restore![0]).toBeCloseTo(10 ** (-9 / 20));
    const notes = context.oscillators.filter((note) => note.type === "sine");
    expect(notes).toHaveLength(4);
    expect(notes[1]!.frequency.initial).toBeGreaterThan(
      notes[0]!.frequency.initial!,
    );
    expect(notes[2]!.startedAt).toBeGreaterThan(notes[1]!.startedAt! + 0.4);
    expect(notes[3]!.frequency.initial).toBeGreaterThan(
      notes[1]!.frequency.initial!,
    );
    const peaks = () =>
      context.gains.flatMap((gain) =>
        gain.gain.ramps.slice(0, 1).map((ramp) => ramp.value),
      );
    const loud = peaks();
    expect(Math.max(...loud)).toBeGreaterThan(0.1);
    playLobbyJoined(0.5);
    expect(peaks().slice(loud.length)).toEqual(loud.map((peak) => peak / 2));
  });

  it("routes the mastered advancement through the action bus and respects mute and volume", async () => {
    vi.resetModules();
    const context = testAudioContext();
    vi.stubGlobal("window", { AudioContext: context.AudioContext });
    const { playActionCueSound } = await import("./audio");

    const fetch = vi.fn(async () => ({
      ok: true, arrayBuffer: async () => new ArrayBuffer(8),
    }));
    vi.stubGlobal("fetch", fetch);
    playActionCueSound("advance", 0);
    expect(fetch).not.toHaveBeenCalled();
    playActionCueSound("advance", 0.5);
    playActionCueSound("advance", 0.25);
    playActionCueSound("advance", 0.25, 1, { delay: 1 });
    await vi.waitFor(() => expect(context.sources).toHaveLength(3));
    expect(fetch).toHaveBeenCalledTimes(1);
    expect(fetch.mock.calls[0]).toContain("/audio/netgrid/actions/advance.wav");
    expect(context.oscillators).toHaveLength(0);
    expect(context.sources.map(s => s.startedAt)).toEqual([10, 10.18, 11]);
    expect(context.gains[0]?.gain.initial).toBe(0.5);
    expect(context.gains.at(-2)?.gain.initial).toBeCloseTo(0.25 * 10 ** (-1.5 / 20), 5);
    expect(context.gains.at(-1)?.gain.initial).toBe(0.25);
  });

  it.each([
    [3, 3],
    [12, 5],
  ])(
    "plays %i drawn cards as %i bounded paper snaps",
    async (amount, count) => {
      vi.resetModules();
      const context = testAudioContext();
      vi.stubGlobal("window", { AudioContext: context.AudioContext });
      const { playActionCueSound } = await import("./audio");

      const fetch = vi.fn<typeof globalThis.fetch>(
        async () =>
          ({
            ok: true,
            arrayBuffer: async () => new ArrayBuffer(8),
          }) as Response,
      );
      vi.stubGlobal("fetch", fetch);
      playActionCueSound("draw", 0.4, amount);
      await vi.waitFor(() => expect(context.sources).toHaveLength(count));
      expect(new Set(fetch.mock.calls.map(([url]) => url))).toEqual(
        new Set([
          "/audio/netgrid/actions/slide0.wav",
          "/audio/netgrid/actions/slide1.wav",
          "/audio/netgrid/actions/slide2.wav",
        ]),
      );
      expect(context.sources.map((source) => source.startedAt)).toEqual(
        Array.from({ length: count }, (_, i) => 10 + i * 0.084),
      );
      expect(context.gains[0]?.gain.initial).toBe(0.4);
      expect(context.gains.at(-1)?.gain.initial).toBeLessThan(0.4);
    },
  );
});

class FakeAudioParam {
  cancelScheduledValues = vi.fn<(time: number) => void>();
  setTargetAtTime = vi.fn<(value: number, time: number, constant: number) => void>();
  initial: number | null = null;
  ramp: { value: number; at: number } | null = null;
  ramps: Array<{ value: number; at: number }> = [];

  setValueAtTime(value: number) {
    this.initial = value;
  }

  exponentialRampToValueAtTime(value: number, at: number) {
    this.ramp = { value, at };
    this.ramps.push(this.ramp);
  }
}

class FakeOscillator {
  type: OscillatorType = "sine";
  frequency = new FakeAudioParam();
  startedAt: number | null = null;
  stoppedAt: number | null = null;

  connect() {}

  start(at: number) {
    this.startedAt = at;
  }

  stop(at: number) {
    this.stoppedAt = at;
  }
}

class FakeGain {
  constructor(public context?: unknown) {}
  gain = new FakeAudioParam();

  connect() {}
}

function testAudioContext() {
  const oscillators: FakeOscillator[] = [];
  const gains: FakeGain[] = [];
  const sources: FakeBufferSource[] = [];
  class ResourceAudioContext {
    currentTime = 10;
    state = "running";
    destination = {};
    sampleRate = 48000;
    async decodeAudioData() {
      return { duration: 0.21 };
    }

    createOscillator() {
      const oscillator = new FakeOscillator();
      oscillators.push(oscillator);
      return oscillator;
    }

    createGain() {
      const gain = new FakeGain(this);
      gains.push(gain);
      return gain;
    }

    createBuffer(_channels: number, length: number) {
      const samples = new Float32Array(length);
      return { getChannelData: () => samples };
    }

    createBufferSource() {
      const source = new FakeBufferSource();
      sources.push(source);
      return source;
    }

    createBiquadFilter() {
      return { type: "", frequency: new FakeAudioParam(), connect() {} };
    }
  }
  return { AudioContext: ResourceAudioContext, oscillators, gains, sources };
}

class FakeBufferSource extends FakeOscillator {
  buffer: { getChannelData: (channel: number) => Float32Array } | null = null;
}
