import { afterEach, expect, it } from "vitest";
import {
  getLegalActions,
  applyAction,
  validateGameState,
} from "../../../packages/engine/src/index";
import { fixture } from "./fixture";
import { exactHq } from "../repair-reactive-group/ai-fixture";
import { nativeInput } from "../final-support/fixture";
import { moveCorpCardToHq } from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import { chooseCorpAction } from "../../../packages/ai/src/index";
import {
  corpOptionalDrawCapacity,
  corpProjectedDrawCount,
} from "../../../packages/ai/src/runtime/corp-economy/corp-defensive-draw";
import { resetResidentPlanPortfolioMemory } from "../../../packages/ai/src/plans/resident-plan-portfolio-memory";
afterEach(resetResidentPlanPortfolioMemory);
function nativeState() {
  const { state, source } = fixture();
  const second = Object.values(state.cardInstances).find(
    (c) => c.definitionId === 684 && c.instanceId !== source,
  )!;
  const planning = moveCorpCardToHq(state, 29);
  exactHq(state, [source, second.instanceId, planning]);
  state.corp.credits = 4;
  state.corp.clicks = 3;
  expect(validateGameState(state).ok).toBe(true);
  return state;
}
it("keeps gross draw and net HQ growth from the same complete Engine quote", () => {
  const state = nativeState(),
    input = nativeInput(state, "corp");
  const action = input.legalActions.find(
    (a) => a.payload?.virusHandMode === "draw_bottom",
  )!;
  expect(action.payload).toMatchObject({
    corpZoneTransitionProjectionGrossDrawCount: 2,
    corpZoneTransitionProjectionNetHqDelta: 0,
  });
  expect(corpProjectedDrawCount(action)).toBe(2);
  expect(corpOptionalDrawCapacity(input, action)).toMatchObject({
    eligible: true,
    handCount: 3,
    maxHandSize: 5,
    projectedDrawCount: 2,
    freeSlotsAfter: 2,
  });
});
it("binds the real operation to the existing Defense search and resolves its actual bottom choice", () => {
  let state = nativeState();
  const before = state.corp.hq.length;
  const input = nativeInput(state, "corp");
  const decision = chooseCorpAction(input);
  expect(decision).toMatchObject({ fallbackUsed: false, timeoutUsed: false });
  const action = getLegalActions(state, "corp").find(
    (a) => a.actionId === decision.actionId,
  )!;
  expect(action.payload?.virusHandMode).toBe("draw_bottom");
  expect(
    decision.decisionDebug?.planFirstDecision?.selectedPlan?.moduleId,
  ).toBe("corp.defend_servers");
  const debug = decision.decisionDebug!.planFirstDecision!;
  expect(debug.route).toMatchObject({
    actionId: action.actionId,
    stateVersion: state.stateVersion,
    stepId: debug.selectedStep.stepId,
    planInstanceId: debug.selectedStep.planInstanceId,
  });
  const apply = (
    s: typeof state,
    a: typeof action,
    choices?: typeof decision.selectedChoices,
  ) => {
    const r = applyAction(s, {
      matchId: s.matchId,
      side: "corp",
      actionId: a.actionId,
      clientKnownStateVersion: s.stateVersion,
      ...(choices ? { selectedChoices: choices } : {}),
    });
    if (!r.ok) throw Error(r.error.code);
    return r.state;
  };
  state = apply(state, action, decision.selectedChoices);
  expect(state.pendingChoice?.source).toContain(
    "corp_hand_archive.draw_bottom",
  );
  const choiceId = state.pendingChoice!.choiceId;
  const next = chooseCorpAction(nativeInput(state, "corp"));
  expect(next.fallbackUsed || next.timeoutUsed).toBe(false);
  expect(next.selectedChoices?.choiceId).toBe(choiceId);
  const selected = getLegalActions(state, "corp").find(
    (a) => a.actionId === next.actionId,
  )!;
  expect(selected.type).toBe("resolve_choice");
  state = apply(state, selected, next.selectedChoices);
  expect(state.pendingChoice).toBeUndefined();
  const selectedIds = next.selectedChoices?.selectedOptionIds;
  const target = Array.isArray(selectedIds) ? selectedIds[0] : undefined;
  if (typeof target !== "string") throw Error("Missing selected HQ card");
  expect([
    state.corp.hq.length,
    state.corp.hq.includes(target),
    state.corp.rd.at(-1),
  ]).toEqual([before, false, target]);
});
it("keeps overfull HQ blocked and rejects a malformed quote without legacy-field substitution", () => {
  const state = nativeState();
  for (const id of state.corp.rd.splice(0, 3)) {
    state.corp.hq.push(id);
    state.cardInstances[id]!.zone = { side: "corp", zone: "hq" };
  }
  const input = nativeInput(state, "corp");
  const action = input.legalActions.find(
    (a) => a.payload?.virusHandMode === "draw_bottom",
  )!;
  expect(corpOptionalDrawCapacity(input, action)).toMatchObject({
    eligible: false,
    handCount: 6,
    projectedDrawCount: 2,
    freeSlotsAfter: -1,
  });
  const malformed = structuredClone(action);
  malformed.payload!.corpZoneTransitionProjectionSourceCardInstanceId =
    "different-source";
  malformed.payload!.drawCardsAmount = 3;
  expect(() => corpProjectedDrawCount(malformed)).toThrow(
    "corp_virus_hand_mode_draw_quote_invalid",
  );
});
