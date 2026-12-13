import { afterEach, expect, it } from "vitest";
import { resetResidentPlanPortfolioMemory } from "../plans/resident-plan-portfolio-memory";
import { prefix7 } from "./panzer-7.test-support";
import { panzerPosition, panzerDecision } from "./panzer-position.test-support";
import { termBudget } from "../corp-deck-playbook";
import { stalledCentralSaving } from "../corp/defense/central-installment-budget";

afterEach(resetResidentPlanPortfolioMemory);

it("uses the third credit when it pays one more installment, without promising an unreachable rez", () => {
  const state = panzerPosition(prefix7, 141, "c4d694ee");
  const first = panzerDecision(state);
  expect(first.input.playerView.own.credits).toBe(1);
  expect(stalledCentralSaving(first.input, 16)).toBe(true);
  expect(first.input.legalActions.some((a) => a.type === "draw_card")).toBe(
    true,
  );
  expect(first.plan.selectedPlan?.evidenceCodes).toContain(
    "corp_engine_certified_basic_liquidity_development",
  );
  const second = panzerDecision(first.after);
  const third = panzerDecision(second.after);
  for (const step of [first, second, third])
    expect(step.action.type).toBe("gain_credit");
  expect(termBudget(third.input, third.after.corp.credits)).toMatchObject({
    due: 4,
    covered: true,
    creditsAfter: 0,
  });
});

it("spends one spare click on a single search with a ready bank and keeps the same payment", () => {
  const state = panzerPosition(prefix7, 141, "c4d694ee");
  state.corp.credits = 0;
  const draw = panzerDecision(state);
  expect(stalledCentralSaving(draw.input, 17)).toBe(true);
  expect(stalledCentralSaving(draw.input, 4)).toBe(false);
  expect(draw.plan.selectedPlan?.moduleId).toBe(
    "corp.hand_and_agenda_management",
  );
  expect(draw.action.type).toBe("draw_card");
  expect(draw.after.corp.hq).toHaveLength(state.corp.hq.length + 1);
  const first = panzerDecision(draw.after);
  const last = panzerDecision(first.after);
  expect([first.action.type, last.action.type]).toEqual([
    "gain_credit",
    "gain_credit",
  ]);
  expect(last.after.corp).toMatchObject({ credits: 2, clicks: 0 });
  expect(termBudget(last.input, 2)).toMatchObject({
    due: 4,
    covered: false,
    creditsAfter: 0,
  });
  expect(termBudget(last.input, 3)).toMatchObject({
    due: 4,
    covered: false,
    creditsAfter: 1,
  });
});

it("builds the missing transfer counter before searching", () => {
  const state = panzerPosition(prefix7, 141, "c4d694ee");
  state.corp.credits = 0;
  state.cardInstances.c3gf!.advancementCounters = 2;
  const first = panzerDecision(state);
  expect(first.input.legalActions.some((a) => a.type === "draw_card")).toBe(
    true,
  );
  expect(first.action.type).toBe("gain_credit");
  const next = panzerDecision(first.after);
  expect(next.action).toMatchObject({ type: "advance_card", source: "c3gf" });
  expect(next.after.cardInstances.c3gf!.advancementCounters).toBe(3);
});
