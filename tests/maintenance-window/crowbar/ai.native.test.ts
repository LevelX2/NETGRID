import { afterEach, expect, it } from "vitest";
import { applyAction, getPlayerView } from "../../../packages/engine/src/index";
import { chooseAiAction } from "../../../packages/ai/src/ai-runtime-public-entrypoints";
import { buildAiDecisionInput } from "../../../packages/ai/src/runtime/ai-decision-input";
import { resetResidentPlanPortfolioMemory } from "../../../packages/ai/src/plans/resident-plan-portfolio-memory";
import { currentMaintenanceBreakFacts } from "../../../packages/ai/src/actions/maintenance-break-facts";
import { completeEncounterBreakerPayment } from "../../../packages/ai/src/runner/run-window/run-window-encounter-payment";
import { assessKnownRezzedIcePath } from "../../../packages/ai/src/visible-run-analysis";
import { fixture, pump, isOverload, replay } from "./fixture";

afterEach(resetResidentPlanPortfolioMemory);
function input(f: ReturnType<typeof fixture>, state = f.state) {
  return buildAiDecisionInput(state, "runner", {
    difficulty: "hard",
    profileId: "runner-ai-v1.4.2-normal",
    ownDeckSnapshot: {
      deckSnapshotId: "crowbar-native",
      side: "runner",
      cards: f.runnerDeck.cards.map((c) => ({
        cardId: c.id,
        quantity: c.quantity,
      })),
    },
  });
}

it("the native Run-Window chooses and applies the complete prepaid overload at sufficient strength", () => {
  const f = fixture("Composite Wall", [710], 1, 6);
  const state = pump(f.state, f.breaker);
  expect(state.runner.credits).toBe(1);
  const actor = input(f, state);
  const action = actor.legalActions.find(isOverload)!;
  expect(
    currentMaintenanceBreakFacts(actor, action)?.subroutineIndexes,
  ).toEqual([0, 1]);
  expect(completeEncounterBreakerPayment(actor, action)).toMatchObject({
    cost: 1,
    rig: [
      expect.objectContaining({ instanceId: f.breaker, maintenance: true }),
    ],
  });
  const decision = chooseAiAction(actor);
  expect(decision.fallbackUsed).toBe(false);
  expect(decision.timeoutUsed).toBe(false);
  expect(decision.actionId).toBe(action.actionId);
  const plan = decision.decisionDebug!.planFirstDecision!;
  expect(plan.selectedPlan?.moduleId).toBe("runner.convert_run_window");
  expect(plan.selectedStep?.planInstanceId).toBe(plan.selectedPlan?.instanceId);
  expect(plan.route).toMatchObject({
    actionId: action.actionId,
    stateVersion: state.stateVersion,
    planInstanceId: plan.selectedStep!.planInstanceId,
    stepId: plan.selectedStep!.stepId,
  });
  const result = applyAction(state, {
    matchId: state.matchId,
    side: "runner",
    actionId: decision.actionId!,
    clientKnownStateVersion: state.stateVersion,
    ...(decision.selectedChoices
      ? { selectedChoices: decision.selectedChoices }
      : {}),
  });
  if (!result.ok) throw Error(result.error.message);
  expect(result.state.runner.credits).toBe(0);
  expect(result.state.run!.brokenSubroutineIndexes).toEqual([0, 1]);
  expect(result.state.cardInstances[f.breaker]!.maintenance).toBe(true);
  replay(f.initial, result.state);
});

it("prepares the necessary strength with a native pump before the affordable overload", () => {
  const f = fixture("Composite Wall", [710], 1, 6);
  const actor = input(f);
  const decision = chooseAiAction(actor);
  const action = actor.legalActions.find(
    (a) => a.actionId === decision.actionId,
  )!;
  expect(action.type).toBe("pump_breaker");
  expect(
    decision.decisionDebug!.planFirstDecision!.selectedPlan?.moduleId,
  ).toBe("runner.convert_run_window");
  expect(decision.fallbackUsed).toBe(false);
  const result = applyAction(f.state, {
    matchId: f.state.matchId,
    side: "runner",
    actionId: action.actionId,
    clientKnownStateVersion: f.state.stateVersion,
  });
  if (!result.ok) throw Error(result.error.message);
  const next = input(f, result.state);
  const spike = chooseAiAction(next);
  expect(
    next.legalActions.find((a) => a.actionId === spike.actionId),
  ).toSatisfy(isOverload);
  expect(spike.fallbackUsed).toBe(false);
  expect(spike.decisionDebug!.planFirstDecision!.route).toMatchObject({
    actionId: spike.actionId,
    stateVersion: result.state.stateVersion,
    planInstanceId:
      spike.decisionDebug!.planFirstDecision!.selectedStep!.planInstanceId,
    stepId: spike.decisionDebug!.planFirstDecision!.selectedStep!.stepId,
  });
  const broken = applyAction(result.state, {
    matchId: result.state.matchId,
    side: "runner",
    actionId: spike.actionId!,
    clientKnownStateVersion: result.state.stateVersion,
  });
  if (!broken.ok) throw Error(broken.error.message);
  expect(broken.state.run!.brokenSubroutineIndexes).toEqual([0, 1]);
  expect(broken.state.cardInstances[f.breaker]!.maintenance).toBe(true);
  replay(f.initial, broken.state);
});

it("rejects incomplete group bindings, insufficient strength and stale facts", () => {
  const f = fixture();
  for (const kind of [
    "targets",
    "duplicate",
    "cost",
    "strength",
    "version",
    "source",
  ] as const) {
    const actor = input(f, pump(f.state, f.breaker));
    const action = actor.legalActions.find(isOverload)!;
    if (kind === "targets") {
      action.subroutineIndexes = [0];
      action.payload!.breakSubroutineCount = 1;
    }
    if (kind === "duplicate") action.subroutineIndexes = [0, 0];
    if (kind === "cost") action.costs[0]!.credits = 0;
    if (kind === "strength")
      actor.playerView.own.rig!.find(
        (c) => c.instanceId === f.breaker,
      )!.strength = 2;
    if (kind === "version") action.expiresAtStateVersion++;
    if (kind === "source") action.costs[1]!.maintenanceSourceCardId = "foreign";
    expect(currentMaintenanceBreakFacts(actor, action), kind).toBeUndefined();
  }
});

it("does not reuse a source consumed by an all-subroutine break on the next wall", () => {
  const f = fixture("Composite Wall", [710], 2);
  const state = pump(f.state, f.breaker);
  const view = getPlayerView(state, "runner");
  // Both actual walls are public for this path quote; no hidden identities enter it.
  for (const id of f.iceIds) {
    state.cardInstances[id]!.rezzed = true;
    state.cardInstances[id]!.faceup = true;
  }
  const visible = getPlayerView(state, "runner");
  const ice = visible.servers.find((s) => s.id === "hq")!.ice;
  const before = structuredClone(view.own.rig);
  expect(
    assessKnownRezzedIcePath(ice, visible.own.rig!, 1).canReachAccess,
  ).toBe(false);
  expect(view.own.rig).toEqual(before);
});
