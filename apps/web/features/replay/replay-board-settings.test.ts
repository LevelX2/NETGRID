import { describe, expect, it } from "vitest";

import {
  DEFAULT_REPLAY_BOARD_SETTINGS,
  loadReplayBoardSettings,
} from "./replay-board-settings";

describe("replay board settings", () => {
  it("starts a fresh browser profile with image tooltips and a simple chronicle", () => {
    expect(loadReplayBoardSettings(() => null)).toMatchObject({
      fortColumns: true,
      cardTooltipMode: "image",
      cardLanguage: "en",
      cardImageSourcePreference: "netgrid",
      cardTooltipLanguage: "en",
      chronicleDetailMode: "simple",
    });
  });

  it("preserves explicitly saved alternative presentation settings", () => {
    const storage = new Map([
      ["netgrid.cardTooltipSettings.v1", JSON.stringify({ mode: "enhanced" })],
      ["netgrid.gameplaySettings.v1", JSON.stringify({ fortColumns: false })],
      ["netgrid.chronicleDetailMode.v1", "full"],
    ]);
    expect(
      loadReplayBoardSettings((key) => storage.get(key) ?? null),
    ).toMatchObject({
      fortColumns: false,
      cardTooltipMode: "enhanced",
      chronicleDetailMode: "full",
    });
  });

  it("uses the same persisted board presentation settings as a normal match", () => {
    const storage = new Map<string, string>([
      ["netgrid.cardDisplayMode.v1", "text-card"],
      [
        "netgrid.cardImageSkinSettings.v1",
        JSON.stringify({
          cardLanguage: "en",
          cardImageSourcePreference: "personal",
          showSetBadges: false,
        }),
      ],
      [
        "netgrid.cardTooltipSettings.v1",
        JSON.stringify({
          hoverOpenDelayMs: 500,
          mode: "image",
          language: "de",
        }),
      ],
      ["netgrid.chronicleDetailMode.v1", "simple"],
      ["netgrid-color-scheme", "white"],
      [
        "netgrid.gameplaySettings.v1",
        JSON.stringify({
          topbarStickyEnabled: false,
          cyberspaceBackgroundEnabled: false,
          fortColumns: true,
          iceOverlap: 35,
          resourceStripMode: "off",
        }),
      ],
    ]);

    expect(loadReplayBoardSettings((key) => storage.get(key) ?? null)).toMatchObject({
      cardDisplayMode: "text-card",
      cardTooltipHoverDelayMs: 500,
      cardTooltipMode: "image",
      cardTooltipLanguage: "de",
      chronicleDetailMode: "simple",
      colorScheme: "white",
      cyberspaceBackgroundEnabled: false,
      cardLanguage: "en",
      fortColumns: true,
      iceOverlap: 35,
      cardImageSourcePreference: "personal",
      resourceStripMode: "off",
      showSetBadges: false,
      topbarStickyEnabled: false,
    });
  });

  it("falls back to normal match defaults for missing or invalid values", () => {
    const storage = new Map<string, string>([
      ["netgrid.cardImageSkinSettings.v1", "not-json"],
      ["netgrid.cardTooltipSettings.v1", JSON.stringify({ mode: "unknown" })],
      ["netgrid.gameplaySettings.v1", JSON.stringify({ resourceStripMode: 7 })],
    ]);

    expect(loadReplayBoardSettings((key) => storage.get(key) ?? null)).toEqual(
      DEFAULT_REPLAY_BOARD_SETTINGS,
    );
  });

  it("keeps French preferences distinct when loading a replay", () => {
    const storage = new Map([
      [
        "netgrid.cardImageSkinSettings.v1",
        JSON.stringify({ cardLanguage: "de" }),
      ],
      ["netgrid.cardTooltipSettings.v1", JSON.stringify({ language: "fr" })],
    ]);
    expect(
      loadReplayBoardSettings((key) => storage.get(key) ?? null),
    ).toMatchObject({
      cardLanguage: "de",
      cardTooltipLanguage: "fr",
    });
  });

  it.each(["set", "rarity", "hidden"] as const)("keeps explicit set badge mode %s when loading a replay", (setBadgeMode) => {
    const settings = loadReplayBoardSettings((key) => key === "netgrid.cardImageSkinSettings.v1" ? JSON.stringify({ cardLanguage: "fr", cardImageSourcePreference: "personal", showSetBadges: setBadgeMode !== "hidden", setBadgeMode }) : null);
    expect(settings).toMatchObject({ cardLanguage: "fr", cardImageSourcePreference: "personal", showSetBadges: setBadgeMode !== "hidden", setBadgeMode });
  });

});
