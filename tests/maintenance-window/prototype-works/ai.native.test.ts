import { afterEach, expect, it } from "vitest";
import { chooseAiAction } from "../../../packages/ai/src/index";
import {
  resetResidentPlanPortfolioMemory,
  residentPlanPortfolioSnapshot,
} from "../../../packages/ai/src/plans/resident-plan-portfolio-memory";
import { hashState, replayEvents } from "../../../packages/engine/src/index";
import { fixture, nativeInput, apply, overload, installNew } from "./fixture";
afterEach(resetResidentPlanPortfolioMemory);
it("binds the older agenda through native Score activation and exact private choice", () => {
  const f = fixture();
  const installed = installNew(f.state, 432);
  let state = installed.state;
  const fresh = installed.id;
  state.cardInstances[f.agenda]!.advancementCounters = 2;
  state.cardInstances[fresh]!.advancementCounters = 2;
  state.corp.clicks = 1;
  state.corp.credits = 2;
  const scored = Object.values(state.cardInstances).find(
    (c) =>
      c.definitionId === 432 && c.zone.side === "corp" && c.zone.zone === "rd",
  )!;
  state.corp.rd = state.corp.rd.filter((id) => id !== scored.instanceId);
  scored.zone = { side: "corp", zone: "scoreArea" };
  scored.faceup = true;
  state.corp.scoreArea.push(scored.instanceId);
  const before = structuredClone(state);
  const input = nativeInput(state, "corp");
  const action = overload(state, f.source);
  // One genuine offered activation isolates binding from broader strategy.
  input.legalActions = input.legalActions.filter(
    (a) => a.actionId === action.actionId,
  );
  const first = chooseAiAction(input);
  expect(first).toMatchObject({
    actionId: action.actionId,
    fallbackUsed: false,
    timeoutUsed: false,
  });
  expect(first.decisionDebug?.planFirstDecision?.selectedPlan?.moduleId).toBe(
    "corp.score_agenda",
  );
  const portfolio = residentPlanPortfolioSnapshot(input)!;
  const executor = portfolio.instances.find(
    (p) => p.instanceId === portfolio.executorInstanceId,
  )!;
  expect(executor.moduleState).toMatchObject({
    choiceContinuation: { placements: [{ targetCardId: f.agenda, amount: 2 }] },
  });
  state = apply(state, action, first.selectedChoices);
  const choiceInput = nativeInput(state, "corp");
  const second = chooseAiAction(choiceInput);
  expect(second).toMatchObject({ fallbackUsed: false, timeoutUsed: false });
  expect(residentPlanPortfolioSnapshot(choiceInput)?.executorInstanceId).toBe(
    portfolio.executorInstanceId,
  );
  const chosen = choiceInput.legalActions.find(
    (a) => a.actionId === second.actionId,
  )!;
  expect(chosen.type).toBe("resolve_choice");
  expect(second.selectedChoices).toMatchObject({
    choiceId: state.pendingChoice!.choiceId,
    selectedOptionIds: [
      state.pendingChoice!.options.find((o) => o.value === f.agenda + ":2")!.id,
    ],
  });
  state = apply(state, chosen, second.selectedChoices);
  expect(state.cardInstances[f.agenda]!.advancementCounters).toBe(4);
  expect(state.cardInstances[fresh]!.advancementCounters).toBe(2);
  expect(state.cardInstances[f.source]!.maintenance).toBe(true);
  expect(state.corp.credits).toBe(0);
  const replay = replayEvents(
    before,
    state.eventLog.slice(before.eventLog.length),
  );
  expect(replay.ok).toBe(true);
  expect(hashState(replay.state)).toBe(hashState(state));
});
