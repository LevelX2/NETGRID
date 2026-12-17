import { describe, it, expect, vi } from "vitest";
import { isProfileOptions } from "@netgrid/shared";
import {
  DEFAULT_GAMEPLAY_PREFERENCES,
  parseGameplayPreferences,
} from "./useGameplayPreferences";
import { DEFAULT_SCALE_SETTINGS } from "./settings-model";
import { parseScaleSettings } from "../cards/usePersistentCardScaleSettings";
import { createProfilePreference } from "./profile-storage";

const config = {
  key: "gameplay",
  defaultValue: DEFAULT_GAMEPLAY_PREFERENCES,
  parse: parseGameplayPreferences,
  serialize: JSON.stringify,
};
describe("profile preferences", () => {
  it("uses the playmat, floating hand, player bars and flexible forts and rig only for missing values", () => {
    expect(parseGameplayPreferences("{}")).toMatchObject({
      handPlacement: "desktop",
      fortColumns: true,
      handInfo: true,
    });
    expect(
      parseGameplayPreferences(
        '{"handPlacement":"board","fortColumns":false,"handInfo":false}',
      ),
    ).toMatchObject({
      handPlacement: "board",
      fortColumns: false,
      handInfo: false,
    });
    expect(parseScaleSettings("{}")).toEqual(DEFAULT_SCALE_SETTINGS);
    expect(DEFAULT_SCALE_SETTINGS).toEqual({
      minimums: { boardPercent: 80, rigPercent: 80 },
      tooltipPercent: 135,
      boardPercent: 115,
      rigPercent: 115,
      handPercent: 100,
      archivePercent: 100,
      zonePercent: 100,
      specialZonePercent: 100,
    });
    expect(
      parseScaleSettings('{"rigPercent":95,"boardPercent":100}'),
    ).toMatchObject({ minimums: {}, rigPercent: 95, boardPercent: 100 });
    expect(
      isProfileOptions({
        gameplay: JSON.stringify(DEFAULT_GAMEPLAY_PREFERENCES),
        sizes: JSON.stringify(DEFAULT_SCALE_SETTINGS),
      }),
    ).toBe(true);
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
    first.update((v) => ({ ...v, handInfo: false }));
    await Promise.resolve();
    first.update((v) => ({ ...v, fortColumns: false }));
    expect(first.getSnapshot().loaded).toBe(false);
    expect(save).toHaveBeenCalledTimes(1);
    const second = createProfilePreference(
      config,
      { values: {}, save },
      "gameplay",
    );
    finish();
    await vi.waitFor(() => expect(first.getSnapshot().loaded).toBe(true));
    expect(first.getSnapshot().value).toMatchObject({
      handInfo: false,
      fortColumns: false,
    });
    expect(second.getSnapshot().value).toMatchObject({
      handInfo: true,
      fortColumns: true,
    });
    expect(save).toHaveBeenCalledTimes(2);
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
          handInfo: false,
        }),
      },
      save,
    };
    const store = createProfilePreference(config, profile, "gameplay");
    expect(store.getSnapshot().value.handInfo).toBe(false);
    expect(save).not.toHaveBeenCalled();
    store.update((v) => ({ ...v, handInfo: true }));
    store.update((v) => ({ ...v, fortColumns: false }));
    await vi.waitFor(() =>
      expect(store.getSnapshot().issue?.operation).toBe("write"),
    );
    expect(store.getSnapshot().value.handInfo).toBe(false);
    expect(store.getSnapshot().loaded).toBe(false);
    store.retry();
    await vi.waitFor(() => expect(store.getSnapshot().loaded).toBe(true));
    expect(store.getSnapshot().value).toMatchObject({
      handInfo: true,
      fortColumns: false,
    });
    expect(save).toHaveBeenCalledTimes(2);
    expect(save).toHaveBeenLastCalledWith(
      "gameplay",
      JSON.stringify(store.getSnapshot().value),
    );
  });
});
