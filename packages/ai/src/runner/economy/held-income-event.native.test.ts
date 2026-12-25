import { afterEach, expect, it } from "vitest";
import {
  applyAction,
  createGameAfterSetup,
  getLegalActions,
  hashState,
  replayEvents,
  validateGameState,
} from "@netgrid/engine";
import type { DeckDefinition, GameState, LegalAction } from "@netgrid/shared";
import { toRunnerTurnFromCorpMain } from "../../../../engine/src/test-fixtures/mechanic-smoke-fixtures";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import { buildActionSemanticCandidates } from "../../action-semantic-candidate";
import { buildActionCardSemanticProfilesByDefinitionId } from "../../actions/action-card-semantic-profiles";
import { RealEngineFixtureBuilder } from "../../evaluation/real-engine-fixture-builder";
import { planInstanceIdForProposal } from "../../plans/plan-instance";
import { buildAiDecisionInput } from "../../runtime/ai-decision-input";
import { releaseAiMatchRuntime } from "../../runtime/match-runtime-memory";
import { visibleSourceDefinitionsByInstanceId } from "../../runtime/visible-source-definitions";
import { evaluateRunnerHandDevelopment } from "../hand-development/hand-development-evaluation";

const matches = new Set<string>();
afterEach(() => {
  for (const match of matches) releaseAiMatchRuntime(match);
  matches.clear();
});

function fixture() {
  const runnerDeck: DeckDefinition = {
    id: "held-income-runner",
    name: "Held income contract",
    side: "runner",
    identity: 587,
    cards: [{ id: 320, quantity: 10 }],
  };
  let state = createGameAfterSetup({
    matchId: "held-income-contract",
    seed: "held-income-contract",
    runnerDeck,
    corpDeck: {
      id: "held-income-corp",
      name: "Blocked central controls",
      side: "corp",
      identity: 3,
      cards: [
        { id: 491, quantity: 3 },
        { id: 405, quantity: 8 },
      ],
    },
  });
  matches.add(state.matchId);
  state = execute(
    state,
    getLegalActions(state, "corp").find((a) => a.type === "mandatory_draw")!,
  );
  RealEngineFixtureBuilder.forState(state).withCorpCredits(20);
  const iceIds = new Set(
    Object.values(state.cardInstances)
      .filter((c) => c.definitionId === 491)
      .map((c) => c.instanceId),
  );
  expect(iceIds.size).toBe(3);
  for (const id of iceIds) {
    state.corp.rd = state.corp.rd.filter((cardId) => cardId !== id);
    if (!state.corp.hq.includes(id)) state.corp.hq.push(id);
    state.cardInstances[id]!.zone = { side: "corp", zone: "hq" };
  }
  for (const server of ["hq", "rd", "archives"] as const) {
    const install = getLegalActions(state, "corp").find(
      (a) =>
        a.type === "install_card" &&
        iceIds.has(a.source) &&
        a.payload?.serverId === server,
    )!;
    expect(install).toBeDefined();
    state = execute(state, install);
    // Controlled public defenses; normal ICE rez is a run-window action.
    state.cardInstances[install.source]!.rezzed = true;
    state.cardInstances[install.source]!.faceup = true;
  }
  expect(state.corp.servers.map((s) => s.ice.length)).toEqual([1, 1, 1]);
  state = toRunnerTurnFromCorpMain(state);
  RealEngineFixtureBuilder.forState(state)
    .withRunnerCredits(4)
    .withRunnerClicks(3);
  expect(validateGameState(state)).toEqual({ ok: true, errors: [] });
  const input = (current = state) =>
    buildAiDecisionInput(current, "runner", {
      difficulty: "hard",
      ownDeckSnapshot: {
        deckSnapshotId: "held-income-native",
        side: "runner",
        cards: runnerDeck.cards.map((c) => ({
          cardId: c.id,
          quantity: c.quantity,
        })),
      },
    });
  return { state, input };
}

function inspect(f: ReturnType<typeof fixture>, state = f.state) {
  const input = f.input(state);
  const actionCandidates = buildActionSemanticCandidates({
    legalActions: input.legalActions,
    observerSide: "runner",
    stateVersion: state.stateVersion,
    visibleSourceDefinitionsByInstanceId: visibleSourceDefinitionsByInstanceId(
      input.playerView,
    ),
    cardSemanticProfilesByDefinitionId:
      buildActionCardSemanticProfilesByDefinitionId(),
  });
  return {
    input,
    actionCandidates,
    development: evaluateRunnerHandDevelopment({ input, actionCandidates }),
  };
}

function execute(state: GameState, action: LegalAction) {
  expect(action).toBeDefined();
  const result = applyAction(state, {
    matchId: state.matchId,
    side: action.side,
    actionId: action.actionId,
    clientKnownStateVersion: state.stateVersion,
  });
  expect(result.ok).toBe(true);
  if (!result.ok) throw Error(result.error.message);
  expect(validateGameState(result.state)).toEqual({ ok: true, errors: [] });
  const replay = replayEvents(
    state,
    result.state.eventLog.slice(state.eventLog.length),
  );
  expect(replay.ok).toBe(true);
  expect(replay.actualFinalStateHash).toBe(hashState(result.state));
  return result.state;
}

it("does not claim acute event income or delegate its funding without a current guaranteed payout quote", () => {
  const f = fixture();
  const { input, actionCandidates, development } = inspect(f);
  expect(input.playerView.own.credits).toBe(4);
  expect(input.playerView.own.gripOrHq).toHaveLength(5);
  for (const card of input.playerView.own.gripOrHq) {
    expect(card).toMatchObject({
      definitionId: 320,
      type: "event",
      playCost: { kind: "fixed", credits: 5 },
    });
    expect(
      input.legalActions.some(
        (a) => a.type === "play_event" && a.source === card.instanceId,
      ),
    ).toBe(false);
    expect(
      development.find((d) => d.cardInstanceId === card.instanceId),
    ).toMatchObject({ currentNeed: "none" });
  }
  expect(
    actionCandidates.some(
      (c) =>
        c.economyProjection?.kind === "immediate_liquid" &&
        c.sourceDefinitionId === 320,
    ),
  ).toBe(false);
  const decision = chooseAiAction(input);
  expect(decision).toMatchObject({ fallbackUsed: false, timeoutUsed: false });
  expect(input.legalActions.some((a) => a.actionId === decision.actionId)).toBe(
    true,
  );
  for (const card of input.playerView.own.gripOrHq) {
    const parent = planInstanceIdForProposal({
      moduleId: "runner.develop_board_and_hand",
      dedupeKey: `card:${card.instanceId}`,
    });
    expect(
      decision.decisionDebug?.planFirstDecision?.priority?.delegatedFromPlanInstanceId,
    ).not.toBe(parent);
  }
});

it("plays the hand event only after actual funding and its fresh guaranteed payout are available", () => {
  const f = fixture();
  // An Engine control establishes actual funding, not an AI-prefunding claim.
  const credit = getLegalActions(f.state, "runner").find(
    (a) => a.type === "gain_credit",
  )!;
  const funded = execute(f.state, credit);
  expect(funded.runner).toMatchObject({ credits: 5, clicks: 2 });
  const { input, actionCandidates } = inspect(f, funded);
  const decision = chooseAiAction(input);
  const action = input.legalActions.find(
    (a) => a.actionId === decision.actionId,
  )!;
  expect(action).toMatchObject({
    type: "play_event",
    expiresAtStateVersion: funded.stateVersion,
  });
  expect(funded.cardInstances[action.source]!.definitionId).toBe(320);
  expect(
    actionCandidates.find((c) => c.actionId === action.actionId)
      ?.economyProjection,
  ).toMatchObject({
    kind: "immediate_liquid",
    reliability: "guaranteed",
    creditRestriction: "general",
    netLiquidCreditGain: 4,
  });
  const pf = decision.decisionDebug!.planFirstDecision!;
  expect(decision).toMatchObject({ fallbackUsed: false, timeoutUsed: false });
  expect(pf.selectedPlan?.moduleId).toBe("runner.develop_board_and_hand");
  expect(pf.selectedPlan?.dedupeKey).toBe(`card:${action.source}`);
  expect(pf.rootPlanInstanceId).toBe(pf.leafExecutorInstanceId);
  expect(pf.route).toMatchObject({
    actionId: action.actionId,
    stateVersion: funded.stateVersion,
    planInstanceId: pf.selectedStep!.planInstanceId,
    stepId: pf.selectedStep!.stepId,
  });
  const after = execute(funded, action);
  expect(after.runner).toMatchObject({ credits: 9, clicks: 1 });
  expect(after.runner.grip).toHaveLength(4);
  expect(after.runner.heap).toContain(action.source);
  expect(funded.runner.credits).toBe(5);
});
