import { expect, it } from "vitest";
import { listPlanningCardsWithFacts } from "../../../packages/cards/src/planning";
import { deriveCardSpecAiHint } from "../../../packages/ai/src/card-spec-ai-hint-compiler";
import artifact from "../../../data/ai/card-spec-ai-hints-generated.json";

it("projects maintenance-based derez without a tap, trash or run-end cost", () => {
  const entry = listPlanningCardsWithFacts().find(
    (card) => card.facts.id === 686,
  );
  if (!entry) throw Error("Polymorph missing from normal planning discovery");
  const hint = deriveCardSpecAiHint(entry);
  expect(hint.functionSignals).toEqual(
    expect.arrayContaining([
      "ice.derez",
      "maintenance.cost_disables_source",
      "maintenance.explicit_paid_repair",
    ]),
  );
  expect(hint.requiredMechanics).toEqual(
    expect.arrayContaining([
      "fully_break_ice_window",
      "derez_ice",
      "enter_maintenance",
      "repair_card",
    ]),
  );
  expect(hint.requiredMechanics).not.toEqual(
    expect.arrayContaining(["tap_source"]),
  );
  expect(hint.requiredMechanics).not.toEqual(
    expect.arrayContaining(["trash_source"]),
  );
  expect(hint.requiredMechanics).not.toEqual(
    expect.arrayContaining(["end_run"]),
  );
  expect(hint.riskTags).not.toContain("tap_source");
  // The card-level profile describes installation; current LegalActions quote use.
  expect(hint.costProfile).toMatchObject({ clicks: 1, credits: 3, memory: 1 });
  expect(artifact.cards.find((card) => card.cardId === 686)?.hint).toEqual(
    hint,
  );
});
