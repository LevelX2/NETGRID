import { expect, it } from "vitest";
import { listPlanningCardsWithFacts } from "@netgrid/cards/planning";
import { deriveCardSpecAiHint } from "./card-spec-ai-hint-compiler";
import { AI_HINTS_BY_CARD } from "./ai-hints";
import { validateAiHintActionCapabilitySemantics } from "./hint-ontology";

it.each([0, 1, 3])(
  "preserves a fixed run surcharge of %s through ordinary Planning hints",
  (amount) => {
    const entry = listPlanningCardsWithFacts().find(
      (card) => card.facts.id === 1199,
    )!;
    const hint = deriveCardSpecAiHint({
      ...entry,
      planning: {
        ...entry.planning,
        engine: {
          ...entry.planning.engine,
          abilities: entry.planning.engine.abilities!.map((ability) => ({
            ...ability,
            effects: ability.effects.map((effect) =>
              effect.kind === "make_run"
                ? {
                    ...effect,
                    corpRezCostSurcharge: { kind: "fixed" as const, amount },
                  }
                : effect,
            ),
          })),
        },
      },
    });
    const tax = {
      kind: "run_tax",
      scope: "corp",
      timing: "during_run",
      resource: "credits",
      target: "fixed_rez_cost_surcharge",
      amount,
      finite: true,
    };
    expect(hint.effects).toContainEqual(tax);
    const runCapability = entry.planning.engine.abilities!.find((ability) =>
      ability.effects.some((effect) => effect.kind === "make_run"),
    )!.capabilityKey;
    expect(hint.actionCapabilitySemantics?.find(
      (capability) => capability.capabilityKey === runCapability,
    )?.effects).toContainEqual(tax);
    expect(
      validateAiHintActionCapabilitySemantics(hint.actionCapabilitySemantics)
        .valid,
    ).toBe(true);
    if (amount === 1)
      expect(AI_HINTS_BY_CARD.get(1199)?.actionCapabilitySemantics?.find(
        (capability) => capability.capabilityKey === runCapability,
      )?.effects).toContainEqual(tax);
  },
);
