import { expect, it } from "vitest";
import { listPlanningCardsWithFacts } from "@netgrid/cards/planning";
import { deriveCardSpecAiHint } from "./card-spec-ai-hint-compiler";
import { AI_HINTS_BY_CARD } from "./ai-hints";

it.each([0, 1, 2])(
  "keeps Runner trash-cost reduction %s distinct from Corp fort protection and credit income",
  (amount) => {
    const entry = listPlanningCardsWithFacts().find(
      (card) => card.facts.id === 1258,
    )!;
    const hint = deriveCardSpecAiHint({
      ...entry,
      planning: {
        ...entry.planning,
        engine: {
          ...entry.planning.engine,
          modifiers: entry.planning.engine.modifiers!.map((modifier) =>
            modifier.kind === "trash_cost" ? { ...modifier, amount } : modifier,
          ),
        },
      },
    });
    for (const type of ["asset", "upgrade"])
      expect(hint.effects).toContainEqual({
        kind: "global_modifier",
        scope: "runner",
        timing: "persistent",
        resource: "credits",
        target: `access.${type}_trash_cost_reduction`,
        amount,
      });
    expect(hint.functionSignals).toContain("access.trash_cost_reduction");
    expect(hint.functionSignals).not.toContain("access.trash_tax");
    expect(
      hint.effects!.some(
        (effect) =>
          effect.target === "fort_trash_tax" || effect.kind === "economy",
      ),
    ).toBe(false);
    if (amount === 1)
      expect(AI_HINTS_BY_CARD.get(1258)?.effects).toEqual(hint.effects);
  },
);
