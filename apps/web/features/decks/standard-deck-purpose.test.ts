import { describe, expect, it } from "vitest";
import {
  DECK_PURPOSE_CLASSES,
  matchesDeckPurpose,
  standardDeckPurpose,
  STANDARD_DECK_PURPOSE_CATALOG,
} from "./standard-deck-purpose";

describe("version-bound public deck purpose", () => {
  it("uses the current Schlagzeilenjäger as a proposed card-test deck, not its old version", () => {
    const current = standardDeckPurpose(
      "standard_runner_schlagzeilenjaeger",
      "1.1.0",
    );
    expect(current).toMatchObject({
      primaryClass: "card_test",
      status: "inferred",
      difficulty: "hard",
      tempo: "medium",
      strategies: ["runner.rig_first"],
    });
    expect(
      standardDeckPurpose("standard_runner_schlagzeilenjaeger", "1.0.0"),
    ).toBeUndefined();
    expect(matchesDeckPurpose({ purpose: current }, "card_test")).toBe(true);
    expect(matchesDeckPurpose({ purpose: current }, "experimental")).toBe(
      false,
    );
  });

  it("keeps explicitly open purposes open rather than using their candidate class", () => {
    const open = standardDeckPurpose("standard_corp_express_shutdown", "1.0.0");
    expect(open).toMatchObject({ primaryClass: "open", status: "open" });
    expect(matchesDeckPurpose({ purpose: open }, "open")).toBe(true);
    expect(matchesDeckPurpose({ purpose: open }, "experimental")).toBe(false);
    expect(matchesDeckPurpose({}, "open")).toBe(false);
  });

  it("keeps the existing standard-random action available for every visible class filter", () => {
    for (const purpose of DECK_PURPOSE_CLASSES) {
      expect(matchesDeckPurpose({ random: true }, purpose)).toBe(true);
    }
    expect(matchesDeckPurpose({}, "all")).toBe(true);
    expect(standardDeckPurpose("custom-deck", "1.0.0")).toBeUndefined();
    expect(STANDARD_DECK_PURPOSE_CATALOG).toMatchObject({
      id: "netgrid-standard-decks-1.0.0",
      version: "1.0.0",
    });
  });
});
