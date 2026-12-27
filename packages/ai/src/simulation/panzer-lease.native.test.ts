import { afterEach, expect, it } from "vitest";
import { resetResidentPlanPortfolioMemory } from "../plans/resident-plan-portfolio-memory";
import { prefix23 } from "./panzer-23.test-support";
import { prefix14 } from "./panzer-14.test-support";
import { panzerPosition, panzerDecision } from "./panzer-position.test-support";
import {
  hasActiveCentralStop,
  installmentHorizon,
  stalledCentralSaving,
} from "../corp/defense/central-installment-budget";
import { allocateCorpCentralDefenseFromAiFacts } from "../corp/defense/corp-central-defense-facts-adapter";

afterEach(resetResidentPlanPortfolioMemory);

it("does not rent a redundant second layer at a protected central with winning points", () => {
  const state = panzerPosition(prefix23, 152);
  const { input, action, after, plan } = panzerDecision(state);
  const rd = state.corp.servers.find((s) => s.id === "rd")!;
  const target = rd.ice.find((id) => !state.cardInstances[id]!.rezzed)!;
  const alternatives = input.legalActions.filter(
    (a) => a.type === "play_operation" && a.payload?.targetCardId === target,
  );
  expect(alternatives.length).toBeGreaterThan(0);
  expect(allocateCorpCentralDefenseFromAiFacts({ input })).toMatchObject({
    status: "known",
    evidence: { rd: { threat: "terminal" } },
  });
  expect(hasActiveCentralStop(input, "rd")).toBe(true);
  expect(installmentHorizon(input, 14, 17)).toMatchObject({
    budget: { due: 4, covered: true },
    firstIncome: 3,
    nextDue: 4,
    secondIncome: 3,
    laterDue: 4,
  });
  expect(action).not.toMatchObject({
    type: "play_operation",
    payload: { targetCardId: target },
  });
  expect(plan.selectedPlan?.moduleId).toBe("corp.defend_servers");
  expect(after.cardInstances[target]!.rezzed).toBe(false);
  expect(after.corp.clicks).toBe(0);
});

it("still funds an immediate stop against a winning HQ theft even at zero credits", () => {
  const state = panzerPosition(prefix23, 373);
  const { input, plan, action, after } = panzerDecision(state);
  expect(hasActiveCentralStop(input, "hq")).toBe(false);
  expect(installmentHorizon(input, 0, 17)).toBeUndefined();
  expect(plan.selectedPlan?.moduleId).toBe("corp.defend_servers");
  const target = state.corp.servers.find((s) => s.id === "hq")!.ice[0]!;
  expect(action).toMatchObject({
    type: "play_operation",
    payload: { targetCardId: target },
  });
  expect(after.cardInstances[target]).toMatchObject({
    rezzed: true,
    counters: { term: 17 },
  });
});

it("builds a real counter instead of saving at a net zero rate and collects the next payment", () => {
  const state = panzerPosition(prefix14, 167);
  const { input, plan, action, after } = panzerDecision(state);
  expect(stalledCentralSaving(input, 10)).toBe(true);
  expect(stalledCentralSaving(input, 4)).toBe(false);
  expect(plan.selectedPlan?.moduleId).toBe("corp.score_agenda");
  expect(action.type).toBe("advance_card");
  expect(after.cardInstances[action.source]).toMatchObject({
    definitionId: 559,
    advancementCounters: 1,
  });
  const income = panzerDecision(after);
  expect(income.action.type).toBe("activated_card_ability");
  expect(income.after.corp).toMatchObject({ credits: 9, clicks: 0 });
});
