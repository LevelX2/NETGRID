import { listPlanningCardsWithFacts } from "@netgrid/cards/planning";
import { expect, it } from "vitest";
import { deriveCardSpecAiHint } from "../card-spec-ai-hint-compiler";

it("describes a capped, normally paid same-title install and rez chain, not generic free deployment", () => {
  const entry = listPlanningCardsWithFacts().find(
    (card) => card.facts.id === 1035,
  );
  expect(entry).toBeDefined();
  const hint = deriveCardSpecAiHint(entry!);
  expect(hint.effects).toEqual(
    expect.arrayContaining([
      expect.objectContaining({
        kind: "install",
        scope: "hq",
        installCost: "normal",
        amount: 5,
        amountKind: "dynamic",
        target: "same_title_hq_copies_with_bound_full_payment",
      }),
      expect.objectContaining({
        kind: "rez",
        amount: 5,
        amountKind: "dynamic",
        target: "installed_same_title_hq_copies_with_bound_full_payment",
      }),
    ]),
  );
  expect(hint.requiredMechanics).toEqual(
    expect.arrayContaining([
      "same_title_hq_selection",
      "full_install_rez_prepayment_proof",
    ]),
  );
});
