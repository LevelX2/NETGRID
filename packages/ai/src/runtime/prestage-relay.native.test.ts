import { afterEach, expect, it } from "vitest";
import { chooseAiAction } from "../ai-runtime-public-entrypoints";
import { resetResidentPlanPortfolioMemory } from "../plans/resident-plan-portfolio-memory";
import { buildAiDecisionInputDto } from "../input-dto";
import { planningCardFactsByDefinitionId } from "../../../cards/src/planning";
import { nativeInput } from "../../../../tests/maintenance-window/final-support/fixture";
import {
  base,
  encounter,
  resolveRelay,
  approachTarget,
  apply,
  offer,
  assertReplay,
} from "../../../../tests/maintenance-window/prestage-relay/fixture";
import {
  moveCorpCardToHq,
  toRunnerTurnFromCorpMain,
} from "../../../engine/src/test-fixtures/mechanic-smoke-fixtures";
import { addRezzedCorpRootForTest } from "../../../engine/src/test-fixtures/index-test-helpers";
import { getLegalActions } from "../../../engine/src/index";
afterEach(resetResidentPlanPortfolioMemory);
function decide(state: Parameters<typeof nativeInput>[0]) {
  const input = nativeInput(state, "corp");
  Object.assign(input, buildAiDecisionInputDto(input));
  const decision = chooseAiAction(input);
  expect(decision.fallbackUsed).toBe(false);
  expect(decision.timeoutUsed).not.toBe(true);
  const plan = decision.decisionDebug!.planFirstDecision!;
  expect(plan.selectedPlan?.moduleId).toBe("corp.defend_servers");
  expect(plan.route).toMatchObject({
    actionId: decision.actionId,
    stateVersion: state.stateVersion,
    planInstanceId: plan.leafExecutorInstanceId,
    stepId: plan.selectedStep.stepId,
  });
  const action = input.legalActions.find(
    (a) => a.actionId === decision.actionId,
  )!;
  return {
    action,
    decision,
    after: apply(state, action, decision.selectedChoices),
  };
}
it("selects the native Defense installation head and pays its subsequent rez", () => {
  let { state, source } = base();
  while (state.corp.hq.length) {
    const id = state.corp.hq.pop()!;
    state.corp.rd.push(id);
    state.cardInstances[id]!.zone = { side: "corp", zone: "rd" };
  }
  moveCorpCardToHq(state, 1249);
  const agenda = state.corp.rd.find(
    (id) =>
      planningCardFactsByDefinitionId(state.cardInstances[id]!.definitionId)
        ?.type === "agenda",
  )!;
  moveCorpCardToHq(state, state.cardInstances[agenda]!.definitionId);
  state.corp.clicks = 1;
  state.corp.credits = 4;
  state.runner.credits = 1;
  const before = structuredClone(state);
  const install = decide(state);
  expect(install.action).toMatchObject({ type: "install_card", source });
  state = toRunnerTurnFromCorpMain(install.after);
  state = apply(
    state,
    offer(
      state,
      "runner",
      "start_run",
      (a) => a.payload?.serverId === install.action.payload?.serverId,
    ),
  );
  const rez = decide(state);
  expect(rez.action).toMatchObject({ type: "rez_ice", source });
  expect(rez.after.corp.credits).toBe(0);
  expect(rez.after.cardInstances[source]!.rezzed).toBe(true);
  assertReplay(before, rez.after);
});
it("uses the current discounted Engine price to rez the bound inner ICE", () => {
  const f = encounter();
  let state = approachTarget(resolveRelay(f.state), f.target!);
  state.corp.credits = 4;
  state.runner.credits = 1;
  const before = structuredClone(state);
  const rez = decide(state);
  expect(rez.action).toMatchObject({
    type: "rez_ice",
    source: f.target,
    costs: [{ credits: 4 }],
  });
  expect(rez.after.corp.credits).toBe(0);
  expect(rez.after.cardInstances[f.target!]!.rezzed).toBe(true);
  expect(rez.after.run?.nextApproachRezDiscounts).toBeUndefined();
  assertReplay(before, rez.after);
});
it("binds and applies the native optional credit-source choice at the discounted price", () => {
  const f = encounter();
  let state = approachTarget(resolveRelay(f.state), f.target!);
  const pool = addRezzedCorpRootForTest(state, 657, "r20", "prestage-ai-pool");
  state.cardInstances[pool]!.counters = { bit: 5 };
  state.corp.credits = 2;
  state.runner.credits = 1;
  const before = structuredClone(state);
  const rez = decide(state);
  expect(rez.action.type).toBe("rez_ice");
  state = rez.after;
  expect(state.pendingChoice?.source).toBe("corp.ice_rez_payment");
  const payment = decide(state);
  expect(payment.action.type).toBe("resolve_choice");
  expect(payment.after.cardInstances[f.target!]!.rezzed).toBe(true);
  expect(payment.after.run?.nextApproachRezDiscounts).toBeUndefined();
  expect(
    payment.after.eventLog.at(-1)!.publicPayload.nextApproachRezDiscountChanges,
  ).toMatchObject([{ status: "consumed", applied: 2 }]);
  expect({
    regularCreditsSpent: state.corp.credits - payment.after.corp.credits,
    restrictedCreditsSpent:
      state.cardInstances[pool]!.counters!.bit! -
      payment.after.cardInstances[pool]!.counters!.bit!,
  }).toEqual({ regularCreditsSpent: 0, restrictedCreditsSpent: 4 });
  assertReplay(before, payment.after);
});
it("declines an affordable discounted rez when maintenance leaves no active defense", () => {
  const f = encounter(true, 699);
  const state = approachTarget(resolveRelay(f.state), f.target!);
  state.cardInstances[f.target!]!.maintenance = true;
  state.corp.credits = 4;
  state.runner.credits = 1;
  expect(
    offer(state, "corp", "rez_ice", (a) => a.source === f.target).costs,
  ).toEqual([{ credits: 3 }]);
  const before = structuredClone(state);
  const decline = decide(state);
  expect(decline.action.type).toBe("decline_rez");
  expect(decline.after.corp.credits).toBe(4);
  expect(decline.after.cardInstances[f.target!]!.rezzed).toBe(false);
  expect(decline.after.run?.nextApproachRezDiscounts).toBeUndefined();
  assertReplay(before, decline.after);
});
it("does not invent a discounted rez when the first subroutine was broken", () => {
  const f = encounter();
  const state = approachTarget(resolveRelay(f.state, [0, 1]), f.target!);
  state.corp.credits = 4;
  expect(
    getLegalActions(state, "corp").some(
      (a) => a.type === "rez_ice" && a.source === f.target,
    ),
  ).toBe(false);
  // With no legal rez this is the Engine's mandatory one-action completion.
  const input = nativeInput(state, "corp");
  const decision = chooseAiAction(input);
  const action = input.legalActions.find(
    (a) => a.actionId === decision.actionId,
  )!;
  expect(decision.fallbackUsed).toBe(false);
  expect(action.type).toBe("decline_rez");
  const after = apply(state, action, decision.selectedChoices);
  expect(after.cardInstances[f.target!]!.rezzed).toBe(false);
});
