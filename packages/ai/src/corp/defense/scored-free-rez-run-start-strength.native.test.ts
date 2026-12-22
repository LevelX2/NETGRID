import {
  applyAction,
  createGameAfterSetup,
  getPlayerView,
  hashState,
  replayEvents,
  validateGameState,
} from "@netgrid/engine";
import { DEMO_DECKS, type DeckDefinition } from "@netgrid/shared";
import { afterEach, expect, it } from "vitest";
import { beginCorpDevelopmentTurn } from "../../../../engine/src/mechanics/corp-development";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import { RealEngineFixtureBuilder } from "../../evaluation/real-engine-fixture-builder";
import {
  residentPlanPortfolioSnapshot,
  resetResidentPlanPortfolioMemory,
} from "../../plans/resident-plan-portfolio-memory";
import { buildAiDecisionInput } from "../../runtime/ai-decision-input";
import { assertAiInputIsSideSafe } from "../../simulation/side-safe-input";
import { readCorpCentralDefenseAgendaLoss } from "./corp-central-defense-facts-adapter";
import { corpScoredAgendaFreeRezDefenseTarget } from "./scored-agenda-free-rez-defense-target";

afterEach(resetResidentPlanPortfolioMemory);

function include(deck: DeckDefinition, cardIds: number[]): DeckDefinition {
  const counts = new Map(deck.cards.map(({ id, quantity }) => [id, quantity]));
  for (const id of cardIds) counts.set(id, (counts.get(id) ?? 0) + 1);
  return {
    ...deck,
    cards: [...counts].map(([id, quantity]) => ({ id, quantity })),
  };
}

function position(runnerCredits: number) {
  const corpDeck = include(DEMO_DECKS.demo_corp_001, [424, 457, 471, 490, 424]);
  const runnerDeck = include(DEMO_DECKS.demo_runner_001, [214]);
  const state = createGameAfterSetup({
    seed: "native-free-rez-run-start-roll",
    corpDeck,
    runnerDeck,
  });
  state.activeSide = "corp";
  state.phase = "corp_action_phase";
  state.timingPoint = "corp_action.main";
  state.runnerTurnRunHistory = { current: null, previous: null };
  state.corp.clicks = 3;
  RealEngineFixtureBuilder.forState(state)
    .withCorpCredits(10)
    .withRunnerCredits(runnerCredits)
    .withRunnerProgramInstalled(214)
    .withCorpRemoteRoot("r1", 424, 4)
    .withCorpIceOnServer("hq", 490)
    .withCorpIceOnServer("rd", 457)
    .withRezzedCorpIceOnServer("rd", 471);
  beginCorpDevelopmentTurn(state);
  const agenda = getPlayerView(state, "corp").servers.find(
    (s) => s.id === "r1",
  )!.root[0]!;
  state.cardInstances[agenda.instanceId]!.advancementCounters =
    agenda.advancementRequirement!;
  expect(validateGameState(state).ok).toBe(true);
  const options = {
    ownDeckSnapshot: {
      deckSnapshotId: "native-free-rez-run-start-roll",
      side: "corp" as const,
      cards: corpDeck.cards.map(({ id, quantity }) => ({
        cardId: id,
        quantity,
      })),
    },
  };
  return { state, agenda, options };
}

it("binds a native nonterminal free rez when all possible public start strengths allow the same access", () => {
  const { state, agenda, options } = position(3);
  const input = buildAiDecisionInput(state, "corp", options);
  expect(assertAiInputIsSideSafe(input)).toBe(true);
  expect(
    input.playerView.opponent.rig?.find((c) => c.definitionId === 214)
      ?.randomRunStrengthState,
  ).toEqual({ status: "unresolved" });
  const loss = readCorpCentralDefenseAgendaLoss(input, "rd");
  expect(loss?.numerator).toBeGreaterThan(0);
  const target = corpScoredAgendaFreeRezDefenseTarget(
    input,
    agenda.instanceId,
  )!;
  const decision = chooseAiAction(input);
  const scoreOffer = input.legalActions.find(
    (a) => a.actionId === decision.actionId,
  )!;
  expect(scoreOffer.type).toBe("score_agenda");
  expect(
    decision.decisionDebug?.planFirstDecision?.selectedPlan?.moduleId,
  ).toBe("corp.score_agenda");
  const score = applyAction(state, {
    matchId: state.matchId,
    side: "corp",
    actionId: scoreOffer.actionId,
    clientKnownStateVersion: state.stateVersion,
  });
  if (!score.ok) throw Error(score.error.code);
  const next = buildAiDecisionInput(score.state, "corp", options);
  const choice = chooseAiAction(next);
  const rezOffer = next.legalActions.find(
    (a) => a.actionId === choice.actionId,
  )!;
  expect(rezOffer.type).toBe("resolve_choice");
  expect(rezOffer.expiresAtStateVersion).toBe(score.state.stateVersion);
  expect(choice.selectedChoices?.selectedOptionIds).toEqual([
    `rez_${target.card.instanceId}_${target.selectedVariantId}`,
  ]);
  expect(residentPlanPortfolioSnapshot(next)?.executorInstanceId).toBe(
    decision.decisionDebug?.planFirstDecision?.leafExecutorInstanceId,
  );
  const rez = applyAction(score.state, {
    matchId: state.matchId,
    side: "corp",
    actionId: rezOffer.actionId,
    clientKnownStateVersion: score.state.stateVersion,
    selectedChoices: choice.selectedChoices!,
  });
  if (!rez.ok) throw Error(rez.error.code);
  expect(rez.state.cardInstances[target.card.instanceId]?.rezzed).toBe(true);
  expect(rez.state.corp.credits).toBe(state.corp.credits);
  expect(rez.state.corp.scoreArea).toContain(agenda.instanceId);
  const replay = replayEvents(
    state,
    rez.state.eventLog.slice(state.eventLog.length),
  );
  expect(replay.ok).toBe(true);
  expect(replay.actualFinalStateHash).toBe(hashState(rez.state));
});

it("fails closed when the same visible sentry is passable only on some start rolls", () => {
  const { state, agenda, options } = position(1);
  const input = buildAiDecisionInput(state, "corp", options);
  expect(assertAiInputIsSideSafe(input)).toBe(true);
  expect(readCorpCentralDefenseAgendaLoss(input, "rd")).toBeUndefined();
  expect(() =>
    corpScoredAgendaFreeRezDefenseTarget(input, agenda.instanceId),
  ).toThrow(/missing_plan_module_coverage/);
});
