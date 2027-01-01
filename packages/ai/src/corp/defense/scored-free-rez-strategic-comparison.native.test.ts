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
import {
  encounterIce,
  toRunnerTurnFromCorpMain,
} from "../../../../engine/src/test-fixtures/mechanic-smoke-fixtures";
import { beginCorpDevelopmentTurn } from "../../../../engine/src/mechanics/corp-development";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import { RealEngineFixtureBuilder } from "../../evaluation/real-engine-fixture-builder";
import {
  resetResidentPlanPortfolioMemory,
  residentPlanPortfolioSnapshot,
} from "../../plans/resident-plan-portfolio-memory";
import { buildAiDecisionInput } from "../../runtime/ai-decision-input";
import { assertAiInputIsSideSafe } from "../../simulation/side-safe-input";
import {
  hasBoundScoredFreeRezUnquotedStackInstallLoss,
  readCorpCentralAgendaExposure,
  readCorpCentralDefenseAgendaLoss,
} from "./corp-central-defense-facts-adapter";
import {
  corpScoredAgendaFreeRezDefenseTarget,
  currentScoredAgendaServerDefenseNeeds,
} from "./scored-agenda-free-rez-defense-target";

afterEach(resetResidentPlanPortfolioMemory);
function include(deck: DeckDefinition, cardIds: number[]): DeckDefinition {
  const counts = new Map(deck.cards.map(({ id, quantity }) => [id, quantity]));
  for (const id of cardIds) counts.set(id, (counts.get(id) ?? 0) + 1);
  return {
    ...deck,
    cards: [...counts].map(([id, quantity]) => ({ id, quantity })),
  };
}

function position(kind: "fe" | "hq", outer = 96, credits = 10) {
  const corpDeck = include(
    DEMO_DECKS.demo_corp_001,
    [424, 5, 470, 473, 466, 15, 457, 457, 90, 96],
  );
  const runnerDeck = include(DEMO_DECKS.demo_runner_001, [271]);
  const state = createGameAfterSetup({
    seed: "native-strategic-" + kind,
    corpDeck,
    runnerDeck,
  });
  state.activeSide = "corp";
  state.phase = "corp_action_phase";
  state.timingPoint = "corp_action.main";
  state.runnerTurnRunHistory = { current: null, previous: null };
  state.corp.clicks = kind === "fe" ? 1 : 0;
  const builder = RealEngineFixtureBuilder.forState(state)
    .withCorpCredits(kind === "fe" ? 20 : credits)
    .withRunnerCredits(17)
    .withRunnerProgramInstalled(271)
    .withCorpCardInHq(5)
    .withCorpRemoteRoot("r1", 424);
  if (kind === "fe") {
    builder
      .withRezzedCorpIceOnServer("rd", 473)
      .withCorpIceOnServer("rd", 470)
      .withCorpIceOnServer("r2", 466)
      .withCorpIceOnServer("r3", 15);
  } else {
    builder
      .withRezzedCorpIceOnServer("hq", 473)
      .withCorpIceOnServer("hq", outer === 96 ? 90 : 96)
      .withCorpIceOnServer("hq", outer)
      .withCorpIceOnServer("r2", 457);
  }
  beginCorpDevelopmentTurn(state);
  const agenda = getPlayerView(state, "corp").servers.find(
    (s) => s.id === "r1",
  )!.root[0]!;
  state.cardInstances[agenda.instanceId]!.advancementCounters =
    agenda.advancementRequirement!;
  expect(validateGameState(state).ok).toBe(true);
  const options = {
    ownDeckSnapshot: {
      deckSnapshotId: "native-strategic-" + kind,
      side: "corp" as const,
      cards: corpDeck.cards.map(({ id, quantity }) => ({
        cardId: id,
        quantity,
      })),
    },
  };
  const input = buildAiDecisionInput(state, "corp", options);
  expect(assertAiInputIsSideSafe(input)).toBe(true);
  return { state, agenda, options, input };
}

it("prefers an additional outer breaker lock with a live inner stopper over nominal rival savings", () => {
  const p = position("fe");
  expect(
    readCorpCentralAgendaExposure(p.input, "rd")?.maximumPoints,
  ).toBeGreaterThan(0);
  expect(readCorpCentralDefenseAgendaLoss(p.input, "rd")).toBeUndefined();
  expect(hasBoundScoredFreeRezUnquotedStackInstallLoss(p.input, "rd")).toBe(
    true,
  );
  expect(() =>
    currentScoredAgendaServerDefenseNeeds(p.input, p.agenda.instanceId, ["rd"]),
  ).toThrow(/missing_plan_module_coverage/);
  const target = corpScoredAgendaFreeRezDefenseTarget(
    p.input,
    p.agenda.instanceId,
  );
  expect(target).toMatchObject({
    card: { definitionId: 470 },
    rezCredits: 4,
    strategicComparison: {
      reason: "potential_central_layer_protection",
      additionalAgendaPoints: 0,
    },
  });
  const glacier = p.input.playerView.servers.find((s) => s.id === "r3")!
    .ice[0]!;
  expect(glacier.effectiveRezCostQuote).toMatchObject({
    mandatoryAdditionalCosts: { agendaPoints: 1 },
  });
  expect(glacier.rezzed).toBe(false);
  const after = expectFreeRez(p, target!.card.instanceId);
  expect(after.cardInstances[glacier.instanceId]!.rezzed).toBe(false);
});

it.each([96, 90])(
  "preserves native regular free HQ rez and income at approach (%s)",
  (outer) => {
    const p = position("hq", outer);
    expect(readCorpCentralDefenseAgendaLoss(p.input, "hq")).toBeUndefined();
    expect(hasBoundScoredFreeRezUnquotedStackInstallLoss(p.input, "hq")).toBe(
      true,
    );
    const target = corpScoredAgendaFreeRezDefenseTarget(
      p.input,
      p.agenda.instanceId,
    );
    expect(target).toMatchObject({
      card: { definitionId: 457 },
      rezCredits: 5,
      strategicComparison: { reason: "preserved_regular_central_rez" },
    });
    const after = expectFreeRez(p, target!.card.instanceId);
    const runner = toRunnerTurnFromCorpMain(after);
    const rez = encounterIce(runner, "hq", outer);
    expect(rez.corp.credits).toBe(runner.corp.credits + 3);
    const outerId = p.input.playerView.servers
      .find((s) => s.id === "hq")!
      .ice.find((c) => c.definitionId === outer)!.instanceId;
    expect(rez.cardInstances[outerId]!.rezzed).toBe(true);
    expect(
      replayEvents(p.state, rez.eventLog.slice(p.state.eventLog.length)),
    ).toMatchObject({ ok: true, actualFinalStateHash: hashState(rez) });
  },
);

it("retains structured unknown rather than assume sufficient liquidity for regular defense", () => {
  const p = position("hq", 96, 2);
  expect(p.input.playerView.own.credits).toBe(2);
  expect(() =>
    corpScoredAgendaFreeRezDefenseTarget(p.input, p.agenda.instanceId),
  ).toThrow(/missing_plan_module_coverage/);
});
function expectFreeRez(
  { state, agenda, options, input }: ReturnType<typeof position>,
  targetId: string,
) {
  const score = chooseAiAction(input);
  const offer = input.legalActions.find((a) => a.actionId === score.actionId)!;
  expect(offer).toMatchObject({
    type: "score_agenda",
    source: agenda.instanceId,
  });
  const scoreResult = applyAction(state, {
    matchId: state.matchId,
    side: "corp",
    actionId: offer.actionId,
    clientKnownStateVersion: state.stateVersion,
  });
  if (!scoreResult.ok) throw Error(scoreResult.error.message);
  const next = buildAiDecisionInput(scoreResult.state, "corp", options);
  const choice = chooseAiAction(next);
  const rezOffer = next.legalActions.find(
    (a) => a.actionId === choice.actionId,
  )!;
  expect(rezOffer.type).toBe("resolve_choice");
  expect(choice.selectedChoices?.selectedOptionIds).toEqual([
    `rez_${targetId}_fixed`,
  ]);
  expect(residentPlanPortfolioSnapshot(next)?.executorInstanceId).toBe(
    score.decisionDebug?.planFirstDecision?.leafExecutorInstanceId,
  );
  const rez = applyAction(scoreResult.state, {
    matchId: state.matchId,
    side: "corp",
    actionId: rezOffer.actionId,
    clientKnownStateVersion: scoreResult.state.stateVersion,
    selectedChoices: choice.selectedChoices!,
  });
  if (!rez.ok) throw Error(rez.error.message);
  expect(rez.state.cardInstances[targetId]!.rezzed).toBe(true);
  expect(rez.state.corp.credits).toBe(state.corp.credits);
  expect(rez.state.corp.scoreArea).toContain(agenda.instanceId);
  expect(
    replayEvents(state, rez.state.eventLog.slice(state.eventLog.length)),
  ).toMatchObject({ ok: true, actualFinalStateHash: hashState(rez.state) });
  return rez.state;
}
