import { ORIGINALSET_V1_CARD_IDS } from "@netgrid/catalog";
import { listPlanningCardsWithFacts } from "@netgrid/cards/planning";
import { describe, expect, it } from "vitest";

import generatedArtifact from "../../../data/ai/card-spec-ai-hints-generated.json";
import reviewedGolden from "./test-fixtures/originalset-v1-card-spec-ai-hints-reviewed-v1.json";
import { PRE_CLASSIC_AI_HINT_REVIEWED_CARD_IDS } from "./test-fixtures/pre-classic-ai-hint-reviewed-card-ids.test-support";
import { deriveCardSpecAiHint } from "./card-spec-ai-hint-compiler";

const reviewedIds = new Set(
  reviewedGolden.cards.map((record) => record.cardId),
);

describe("Originalset V1 CardSpec AI hint reviewed semantic golden", () => {
  it("binds the exact 367-card report partition and aggregate", () => {
    const priorReviewed = new Set<number>(PRE_CLASSIC_AI_HINT_REVIEWED_CARD_IDS);
    const expected = ORIGINALSET_V1_CARD_IDS.filter((id) => !priorReviewed.has(id));
    expect(reviewedGolden.cards.map((record) => record.cardId).sort((a, b) => a - b)).toEqual(
      [...expected].sort((a, b) => a - b),
    );
  });

  it("pins complete compiler outputs, evidence, and typed action capacity", () => {
    const compiled = listPlanningCardsWithFacts()
      .filter((entry) => reviewedIds.has(entry.facts.id))
      .map((entry) => ({
        cardId: entry.facts.id,
        hint: deriveCardSpecAiHint(entry),
      }))
      .sort((left, right) => (left.cardId - right.cardId));
    expect(compiled).toEqual(reviewedGolden.cards);
    expect(
      generatedArtifact.cards
        .filter((record) => reviewedIds.has(record.cardId))
        .map(({ cardId, hint }) => ({ cardId, hint })),
    ).toEqual(reviewedGolden.cards);
    const actionCapacity = reviewedGolden.cards.flatMap((record) =>
      (record.hint.actionCapacityProfiles ?? []).map((profile) => ({
        cardId: record.cardId,
        profile,
      })),
    );
    expect(actionCapacity.map(({ cardId }) => cardId).sort((a, b) => a - b)).toEqual([
      220, 221, 222, 225, 229, 234, 237, 241, 246, 258, 261, 276, 290, 329,
      383, 384, 399, 404, 430, 433, 452, 453, 458, 476, 483, 501, 509, 543,
      543, 546, 547, 547,
    ]);
    for (const { hint } of reviewedGolden.cards) {
      expect(hint).not.toHaveProperty("manualNotes");
      expect(hint.scenarioRefs).toEqual([
        "data/scenarios/card-support-ai-supported-current.json#active_card_support_ai_supported",
      ]);
    }
  });
});
