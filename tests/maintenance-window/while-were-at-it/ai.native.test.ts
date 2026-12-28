import { afterEach, expect, it } from "vitest";
import { chooseAiAction } from "../../../packages/ai/src/index";
import { resetResidentPlanPortfolioMemory } from "../../../packages/ai/src/plans/resident-plan-portfolio-memory";
import { hashState, replayEvents } from "../../../packages/engine/src/index";
import { fixture, operations, nativeInput, apply } from "./fixture";
import { putCorpIceOnServer } from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
afterEach(resetResidentPlanPortfolioMemory);
it.each([false, true])(
  "keeps simultaneous single/pair repair routes distinct in full native offers (extra ICE: %s)",
  (extraIce) => {
    const f = fixture();
    if (extraIce) {
      const id = putCorpIceOnServer(f.state, "rd", 659);
      Object.assign(f.state.cardInstances[id]!, { maintenance: true, rezzed: true, faceup: true });
    }
    f.state.corp.clicks = 1;
    f.state.corp.credits = 4;
    f.state.runner.credits = 0;
    const input = nativeInput(f.state, "corp");
    const offers = operations(f);
    const single = offers.find(
      (a) => a.payload?.targetCardId === f.first &&
        a.payload?.maintenanceRepairSecondTargetId === undefined,
    );
    const pair = offers.find(
      (a) => (a.payload?.targetCardId === f.first &&
        a.payload?.maintenanceRepairSecondTargetId === f.second) ||
        (a.payload?.targetCardId === f.second &&
          a.payload?.maintenanceRepairSecondTargetId === f.first),
    );
    expect(single).toBeDefined();
    expect(pair).toBeDefined();
    expect(pair!.actionId).not.toBe(single!.actionId);
    const decision = chooseAiAction(input);
    expect(decision).toMatchObject({ fallbackUsed: false, timeoutUsed: false });
    expect(decision.decisionDebug?.planFirstDecision?.selectedPlan?.moduleId).toBe("corp.defend_servers");
    const selected = input.legalActions.find((a) => a.actionId === decision.actionId)!;
    const after = apply(f.state, selected, decision.selectedChoices);
    expect(after.cardInstances[f.first]!.maintenance).toBeUndefined();
    const replay = replayEvents(f.state, after.eventLog.slice(f.state.eventLog.length));
    expect(replay.ok).toBe(true);
    expect(hashState(replay.state)).toBe(hashState(after));
  },
);
it.each([1, 2])(
  "natively selects and executes the bound %s-target operation through Defense",
  (count) => {
    const f = fixture();
    f.state.corp.clicks = 1;
    f.state.corp.credits = 4;
    f.state.runner.credits = 0;
    const action = operations(f).find(
      (a) =>
        a.payload?.targetCardId === f.first &&
        Boolean(a.payload?.maintenanceRepairSecondTargetId) === (count === 2),
    )!;
    const input = nativeInput(f.state, "corp");
    // Exercise an exact real offered route. Strategy between competing cards is outside this scenario.
    input.legalActions = input.legalActions.filter(
      (a) => a.actionId === action.actionId,
    );
    const decision = chooseAiAction(input);
    expect(decision).toMatchObject({
      actionId: action.actionId,
      fallbackUsed: false,
      timeoutUsed: false,
    });
    expect(
      decision.decisionDebug?.planFirstDecision?.selectedPlan?.moduleId,
    ).toBe("corp.defend_servers");
    const after = apply(f.state, action, decision.selectedChoices);
    expect(after.cardInstances[f.first]!.maintenance).toBeUndefined();
    if (count === 2)
      expect(after.cardInstances[f.second]!.maintenance).toBeUndefined();
    expect(after.corp.clicks).toBe(0);
    expect(after.corp.credits).toBe(4 - count * 2);
    expect(after.corp.hq).toHaveLength(0);
    const replay = replayEvents(
      f.state,
      after.eventLog.slice(f.state.eventLog.length),
    );
    expect(replay.ok).toBe(true);
    expect(hashState(replay.state)).toBe(hashState(after));
  },
);

it("uses the current Corp Defense executor to repair one ICE marker, without starting a draw", () => {
  const f = fixture(true);
  f.state.cardInstances[f.first]!.counters = { strain: 2 };
  const action = operations(f).find((a) => a.payload?.maintenanceRepairSecondTargetId)!;
  const after = apply(f.state, action);
  expect(after.pendingCorpDraw).toBeUndefined();
  expect(after.cardInstances[f.first]!.maintenance).toBeUndefined();
  expect(after.cardInstances[f.second]!.maintenance).toBeUndefined();
  const input = nativeInput(after, "corp");
  const decision = chooseAiAction(input);
  const choice = input.legalActions.find((a) => a.actionId === decision.actionId)!;
  expect(choice.type).toBe("resolve_choice");
  expect(decision.fallbackUsed).toBe(false);
  expect(decision.decisionDebug?.planFirstDecision?.selectedPlan?.moduleId).toBe("corp.defend_servers");
  const done = apply(after, choice, decision.selectedChoices);
  expect(done.pendingCorpDraw).toBeUndefined();
  expect(done.pendingChoice).toBeUndefined();
  expect(done.cardInstances[f.first]!.counters?.strain).toBe(1);
  expect(done.corp.hq).toHaveLength(0);
  expect(done.corp.credits).toBe(6);
  expect(done.corp.clicks).toBe(2);
  const replay = replayEvents(f.state, done.eventLog.slice(f.state.eventLog.length));
  expect(replay.ok).toBe(true);
  expect(hashState(replay.state)).toBe(hashState(done));
});
