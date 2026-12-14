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
import { currentRunnerDrawTaxQuote } from "../../actions/runner-draw-tax-quote";
import { buildAiDecisionInput } from "../../runtime/ai-decision-input";
import { releaseAiMatchRuntime } from "../../runtime/match-runtime-memory";
import { visibleSourceDefinitionsByInstanceId } from "../../runtime/visible-source-definitions";
import { PlanResolutionFailure } from "../../plans/plan-resolution-failure";

const matches = new Set<string>();
afterEach(() => {
  for (const id of matches) releaseAiMatchRuntime(id);
  matches.clear();
});

function execute(state: GameState, action: LegalAction): GameState {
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

function fixture(credits: number) {
  const definitionId = 1198;
  const runnerDeck: DeckDefinition = {
    id: `rip-income-native-${definitionId}`,
    name: "Current income with a legal competitor",
    side: "runner",
    identity: 587,
    cards: [
      { id: definitionId, quantity: 1 },
      { id: 309, quantity: 1 },
      { id: 320, quantity: 10 },
    ],
  };
  const seed = `rip-income-native-${definitionId}-${credits}`;
  let state = createGameAfterSetup({
    matchId: seed,
    seed,
    runnerDeck,
    corpDeck: {
      id: "rip-income-blocked-centrals",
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
  state.corp.credits = 20;
  const iceIds = new Set(
    Object.values(state.cardInstances)
      .filter((card) => card.definitionId === 491)
      .map((card) => card.instanceId),
  );
  for (const id of iceIds) {
    state.corp.rd = state.corp.rd.filter((candidate) => candidate !== id);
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
    state = execute(state, install);
    state.cardInstances[install.source]!.rezzed = true;
    state.cardInstances[install.source]!.faceup = true;
  }
  state = toRunnerTurnFromCorpMain(state);
  const all = [...state.runner.grip, ...state.runner.stack];
  const source = all.find(
    (id) => state.cardInstances[id]!.definitionId === definitionId,
  )!;
  const competitor = all.find(
    (id) => state.cardInstances[id]!.definitionId === 309,
  )!;
  const filler = all
    .filter((id) => state.cardInstances[id]!.definitionId === 320)
    .slice(0, 3);
  state.runner.grip = [source, competitor, ...filler];
  state.runner.stack = all.filter((id) => !state.runner.grip.includes(id));
  for (const id of all)
    state.cardInstances[id]!.zone = {
      side: "runner",
      zone: state.runner.grip.includes(id) ? "grip" : "stack",
    };
  state.runner.credits = credits;
  state.runner.clicks = 2;
  expect(validateGameState(state)).toEqual({ ok: true, errors: [] });
  const input = (current = state) =>
    buildAiDecisionInput(current, "runner", {
      difficulty: "hard",
      ownDeckSnapshot: {
        deckSnapshotId: seed,
        side: "runner",
        cards: runnerDeck.cards.map((card) => ({
          cardId: card.id,
          quantity: card.quantity,
        })),
      },
    });
  return { state, source, competitor, input };
}

function inspect(f: ReturnType<typeof fixture>, state = f.state) {
  const input = f.input(state);
  const candidates = buildActionSemanticCandidates({
    legalActions: input.legalActions,
    observerSide: "runner",
    stateVersion: state.stateVersion,
    visibleSourceDefinitionsByInstanceId: visibleSourceDefinitionsByInstanceId(
      input.playerView,
    ),
    cardSemanticProfilesByDefinitionId:
      buildActionCardSemanticProfilesByDefinitionId(),
  });
  return { input, candidates };
}

it.each([
  { credits: 2, chosen: 1198, gain: 6 },
  { credits: 3, chosen: 309, gain: 3 },
])(
  "chooses the actual stronger income at $credits credits while keeping both events legal",
  ({ credits, chosen, gain }) => {
    const f = fixture(credits);
    const { input, candidates } = inspect(f);
    const charity = input.legalActions.find(
      (a) => a.type === "play_event" && a.source === f.source,
    )!;
    const competitor = input.legalActions.find(
      (a) => a.type === "play_event" && a.source === f.competitor,
    )!;
    expect(charity).toBeDefined();
    expect(competitor).toBeDefined();
    expect(
      candidates.find((candidate) => candidate.actionId === charity.actionId)
        ?.economyProjection,
    ).toMatchObject({
      kind: "immediate_liquid",
      reliability: "guaranteed",
      netLiquidCreditGain: credits <= 2 ? 6 : 2,
    });
    expect(currentRunnerDrawTaxQuote(input, charity)).toMatchObject({
      complete: true,
      projectedCreditsGained: credits <= 2 ? 6 : 2,
    });
    const decision = chooseAiAction(input);
    expect(decision).toMatchObject({ fallbackUsed: false, timeoutUsed: false });
    const action = input.legalActions.find(
      (candidate) => candidate.actionId === decision.actionId,
    )!;
    expect(action.type).toBe("play_event");
    expect(f.state.cardInstances[action.source]!.definitionId).toBe(chosen);
    const plan = decision.decisionDebug!.planFirstDecision!;
    expect(plan.selectedPlan?.moduleId).toBe("runner.develop_board_and_hand");
    expect(plan.selectedPlan?.dedupeKey).toBe(`card:${action.source}`);
    expect(plan.route).toMatchObject({
      actionId: action.actionId,
      stateVersion: f.state.stateVersion,
      planInstanceId: plan.selectedStep!.planInstanceId,
      stepId: plan.selectedStep!.stepId,
    });
    const after = execute(f.state, action);
    expect(after.runner).toMatchObject({ credits: credits + gain, clicks: 1 });
    expect(after.runner.heap).toContain(action.source);
  },
);

it("rejects missing, stale or mismatched formula quotes rather than reusing a fixed payout", () => {
  const f = fixture(2);
  const { input } = inspect(f);
  const action = input.legalActions.find(
    (a) => a.type === "play_event" && a.source === f.source,
  )!;
  const missing = structuredClone(action);
  delete missing.runnerDrawTaxQuote;
  expect(() => currentRunnerDrawTaxQuote(input, missing)).toThrow(
    PlanResolutionFailure,
  );
  const mismatched = structuredClone(action);
  mismatched.payload!.gainCreditsAmount = 2;
  expect(() => currentRunnerDrawTaxQuote(input, mismatched)).toThrow(
    PlanResolutionFailure,
  );
  const funded = execute(
    f.state,
    getLegalActions(f.state, "runner").find((a) => a.type === "gain_credit")!,
  );
  expect(() => currentRunnerDrawTaxQuote(f.input(funded), action)).toThrow(
    PlanResolutionFailure,
  );
  const fresh = f
    .input(funded)
    .legalActions.find(
      (a) => a.type === "play_event" && a.source === f.source,
    )!;
  expect(currentRunnerDrawTaxQuote(f.input(funded), fresh)).toMatchObject({
    complete: true,
    creditsBeforeAction: 3,
    projectedCreditsGained: 2,
  });
});

it("replans a retained income choice after a native predecessor changes the current branch", () => {
  const f = fixture(2);
  const firstInput = f.input();
  const first = chooseAiAction(firstInput);
  expect(first).toMatchObject({ fallbackUsed: false, timeoutUsed: false });
  expect(
    firstInput.legalActions.find((action) => action.actionId === first.actionId)
      ?.source,
  ).toBe(f.source);
  const changed = execute(
    f.state,
    getLegalActions(f.state, "runner").find(
      (action) => action.type === "gain_credit",
    )!,
  );
  const current = f.input(changed);
  expect(
    current.legalActions.find(
      (action) => action.type === "play_event" && action.source === f.source,
    )?.payload?.gainCreditsAmount,
  ).toBe(2);
  const decision = chooseAiAction(current);
  expect(decision).toMatchObject({ fallbackUsed: false, timeoutUsed: false });
  const chosen = current.legalActions.find(
    (action) => action.actionId === decision.actionId,
  )!;
  expect(chosen).toMatchObject({ type: "play_event", source: f.competitor });
  expect(
    decision.decisionDebug?.planFirstDecision?.selectedPlan?.moduleId,
  ).toBe("runner.develop_board_and_hand");
  const after = execute(changed, chosen);
  expect(after.runner).toMatchObject({ credits: 6, clicks: 0 });
});
