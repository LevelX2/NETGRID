import { listPlanningCardsWithFacts } from "@netgrid/cards/planning";
import { describe, expect, it } from "vitest";

import generatedArtifact from "../../../data/ai/card-spec-ai-hints-generated.json";
import reviewedGolden from "./test-fixtures/testset-card-spec-ai-hints-reviewed-v1.json";
import { deriveCardSpecAiHint } from "./card-spec-ai-hint-compiler";

// Closed reviewed reference: 34 active Testset cards and 2 System identities.
// Additional cards do not change this reviewed scope.
const reviewedIds = new Set(
  reviewedGolden.cards.map((record) => record.cardId),
);

describe("Internal CardSpec AI hint reviewed semantic golden", () => {
  it("binds the reviewed dispositions to the exact migration report", () => {
    expect(reviewedGolden.schemaVersion).toBe(
      "testset-card-spec-ai-hint-reviewed-golden-v1",
    );
    expect(reviewedGolden.dispositions).toEqual({
      mechanicalFacts:
        "derived_only_from_typed_card_spec_engine_characteristics_and_capabilities",
      planningClassifications:
        "derived_only_from_typed_card_planning_annotations",
      scenarioAndQuality:
        "regenerated_from_current_ai_supported_scenario_evidence",
      legacyMechanicalHintConflicts:
        "discarded_in_favor_of_card_spec_including_seven_stale_breaker_base_strength_values",
      legacyEditorialNotes: "discarded_nonruntime_review_metadata",
      legacyEvaluativeRoles:
        "retained_only_when_rederived_from_typed_mechanics_or_planning_annotations",
    });
  });

  it("pins all 34 active Testset and 2 System hint objects and their explicit absences", () => {
    const compiled = listPlanningCardsWithFacts()
      .filter((entry) => reviewedIds.has(entry.facts.id))
      .map((entry) => ({
        cardId: entry.facts.id,
        hint: deriveCardSpecAiHint(entry),
      }))
      .sort((left, right) => (left.cardId - right.cardId));

    expect(reviewedGolden.cards).toHaveLength(36);
    expect(compiled).toEqual(reviewedGolden.cards);
    expect(
      generatedArtifact.cards
        .filter((record) => reviewedIds.has(record.cardId))
        .map(({ cardId, hint }) => ({ cardId, hint })),
    ).toEqual(reviewedGolden.cards);
    expect(generatedArtifact.cardIds).not.toContain(
      1,
    );
    expect(generatedArtifact.cardIds).not.toContain(
      2,
    );
  });

  it("does not leak compatibility-container names as reviewed mechanics", () => {
    const forbidden = new Set([
      "abilities",
      "chosen_server",
      "corpRootRezCreditOutcome",
      "icebreakerAbilities",
      "on_play",
      "printedSubroutines",
    ]);
    for (const { cardId, hint } of reviewedGolden.cards)
      expect(
        (hint.requiredMechanics ?? []).filter((token) => forbidden.has(token)),
        String(cardId),
      ).toEqual([]);
  });

  it("does not infer breaker or remote roles from card type alone", () => {
    const entries = listPlanningCardsWithFacts();
    const hardware = entries.find(
      (entry) => entry.facts.id === 602,
    )!;
    const programWithoutBreaker = {
      ...hardware,
      facts: { ...hardware.facts, type: "program" as const },
    };
    expect(
      deriveCardSpecAiHint(programWithoutBreaker as never).riskTags ?? [],
    ).not.toContain("encounter");

    const upgrade = entries.find(
      (entry) => entry.facts.id === 606,
    )!;
    const upgradeWithoutRemoteValue = {
      ...upgrade,
      planning: {
        ...upgrade.planning,
        planningAnnotations: {
          schemaVersion: "card-planning-annotations-v1" as const,
          card: [],
        },
      },
    };
    const hint = deriveCardSpecAiHint(upgradeWithoutRemoteValue as never);
    expect(hint.roles).not.toContain("remote_support");
    expect(hint.riskTags ?? []).not.toContain("hidden_root");
  });
});
