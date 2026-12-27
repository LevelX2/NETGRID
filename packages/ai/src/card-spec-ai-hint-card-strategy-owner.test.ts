import type { CardDefinitionId } from "@netgrid/shared";
import { ORIGINALSET_V1_CARD_IDS } from "@netgrid/catalog";
import { listPlanningCardsWithFacts } from "@netgrid/cards/planning";
import { describe, expect, it } from "vitest";

import { deriveCardSpecAiHint } from "./card-spec-ai-hint-compiler";

function cardStrategyEntry(cardId: CardDefinitionId) {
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
        card:
          entry.planning.planningAnnotations?.card?.filter(
            (annotation) => annotation.kind === "strategy_support",
          ) ?? [],
        capabilities: [],
      },
    },
  };
}

describe("CardSpec card-level strategy typed evidence", () => {
  it("compiles all Originalset bindings from typed Engine evidence", () => {
    const entries = listPlanningCardsWithFacts().filter((entry) =>
      ORIGINALSET_V1_CARD_IDS.includes(entry.facts.id),
    );
    expect(entries.map((entry) => entry.facts.id).sort((a, b) => a - b)).toEqual(
      [...ORIGINALSET_V1_CARD_IDS].sort((a, b) => a - b),
    );

    for (const entry of entries) {
      const expected = (entry.planning.planningAnnotations?.card ?? [])
        .flatMap((annotation) =>
          annotation.kind !== "strategy_support"
            ? []
            : [JSON.stringify([
                annotation.strategyKey, annotation.role, annotation.roleDetail,
              ])],
        ).sort();
      if (expected.length === 0) continue;
      const actual = deriveCardSpecAiHint(cardStrategyEntry(entry.facts.id))
        .strategySupportPairs?.map((pair) => JSON.stringify([
          pair.strategyId, pair.role, pair.roleDetail,
        ])).sort();
      expect(actual, `card ${entry.facts.id}`).toEqual(expected);
    }
  });

  it("covers every missing card-level strategy cluster with a typed witness", () => {
    const witnesses = [
      [400, "deck.corp_recycle"],
      [402, "damage.corp_meat_amplifier"],
      [406, "hq.corp_agenda_flood_control"],
      [411, "draw.corp_recurring"],
      [426, "score.overadvance_bonus"],
      [65, "action.corp_recurring_extra_action"],
      [483, "corp_ice.encounter_tax"],
      [504, "advance.counter_manipulation"],
      [521, "economy.corp_installed_engine"],
      [535, "remote.ambush"],
      [573, "score.remote_capacity"],
      [419, "tag.source"],
    ] as const;

    for (const [cardId, evidence] of witnesses)
      expect(
        deriveCardSpecAiHint(cardStrategyEntry(cardId)).strategySupportPairs,
      ).toEqual(
        expect.arrayContaining([
          expect.objectContaining({
            evidence: expect.arrayContaining([evidence]),
          }),
        ]),
      );
  });

  it("rejects near-matching mechanics without the asserted strategy evidence", () => {
    const forged = (cardId: CardDefinitionId, engine: Record<string, unknown>) => {
      const entry = cardStrategyEntry(cardId);
      return () =>
        deriveCardSpecAiHint({
          ...entry,
          planning: {
            ...entry.planning,
            engine: { ...entry.planning.engine, ...engine },
          },
        } as never);
    };

    expect(
      forged(400, {
        scoredAgenda: {
          kind: "gain_credits_on_score",
          recipient: "corp",
          amount: 1,
          visibility: "public",
        },
      }),
    ).toThrow("card_spec_strategy_support_evidence_missing");

    const damageEntry = cardStrategyEntry(420);
    expect(
      forged(420, {
        abilities: damageEntry.planning.engine.abilities?.map((ability) => ({
          ...ability,
          condition: undefined,
        })),
      }),
    ).toThrow("card_spec_strategy_support_evidence_missing");

    const traceEntry = cardStrategyEntry(
      419,
    );
    expect(
      forged(419, {
        abilities: traceEntry.planning.engine.abilities?.map((ability) => ({
          ...ability,
          effects: ability.effects.map((effect) =>
            effect.kind === "trace" ? { ...effect, onSuccess: [] } : effect,
          ),
        })),
      }),
    ).toThrow("card_spec_strategy_support_evidence_missing");

    expect(
      forged(573, {
        fortCapacityModifiers: undefined,
      }),
    ).toThrow("card_spec_strategy_support_evidence_missing");
  });
});
