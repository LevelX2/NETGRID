import {
  applyAction,
  createCorpTurnForecast,
  createGameAfterSetup,
  getLegalActions,
  getPlayerView,
  hashState,
  replayEvents,
  validateGameState,
} from "@netgrid/engine";
import {
  ORIGINALSET_DEFAULT_DECKS,
  type GameState,
  type LegalAction,
  type Side,
} from "@netgrid/shared";
import { expect, it } from "vitest";
import {
  nativeInput,
  offered,
} from "../../../../tests/maintenance-window/final-support/fixture";
import { RealEngineFixtureBuilder } from "../evaluation/real-engine-fixture-builder";
import { assertAiInputIsSideSafe } from "./side-safe-input";

type Predicate = (a: LegalAction) => boolean;
const ofType =
  (type: LegalAction["type"]): Predicate =>
  (a) =>
    a.type === type;
const cost = (action: LegalAction, kind: "clicks" | "credits") =>
  action.costs.reduce((sum, item) => sum + (item[kind] ?? 0), 0);

function play(state: GameState, side: Side, predicate: Predicate) {
  const action = offered(state, side, predicate);
  expect(action.expiresAtStateVersion).toBe(state.stateVersion);
  const result = applyAction(state, {
    matchId: state.matchId,
    side,
    actionId: action.actionId,
    clientKnownStateVersion: state.stateVersion,
  });
  if (!result.ok) throw Error(`${result.error.code}: ${result.error.message}`);
  expect(result.state.stateVersion).toBe(state.stateVersion + 1);
  expect(validateGameState(result.state)).toEqual({ ok: true, errors: [] });
  return result.state;
}

function fixture(card: number) {
  const corp = ORIGINALSET_DEFAULT_DECKS.corp;
  const ids = [card, 413, 459, 473];
  let state = createGameAfterSetup({
    seed: `hq-hold-deadline-${card}`,
    corpDeck: {
      ...corp,
      cards: [
        ...corp.cards.filter(({ id }) => !ids.includes(id)),
        ...ids.map((id) => ({ id, quantity: 1 })),
      ],
    },
    runnerDeck: ORIGINALSET_DEFAULT_DECKS.runner,
  });
  state = play(state, "corp", ofType("mandatory_draw"));
  RealEngineFixtureBuilder.forState(state)
    .withCorpHqSize(0)
    .withCorpCardInHq(card)
    .withRezzedCorpIceOnServer("r1", 459)
    .withRezzedCorpIceOnServer("hq", 473)
    .withCorpRemoteRoot("r2", 413, 3)
    .withCorpCredits(8);
  state = play(state, "corp", ofType("score_agenda"));
  for (let i = 0; i < 2; i++)
    state = play(state, "corp", ofType("gain_credit"));
  expect(state.corp).toMatchObject({ clicks: 1, credits: 10 });
  expect(getPlayerView(state, "corp").own.agendaPoints).toBe(1);
  const agenda = state.corp.hq[0]!;
  expect(validateGameState(state).ok).toBe(true);
  return { state, agenda };
}

function nextCorpTurn(state: GameState) {
  state = play(state, "corp", ofType("end_turn"));
  expect(state.runner.clicks).toBe(4);
  for (let i = 0; i < 4; i++)
    state = play(state, "runner", ofType("gain_credit"));
  state = play(state, "runner", ofType("end_turn"));
  return play(state, "corp", ofType("mandatory_draw"));
}

it.each([
  // Executive Extraction lowers Gray Ops #1241 from three markers to two,
  // without extra clicks. Printed 2-marker #1110 would add a turn restriction.
  { card: 1241, markers: 2, agendaPoints: 1 },
  { card: 418, markers: 3, agendaPoints: 2 },
])(
  "measures the next-turn deadline for $markers effective markers",
  ({ card, markers, agendaPoints }) => {
    const { state: initial, agenda } = fixture(card);
    const install: Predicate = (a) =>
      a.type === "install_card" &&
      a.source === agenda &&
      a.payload?.serverId === "r1";
    const advance: Predicate = (a) =>
      a.type === "advance_card" && a.source === agenda;
    const score: Predicate = (a) =>
      a.type === "score_agenda" && a.source === agenda;
    const input = nativeInput(initial, "corp");
    expect(assertAiInputIsSideSafe(input)).toBe(true);
    const [futureClicks] = input.playerView.own.corpFutureFlexibleClicks!;
    expect(futureClicks).toBe(3);
    expect(
      input.playerView.own.gripOrHq.find((c) => c.instanceId === agenda),
    ).toMatchObject({
      known: true,
      definitionId: card,
      advancementRequirement: markers,
    });

    for (const installNow of [true, false]) {
      let state = structuredClone(initial);
      const first = installNow ? install : ofType("gain_credit");
      const firstAction = offered(state, "corp", first);
      expect([
        cost(firstAction, "clicks"),
        cost(firstAction, "credits"),
      ]).toEqual([1, 0]);
      const prediction = createCorpTurnForecast(state).start(
        firstAction.actionId,
      );
      expect(prediction.known).toBe(true);
      state = play(state, "corp", first);
      expect(state.corp.hq.includes(agenda)).toBe(!installNow);
      if (prediction.known)
        expect(prediction.view.own).toMatchObject({
          clicks: state.corp.clicks,
          credits: state.corp.credits,
        });
      const runnerCredits = state.runner.credits;
      state = nextCorpTurn(state);
      expect(typeof initial.turnSerial).toBe("number");
      expect(state.turnSerial).toBe((initial.turnSerial ?? 0) + 2);
      expect(state.runner.credits).toBe(runnerCredits + 4);
      const startCredits = installNow ? 10 : 11;
      expect(state.corp).toMatchObject({
        clicks: futureClicks,
        credits: startCredits,
      });
      if (!installNow) {
        const action = offered(state, "corp", install);
        expect([cost(action, "clicks"), cost(action, "credits")]).toEqual([
          1, 0,
        ]);
        state = play(state, "corp", install);
      }
      const neededClicks = markers + (installNow ? 0 : 1);
      const advanced = Math.min(markers, state.corp.clicks);
      for (let i = 0; i < advanced; i++) {
        expect(getLegalActions(state, "corp").some(score)).toBe(false);
        const action = offered(state, "corp", advance);
        expect([cost(action, "clicks"), cost(action, "credits")]).toEqual([
          1, 1,
        ]);
        const projected = createCorpTurnForecast(state).start(action.actionId);
        expect(projected.known).toBe(true);
        if (projected.known)
          expect(
            projected.continuations.some(
              (next) => next.type === "score_agenda" && next.source === agenda,
            ),
          ).toBe(i + 1 === markers);
        state = play(state, "corp", advance);
      }
      expect(state.cardInstances[agenda]!.advancementCounters).toBe(advanced);
      const canScore = neededClicks <= futureClicks;
      expect(getLegalActions(state, "corp").some(score)).toBe(canScore);
      if (canScore) {
        const action = offered(state, "corp", score);
        expect([cost(action, "clicks"), cost(action, "credits")]).toEqual([
          0, 0,
        ]);
        state = play(state, "corp", score);
      }
      expect(state.corp.scoreArea.includes(agenda)).toBe(canScore);
      expect(
        getPlayerView(state, "corp").own.agendaPoints -
          input.playerView.own.agendaPoints,
      ).toBe(canScore ? agendaPoints : 0);
      expect(state.corp.clicks).toBe(
        futureClicks - advanced - (installNow ? 0 : 1),
      );
      expect(state.corp.credits).toBe(startCredits - advanced);
      const replay = replayEvents(
        initial,
        state.eventLog.slice(initial.eventLog.length),
      );
      expect(replay.ok && hashState(replay.state)).toBe(hashState(state));
    }
  },
);
