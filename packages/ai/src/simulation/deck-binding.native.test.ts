import { it, expect } from "vitest";
import { standardDeckCatalogData } from "@netgrid/runtime-data/standard-decks";
import {
  classicFormatProfile,
  createDeckSnapshot,
  type EditableDeck,
} from "@netgrid/decks";
import { RUNTIME_CARDS } from "../ai-hints";
import { buildCorpDeckPlaybook } from "../corp-deck-playbook";
import { simulateAiGame } from "../product-simulation";
import type { AiDecisionInputWithDeckCapabilities } from "../runtime/ai-decision-input";
function snapshot(privateCopy = false) {
  const d = standardDeckCatalogData.decks.find(
    (d) => d.standardDeckId === "standard_corp_trq16_a6_1",
  )!;
  const profile = classicFormatProfile("revised_constructed");
  return createDeckSnapshot(
    {
      ...d,
      deckId: privateCopy ? "personal" : d.standardDeckId,
      deckVersion: d.version,
      createdAt: "2026-12-12",
      updatedAt: "2026-12-12",
      formatProfileId: profile.profileId,
      formatProfileVersion: profile.version,
    } as EditableDeck,
    { profile, cardsById: RUNTIME_CARDS },
    {
      snapshotId: "simulation-test",
      rulesBaselineId: profile.rulesBaselineIds[0]!,
    },
  );
}
it.each([false, true])(
  "binds the private deck source and match format through the native simulator, private copy %s",
  (privateCopy) => {
    const corp = snapshot(privateCopy);
    let seen = false;
    const run = simulateAiGame({
      rulesFormatId: "revised_constructed",
      deckSnapshots: { corp },
      maxActions: 3,
      diagnosticAppliedActionCapture({ input, stateBefore, side }) {
        if (side !== "corp") return;
        const i = input as AiDecisionInputWithDeckCapabilities;
        expect(stateBefore.rulesFormatId).toBe("revised_constructed");
        expect(i.ownDeckSnapshot).not.toHaveProperty("validation");
        expect(i.ownDeckSnapshot?.sourceDeckId).toBe(corp.sourceDeckId);
        expect(
          buildCorpDeckPlaybook(i.ownDeckSnapshot!, i.ownDeckStrategyProfile!)
            .source,
        ).toBe(privateCopy ? "automatic" : "curated");
        seen = true;
      },
    });
    expect(run.errors).toEqual([]);
    expect(seen).toBe(true);
  },
);
it("rejects mixed sources, modified lists and wrong formats before setup", () => {
  const corp = snapshot();
  expect(() =>
    simulateAiGame({
      deckSnapshots: { corp },
      corpDeckMetadata: corp.publicMetadata,
      rulesFormatId: "revised_constructed",
    }),
  ).toThrow("simulation_deck_snapshot_mismatch");
  expect(() =>
    simulateAiGame({ deckSnapshots: { corp }, rulesFormatId: "unlimited" }),
  ).toThrow("simulation_deck_snapshot_mismatch");
  corp.cards[0]!.quantity++;
  expect(() =>
    simulateAiGame({
      deckSnapshots: { corp },
      rulesFormatId: "revised_constructed",
    }),
  ).toThrow("simulation_deck_snapshot_mismatch");
});
