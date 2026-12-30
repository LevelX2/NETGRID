import {
  applyAction,
  createGameAfterSetup,
  hashState,
  replayEvents,
} from "@netgrid/engine";
import type { GameState } from "@netgrid/shared";
import { afterEach, expect, it } from "vitest";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import { RealEngineFixtureBuilder } from "../../evaluation/real-engine-fixture-builder";
import { resetResidentPlanPortfolioMemory } from "../../plans/resident-plan-portfolio-memory";
import { evaluateRunnerRunTargets } from "../../runner-run-target-evaluation";
import { buildAiDecisionInput } from "../../runtime/ai-decision-input";
import { assertAiInputIsSideSafe } from "../../simulation/side-safe-input";

afterEach(resetResidentPlanPortfolioMemory);

const runnerCards = [
  { id: 306, quantity: 42 },
  { id: 191, quantity: 3 },
];

function decisionInput(state: GameState) {
  const input = buildAiDecisionInput(state, "runner", {
    difficulty: "normal",
    ownDeckSnapshot: {
      deckSnapshotId: "runner",
      side: "runner",
      cards: runnerCards.map(({ id, quantity }) => ({ cardId: id, quantity })),
    },
  });
  expect(assertAiInputIsSideSafe(input)).toBe(true);
  return input;
}

function applyDecision(
  state: GameState,
  type: "gain_credit" | "play_event",
  input = decisionInput(state),
) {
  const decision = chooseAiAction(input);
  const offer = input.legalActions.find(
    (action) => action.actionId === decision.actionId,
  )!;
  expect(offer.type).toBe(type);
  expect(offer.expiresAtStateVersion).toBe(state.stateVersion);
  expect(decision.fallbackUsed || decision.timeoutUsed).toBe(false);
  const plan = decision.decisionDebug!.planFirstDecision!;
  expect(plan.stateVersion).toBe(state.stateVersion);
  expect(plan.selectedStep.planInstanceId).toBe(plan.leafExecutorInstanceId);
  if (plan.lane === "engine_window") {
    expect(plan.engineWindowAction?.actionId).toBe(offer.actionId);
  } else {
    expect(plan.route).toMatchObject({
      actionId: offer.actionId,
      stepId: plan.selectedStep.stepId,
      stateVersion: state.stateVersion,
      planInstanceId: plan.leafExecutorInstanceId,
    });
  }
  const result = applyAction(state, {
    matchId: state.matchId,
    side: "runner",
    clientKnownStateVersion: state.stateVersion,
    actionId: offer.actionId,
    ...(decision.selectedChoices
      ? { selectedChoices: decision.selectedChoices }
      : {}),
  });
  if (!result.ok) throw new Error(result.error.code);
  return { state: result.state, plan, offer };
}

it.each([1, 2])(
  "requires the actual Inside Job start price with %i credit(s)",
  (credits) => {
    const initial = createGameAfterSetup({
      seed: "native-run-start-funding",
      runnerDeck: {
        id: "runner",
        name: "Synthetic Runner",
        side: "runner",
        identity: 587,
        cards: runnerCards,
      },
      corpDeck: {
        id: "corp",
        name: "Synthetic Corp",
        side: "corp",
        identity: 3,
        cards: [
          { id: 66, quantity: 22 },
          { id: 450, quantity: 23 },
        ],
      },
    });
    RealEngineFixtureBuilder.forState(initial)
      .withRunnerCredits(credits)
      .withRunnerClicks(4)
      .withRunnerGripSize(0)
      .withRunnerCardInGrip(306)
      .withRunnerResourceInstalled(191)
      .withCorpCredits(6)
      .withCorpRemoteRoot("r1", 66, 1)
      .withCorpIceOnServer("r1", 450);
    const bankId = initial.runner.rig.resources[0]!;
    Object.assign(initial.cardInstances[bankId]!, {
      faceup: false,
      rezzed: false,
    });
    initial.activeSide = "runner";
    initial.phase = "runner_action_phase";
    initial.timingPoint = "runner_action.main";

    const input = decisionInput(initial);
    const event = input.legalActions.find(
      (action) =>
        action.type === "play_event" && action.payload?.serverId === "r1",
    )!;
    expect({
      clicks: event.costs.reduce((sum, cost) => sum + (cost.clicks ?? 0), 0),
      credits: event.costs.reduce((sum, cost) => sum + (cost.credits ?? 0), 0),
      otherCosts: event.costs.flatMap(({ clicks, credits, ...other }) =>
        Object.values(other).filter((value) => value !== undefined),
      ),
    }).toEqual({ clicks: 1, credits: 2, otherCosts: [] });
    const run = evaluateRunnerRunTargets({ input }).find(
      (target) => target.actionId === event.actionId,
    )!;
    // The route after legal entry is clear for either budget. Only the price
    // before entry makes the first position require financing.
    expect(run.routeQuote).toMatchObject({
      reachability: "guaranteed_access",
      fundingGap: 0,
    });
    expect(run.pathPassability).toBe(
      credits === 1 ? "blocked_unpayable" : "reachable",
    );
    expect(run.fundingNeed?.startActionFundingGap ?? 0).toBe(2 - credits);

    const gain =
      credits === 1 ? applyDecision(initial, "gain_credit", input) : undefined;
    if (gain) {
      expect(gain.plan.selectedPlan).toMatchObject({
        moduleId: "runner.economy",
        parentNeedId: "run-support:remote:r1",
      });
      expect(gain.state.runner.credits).toBe(2);
      expect(gain.state.runner.clicks).toBe(initial.runner.clicks - 1);
    }
    const funded = gain?.state ?? initial;
    const offer = applyDecision(
      funded,
      "play_event",
      gain ? decisionInput(funded) : input,
    );
    if (gain)
      expect(offer.plan.rootPlanInstanceId).toBe(gain.plan.rootPlanInstanceId);
    // The first command opens the payment window. Only its confirmation may spend the event.
    expect(offer.state.runnerCostPenaltySupportWindow).toMatchObject({
      kind: "cost",
      originalActionId: event.actionId,
      amountDue: 2,
      createdAtStateVersion: funded.stateVersion,
    });
    expect(offer.state.run).toBeUndefined();
    expect(offer.state.runner.credits).toBe(funded.runner.credits);
    expect(offer.state.runner.clicks).toBe(funded.runner.clicks);
    expect(offer.state.runner.grip).toEqual(funded.runner.grip);
    const stale = applyAction(offer.state, {
      matchId: funded.matchId,
      side: "runner",
      actionId: offer.offer.actionId,
      clientKnownStateVersion: funded.stateVersion,
    });
    expect(stale).toMatchObject({
      ok: false,
      error: { code: "ERR_STALE_STATE" },
    });
    expect(offer.offer.payload?.serverId).toBe("r1");
    expect(offer.plan.selectedPlan?.moduleId).toBe("runner.contest_remote");
    const payment = applyDecision(offer.state, "play_event");
    expect(payment.offer.actionId).toBe(offer.offer.actionId);
    expect(payment.plan.rootPlanInstanceId).toBe(offer.plan.rootPlanInstanceId);
    expect(
      payment.state.runner.heap.filter((id) => id === event.source),
    ).toHaveLength(1);
    expect(payment.state.runner.grip).not.toContain(event.source);
    if (credits === 1)
      expect(payment.plan.selectedPlan?.moduleId).toBe("runner.contest_remote");
    expect(payment.state.runnerCostPenaltySupportWindow).toBeUndefined();
    expect(payment.state.run?.attackedServerId).toBe("r1");
    expect(payment.state.runner.credits).toBe(0);
    expect(payment.state.runner.rig.resources).toContain(bankId);
    expect(payment.state.runner.clicks).toBe(credits === 1 ? 2 : 3);
    const replay = replayEvents(
      initial,
      payment.state.eventLog.slice(initial.eventLog.length),
    );
    expect(replay.ok).toBe(true);
    expect(replay.actualFinalStateHash).toBe(hashState(payment.state));
  },
);
