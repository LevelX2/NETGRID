import { afterEach, expect, it } from "vitest";
import type { AiDecision, GameState } from "@netgrid/shared";
import { applyAction, hashState, replayEvents } from "@netgrid/engine";
import {
  addAllAtOnceGripCard,
  advanceAllAtOnceRun,
  allAtOnceFixture,
} from "../../../engine/src/test-fixtures/all-at-once-fixture";
import { addRezzedCorpRootForTest } from "../../../engine/src/test-fixtures/index-test-helpers";
import { apply } from "../../../engine/src/test-fixtures/mechanic-smoke-fixtures";
import { buildAiDecisionInput } from "./ai-decision-input";
import { chooseAiAction } from "../ai-runtime-public-entrypoints";
import { resetResidentPlanPortfolioMemory } from "../plans/resident-plan-portfolio-memory";

afterEach(resetResidentPlanPortfolioMemory);

function input(state: GameState) {
  const counts = new Map<number, number>();
  for (const [id, card] of Object.entries(state.cardInstances))
    if (card.owner === "runner" && id !== state.runner.identity)
      counts.set(card.definitionId, (counts.get(card.definitionId) ?? 0) + 1);
  return buildAiDecisionInput(state, "runner", {
    difficulty: "hard",
    eventTail: state.eventLog,
    ownDeckSnapshot: {
      deckSnapshotId: "all-at-once-native",
      side: "runner",
      cards: [...counts].map(([cardId, quantity]) => ({ cardId, quantity })),
    },
  });
}
function execute(state: GameState, decision: AiDecision) {
  expect(decision.fallbackUsed || decision.timeoutUsed).toBe(false);
  const result = applyAction(state, {
    matchId: state.matchId,
    side: "runner",
    actionId: decision.actionId!,
    clientKnownStateVersion: state.stateVersion,
    ...(decision.selectedChoices
      ? { selectedChoices: decision.selectedChoices }
      : {}),
  });
  if (!result.ok) throw Error(JSON.stringify(result.error));
  return result.state;
}

it.each([false, true])(
  "executes the real central-run route and its native bank continuation (bank: %s)",
  (bankSupport) => {
    const f = allAtOnceFixture();
    if (bankSupport) {
      const bank = addAllAtOnceGripCard(f.state, 210, "bank");
      f.state = apply(
        f.state,
        "runner",
        (a) => a.type === "install_card" && a.source === bank,
      );
      addRezzedCorpRootForTest(f.state, 544, "r1", "run_tax");
      f.state.runner.credits = 0;
    }
    f.state.runner.clicks = 1;
    const before = structuredClone(f.state);
    const startInput = input(f.state);
    // One genuine initiating route isolates owner/continuation support from
    // strategic preference. Subsequent windows receive every current action.
    startInput.legalActions = startInput.legalActions.filter(
      (a) =>
        a.type === "activated_card_ability" &&
        a.source === f.source &&
        a.payload?.serverId === "hq",
    );
    expect(startInput.legalActions).toHaveLength(1);
    const start = chooseAiAction(startInput);
    expect(start.actionId).toBe(startInput.legalActions[0]!.actionId);
    const origin = start.decisionDebug!.planFirstDecision!;
    expect(origin.selectedPlan?.moduleId).toBe("runner.pressure_central");
    expect(origin.selectedStep?.planInstanceId).toBe(
      origin.leafExecutorInstanceId,
    );
    expect(origin.route).toMatchObject({
      actionId: start.actionId,
      stateVersion: f.state.stateVersion,
    });
    let state = execute(f.state, start);
    expect(state.cardInstances[f.source]!.maintenance).toBe(true);
    if (bankSupport) {
      expect(
        state.runnerCostPenaltySupportWindow?.prepaidRunContinuation,
      ).toBeDefined();
      for (let n = 0; n < 3 && !state.run; n++) {
        const current = input(state);
        const decision = chooseAiAction(current);
        const action = current.legalActions.find(
          (a) => a.actionId === decision.actionId,
        )!;
        expect(["bank", f.source]).toContain(action.source);
        const plan = decision.decisionDebug!.planFirstDecision!;
        expect(plan.rootPlanInstanceId).toBe(origin.rootPlanInstanceId);
        expect(plan.leafExecutorInstanceId).toBe(origin.leafExecutorInstanceId);
        expect(plan.executionOrigin).toMatchObject({
          stateVersion: state.stateVersion,
        });
        state = execute(state, decision);
      }
      expect(state.runner.credits).toBe(1);
    }
    expect(state.run).toMatchObject({
      accessCount: 3,
      successfulRunEffectTargetServerId: "hq",
    });
    expect(state.runner.clicks).toBe(0);
    state = advanceAllAtOnceRun(state);
    expect(state.run!.breach!.queue).toHaveLength(3);
    expect(
      replayEvents(before, state.eventLog.slice(before.eventLog.length)),
    ).toMatchObject({
      ok: true,
      actualFinalStateHash: hashState(state),
    });
  },
);

it("chooses the native multiaccess head with every legal competing action retained", () => {
  const f = allAtOnceFixture();
  f.state.runner.clicks = 1;
  const current = input(f.state),
    decision = chooseAiAction(current);
  const action = current.legalActions.find(
    (a) => a.actionId === decision.actionId,
  )!;
  expect(action).toMatchObject({
    type: "activated_card_ability",
    source: f.source,
  });
  const origin = decision.decisionDebug!.planFirstDecision!;
  expect(origin.selectedPlan?.moduleId).toBe("runner.pressure_central");
  expect(origin.route).toMatchObject({
    actionId: decision.actionId,
    stateVersion: f.state.stateVersion,
    planInstanceId: origin.selectedStep!.planInstanceId,
    stepId: origin.selectedStep!.stepId,
  });
  const after = advanceAllAtOnceRun(execute(f.state, decision));
  expect(after.cardInstances[f.source]!.maintenance).toBe(true);
  expect(after.run).toMatchObject({
    accessCount: 3,
    successful: true,
    successfulRunEffectTargetServerId: action.payload?.serverId,
  });
  expect(after.run!.breach!.queue).toHaveLength(3);
  expect(
    replayEvents(f.state, after.eventLog.slice(f.state.eventLog.length)),
  ).toMatchObject({ ok: true, actualFinalStateHash: hashState(after) });
});
