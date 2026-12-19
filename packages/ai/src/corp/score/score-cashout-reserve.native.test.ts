import {
  createGameAfterSetup,
  applyAction,
  getLegalActions,
} from "@netgrid/engine";
import { RealEngineFixtureBuilder } from "../../evaluation/real-engine-fixture-builder";
import { standardSnapshot } from "../../simulation/rd-express.test-support";
import { buildAiDecisionInput } from "../../runtime/ai-decision-input";
import { corpServerProtectionClaims } from "../defense/corp-server-protection-reserve";
import { afterEach, expect, it } from "vitest";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import { resetResidentPlanPortfolioMemory } from "../../plans/resident-plan-portfolio-memory";
import type { CorpScoreProjectSignal } from "../../plans/corp-score-contracts";
import {
  scoreCheckpointDecision,
  applyScoreCheckpointDecision,
  expectScoreCheckpointReplay,
} from "./score-checkpoint.native.test-support";

afterEach(resetResidentPlanPortfolioMemory);

const corp = standardSnapshot("standard_corp_chrome_rush_bureau");
function position(credits: number) {
  const start = createGameAfterSetup({
    seed: "score-cashout-reserve",
    agendaPointsToWin: 3,
    corpDeck: {
      id: corp.sourceDeckId,
      side: "corp",
      name: corp.name,
      identity: corp.identityCardId,
      cards: corp.cards.map(({ cardId, quantity }) => ({
        id: cardId,
        quantity,
      })),
    },
  });
  const draw = getLegalActions(start, "corp").find(
    (a) => a.type === "mandatory_draw",
  )!;
  const result = applyAction(start, {
    matchId: start.matchId,
    side: "corp",
    actionId: draw.actionId,
    clientKnownStateVersion: start.stateVersion,
  });
  if (!result.ok) throw Error(result.error.message);
  const state = result.state;
  const fixture = RealEngineFixtureBuilder.forState(state)
    .withCorpCredits(credits)
    .withCorpHqSize(0)
    .withCorpRemoteRoot("r1", 418)
    .withCorpRemoteRoot("r2", 559)
    .withCorpIceOnServer("hq", 464);
  for (const id of [517, 432, 426, 413, 415, 406]) fixture.withCorpCardInHq(id);
  return state;
}
const current = (state: ReturnType<typeof position>) =>
  buildAiDecisionInput(state, "corp", {
    difficulty: "hard",
    ownDeckSnapshot: corp,
  });

function decisionAt(credits: number) {
  const state = position(credits);
  const input = current(state);
  const agenda = state.corp.servers.find((s) => s.id === "r1")!.root[0]!;
  const advance = input.legalActions.find(
    (a) => a.type === "advance_card" && a.source === agenda,
  )!;
  const operation = input.legalActions.find(
    (a) =>
      a.type === "play_operation" &&
      a.payload?.scoreConversionCapability === "place_advancement",
  )!;
  expect(advance).toBeDefined();
  expect(operation).toBeDefined();
  const { claims } = corpServerProtectionClaims(input, agenda, {
    centralOnly: true,
    availableCorpCredits: credits,
    includeMaterialTax: true,
    terminalOnly: true,
  });
  expect(claims).toMatchObject([
    { serverId: "hq", credits: 4, terminal: true },
  ]);
  const { decision, portfolio, plan, executor } =
    scoreCheckpointDecision(input);
  expect(plan.turnPlanning?.coverage).toMatchObject({
    status: "pass",
    missingActionCount: 0,
    conflictingActionCount: 0,
  });
  const projects = portfolio.instances
    .filter((p) => p.moduleId === "corp.score_agenda")
    .map((p) => (p.moduleState as { signal: CorpScoreProjectSignal }).signal)
    .filter((p) => p.agendaInstanceId === agenda);
  expect(projects).toHaveLength(1);
  return {
    state,
    agenda,
    advance,
    operation,
    decision,
    executor,
    signal: projects[0]!,
  };
}

it("keeps both score refusals at their own credit horizons below the HQ reserve", () => {
  const { state, advance, operation, signal, decision } = decisionAt(5);
  const blocked = "corp_same_turn_score_consumes_funded_defense_reserve";
  expect(signal).toMatchObject({
    phase: "advance_agenda",
    feasible: false,
    actionIds: [advance.actionId],
    routeAssessment: blocked,
    sameTurnConversionResourceCost: {
      stateVersion: state.stateVersion,
      clicks: 3,
      credits: 3,
    },
    evidenceCode: expect.stringMatching(`^${blocked}:2:`),
    rejectedCounterCashout: {
      stateVersion: state.stateVersion,
      actionId: operation.actionId,
      evidenceCode: expect.stringMatching(`^${blocked}:3:`),
    },
  });
  expect(signal.sameTurnCounterCashout).toBeUndefined();
  expect(signal.advancementCounterChoiceBinding).toBeUndefined();
  expect([advance.actionId, operation.actionId]).not.toContain(
    decision.actionId,
  );
  const next = applyScoreCheckpointDecision(state, decision);
  expectScoreCheckpointReplay(state, next);
});

it("admits the distributed route exactly at the HQ reserve and scores through native choices", () => {
  const { state, agenda, advance, operation, signal, decision, executor } =
    decisionAt(6);
  expect(executor.moduleId).toBe("corp.score_agenda");
  expect(decision.actionId).toBe(operation.actionId);
  expect(signal.rejectedCounterCashout).toBeUndefined();
  expect(signal.sameTurnCounterCashout).toEqual({
    stateVersion: state.stateVersion,
    replacedAdvanceActionId: advance.actionId,
  });
  let next = applyScoreCheckpointDecision(state, decision);
  for (let n = 0; n < 10 && !next.corp.scoreArea.includes(agenda); n++) {
    next = applyScoreCheckpointDecision(next, chooseAiAction(current(next)));
  }
  expect(next.corp.scoreArea).toContain(agenda);
  expect(next.corp.credits).toBe(4);
  expectScoreCheckpointReplay(state, next);
});
