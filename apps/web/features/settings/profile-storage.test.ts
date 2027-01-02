import { describe, it, expect, vi } from "vitest";
import { isProfileOptions } from "@netgrid/shared";
import {
  DEFAULT_GAMEPLAY_PREFERENCES,
  parseGameplayPreferences,
} from "./useGameplayPreferences";
import { DEFAULT_SCALE_SETTINGS } from "../../lib/player-defaults";
import { parseScaleSettings } from "../cards/usePersistentCardScaleSettings";
import { parseAudioPreferences } from "./useAudioPreferences";
import {
  ACTION_CARD_PREVIEW_STORAGE_KEY,
  AUDIO_STORAGE_KEY,
  BACKGROUND_MUTE_STORAGE_KEY,
  CARD_SIZE_SETTINGS_STORAGE_KEY,
} from "../../lib/storage-keys";
import { profileGroup, createProfilePreference } from "./profile-storage";

const config = {
  key: "gameplay",
  defaultValue: DEFAULT_GAMEPLAY_PREFERENCES,
  parse: parseGameplayPreferences,
  serialize: JSON.stringify,
};
describe("profile preferences", () => {
  it("stores installation duration independently of the switch and validates its limits", () => {
    expect(parseGameplayPreferences("{}")).toMatchObject({
      installHighlightEnabled: true, installHighlightSeconds: 10,
    });
    for (const seconds of [1, 10, 30, 0, 31, 1.5, "10"]) {
      const gameplay = JSON.stringify({
        ...DEFAULT_GAMEPLAY_PREFERENCES,
        installHighlightEnabled: false,
        installHighlightSeconds: seconds,
      });
      const valid = [1, 10, 30].includes(Number(seconds)) && typeof seconds === "number";
      expect(isProfileOptions({ gameplay })).toBe(valid);
      if (valid) expect(parseGameplayPreferences(gameplay)).toMatchObject({
        installHighlightEnabled: false, installHighlightSeconds: seconds,
      });
      else expect(() => parseGameplayPreferences(gameplay)).toThrow("invalid_install_highlight_seconds");
    }
  });
  it("stores the three window hold levels and preserves the previous personal pause choice", () => {
    for (const windowHoldMode of ["off", "normal", "reinforced"] as const) {
      const raw = JSON.stringify({
        ...DEFAULT_GAMEPLAY_PREFERENCES,
        windowHoldMode,
      });
      expect(isProfileOptions({ gameplay: raw })).toBe(true);
      expect(parseGameplayPreferences(raw).windowHoldMode).toBe(windowHoldMode);
    }
    const { windowHoldMode: _, ...fields } = DEFAULT_GAMEPLAY_PREFERENCES;
    const previous = JSON.stringify({
      ...fields,
      priorityWindowHoldEnabled: true,
    });
    expect(isProfileOptions({ gameplay: previous })).toBe(true);
    expect(parseGameplayPreferences(previous).windowHoldMode).toBe("normal");
    expect(
      isProfileOptions({
        gameplay: JSON.stringify({ ...fields, windowHoldMode: "unknown" }),
      }),
    ).toBe(false);
    expect(DEFAULT_GAMEPLAY_PREFERENCES.windowHoldMode).toBe("off");
    expect(() => parseGameplayPreferences(JSON.stringify({ windowHoldMode: "unknown" })))
      .toThrow("invalid_window_hold_mode");
  });
  it("accepts only explicit switches for following the active card", () => {
    expect(profileGroup(ACTION_CARD_PREVIEW_STORAGE_KEY)).toBe(
      "actionCardPreview",
    );
    for (const raw of ["true", "false"])
      expect(isProfileOptions({ actionCardPreview: raw })).toBe(true);
    expect(isProfileOptions({ actionCardPreview: "yes" })).toBe(false);
  });
  it("preserves profile audio levels and keeps background mute device-specific", async () => {
    const initial = {
      enabled: false,
      volume: 0.73,
      mix: { actions: 0, warnings: 0.88, music: 0.03, menuMusic: 0.67 },
    };
    const save = vi.fn(async (group: string, raw: string) => {
      expect(isProfileOptions({ [group]: raw })).toBe(true);
    });
    const store = createProfilePreference(
      {
        key: AUDIO_STORAGE_KEY,
        defaultValue: initial,
        parse: parseAudioPreferences,
        serialize: JSON.stringify,
      },
      { values: { audio: JSON.stringify(initial) }, save },
      "audio",
    );
    expect(profileGroup(AUDIO_STORAGE_KEY)).toBe("audio");
    expect(profileGroup(BACKGROUND_MUTE_STORAGE_KEY)).toBeUndefined();
    expect(store.getSnapshot().value).toMatchObject(initial);
    expect(save).not.toHaveBeenCalled();
    store.update((v) => ({ ...v, enabled: true }));
    store.update((v) => ({ ...v, volume: 0.19 }));
    await vi.waitFor(() => expect(store.getSnapshot().loaded).toBe(true));
    expect(save).toHaveBeenCalledTimes(1);
    expect(store.getSnapshot().value).toMatchObject({
      ...initial,
      enabled: true,
      volume: 0.19,
    });
    const [group, raw] = save.mock.calls[0]!;
    expect(group).toBe("audio");
    expect(JSON.parse(raw)).toMatchObject({
      ...initial,
      enabled: true,
      volume: 0.19,
    });
  });
  it("starts with floating actions and preserves an explicitly docked panel", () => {
    expect(parseGameplayPreferences("{}")).toMatchObject({
      handPlacement: "desktop",
      actionPanelMode: "floating",
    });
    // Older profiles still contain the removed layout choices.
    const stored = parseGameplayPreferences(
      '{"handPlacement":"board","fortColumns":false,"handInfo":false,"resourceStripMode":"off","actionPanelMode":"docked"}',
    );
    expect(stored).toEqual({
      ...DEFAULT_GAMEPLAY_PREFERENCES,
      handPlacement: "board",
      actionPanelMode: "docked",
    });
  });
  it("accepts gameplay settings with and without the board view", () => {
    const { boardView, ...earlier } = DEFAULT_GAMEPLAY_PREFERENCES;
    expect(boardView).toBe("tall");
    const wide = JSON.stringify({ ...earlier, boardView: "wide" });
    for (const raw of [JSON.stringify(earlier), wide])
      expect(isProfileOptions({ gameplay: raw })).toBe(true);
    expect(parseGameplayPreferences(JSON.stringify(earlier)).boardView).toBe(
      "tall",
    );
    expect(parseGameplayPreferences(wide).boardView).toBe("wide");
    expect(
      isProfileOptions({
        gameplay: JSON.stringify({ ...earlier, boardView: "flat" }),
      }),
    ).toBe(false);
  });
  it("loads the same adaptive ranges for an empty profile and missing zones without saving them", () => {
    const save = vi.fn();
    const store = createProfilePreference(
      {
        key: CARD_SIZE_SETTINGS_STORAGE_KEY,
        defaultValue: DEFAULT_SCALE_SETTINGS,
        parse: parseScaleSettings,
        serialize: JSON.stringify,
      },
      { values: {}, save },
      "sizes",
    );
    expect(store.getSnapshot().value).toEqual(DEFAULT_SCALE_SETTINGS);
    expect(save).not.toHaveBeenCalled();
    expect(parseScaleSettings("{}")).toEqual(DEFAULT_SCALE_SETTINGS);
    expect(parseScaleSettings(JSON.stringify(DEFAULT_SCALE_SETTINGS))).toEqual(
      DEFAULT_SCALE_SETTINGS,
    );
    expect(
      isProfileOptions({
        gameplay: JSON.stringify(DEFAULT_GAMEPLAY_PREFERENCES),
        sizes: JSON.stringify(DEFAULT_SCALE_SETTINGS),
      }),
    ).toBe(true);
  });
  it("takes over the fort and hand maximum of a profile with sizes per zone", () => {
    const earlier = {
      minimums: { boardPercent: 40, rigPercent: 25, handPercent: 40 },
      tooltipPercent: 135,
      handPercent: 90,
      archivePercent: 25,
      zonePercent: 25,
      boardPercent: 80,
      rigPercent: 70,
      specialZonePercent: 25,
    };
    expect(isProfileOptions({ sizes: JSON.stringify(earlier) })).toBe(true);
    expect(parseScaleSettings(JSON.stringify(earlier))).toEqual({
      tooltipPercent: 135,
      handPercent: 90,
      boardPercent: 80,
    });
    expect(
      parseScaleSettings(
        JSON.stringify({ ...earlier, handPercent: 40, boardPercent: 25 }),
      ),
    ).toMatchObject({ handPercent: 60, boardPercent: 65 });
    for (const invalid of [
      { rigPercent: 20 },
      { minimums: { handPercent: 35 } },
      { minimums: { boardPercent: 85 } },
      { extraPercent: 100 },
    ])
      expect(
        isProfileOptions({ sizes: JSON.stringify({ ...earlier, ...invalid }) }),
      ).toBe(false);
  });
  it("raises unreadable sizes to the readable minimum", () => {
    const sizes = { tooltipPercent: 135, handPercent: 60, boardPercent: 65 };
    expect(parseScaleSettings(JSON.stringify(sizes))).toEqual(sizes);
    expect(isProfileOptions({ sizes: JSON.stringify(sizes) })).toBe(true);
    for (const invalid of [
      { boardPercent: 60 },
      { handPercent: 55 },
      { tooltipPercent: 45 },
      { boardPercent: 175 },
    ]) {
      const raw = JSON.stringify({ ...sizes, ...invalid });
      expect(isProfileOptions({ sizes: raw })).toBe(false);
      const normalized = parseScaleSettings(raw);
      expect(isProfileOptions({ sizes: JSON.stringify(normalized) })).toBe(
        true,
      );
    }
  });
  it("serializes edits during a pending save and isolates a different profile", async () => {
    let finish!: () => void;
    const pending = new Promise<void>((resolve) => {
      finish = resolve;
    });
    const save = vi
      .fn()
      .mockReturnValueOnce(pending)
      .mockResolvedValue(undefined);
    const first = createProfilePreference(
      config,
      { values: {}, save },
      "gameplay",
    );
    first.update((v) => ({ ...v, topbarStickyEnabled: false }));
    await Promise.resolve();
    first.update((v) => ({ ...v, autoDiscardEnabled: false }));
    expect(first.getSnapshot().loaded).toBe(false);
    expect(save).toHaveBeenCalledTimes(1);
    const secondSave = vi.fn(async (_group: string, _raw: string) => {});
    const second = createProfilePreference(
      config,
      {
        values: {
          gameplay: JSON.stringify({
            ...DEFAULT_GAMEPLAY_PREFERENCES,
            topbarStickyEnabled: true,
            autoDiscardEnabled: true,
          }),
        },
        save: secondSave,
      },
      "gameplay",
    );
    finish();
    await vi.waitFor(() => expect(first.getSnapshot().loaded).toBe(true));
    expect(first.getSnapshot().value).toMatchObject({
      topbarStickyEnabled: false,
      autoDiscardEnabled: false,
    });
    expect(second.getSnapshot().value).toMatchObject({
      topbarStickyEnabled: true,
      autoDiscardEnabled: true,
    });
    expect(save).toHaveBeenCalledTimes(2);
    expect(secondSave).not.toHaveBeenCalled();
    const [group, raw] = save.mock.lastCall!;
    expect(group).toBe("gameplay");
    expect(JSON.parse(raw)).toMatchObject({
      topbarStickyEnabled: false,
      autoDiscardEnabled: false,
    });
  });
  it("blocks automatic actions and writes before profile load", () => {
    const pending = createProfilePreference(config, null, "gameplay");
    expect(pending.getSnapshot().loaded).toBe(false);
    expect(pending.update(DEFAULT_GAMEPLAY_PREFERENCES)).toBe(false);
  });
  it("combines rapid changes and confirms only the saved values, including after retry", async () => {
    const save = vi
      .fn()
      .mockRejectedValueOnce(new Error("offline"))
      .mockResolvedValue(undefined);
    const profile = {
      values: {
        gameplay: JSON.stringify({
          ...DEFAULT_GAMEPLAY_PREFERENCES,
          topbarStickyEnabled: false,
        }),
      },
      save,
    };
    const store = createProfilePreference(config, profile, "gameplay");
    expect(store.getSnapshot().value.topbarStickyEnabled).toBe(false);
    expect(save).not.toHaveBeenCalled();
    store.update((v) => ({ ...v, topbarStickyEnabled: true }));
    store.update((v) => ({ ...v, autoDiscardEnabled: false }));
    await vi.waitFor(() =>
      expect(store.getSnapshot().issue?.operation).toBe("write"),
    );
    expect(store.getSnapshot().value.topbarStickyEnabled).toBe(false);
    expect(store.getSnapshot().loaded).toBe(false);
    store.retry();
    await vi.waitFor(() => expect(store.getSnapshot().loaded).toBe(true));
    expect(store.getSnapshot().value).toMatchObject({
      topbarStickyEnabled: true,
      autoDiscardEnabled: false,
    });
    expect(save).toHaveBeenCalledTimes(2);
    const [group, raw] = save.mock.lastCall!;
    expect(group).toBe("gameplay");
    expect(JSON.parse(raw)).toMatchObject({
      topbarStickyEnabled: true,
      autoDiscardEnabled: false,
    });
  });
});
