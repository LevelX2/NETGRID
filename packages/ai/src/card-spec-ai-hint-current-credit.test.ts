import { listPlanningCardsWithFacts } from "@netgrid/cards/planning";
import { expect, it } from "vitest";
import { deriveCardSpecAiHint } from "./card-spec-ai-hint-compiler";

it("keeps a current-credit threshold dynamic for every independent printed parameter", () => {
  const entry = listPlanningCardsWithFacts().find(
    (card) => card.facts.id === 1198,
  )!;
  expect(entry).toBeDefined();
  for (const maximumCredits of [0, 2, 5])
    for (const amountIfMet of [0, 6, 9])
      for (const amount of [0, 2, 4]) {
        const varied = structuredClone(entry);
        const effect = varied.planning.engine.abilities![0]!.effects[0]!;
        if (effect.kind !== "gain_credits")
          throw Error("Missing printed income");
        Object.assign(effect, {
          amount,
          condition: {
            kind: "controller_credits_at_most",
            maximumCredits,
            amountIfMet,
          },
        });
        const hint = deriveCardSpecAiHint(varied);
        const income = hint.effects?.filter(
          (effect) => effect.kind === "economy",
        );
        expect(income?.length).toBeGreaterThan(0);
        for (const effect of income!) {
          expect(effect.amountKind).toBe("dynamic");
          expect(effect).not.toHaveProperty("amount");
        }
        expect(hint.functionSignals).toContain("economy.burst_credit");
      }
});
