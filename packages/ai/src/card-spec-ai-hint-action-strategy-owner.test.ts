import type { CardDefinitionId } from "@netgrid/shared";
import { ORIGINALSET_V1_CARD_IDS } from "@netgrid/catalog";
import { listPlanningCardsWithFacts } from "@netgrid/cards/planning";
import { describe, expect, it } from "vitest";

import { deriveCardSpecAiHint } from "./card-spec-ai-hint-compiler";

function actionStrategyEntry(cardId: CardDefinitionId) {
  const entry = listPlanningCardsWithFacts().find(
    (candidate) => candidate.facts.id === cardId,
  );
  if (entry === undefined) throw new Error(`missing_test_card:${cardId}`);
  return {
    ...entry,
    planning: {
      ...entry.planning,
      planningAnnotations: {
        schemaVersion: "card-planning-annotations-v1" as const,
        card: [],
        capabilities: (
          entry.planning.planningAnnotations?.capabilities ?? []
        ).flatMap((capability) => {
          const annotations = capability.annotations.filter(
            (annotation) => annotation.kind === "strategy_support",
          );
          return annotations.length === 0
            ? []
            : [{ ...capability, annotations }];
        }),
      },
    },
  };
}

describe("CardSpec action-strategy typed owners", () => {
  it("compiles all Originalset capability bindings from their exact owner nodes", () => {
    const entries = listPlanningCardsWithFacts().filter((entry) =>
      ORIGINALSET_V1_CARD_IDS.includes(entry.facts.id),
    );
    expect(entries.map((entry) => entry.facts.id).sort((a, b) => a - b)).toEqual(
      [...ORIGINALSET_V1_CARD_IDS].sort((a, b) => a - b),
    );

    for (const entry of entries) {
      const expected = (entry.planning.planningAnnotations?.capabilities ?? [])
        .flatMap((capability) =>
          capability.annotations.flatMap((annotation) =>
            annotation.kind !== "strategy_support"
              ? []
              : [JSON.stringify([
                  annotation.strategyKey,
                  annotation.role,
                  annotation.roleDetail,
                  [`tactic_signal_anchor:${annotation.evidenceAnchor}`],
                ])],
          ),
        ).sort();
      if (expected.length === 0) continue;
      const actual = deriveCardSpecAiHint(actionStrategyEntry(entry.facts.id))
        .actionStrategySupportPairs?.map((pair) => JSON.stringify([
          pair.strategyId, pair.role, pair.roleDetail, pair.evidence,
        ])).sort();
      expect(actual, `card ${entry.facts.id}`).toEqual(expected);
    }
  });

  it("covers nested and printed trace, tag source, tagged payoff, and ice-tax clusters", () => {
    const witnesses = [
      [425, "tag.source"],
      [419, "trace.source"],
      [448, "tag.source"],
      [420, "tag.payoff"],
      [483, "corp_ice.runner_action_loss"],
      [525, "tag.source"],
      [511, "tag.payoff"],
    ] as const;

    for (const [cardId, evidenceAnchor] of witnesses)
      expect(
        deriveCardSpecAiHint(actionStrategyEntry(cardId))
          .actionStrategySupportPairs,
      ).toEqual(
        expect.arrayContaining([
          expect.objectContaining({
            evidence: [`tactic_signal_anchor:${evidenceAnchor}`],
          }),
        ]),
      );
  });

  it("rejects near-matching nodes that lack the asserted typed evidence", () => {
    const forged = (cardId: CardDefinitionId, engine: Record<string, unknown>) => {
      const entry = actionStrategyEntry(cardId);
      return () =>
        deriveCardSpecAiHint({
          ...entry,
          planning: {
            ...entry.planning,
            engine: { ...entry.planning.engine, ...engine },
          },
        } as never);
    };

    const edited = actionStrategyEntry(425);
    const editedAbility = edited.planning.engine.abilities?.[0];
    expect(
      forged(425, {
        abilities: [
          {
            ...editedAbility,
            effects: [
              {
                kind: "make_run",
                target: { kind: "central_server", server: "hq" },
                visibility: "public",
              },
            ],
          },
        ],
      }),
    ).toThrow("card_spec_action_strategy_binding_mismatch");

    const netwatch = actionStrategyEntry(
      419,
    );
    const traceAbility = netwatch.planning.engine.abilities?.[0];
    expect(
      forged(419, {
        abilities: [
          {
            ...traceAbility,
            effects: [
              {
                kind: "trace",
                traceLimit: 2,
                onSuccess: [],
                visibility: "public",
              },
            ],
          },
        ],
      }),
    ).toThrow("card_spec_action_strategy_binding_mismatch");

    const solo = actionStrategyEntry(420);
    const damageAbility = solo.planning.engine.abilities?.[0];
    expect(
      forged(420, {
        abilities: [{ ...damageAbility, condition: undefined }],
      }),
    ).toThrow("card_spec_action_strategy_binding_mismatch");

    expect(
      forged(525, {
        remainingReplacementLongtail: {
          kind: "runner_run_lock_actions",
          amount: 1,
          visibility: "public",
        },
      }),
    ).toThrow("card_spec_action_strategy_capability_missing");
  });
});
