import {
  createCorpTurnForecast,
  createGameAfterSetup,
  getPlayerView,
  hashState,
  replayEvents,
  validateGameState,
} from "@netgrid/engine";
import {
  DEMO_DECKS,
  type GameState,
  type LegalAction,
  type Side,
} from "@netgrid/shared";
import { expect, it } from "vitest";
import {
  apply,
  nativeInput,
  offered,
} from "../../../../tests/maintenance-window/final-support/fixture";
import { assessCorpAgendaWindowRisk } from "../corp/defense/corp-agenda-window-risk";
import { RealEngineFixtureBuilder } from "../evaluation/real-engine-fixture-builder";

const heldAgenda = 406; // Corporate Downsizing: 3 advancement / 2 points.
const scoredAgendas = [408, 412]; // 3 + 2 already stolen points.
const rdWall = 491;
const hqWall = 473;

function advance(
  state: GameState,
  side: Side,
  type: LegalAction["type"],
  match: (action: LegalAction) => boolean = () => true,
) {
  const action = offered(state, side, (a) => a.type === type && match(a));
  expect(action.expiresAtStateVersion).toBe(state.stateVersion);
  const next = apply(state, action);
  expect(next.stateVersion).toBeGreaterThan(state.stateVersion);
  expect(validateGameState(next).ok).toBe(true);
  return next;
}

function position(protectedHq: boolean, runnerPoints: number) {
  const state = advance(
    createGameAfterSetup({
      seed: "native-corp-terminal-exposure",
      agendaPointsToWin: 7,
      corpDeck: {
        ...DEMO_DECKS.demo_corp_001,
        cards: [
          { id: heldAgenda, quantity: 1 },
          { id: rdWall, quantity: 38 },
          { id: hqWall, quantity: 1 },
          ...scoredAgendas.map((id) => ({ id, quantity: 1 })),
        ],
      },
      runnerDeck: DEMO_DECKS.demo_runner_001,
    }),
    "corp",
    "mandatory_draw",
  );
  state.corp.clicks = 1;
  const fixture = RealEngineFixtureBuilder.forState(state)
    .withCorpCredits(20)
    .withCorpHqSize(0)
    .withCorpCardInHq(heldAgenda)
    .withRezzedCorpIceOnServer("rd", rdWall);
  if (protectedHq) fixture.withRezzedCorpIceOnServer("hq", hqWall);
  if (runnerPoints === 5) {
    for (const id of scoredAgendas) {
      const index = state.corp.rd.findIndex(
        (card) => state.cardInstances[card]?.definitionId === id,
      );
      expect(index).toBeGreaterThanOrEqual(0);
      const [card] = state.corp.rd.splice(index, 1);
      state.runner.scoreArea.push(card!);
      Object.assign(state.cardInstances[card!]!, {
        controller: "runner",
        zone: { side: "runner", zone: "scoreArea" },
        faceup: true,
        rezzed: true,
      });
    }
  }
  expect(state.corp.hq).toHaveLength(1);
  expect(state.agendaPointsToWin).toBe(7);
  expect(getPlayerView(state, "corp").opponent.agendaPoints).toBe(runnerPoints);
  expect(validateGameState(state).ok).toBe(true);
  return state;
}

it.each([
  [false, 0],
  [false, 5],
  [true, 0],
  [true, 5],
] as const)(
  "distinguishes exposed from game-ending access (protected HQ=%s, Runner=%i points)",
  (protectedHq, runnerPoints) => {
    const initial = position(protectedHq, runnerPoints);
    const agenda = initial.corp.hq[0]!;
    for (const hold of [true, false]) {
      let state = structuredClone(initial);
      const kind = hold ? "gain_credit" : "install_card";
      const serverId = hold ? "hq" : "r1";
      const vulnerable = !hold || !protectedHq;
      const canWin = vulnerable && runnerPoints === 5;
      const matches = (action: LegalAction) =>
        hold ||
        (action.source === agenda &&
          action.payload?.placement === "root" &&
          action.payload.serverId === "new_remote");

      const input = nativeInput(state, "corp");
      const action = offered(
        state,
        "corp",
        (a) => a.type === kind && matches(a),
      );
      const forecast = createCorpTurnForecast(state);
      expect(forecast.version).toBe(state.stateVersion);
      const step = forecast.start(action.actionId);
      if (!step.known) throw Error(step.reason);
      if (!step.runnerWindow.complete) throw Error(step.runnerWindow.reason);
      const projection = step.runnerWindow.projectedView;
      const predicted = assessCorpAgendaWindowRisk({
        ...input,
        legalActions: [],
        playerView: { ...projection, legalActions: [], publicEvents: [] },
      });
      if (predicted.knowledge !== "known") throw Error(predicted.reason);
      expect(predicted).toMatchObject({
        maximumAccessiblePoints: vulnerable ? 2 : 0,
        conditionalPointExposure: vulnerable ? 2 : 0,
        terminalAccessPossible: canWin,
      });
      expect(
        predicted.servers.find((s) => s.serverId === serverId),
      ).toMatchObject({
        conditionalExpectedPoints: 2,
        maximumPoints: 2,
        accessProbability: { numerator: Number(vulnerable), denominator: 1 },
      });
      expect(
        predicted.servers.find((s) => s.serverId === "rd")?.accessProbability
          .numerator ?? 0,
      ).toBe(0);
      expect(
        predicted.servers.some(
          (s) => s.serverId !== serverId && s.accessProbability.numerator > 0,
        ),
      ).toBe(false);

      state = advance(state, "corp", kind, matches);
      expect(state.corp.clicks).toBe(0);
      expect(state.corp.credits).toBe(hold ? 21 : 20);
      expect(assessCorpAgendaWindowRisk(nativeInput(state, "corp"))).toEqual(
        predicted,
      );
      state = advance(state, "corp", "end_turn");
      expect(assessCorpAgendaWindowRisk(nativeInput(state, "corp"))).toEqual(
        predicted,
      );
      expect(state.stateVersion).toBe(projection.stateVersion);
      expect(state.winner).toBeNull();

      // An externally prescribed attack, not a prediction of Runner policy.
      state = advance(
        state,
        "runner",
        "start_run",
        (a) => a.payload?.serverId === serverId,
      );
      if (vulnerable) {
        expect(
          state.run?.breach?.queue.map((entry) => entry.cardInstanceId),
        ).toEqual([agenda]);
        state = advance(state, "runner", "access_card");
        expect(state.run?.accessedCardId).toBe(agenda);
        state = advance(state, "runner", "steal_agenda");
        expect(state.runner.scoreArea).toContain(agenda);
      } else {
        for (let count = 0; state.run && count < 5; count++) {
          expect(state.run.breach).toBeUndefined();
          state = advance(state, "runner", "continue_run");
        }
        expect(state.run).toBeUndefined();
        expect(state.corp.hq).toEqual([agenda]);
      }
      expect(getPlayerView(state, "corp").opponent.agendaPoints).toBe(
        runnerPoints + (vulnerable ? 2 : 0),
      );
      expect(state.winner).toBe(canWin ? "runner" : null);
      const replay = replayEvents(
        initial,
        state.eventLog.slice(initial.eventLog.length),
      );
      expect(replay.ok).toBe(true);
      expect(hashState(replay.state)).toBe(hashState(state));
    }
  },
);
