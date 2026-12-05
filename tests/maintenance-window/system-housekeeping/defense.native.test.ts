import { afterEach, expect, it } from "vitest";
import record from "./fixtures/meta1013-g06-d37.json";
import {
  createGame,
  replayEvents,
  getLegalActions,
  applyAction,
} from "../../../packages/engine/src/index";
import { buildAiDecisionInput } from "../../../packages/ai/src/runtime/ai-decision-input";
import { chooseCorpAction } from "../../../packages/ai/src/index";
import {
  corpOptionalDrawCapacity,
  corpProjectedDrawCount,
} from "../../../packages/ai/src/runtime/corp-economy/corp-defensive-draw";
import { resetResidentPlanPortfolioMemory } from "../../../packages/ai/src/plans/resident-plan-portfolio-memory";
afterEach(resetResidentPlanPortfolioMemory);
function nativeState() {
  const replay = replayEvents(
    createGame(record.creationConfig as Parameters<typeof createGame>[0]),
    record.events as Parameters<typeof replayEvents>[1],
  );
  if (!replay.ok) throw Error("Original decision reconstruction failed");
  expect(replay.state.stateVersion).toBe(36);
  return replay.state;
}
function nativeInput(state: ReturnType<typeof nativeState>) {
  return buildAiDecisionInput(state, "corp", {
    difficulty: "hard",
    ownDeckSnapshot: { ...record.ownDeckSnapshot, side: "corp" },
  });
}
it("keeps gross draw and net HQ growth from the same complete Engine quote", () => {
  const state = nativeState(),
    input = nativeInput(state);
  const action = input.legalActions.find(
    (a) => a.payload?.virusHandMode === "draw_bottom",
  )!;
  expect(action.payload).toMatchObject({
    corpZoneTransitionProjectionGrossDrawCount: 3,
    corpZoneTransitionProjectionNetHqDelta: 1,
  });
  expect(corpProjectedDrawCount(action)).toBe(3);
  expect(corpOptionalDrawCapacity(input, action)).toMatchObject({
    eligible: true,
    handCount: 3,
    maxHandSize: 5,
    projectedDrawCount: 3,
    freeSlotsAfter: 1,
  });
});
it("binds the real operation to the existing Defense search and resolves its actual bottom choice", () => {
  let state = nativeState();
  const before = state.corp.hq.length;
  const input = nativeInput(state);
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
  const next = chooseCorpAction(nativeInput(state));
  expect(next.fallbackUsed || next.timeoutUsed).toBe(false);
  expect(next.selectedChoices?.choiceId).toBe(choiceId);
  const selected = getLegalActions(state, "corp").find(
    (a) => a.actionId === next.actionId,
  )!;
  expect(selected.type).toBe("resolve_choice");
  state = apply(state, selected, next.selectedChoices);
  expect(state.pendingChoice).toBeUndefined();
  expect(state.corp.hq).toHaveLength(before + 1);
});
it("keeps full HQ blocked and rejects a malformed quote without legacy-field substitution", () => {
  const state = nativeState();
  for (const id of state.corp.rd.splice(0, 2)) {
    state.corp.hq.push(id);
    state.cardInstances[id]!.zone = { side: "corp", zone: "hq" };
  }
  const input = nativeInput(state);
  const action = input.legalActions.find(
    (a) => a.payload?.virusHandMode === "draw_bottom",
  )!;
  expect(corpOptionalDrawCapacity(input, action)).toMatchObject({
    eligible: false,
    handCount: 5,
    projectedDrawCount: 3,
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
