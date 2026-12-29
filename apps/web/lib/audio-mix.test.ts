import { describe, expect, it, vi } from "vitest";
import {
  audioGroup,
  audioOutput,
  DEFAULT_AUDIO_MIX,
  lowerMenuForJoin,
  menuMusicInput,
  readAudioMix,
  setAudioMix,
} from "./audio-mix";

describe("live audio mix", () => {
  it("accepts existing volume preferences and bounds each new slider independently", () => {
    expect(readAudioMix(undefined)).toMatchObject(DEFAULT_AUDIO_MIX);
    expect(
      readAudioMix({ warnings: -0.5, actions: 1.2, music: 0.4 }),
    ).toMatchObject({
      warnings: 0,
      actions: 1,
      music: 0.4,
      menuMusic: DEFAULT_AUDIO_MIX.menuMusic,
    });
    expect(readAudioMix({ warnings: NaN, actions: "1" })).toEqual(
      DEFAULT_AUDIO_MIX,
    );
  });
  it("uses the same group for the lab and match events", () => {
    for (const cue of [
      "damage_core",
      "damage_net",
      "damage_meat",
      "gain_tag",
      "shield",
      "trace",
      "trace_lock",
      "trace_escape",
      "flatline",
      "credit_loss",
    ]) {
      expect(audioGroup(cue)).toBe("warnings");
      expect(audioGroup(cue.replaceAll("_", "-"))).toBe("warnings");
    }
    for (const cue of [
      "corp_turn",
      "runner-turn",
      "game-won",
      "game-lost",
      "game-draw",
      "match-start",
      "game_end",
    ])
      expect(audioGroup(cue)).toBe("music");
    for (const cue of ["credit", "install_hidden", "advance", "ice-rez", "remove_tag", "purge"])
      expect(audioGroup(cue)).toBe("actions");
  });
  it("updates already connected groups and respects mute", () => {
    const context = {
      currentTime: 3,
      destination: {},
      createGain: () => ({
        context,
        connect: vi.fn(),
        gain: { setValueAtTime: vi.fn(), setTargetAtTime: vi.fn() },
      }),
    } as unknown as AudioContext;
    const actions = audioOutput(context, "draw") as GainNode;
    expect(audioOutput(context, "credit")).toBe(actions);
    const warnings = audioOutput(context, "damage-net") as GainNode;
    const music = audioOutput(context, "match-start") as GainNode;
    const menu = audioOutput(context, "menu-music") as GainNode;
    expect(new Set([actions, warnings, music, menu]).size).toBe(4);
    for (const bus of [actions, warnings, music, menu])
      expect(bus.connect).toHaveBeenCalledWith(context.destination);
    const lastGain = (bus: GainNode) =>
      vi.mocked(bus.gain.setTargetAtTime).mock.lastCall?.[0];
    const levels = {
      actions: 0.7,
      warnings: 0.25,
      music: 0.45,
      menuMusic: 0.2,
    };
    setAudioMix(levels, true);
    for (const [bus, value] of [
      [actions, 0.7],
      [warnings, 0.25],
      [music, 0.45],
      [menu, 0.2],
    ] as const)
      expect(lastGain(bus)).toBe(value);
    setAudioMix(levels, true, 0.5);
    expect(lastGain(menu)).toBe(0.1);
    expect(lastGain(warnings)).toBe(0.125);
    expect(lastGain(actions)).toBe(0.35);
    expect(lastGain(music)).toBe(0.225);
    setAudioMix(levels, false);
    for (const bus of [actions, warnings, music, menu])
      expect(lastGain(bus)).toBe(0);
    setAudioMix(DEFAULT_AUDIO_MIX, true);
  });

  it("keeps the join envelope separate from the music sliders, including mute", () => {
    const context = {
      currentTime: 9,
      destination: {},
      createGain: () => ({
        context,
        connect: vi.fn(),
        gain: {
          setValueAtTime: vi.fn(), setTargetAtTime: vi.fn(), cancelScheduledValues: vi.fn(),
        },
      }),
    } as unknown as AudioContext;
    const bed = menuMusicInput(context);
    const bus = audioOutput(context, "menu-music") as GainNode;
    expect(bed.connect).toHaveBeenCalledWith(bus);
    expect(bus.connect).toHaveBeenCalledWith(context.destination);
    for (const group of ["music", "menuMusic"]) {
      setAudioMix({ ...DEFAULT_AUDIO_MIX, [group]: 0 }, true);
      lowerMenuForJoin(context);
    }
    setAudioMix(DEFAULT_AUDIO_MIX, false);
    lowerMenuForJoin(context);
    expect(bed.gain.setTargetAtTime).not.toHaveBeenCalled();
    setAudioMix(DEFAULT_AUDIO_MIX, true, 0.5);
    lowerMenuForJoin(context);
    expect(bed.gain.setTargetAtTime).toHaveBeenCalledTimes(2);
    setAudioMix(DEFAULT_AUDIO_MIX, false);
    expect(bus.gain.setTargetAtTime).toHaveBeenLastCalledWith(0, 9, 0.008);
    expect(bed.gain.setTargetAtTime).toHaveBeenCalledTimes(2);
    setAudioMix(DEFAULT_AUDIO_MIX, true);
  });
});
