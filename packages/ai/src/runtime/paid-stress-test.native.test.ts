import { applyAction, hashState, replayEvents } from "@netgrid/engine";
import type { GameState } from "@netgrid/shared";
import { beforeEach, expect, it } from "vitest";
import { chooseAiAction } from "../ai-runtime-public-entrypoints";
import { resetResidentPlanPortfolioMemory } from "../plans/resident-plan-portfolio-memory";
import { buildAiDecisionInput } from "./ai-decision-input";
import {
  CARD,
  fixture,
  play,
  runnerDeck,
} from "../../../../tests/maintenance-window/paid-stress-test/fixture";
import {
  installRunnerProgramForTest,
  moveRunnerCardToGrip,
} from "../../../engine/src/test-fixtures/mechanic-smoke-fixtures";

beforeEach(resetResidentPlanPortfolioMemory);

function decide(state: GameState) {
  const input = buildAiDecisionInput(state, "runner", {
    difficulty: "hard",
    decisionId: `stress-test-${state.stateVersion}`,
    profileId: "stress-test",
    ownDeckSnapshot: {
      deckSnapshotId: "stress-test",
      side: "runner",
      cards: runnerDeck.cards.map((card) => ({
        cardId: card.id,
        quantity: card.quantity,
      })),
    },
  });
  const before = JSON.stringify(input);
  const decision = chooseAiAction(input);
  expect(decision.fallbackUsed).toBe(false);
  expect(decision.timeoutUsed).not.toBe(true);
  expect(JSON.stringify(input)).toBe(before);
  const action = input.legalActions.find(
    (a) => a.actionId === decision.actionId,
  )!;
  expect(action.expiresAtStateVersion).toBe(state.stateVersion);
  const plan = decision.decisionDebug!.planFirstDecision!;
  expect(plan.stateVersion).toBe(state.stateVersion);
  expect(plan.selectedStep?.planInstanceId).toBe(plan.leafExecutorInstanceId);
  expect(plan.executionOrigin?.stateVersion).toBe(state.stateVersion);
  const result = applyAction(state, {
    matchId: state.matchId,
    side: "runner",
    actionId: action.actionId,
    clientKnownStateVersion: state.stateVersion,
    ...(decision.selectedChoices
      ? { selectedChoices: decision.selectedChoices }
      : {}),
  });
  expect(result.ok, !result.ok ? JSON.stringify(result.error) : "").toBe(true);
  if (!result.ok) throw new Error(result.error.message);
  const replay = replayEvents(
    state,
    result.state.eventLog.slice(state.eventLog.length),
  );
  expect(replay.ok).toBe(true);
  expect(replay.actualFinalStateHash).toBe(hashState(result.state));
  return { state: result.state, input, decision, action, plan };
}

it("keeps self-damage economy bound to its existing funding owner", () => {
  const { state } = fixture({ shield: true, handAfterPlay: 3 });
  state.runnerTurnFlags!.runnerRunLockCreditCost = 2;
  moveRunnerCardToGrip(state, 226);
  moveRunnerCardToGrip(state, 228);
  const played = decide(state);
  expect(played.action.type).toBe("gain_credit");
  const selfDamageAction = played.input.legalActions.find(
    (action) =>
      action.type === "play_event" &&
      state.cardInstances[action.source]?.definitionId === CARD,
  )!;
  expect(played.plan.dispositions).toContainEqual(
    expect.objectContaining({
      actionId: selfDamageAction.actionId,
      ownerModuleId: "runner.economy",
      evidenceCode: "runner_self_damage_economy_requires_bound_parent_funding",
    }),
  );
});

it.each(["free", "paid", "replacement"] as const)(
  "resolves the actual %s damage window through the native owner and survives",
  (mode) => {
    const { state, sources } = fixture({
      shield: mode === "free",
      paidPrevention: mode === "paid",
      credits: mode === "paid" ? 2 : 0,
      handAfterPlay: mode === "free" ? 0 : 1,
    });
    if (mode === "replacement") installRunnerProgramForTest(state, 234);
    const pending = play(state, sources[0]!);
    const result = decide(pending);
    expect(result.action.type).toBe("resolve_choice");
    if (mode === "replacement") {
      expect(result.plan.selectedPlan?.moduleId).toBe(
        "runner.defense_and_recovery",
      );
      expect(result.plan.rootPlanInstanceId).toBe(
        result.plan.leafExecutorInstanceId,
      );
      expect(result.plan.route?.stepId).toBe(
        `${result.plan.leafExecutorInstanceId}:replace_damage`,
      );
    } else {
      expect(result.decision.reasonCode).toBe("plan_first.engine_window");
      expect(result.plan.leafExecutorInstanceId).toBe(
        "rules.window_resolution",
      );
    }
    expect(result.decision.selectedChoices?.choiceId).toBe(
      pending.pendingChoice!.choiceId,
    );
    expect(result.decision.selectedChoices?.selectedOptionIds).not.toContain(
      "pass",
    );
    expect(result.state.pendingChoice).toBeUndefined();
    expect(result.state.runner.credits).toBe(5);
    expect(result.state.winner).toBeNull();
  },
);

it.each(["source", "state", "option"] as const)(
  "rejects an unbound installed replacement: %s",
  (boundary) => {
    const { state, sources } = fixture({ handAfterPlay: 1 });
    installRunnerProgramForTest(state, 234);
    const pending = play(state, sources[0]!);
    const input = buildAiDecisionInput(pending, "runner", {
      difficulty: "hard",
      decisionId: `replacement-boundary-${boundary}`,
      ownDeckSnapshot: {
        deckSnapshotId: "stress-test",
        side: "runner",
        cards: runnerDeck.cards.map((card) => ({
          cardId: card.id,
          quantity: card.quantity,
        })),
      },
    });
    const choice = input.playerView.pendingChoice!;
    if (boundary === "source") input.playerView.own.rig = [];
    if (boundary === "state") choice.stateVersion++;
    if (boundary === "option")
      choice.options.find((option) => option.id !== "pass")!.id += "_unbound";
    expect(() => chooseAiAction(input)).toThrow(/window_origin_missing/);
  },
);

it("does not choose a fatal self-damage Prep merely for its later credits", () => {
  const { state, sources } = fixture({ handAfterPlay: 0 });
  state.runnerTurnFlags!.runnerRunLockCreditCost = 2;
  const result = decide(state);
  expect(
    result.action.type === "play_event" && result.action.source === sources[0],
  ).toBe(false);
  expect(result.state.winner).toBeNull();
});
