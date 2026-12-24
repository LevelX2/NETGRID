import { describe, expect, it, vi } from "vitest";

vi.mock("@netgrid/ai", () => ({
  DECK_STRATEGY_PROFILE_ANALYSIS_REVISION: "test-profile-revision",
  buildDeckStrategyProfile: vi.fn(() => {
    throw new Error(
      "Standarddeck-Profile dürfen beim Serverstart nicht laufen.",
    );
  }),
}));

import { buildDeckStrategyProfile } from "@netgrid/ai";
import {
  AccountDeckService,
  InMemoryAccountDeckStorage,
} from "./account-decks";

describe("AccountDeckService startup", () => {
  it("validiert Standarddeck-Guides ohne Strategieprofile zu berechnen", () => {
    const service = new AccountDeckService(new InMemoryAccountDeckStorage(), {
      standardDeckGuideManifest: {
        schemaVersion: "netgrid-standard-deck-guides-v2",
        guideSetId: "test-guides",
        catalogId: "test-catalog",
        analyzedAt: "2026-08-19",
        guides: [],
      },
    });

    for (const [standardDeckId, side] of [
      ["standard_runner_adb10896", "runner"],
      ["standard_corp_cheap_bag_tricks", "corp"],
    ] as const) {
      expect(service.listStandards()).toContainEqual(
        expect.objectContaining({ standardDeckId, side }),
      );
      const deck = service.getStandard(standardDeckId);
      expect(deck.guideStatus).toBe("missing");
      expect(deck.guide).toBeUndefined();
      expect(service.standardSnapshot(standardDeckId)).toMatchObject({
        side,
        validation: { ok: true },
      });
    }
    expect(buildDeckStrategyProfile).not.toHaveBeenCalled();
  });
});
