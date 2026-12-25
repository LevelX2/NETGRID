import { afterEach, expect, it } from "vitest";
import { chooseAiAction } from "../../../packages/ai/src/index";
import { buildAiDecisionInput } from "../../../packages/ai/src/runtime/ai-decision-input";
import {
  resetResidentPlanPortfolioMemory,
  residentPlanPortfolioSnapshot,
} from "../../../packages/ai/src/plans/resident-plan-portfolio-memory";
import { fixture, start, reachWindow, apply, assertReplay } from "./fixture";
import { CARD_DEFINITIONS } from "../../../packages/engine/src/card-definitions";
import type { GameState } from "../../../packages/shared/src/index";
afterEach(resetResidentPlanPortfolioMemory);
function aiInput(state: GameState) {
  const counts = new Map<number, number>();
  for (const [id, c] of Object.entries(state.cardInstances))
    if (c.owner === "runner" && id !== state.runner.identity)
      counts.set(c.definitionId, (counts.get(c.definitionId) ?? 0) + 1);
  return buildAiDecisionInput(state, "runner", {
    difficulty: "hard",
    eventTail: state.eventLog,
    ownDeckSnapshot: {
      deckSnapshotId: "walls-native",
      side: "runner",
      cards: [...counts].map(([cardId, quantity]) => ({ cardId, quantity })),
    },
  });
}

it("uses the native run owner for the replacement and closes its exact private HQ choice", () => {
  const before = reachWindow(start(fixture()));
  let state = before;
  const input = aiInput(state);
  const decision = chooseAiAction(input);
  const action = input.legalActions.find(
    (a) => a.actionId === decision.actionId,
  )!;
  expect(decision.fallbackUsed || decision.timeoutUsed).toBe(false);
  expect(action.source).toBe("walls_0");
  const plan = decision.decisionDebug!.planFirstDecision!;
  expect(plan.selectedPlan?.moduleId).toBe("runner.convert_run_window");
  expect(plan.leafExecutorInstanceId).toBe(plan.selectedStep!.planInstanceId);
  expect(plan.route).toMatchObject({
    actionId: decision.actionId,
    stateVersion: state.stateVersion,
    planInstanceId: plan.selectedStep!.planInstanceId,
    stepId: plan.selectedStep!.stepId,
  });
  state = apply(state, action, decision.selectedChoices);
  expect(state.pendingChoice).toBeDefined();
  const next = aiInput(state);
  const done = chooseAiAction(next);
  const finish = next.legalActions.find((a) => a.actionId === done.actionId)!;
  expect(done.selectedChoices).toEqual({
    choiceId: state.pendingChoice!.choiceId,
    selectedOptionIds: ["done"],
  });
  expect(done.fallbackUsed || done.timeoutUsed).toBe(false);
  const continuation = done.decisionDebug!.planFirstDecision!;
  // Only Done is selectable: the existing mechanical Engine-window owner
  // acknowledges the snapshot, with no second strategic decision.
  expect(next.legalActions).toHaveLength(1);
  expect(continuation.selectionAuthority).toBe("engine_window");
  expect(continuation.leafExecutorInstanceId).toBe("rules.window_resolution");
  expect(continuation.engineWindowAction).toMatchObject({
    actionId: done.actionId,
    actionType: "resolve_choice",
    reasonCode: "engine_window_single_legal_resolution",
  });
  expect(continuation.executionOrigin).toMatchObject({
    leafPlanInstanceId: "rules.window_resolution",
    stateVersion: state.stateVersion,
    timingPoint: state.timingPoint,
  });
  const hq = state.corp.hq;
  expect(state.pendingChoice!.options.filter((o) => o.selectable === false).map((o) => o.value)).toEqual(hq);
  const inspectionIds = hq.map((_, index) => `card_inspection-${index + 1}`);
  const visibleChoice = next.playerView.pendingChoice!;
  expect(visibleChoice.options.filter((o) => o.selectable === false).map((o) => [o.id, o.card?.known, o.card?.definitionId])).toEqual(
    hq.map((id, index) => [inspectionIds[index], true, state.cardInstances[id]!.definitionId]),
  );
  expect(finish.choiceRequirements).toEqual([
    expect.objectContaining({
      choiceId: state.pendingChoice!.choiceId,
      optionIds: [...inspectionIds, "done"],
    }),
  ]);
  for (const id of hq) {
    expect(JSON.stringify(visibleChoice)).not.toContain(id);
    expect(JSON.stringify(finish.choiceRequirements)).not.toContain(id);
  }
  expect(residentPlanPortfolioSnapshot(next)).toBeDefined();
  state = apply(state, finish, done.selectedChoices);
  expect(state.run).toBeUndefined();
  expect(state.pendingChoice).toBeUndefined();
  assertReplay(before, state);
});

it.each(["agenda", "empty_hq"] as const)(
  "natively keeps ordinary access for %s",
  (reason) => {
    let state = fixture();
    if (reason === "empty_hq") {
      for (const id of state.corp.hq) {
        state.corp.rd.push(id);
        state.cardInstances[id]!.zone = { side: "corp", zone: "rd" };
      }
      state.corp.hq = [];
    } else {
      const id = state.corp.rd.find(
        (id) =>
          CARD_DEFINITIONS.find(
            (d) => d.id === state.cardInstances[id]!.definitionId,
          )?.type === "agenda",
      )!;
      expect(id).toBeDefined();
      state.corp.rd = state.corp.rd.filter((c) => c !== id);
      state.corp.archives.push(id);
      state.cardInstances[id]!.zone = { side: "corp", zone: "archives" };
      state.cardInstances[id]!.faceup = true;
    }
    state = reachWindow(start(state));
    const before = state,
      input = aiInput(state),
      decision = chooseAiAction(input);
    const action = input.legalActions.find(
      (a) => a.actionId === decision.actionId,
    )!;
    expect(decision.fallbackUsed || decision.timeoutUsed).toBe(false);
    expect(action.type).toBe("continue_run");
    state = apply(state, action, decision.selectedChoices);
    if (reason === "agenda") expect(state.run?.breach).toBeDefined();
    else expect(state.run).toBeUndefined();
    assertReplay(before, state);
  },
);

it("makes the same native decision when only unseen HQ identities change", () => {
  const state = reachWindow(start(fixture())),
    hiddenVariant = structuredClone(state);
  for (const id of hiddenVariant.corp.hq)
    hiddenVariant.cardInstances[id]!.definitionId =
      hiddenVariant.cardInstances[hiddenVariant.corp.rd[0]!]!.definitionId;
  const first = aiInput(state),
    second = aiInput(hiddenVariant);
  expect(second.playerView).toEqual(first.playerView);
  expect(second.legalActions).toEqual(first.legalActions);
  const original = chooseAiAction(first);
  resetResidentPlanPortfolioMemory();
  const changed = chooseAiAction(second);
  expect(changed.actionId).toBe(original.actionId);
  expect(changed.fallbackUsed || changed.timeoutUsed).toBe(false);
});
