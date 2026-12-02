import {
  applyAction,
  createGameAfterSetup,
  getLegalActions,
  getPlayerView,
  hashState,
  replayEvents,
  validateGameState,
} from "@netgrid/engine";
import { DEMO_DECKS, type DeckDefinition, type GameState, type LegalAction } from "@netgrid/shared";
import { beforeEach, expect, it } from "vitest";
import { toRunnerTurn } from "../../../engine/src/test-fixtures/mechanic-smoke-fixtures";
import { RealEngineFixtureBuilder } from "../evaluation/real-engine-fixture-builder";
import type { AiDeckStrategyDeckSnapshot } from "../deck-strategy-snapshot";
import { chooseRunnerAction } from "../index";
import { resetResidentPlanPortfolioMemory } from "../plans/resident-plan-portfolio-memory";
import { assessKnownRezzedIcePath, runnerRunPathCreditBudgetWithVisiblePools } from "../visible-run-analysis";
import { visibleRunnerPathTraceContext } from "../run-analysis/trace-rules-profile-planning";
import { buildAiDecisionInput } from "./ai-decision-input";

beforeEach(resetResidentPlanPortfolioMemory);

function withCards(deck: DeckDefinition, id: string, added: readonly number[]): DeckDefinition {
  return { ...deck, id, cards: [
    ...deck.cards.filter(card => !added.includes(card.id)),
    ...added.map(cardId => ({ id: cardId, quantity: 1 })),
  ] };
}

function execute(state: GameState, action: LegalAction, selectedChoices?: Record<string, unknown>) {
  const before = structuredClone(state);
  const result = applyAction(state, {
    matchId: state.matchId, side: action.side, actionId: action.actionId,
    clientKnownStateVersion: state.stateVersion,
    ...(selectedChoices ? { selectedChoices } : {}),
  });
  if (!result.ok) throw Error(`${result.error.code}: ${result.error.message}`);
  expect(validateGameState(result.state)).toEqual({ ok: true, errors: [] });
  const replay = replayEvents(before, [result.event]);
  expect(replay.ok).toBe(true);
  expect(hashState(replay.state)).toBe(hashState(result.state));
  return result.state;
}

/** Real dynamic strength: the fourth installed program raises Millipede from
 * strength one to two. No printed/effective strength or AI quote is overridden. */
function encounter(credits: number, fourthProgram = true, startByAi = true) {
  const runnerDeck = withCards(DEMO_DECKS.demo_runner_001, "native-finite-pump-runner", [660, 629, 630, 679]);
  const corpDeck = withCards(DEMO_DECKS.demo_corp_001, "native-finite-pump-corp", [656, 670]);
  let state = toRunnerTurn(createGameAfterSetup({
    seed: `native-finite-pump-${credits}-${fourthProgram}`,
    runnerDeck, corpDeck, traceRulesProfile: "modern_open",
  }));
  const board = RealEngineFixtureBuilder.forState(state)
    .withRunnerProgramInstalled(660)
    .withRunnerProgramInstalled(629)
    .withRunnerProgramInstalled(630)
    .withRunnerCredits(credits)
    .withRunnerClicks(1)
    .withRunnerGripSize(0)
    .withCorpCredits(0)
    .withCorpHqSize(0)
    .withRezzedCorpIceOnServer("r1", 670)
    .withCorpRemoteRoot("r1", 656, 2);
  if (fourthProgram) board.withRunnerProgramInstalled(679);
  expect(validateGameState(state)).toEqual({ ok: true, errors: [] });
  const initial = structuredClone(state);
  const ownDeckSnapshot: AiDeckStrategyDeckSnapshot = { deckSnapshotId: runnerDeck.id, side: "runner",
    cards: runnerDeck.cards.map(card => ({ cardId: card.id, quantity: card.quantity })) };
  const initialInput = buildAiDecisionInput(state, "runner", { difficulty: "hard", ownDeckSnapshot });
  const remote = initialInput.playerView.servers.find(server => server.id === "r1")!;
  const knownPath = assessKnownRezzedIcePath(remote.ice, initialInput.playerView.own.rig!,
    runnerRunPathCreditBudgetWithVisiblePools(credits, initialInput.playerView.own.rig!, { liquidCredits: credits }),
    remote.root, initialInput.playerView.opponent.credits, visibleRunnerPathTraceContext(initialInput));
  // Keep the real resident parent across all AI decisions. A manually entered
  // encounter may legitimately choose partial safety instead of paid access.
  const start = startByAi ? aiStep(state, ownDeckSnapshot) : undefined;
  const startRun = start?.action ?? getLegalActions(state, "runner").find(action =>
    action.type === "start_run" && action.payload?.serverId === "r1");
  if (!startRun) throw Error("Missing actual native remote run");
  expect(startRun).toMatchObject({ type: "start_run", payload: { serverId: "r1" } });
  const runParentId = start?.decision.decisionDebug?.planFirstDecision?.rootPlanInstanceId;
  if (startByAi) expect(runParentId).toBeDefined();
  state = execute(state, startRun, start?.decision.selectedChoices);
  for (let i = 0; i < 8 && state.run?.phase !== "encounter_ice"; i++) {
    const actions = ["runner", "corp"].flatMap(side => getLegalActions(state, side as "runner" | "corp"));
    const advance = actions.filter(action => ["continue_run", "decline_rez", "pass_priority"].includes(action.type));
    if (advance.length !== 1) throw Error("Native encounter continuation is not unique");
    state = execute(state, advance[0]!);
  }
  const view = getPlayerView(state, "runner");
  expect(view.run?.encounteredIce).toMatchObject({ definitionId: 670, strength: fourthProgram ? 2 : 1 });
  expect(view.servers.find(server => server.id === "r1")!.root.every(card => !card.known && card.definitionId === undefined)).toBe(true);
  return { state, initial, ownDeckSnapshot, runParentId, knownPath };
}

function aiStep(state: GameState, ownDeckSnapshot: AiDeckStrategyDeckSnapshot) {
  const original = hashState(state);
  const input = buildAiDecisionInput(state, "runner", { difficulty: "hard", ownDeckSnapshot });
  const decision = chooseRunnerAction(input);
  expect(hashState(state)).toBe(original);
  expect(decision).toMatchObject({ fallbackUsed: false, timeoutUsed: false });
  const action = input.legalActions.find(candidate => candidate.actionId === decision.actionId);
  if (!action) throw Error("AI selected no current native LegalAction");
  return { input, decision, action };
}

function expectRunWindowRoute(current: ReturnType<typeof aiStep>, runParentId?: string) {
  const plan = current.decision.decisionDebug?.planFirstDecision;
  expect(plan?.selectedPlan?.moduleId).toBe("runner.convert_run_window");
  expect(plan?.route).toMatchObject({
    actionId: current.action.actionId, stateVersion: current.input.playerView.stateVersion,
    planInstanceId: plan?.selectedStep?.planInstanceId, stepId: plan?.selectedStep?.stepId,
  });
  if (runParentId) expect(plan?.executionOrigin?.rootPlanInstanceId).toBe(runParentId);
}

it("pumps before a normal break so the consuming last break still reaches access", () => {
  const fixture = encounter(13);
  let state = fixture.state;
  const beforeRng = { seed: state.seed, counter: state.randomCounter, records: structuredClone(state.randomDrawRecords) };
  const pump = getLegalActions(state, "runner").find(action => action.type === "pump_breaker" && action.abilityRef?.sourceAbilityId === 769)!;
  expect(pump).toBeDefined();
  const first = aiStep(state, fixture.ownDeckSnapshot);
  expect(fixture.knownPath).toMatchObject({ canReachAccess: true, visibleBreakCost: 4 });
  expect(first.action.actionId, JSON.stringify({
    selected: first.action,
    pumpDisposition: first.decision.decisionDebug?.planFirstDecision?.dispositions?.filter(d => d.actionId === pump.actionId),
  })).toBe(pump.actionId);
  expectRunWindowRoute(first, fixture.runParentId);
  state = execute(state, first.action, first.decision.selectedChoices);
  expect(state.runner.credits).toBe(12);

  const normal = aiStep(state, fixture.ownDeckSnapshot);
  expect(normal.action).toMatchObject({ type: "break_subroutine", abilityRef: { sourceAbilityId: 768 }, payload: { subroutineIndex: 0 } });
  expectRunWindowRoute(normal, fixture.runParentId);
  state = execute(state, normal.action, normal.decision.selectedChoices);
  expect(state.runner.credits).toBe(10);
  expect(getPlayerView(state, "runner").own.rig!.find(card => card.definitionId === 660)?.maintenance).not.toBe(true);

  const last = aiStep(state, fixture.ownDeckSnapshot);
  expect(last.action).toMatchObject({ type: "break_subroutine", abilityRef: { sourceAbilityId: 770 }, payload: { subroutineIndex: 1 } });
  expectRunWindowRoute(last, fixture.runParentId);
  state = execute(state, last.action, last.decision.selectedChoices);
  expect(state.runner.credits).toBe(9);
  expect(getPlayerView(state, "runner").own.rig!.find(card => card.definitionId === 660)?.maintenance).toBe(true);

  for (let i = 0; i < 16 && state.run; i++) {
    const runner = getLegalActions(state, "runner");
    if (runner.length) {
      const current = aiStep(state, fixture.ownDeckSnapshot);
      state = execute(state, current.action, current.decision.selectedChoices);
    } else {
      const corp = getLegalActions(state, "corp");
      const passes = corp.filter(action => action.type === "decline_rez");
      if (corp.length !== 1 || passes.length !== 1) throw Error("Unexpected native Corp response");
      state = execute(state, passes[0]!);
    }
  }
  expect(state.run).toBeUndefined();
  expect(state.runner.credits).toBe(9);
  expect(state.runner.clicks).toBe(0);
  expect(getPlayerView(state, "runner").own.agendaPoints).toBe(2);
  expect(getPlayerView(state, "runner").servers.find(server => server.id === "r1")!.root).toEqual([]);
  expect({ seed: state.seed, counter: state.randomCounter, records: state.randomDrawRecords }).toEqual(beforeRng);
  const replay = replayEvents(fixture.initial, state.eventLog.slice(fixture.initial.eventLog.length));
  expect(replay.ok).toBe(true);
  expect(hashState(replay.state)).toBe(hashState(state));
});

it("does not pump when a normal source-preserving break is already legal", () => {
  const fixture = encounter(13, false);
  const current = aiStep(fixture.state, fixture.ownDeckSnapshot);
  expect(current.input.legalActions).toContainEqual(expect.objectContaining({
    type: "break_subroutine", abilityRef: expect.objectContaining({ sourceAbilityId: 768 }),
    payload: expect.objectContaining({ subroutineIndex: 0 }), costs: [{ credits: 2 }],
  }));
  expect(current.action.type).not.toBe("pump_breaker");
});

it("does not admit an unfunded four-credit source-preserving pump route", () => {
  // An isolated safety action can be useful; it must not be presented as a
  // fully funded access continuation when only three credits are available.
  const fixture = encounter(3, true, false);
  const current = aiStep(fixture.state, fixture.ownDeckSnapshot);
  const pump = current.input.legalActions.find(action => action.type === "pump_breaker" && action.abilityRef?.sourceAbilityId === 769)!;
  expect(pump).toBeDefined();
  expect(fixture.knownPath).toMatchObject({ blocked: true, canReachAccess: false });
});
