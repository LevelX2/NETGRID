import { listPlanningCardsWithFacts } from "@netgrid/cards/planning";
import { expect, it } from "vitest";
import { deriveCardSpecAiHint } from "../card-spec-ai-hint-compiler";

it("describes both fully paid search alternatives and distinct persistent or random costs", () => {
  const entry = listPlanningCardsWithFacts().find(
    (row) => row.facts.id === 1002,
  );
  expect(entry).toBeDefined();
  const hint = deriveCardSpecAiHint(entry!);
  expect(hint.effects).toEqual(
    expect.arrayContaining([
      expect.objectContaining({
        kind: "search",
        scope: "rnd",
        target: "paid_rd_search_to_hq",
        amount: 1,
      }),
      expect.objectContaining({
        kind: "zone_shuffle",
        scope: "rnd",
        target: "shuffle_rd_after_private_tutor",
      }),
      expect.objectContaining({
        kind: "discard",
        scope: "hq",
        target: "random_hq_discard_cost",
        amount: 1,
      }),
      expect.objectContaining({
        kind: "hand_size_modifier",
        scope: "corp",
        timing: "persistent",
        amount: -1,
      }),
      expect.objectContaining({
        target: "rd_search_click_alternative_credit_cost",
        amount: 2,
      }),
      expect.objectContaining({
        target: "rd_search_all_credit_alternative_cost",
        amount: 6,
      }),
      expect.objectContaining({
        target: "rd_search_agenda_point_cost",
        amount: 1,
      }),
    ]),
  );
  expect(hint.requiredMechanics).toEqual(
    expect.arrayContaining([
      "paid_private_rd_search",
      "corp_agenda_point_cost",
      "random_hq_discard_cost",
      "persistent_corp_hand_size_cost",
    ]),
  );
});
