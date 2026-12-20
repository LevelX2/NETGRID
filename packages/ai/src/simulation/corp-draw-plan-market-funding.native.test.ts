import {
  applyAction,
  createCorpTurnForecast,
  createGameAfterSetup,
  getPlayerView,
  hashState,
  replayEvents,
  validateGameState,
} from "@netgrid/engine";
import { DEMO_DECKS, type GameState, type LegalAction } from "@netgrid/shared";
import { expect, it } from "vitest";
import { cardSpec as venice } from "../../../cards/src/specs/proteus/onr_proteus_007_project-venice.card-spec";
import { cardSpec as dataWall } from "../../../cards/src/specs/originalset-v1/onr_v1_238_data-wall-2-0.card-spec";
import {
  nativeInput,
  offered,
} from "../../../../tests/maintenance-window/final-support/fixture";
import { assessCorpAgendaWindowRisk } from "../corp/defense/corp-agenda-window-risk";
import { RealEngineFixtureBuilder } from "../evaluation/real-engine-fixture-builder";

const AGENDA = 65;
const MONEY = 502;
const ICE = 450;
const FORT = "r1";
const { advancementRequirement: reserve, agendaPoints } =
  venice.engine.characteristics.numeric;
const { rezCost } = dataWall.engine.characteristics.numeric;

function execute(state: GameState, action: LegalAction): GameState {
  expect(action.expiresAtStateVersion).toBe(state.stateVersion);
  const result = applyAction(state, {
    matchId: state.matchId,
    side: action.side,
    actionId: action.actionId,
    clientKnownStateVersion: state.stateVersion,
  });
  if (!result.ok) throw Error(`${result.error.code}: ${result.error.message}`);
  expect(result.state.stateVersion).toBe(state.stateVersion + 1);
  expect(validateGameState(result.state)).toEqual({ ok: true, errors: [] });
  expect(result.event.stateVersionAfter).toBe(result.state.stateVersion);
  expect(result.event.stateHashAfter).toBe(hashState(result.state));
  return result.state;
}

function fixture(credits: number, rezzed: boolean) {
  const deck = DEMO_DECKS.demo_corp_001;
  let state = createGameAfterSetup({
    seed: "corp-market-funding-native",
    corpDeck: {
      ...deck,
      cards: [
        ...deck.cards,
        ...[AGENDA, MONEY, ICE, 449, 491]
          .filter((id) => !deck.cards.some((card) => card.id === id))
          .map((id) => ({ id, quantity: 1 })),
      ],
    },
  });
  state = execute(
    state,
    offered(state, "corp", (a) => a.type === "mandatory_draw"),
  );
  const builder = RealEngineFixtureBuilder.forState(state)
    .withCorpHqSize(0)
    .withCorpCardInHq(AGENDA)
    .withCorpCardInHq(MONEY)
    .withRezzedCorpIceOnServer("hq", 449)
    .withRezzedCorpIceOnServer("rd", 491)
    .withCorpCredits(credits);
  if (rezzed) builder.withRezzedCorpIceOnServer(FORT, ICE);
  else builder.withCorpIceOnServer(FORT, ICE);
  state.corp.clicks = 1;
  expect(validateGameState(state)).toEqual({ ok: true, errors: [] });
  return state;
}

function location(view: ReturnType<typeof getPlayerView>, agenda: string) {
  return {
    hq: view.own.gripOrHq.some((card) => card.instanceId === agenda),
    fort: view.servers
      .find((server) => server.id === FORT)!
      .root.some((card) => card.instanceId === agenda),
  };
}

it.each([
  [5, false],
  [6, false],
  [5, true],
  [6, true],
] as const)(
  "compares last-click agenda and income with %i credits and rezzed=%s",
  (credits, rezzed) => {
    const start = fixture(credits, rezzed);
    const input = nativeInput(start, "corp");
    const forecast = createCorpTurnForecast(start, true);
    expect(forecast.version).toBe(start.stateVersion);
    expect(input.playerView.opponent.rig).toEqual([]);
    const exact = (definitionId: number) =>
      input.playerView.own.gripOrHq.find(
        (card) => card.definitionId === definitionId,
      )!.instanceId;
    const agenda = exact(AGENDA);
    const money = exact(MONEY);
    const choices = [
      {
        type: "install",
        action: offered(
          start,
          "corp",
          (a) =>
            a.type === "install_card" &&
            a.source === agenda &&
            a.payload?.placement === "root" &&
            a.payload?.serverId === FORT,
        ),
        gain: 0,
      },
      {
        type: "credit",
        action: offered(start, "corp", (a) => a.type === "gain_credit"),
        gain: 1,
      },
      {
        type: "operation",
        action: offered(
          start,
          "corp",
          (a) => a.type === "play_operation" && a.source === money,
        ),
        gain: 3,
      },
    ] as const;

    for (const { type, action, gain } of choices) {
      const installed = type === "install";
      expect(action.costs).toHaveLength(1);
      expect(action.costs[0]?.clicks).toBe(1);
      expect(action.costs[0]?.credits ?? 0).toBe(0);
      const step = forecast.start(action.actionId);
      if (!step.known) throw Error(`${type}: ${step.reason}`);
      if (!step.runnerWindow.complete)
        throw Error(`${type}: ${step.runnerWindow.reason}`);
      expect(step.terminal).toBe(false);
      expect(step.continuations.some((next) => next.type !== "end_turn")).toBe(
        false,
      );

      const after = execute(start, action);
      const runner = execute(
        after,
        offered(after, "corp", (a) => a.type === "end_turn"),
      );
      expect(runner.activeSide).toBe("runner");
      expect(runner.timingPoint).toBe("runner_action.main");
      expect(after.corp.clicks).toBe(0);
      expect(runner.corp.credits).toBe(credits + gain);
      expect(runner.corp.archives.includes(money)).toBe(type === "operation");
      const actual = nativeInput(runner, "corp");
      const predicted = {
        ...actual,
        playerView: {
          ...step.runnerWindow.projectedView,
          legalActions: [],
          publicEvents: [],
        },
        legalActions: [],
      };
      expect(step.view.own.credits).toBe(after.corp.credits);
      expect(predicted.playerView.own.credits).toBe(runner.corp.credits);
      expect(predicted.playerView.stateVersion).toBe(runner.stateVersion);
      expect(location(predicted.playerView, agenda)).toEqual({
        hq: !installed,
        fort: installed,
      });
      expect(location(actual.playerView, agenda)).toEqual({
        hq: !installed,
        fort: installed,
      });

      const immediate = assessCorpAgendaWindowRisk(actual);
      const reserved = assessCorpAgendaWindowRisk(actual, reserve);
      expect(assessCorpAgendaWindowRisk(predicted, reserve)).toEqual(reserved);
      expect(immediate).toMatchObject({
        knowledge: "known",
        maximumAccessiblePoints: 0,
      });
      const fundingGap = installed && !rezzed && credits < reserve + rezCost;
      expect(reserved).toMatchObject({
        knowledge: "known",
        reservedScoreCredits: reserve,
        maximumAccessiblePoints: fundingGap ? agendaPoints : 0,
      });
      const replay = replayEvents(
        start,
        runner.eventLog.slice(start.eventLog.length),
      );
      expect(replay.ok).toBe(true);
      expect(replay.actualFinalStateHash).toBe(hashState(runner));
    }
  },
);
