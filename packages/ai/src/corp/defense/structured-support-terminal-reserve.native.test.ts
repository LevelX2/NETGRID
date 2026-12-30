import {
  applyAction,
  createGame,
  hashState,
  replayEvents,
  validateGameState,
} from "@netgrid/engine";
import {
  ORIGINALSET_DEFAULT_DECKS,
  type DeckDefinition,
} from "@netgrid/shared";
import { afterEach, expect, it } from "vitest";
import { scoreRunnerAgendaForTest } from "../../../../engine/src/test-fixtures/mechanic-smoke-fixtures";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import { RealEngineFixtureBuilder } from "../../evaluation/real-engine-fixture-builder";
import { resetResidentPlanPortfolioMemory } from "../../plans/resident-plan-portfolio-memory";
import { buildAiDecisionInput } from "../../runtime/ai-decision-input";
import { corpCentralRezShortfall } from "./corp-defense-domain-signals";
import { readCorpActionRiskProjection } from "./corp-action-risk-projection";
import {
  assessCorpAgendaWindowRisk,
  corpPersistentRezTerminalReserveAfterAction,
} from "./corp-agenda-window-risk";
import { buildActionSemanticCandidates } from "../../action-semantic-candidate";
import { visibleSourceDefinitionsByInstanceId } from "../../runtime/visible-source-definitions";
import { buildActionCardSemanticProfilesByDefinitionId } from "../../actions/action-card-semantic-profiles";
import type { AiDecisionInput } from "@netgrid/shared";

afterEach(resetResidentPlanPortfolioMemory);
const corpDeck: DeckDefinition = {
  id: "structured-support-terminal",
  name: "Structured support terminal",
  side: "corp",
  identity: ORIGINALSET_DEFAULT_DECKS.corp.identity,
  cards: [
    { id: 5, quantity: 5 },
    { id: 8, quantity: 2 },
    { id: 16, quantity: 1 },
    { id: 450, quantity: 1 },
    { id: 473, quantity: 1 },
    { id: 94, quantity: 1 },
    { id: 529, quantity: 1 },
    { id: 409, quantity: 1 },
    { id: 99, quantity: 1 },
    { id: 404, quantity: 10 },
  ],
};
function fixture(runnerCredits: number) {
  const state = createGame({
    seed: `structured-support-terminal-${runnerCredits}`,
    setupMode: "completed",
    traceRulesProfile: "classic_blind",
    corpDeck,
    runnerDeck: {
      id: "structured-support-runner",
      name: "Runner",
      side: "runner",
      identity: ORIGINALSET_DEFAULT_DECKS.runner.identity,
      cards: [
        { id: 266, quantity: 1 },
        { id: 242, quantity: 1 },
        { id: 228, quantity: 1 },
        { id: 251, quantity: 12 },
      ],
    },
  });
  RealEngineFixtureBuilder.forState(state)
    .withCorpHqSize(0)
    .withCorpIceOnServer("rd", 16)
    .withRezzedCorpIceOnServer("rd", 450)
    .withRezzedCorpIceOnServer("rd", 473)
    .withCorpIceOnServer("r1", 94)
    .withCorpRemoteRoot("r1", 529)
    .withCorpRemoteRoot("r2", 409)
    .withRezzedCorpIceOnServer("r2", 99)
    .withRunnerProgramInstalled(266)
    .withRunnerProgramInstalled(242)
    .withRunnerProgramInstalled(228)
    .withRunnerCredits(runnerCredits)
    .withRunnerGripSize(3)
    .withCorpCredits(10);
  scoreRunnerAgendaForTest(state, 5);
  scoreRunnerAgendaForTest(state, 8);
  state.phase = "corp_action_phase";
  state.timingPoint = "corp_action.main";
  state.corp.clicks = 0;
  expect(validateGameState(state).ok).toBe(true);
  const input = buildAiDecisionInput(state, "corp", {
    difficulty: "normal",
    ownDeckSnapshot: {
      side: "corp",
      deckSnapshotId: corpDeck.id,
      cards: corpDeck.cards.map(({ id, quantity }) => ({
        cardId: id,
        quantity,
      })),
    },
  });
  const rez = input.legalActions.find((a) => a.type === "rez_card")!;
  expect({
    credits: rez.costs.reduce((sum, cost) => sum + (cost.credits ?? 0), 0),
    clicks: rez.costs.reduce((sum, cost) => sum + (cost.clicks ?? 0), 0),
    otherCosts: rez.costs.flatMap(({ credits, clicks, ...other }) =>
      Object.values(other).filter((value) => value !== undefined),
    ),
  }).toEqual({ credits: 1, clicks: 0, otherCosts: [] });
  const quote = readCorpActionRiskProjection(input, rez);
  if (!quote.complete || !quote.runnerWindow.complete)
    throw Error("expected complete native support quote");
  const after = {
    ...input,
    legalActions: [],
    playerView: {
      ...quote.runnerWindow.projectedView,
      legalActions: [],
      publicEvents: [],
    },
  };
  return {
    state,
    input,
    rez,
    quote,
    after,
    waitRisk: assessCorpAgendaWindowRisk(input),
    rezRisk: assessCorpAgendaWindowRisk(after),
  };
}
it("uses the native global wall support to release the now-unneeded terminal reserve", () => {
  const { state, input, rez, quote, waitRisk, rezRisk } = fixture(2);
  const original = hashState(state);
  expect(
    corpCentralRezShortfall(
      input,
      undefined,
      { credits: 9, clicks: 0, corpCreditGainDebt: 0 },
      {
        kind: "discretionary_head",
        protectTax: false,
        paidIceInstanceId: rez.source,
      },
    ),
  ).toMatchObject({ server: "rd", claimCredits: 10, gap: 1 });
  expect(waitRisk).toMatchObject({
    knowledge: "known",
    maximumAccessiblePoints: 0,
    terminalAccessPossible: false,
    jointRezCredits: 10,
  });
  expect(rezRisk).toMatchObject({
    knowledge: "known",
    maximumAccessiblePoints: 0,
    terminalAccessPossible: false,
    jointRezCredits: 0,
  });
  const decision = chooseAiAction(input);
  expect(decision).toMatchObject({
    actionId: rez.actionId,
    fallbackUsed: false,
    timeoutUsed: false,
  });
  expect(
    decision.decisionDebug?.planFirstDecision?.selectedPlan?.moduleId,
  ).toBe("corp.defend_servers");
  expect(hashState(state)).toBe(original);
  const result = applyAction(state, {
    matchId: state.matchId,
    side: "corp",
    actionId: rez.actionId,
    clientKnownStateVersion: state.stateVersion,
  });
  if (!result.ok) throw Error(result.error.code);
  expect(result.state.corp.credits).toBe(9);
  expect(result.state.cardInstances[rez.source]!.rezzed).toBe(true);
  expect(quote.projectedView.own.credits).toBe(result.state.corp.credits);
  const replay = replayEvents(
    state,
    result.state.eventLog.slice(state.eventLog.length),
  );
  expect(replay.ok).toBe(true);
  expect(replay.actualFinalStateHash).toBe(hashState(result.state));
});

function candidateFor(input: AiDecisionInput, id: string) {
  return buildActionSemanticCandidates({
    legalActions: input.legalActions,
    observerSide: "corp",
    stateVersion: input.playerView.stateVersion,
    visibleSourceDefinitionsByInstanceId: visibleSourceDefinitionsByInstanceId(
      input.playerView,
    ),
    cardSemanticProfilesByDefinitionId:
      buildActionCardSemanticProfilesByDefinitionId(),
  }).find((c) => c.actionId === id)!;
}
it("does not release the same terminal reserve when the stronger native wall remains affordable to the Runner", () => {
  const { state, input, rez, waitRisk, rezRisk } = fixture(4);
  expect(waitRisk).toMatchObject({
    knowledge: "known",
    maximumAccessiblePoints: 0,
    terminalAccessPossible: false,
    jointRezCredits: 10,
  });
  expect(rezRisk).toMatchObject({
    knowledge: "known",
    terminalAccessPossible: true,
  });
  const before = hashState(state);
  expect(
    corpPersistentRezTerminalReserveAfterAction(
      input,
      candidateFor(input, rez.actionId),
      0,
    ),
  ).toBeUndefined();
  expect(
    corpCentralRezShortfall(
      input,
      undefined,
      { credits: 9, clicks: 0, corpCreditGainDebt: 0 },
      {
        kind: "discretionary_head",
        protectTax: false,
        paidIceInstanceId: rez.source,
      },
    ),
  ).toMatchObject({ server: "rd", claimCredits: 10, gap: 1 });
  expect(hashState(state)).toBe(before);
  const decision = chooseAiAction(input);
  const close = input.legalActions.find((a) => a.type === "end_turn")!;
  expect(decision).toMatchObject({
    actionId: close.actionId,
    fallbackUsed: false,
  });
  expect(hashState(state)).toBe(before);
  const result = applyAction(state, {
    matchId: state.matchId,
    side: "corp",
    actionId: close.actionId,
    clientKnownStateVersion: state.stateVersion,
  });
  if (!result.ok) throw Error(result.error.code);
  expect(result.state.cardInstances[rez.source]!.rezzed).toBe(false);
  expect(
    replayEvents(state, result.state.eventLog.slice(state.eventLog.length)),
  ).toMatchObject({ ok: true, actualFinalStateHash: hashState(result.state) });
});
it("requires the current native support and complete matching exposure of every funded terminal fort", () => {
  const { state, input, rez, quote } = fixture(2);
  const before = hashState(state);
  const c = candidateFor(input, rez.actionId);
  expect(corpPersistentRezTerminalReserveAfterAction(input, c, 0)).toBe(0);
  expect(
    corpPersistentRezTerminalReserveAfterAction(input, c, 10),
  ).toBeUndefined();
  expect(
    corpPersistentRezTerminalReserveAfterAction(
      input,
      { ...c, stateVersion: state.stateVersion + 1 },
      0,
    ),
  ).toBeUndefined();
  expect(
    corpPersistentRezTerminalReserveAfterAction(
      input,
      { ...c, sourceCardInstanceId: "wrong" },
      0,
    ),
  ).toBeUndefined();
  expect(
    corpPersistentRezTerminalReserveAfterAction(
      input,
      {
        ...c,
        economyProjection: {
          ...c.economyProjection!,
          grossLiquidCreditGain: 1,
        },
      },
      0,
    ),
  ).toBeUndefined();
  expect(
    corpPersistentRezTerminalReserveAfterAction(
      {
        ...input,
        legalActions: input.legalActions.map((a) =>
          a.actionId === rez.actionId
            ? { ...a, targetRequirements: [{ id: "target", kind: "server" }] }
            : a,
        ),
      },
      c,
      0,
    ),
  ).toBeUndefined();
  const withQuote = (replacement: unknown) => ({
    ...input,
    legalActions: input.legalActions.map((a) =>
      a.actionId === rez.actionId
        ? {
            ...a,
            payload: {
              ...a.payload,
              corpActionRiskProjectionJson: JSON.stringify(replacement),
            },
          }
        : a,
    ),
  });
  expect(
    corpPersistentRezTerminalReserveAfterAction(
      withQuote({
        ...quote,
        runnerWindow: { complete: false, reason: "unsupported_effect" },
      }),
      c,
      0,
    ),
  ).toBeUndefined();
  const missing = structuredClone(quote);
  if (!missing.runnerWindow.complete) throw Error("expected complete");
  missing.runnerWindow.projectedView.servers =
    missing.runnerWindow.projectedView.servers.filter((s) => s.id !== "rd");
  expect(
    corpPersistentRezTerminalReserveAfterAction(withQuote(missing), c, 0),
  ).toBeUndefined();
  expect(hashState(state)).toBe(before);
});
