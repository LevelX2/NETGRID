import { listPlanningCardsWithFacts } from "@netgrid/cards/planning";
import { expect, it } from "vitest";
import { deriveCardSpecAiHint } from "../card-spec-ai-hint-compiler";

it("publishes the addressed hardware cost and restricted encounter, plus ordered departure risks", () => {
  const hint = deriveCardSpecAiHint(listPlanningCardsWithFacts().find((entry) => entry.facts.id === 1064)!);
  expect(hint.actionCapabilitySemantics).toEqual(expect.arrayContaining([
    expect.objectContaining({
      capabilityKey: "trash_hardware_bank_nontrace_damage_restricted_run",
      effects: expect.arrayContaining([
        expect.objectContaining({ target: "bank_one_run_action_after_trashing_installed_hardware", amount: 1 }),
        expect.objectContaining({ target: "cannot_break_nontrace_damage_subroutines", scope: "run_path" }),
      ]),
    }),
  ]));
  expect(hint.effects).toEqual(expect.arrayContaining([
    expect.objectContaining({ target: "ordered_departure_damage_packet:1", resource: "brain_damage", amount: 1 }),
    expect.objectContaining({ target: "ordered_departure_damage_packet:2", resource: "meat_damage", amount: 1 }),
  ]));
});
