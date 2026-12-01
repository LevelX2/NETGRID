import { expect, it } from "vitest";
import { listPlanningCardsWithFacts } from "../../../packages/cards/src/planning";
import { deriveCardSpecAiHint } from "../../../packages/ai/src/card-spec-ai-hint-compiler";
import artifact from "../../../data/ai/card-spec-ai-hints-generated.json";

it("derives mobile defense at run start without the superseded late move, installation discount or source maintenance", () => {
  const entry = listPlanningCardsWithFacts().find(
    (card) => card.facts.id === 652,
  );
  if (!entry) throw Error("Switchyard absent from normal discovery");
  const hint = deriveCardSpecAiHint(entry);
  expect(hint.functionSignals).toContain("ice.corp_fort_defense");
  expect(hint.requiredMechanics).toContain(
    "move_rezzed_ice_from_other_fort_to_outermost_at_run_start",
  );
  expect(hint.effects).toContainEqual(
    expect.objectContaining({
      kind: "future_encounter_effect",
      target: "ice.corp_fort_defense",
      repeatable: true,
    }),
  );
  expect(JSON.stringify(hint)).not.toContain(
    "ice.corp_relocate_after_last_ice",
  );
  expect(hint.functionSignals).not.toContain(
    "maintenance.cost_disables_source",
  );
  expect(hint.functionSignals).not.toContain(
    "maintenance.explicit_paid_repair",
  );
  expect(hint.functionSignals).not.toContain("economy.install_discount");
  expect(artifact.cards.find((card) => card.cardId === 652)?.hint).toEqual(
    hint,
  );
});
