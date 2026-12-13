import { afterEach, expect, it } from "vitest";
import { resetResidentPlanPortfolioMemory } from "../plans/resident-plan-portfolio-memory";
import { prefix27 } from "./panzer-27.test-support";
import { panzerPosition, panzerDecision } from "./panzer-position.test-support";

afterEach(resetResidentPlanPortfolioMemory);

it.each([
  [93, "c9465e2e", "c2l1"],
  [150, "85f636a7", "c1h"],
] as const)(
  "collects agenda income without losing the next counter at version %i",
  (version, hash, target) => {
    const state = panzerPosition(prefix27, version, hash);
    expect(state.corp).toMatchObject({ credits: 0, clicks: 3 });
    const { input, action, plan, after } = panzerDecision(state);
    expect(input.legalActions.some((a) => a.type === "gain_credit")).toBe(true);
    expect(plan.selectedPlan?.moduleId).toBe("corp.economy");
    expect(action.type).toBe("activated_card_ability");
    expect(state.cardInstances[action.source]?.definitionId).toBe(418);
    expect(after.corp).toMatchObject({ credits: 3, clicks: 1 });
    const next = panzerDecision(after);
    expect(next.plan.selectedPlan?.moduleId).toBe("corp.score_agenda");
    expect(next.action).toMatchObject({ type: "advance_card", source: target });
    expect(next.after.corp).toMatchObject({ credits: 2, clicks: 0 });
    expect(next.after.cardInstances[target]!.advancementCounters).toBe(
      state.cardInstances[target]!.advancementCounters + 1,
    );
  },
);

it("retains two credits before installments and scores on the same turn after the payout", () => {
  // Native continuation after the corrected decision at 93. The Runner also
  // changes its route, so the old prefix is only valid up to that decision.
  const state = panzerPosition(
    {
      ...prefix27,
      actions: [
        ...prefix27.actions.slice(0, 93),
        ["corp", "c1.c2l2.c2l2.activated.493"],
        ["corp", "c2.c2l1.c2l1"],
        ["corp", "c9"],
        [
          "corp",
          "cn",
          { choiceId: "discard_corp_96", selectedOptionIds: ["card_c63_9"] },
        ],
        ["runner", "r8"],
        ["runner", "rs.hq"],
        ["corp", "c6"],
        ["runner", "r5"],
        ["runner", "r0"],
        ["runner", "rs.archives"],
        ["runner", "rb"],
        ["runner", "r9"],
        [
          "runner",
          "rn",
          { choiceId: "discard_runner_105", selectedOptionIds: ["card_c1be"] },
        ],
        ["corp", "ce"],
      ],
    },
    107,
    "d3de8b5c",
  );
  const payout = panzerDecision(state);
  expect(payout.action).toMatchObject({
    type: "activated_card_ability",
    source: "c2l2",
  });
  const advance = panzerDecision(payout.after);
  expect(advance.action).toMatchObject({
    type: "advance_card",
    source: "c2l1",
  });
  const score = panzerDecision(advance.after);
  expect(score.action).toMatchObject({ type: "score_agenda", source: "c2l1" });
  expect(score.after.corp).toMatchObject({
    credits: 2,
    clicks: 0,
    scoreArea: ["c2l2", "c2l1"],
  });
});

it("keeps the single credit when that leaves enough actions to finish both advances", () => {
  const state = panzerPosition(prefix27, 93, "c9465e2e");
  state.corp.credits = 1;
  const first = panzerDecision(state);
  expect(
    first.input.legalActions.some(
      (a) =>
        a.type === "activated_card_ability" &&
        state.cardInstances[a.source]?.definitionId === 418,
    ),
  ).toBe(true);
  expect(first.action.type).toBe("gain_credit");
  const second = panzerDecision(first.after);
  const third = panzerDecision(second.after);
  for (const { action } of [second, third])
    expect(action).toMatchObject({ type: "advance_card", source: "c2l1" });
  expect(third.after.corp).toMatchObject({ credits: 0, clicks: 0 });
});
