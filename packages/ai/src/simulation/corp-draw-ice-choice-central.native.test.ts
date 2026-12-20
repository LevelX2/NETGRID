import {
  applyAction,
  createCorpTurnForecast,
  createGameAfterSetup,
  hashGameState,
  replayEvents,
  validateGameState,
  type CorpTurnStep,
} from "@netgrid/engine";
import { DEMO_DECKS, type GameState, type LegalAction } from "@netgrid/shared";
import { expect, it } from "vitest";
import {
  nativeInput,
  offered,
} from "../../../../tests/maintenance-window/final-support/fixture";
import { assessCorpAgendaWindowRisk } from "../corp/defense/corp-agenda-window-risk";
import { RealEngineFixtureBuilder } from "../evaluation/real-engine-fixture-builder";

const scoreReserve = 4;
const variants = [
  { name: "A", open: "hq", wall: "archives", quandary: "rd" },
  { name: "B", open: "rd", wall: "hq", quandary: "archives" },
] as const;
type Variant = (typeof variants)[number];

function play(state: GameState, action: LegalAction): GameState {
  expect(action.expiresAtStateVersion).toBe(state.stateVersion);
  const next = applyAction(state, {
    matchId: state.matchId,
    side: action.side,
    actionId: action.actionId,
    clientKnownStateVersion: state.stateVersion,
  });
  if (!next.ok) throw new Error(`${next.error.code}: ${next.error.message}`);
  expect(next.state.stateVersion).toBeGreaterThan(state.stateVersion);
  expect(validateGameState(next.state)).toEqual({ ok: true, errors: [] });
  return next.state;
}

function fixture(variant: Variant, reversed: boolean) {
  let state = createGameAfterSetup({
    seed: "native-central-ice-vs-protected-agenda",
    corpDeck: {
      ...DEMO_DECKS.demo_corp_001,
      cards: [
        { id: 65, quantity: 2 },
        { id: 450, quantity: 1 },
        { id: 491, quantity: 1 },
        { id: 473, quantity: 1 },
        { id: 411, quantity: 3 },
        { id: 510, quantity: 6 },
      ],
    },
  });
  state = play(
    state,
    offered(state, "corp", (a) => a.type === "mandatory_draw"),
  );
  RealEngineFixtureBuilder.forState(state)
    .withCorpHqSize(0)
    .withCorpCardInHq(65)
    .withCorpCardInHq(450)
    .withRezzedCorpIceOnServer(variant.wall, 491)
    .withRezzedCorpIceOnServer(variant.quandary, 473)
    .withCorpCredits(6)
    .withRunnerCredits(0);
  state.corp.clicks = 2;
  for (const definition of [65, 411]) {
    const index = state.corp.rd.findIndex(
      (id) => state.cardInstances[id]?.definitionId === definition,
    );
    expect(index).toBeGreaterThanOrEqual(0);
    const [instance] = state.corp.rd.splice(index, 1);
    state.runner.scoreArea.push(instance!);
    Object.assign(state.cardInstances[instance!]!, {
      controller: "runner",
      zone: { side: "runner", zone: "scoreArea" },
      faceup: true,
      rezzed: true,
    });
  }
  // Controlled initial test inventory only; assessment never sees the order.
  state.corp.rd.sort(
    (a, b) =>
      state.cardInstances[a]!.definitionId -
      state.cardInstances[b]!.definitionId,
  );
  if (reversed) state.corp.rd.reverse();
  expect(validateGameState(state)).toEqual({ ok: true, errors: [] });
  const held = state.corp.hq.map((id) => state.cardInstances[id]!.definitionId);
  expect(held).toEqual([65, 450]);
  expect(
    state.corp.rd
      .map((id) => state.cardInstances[id]!.definitionId)
      .sort((a, b) => a - b),
  ).toEqual([411, 411, 510, 510, 510, 510, 510, 510]);
  return { state, agenda: state.corp.hq[0]!, ice: state.corp.hq[1]! };
}

function known(step: CorpTurnStep) {
  if (!step.known) throw new Error(step.reason);
  return step;
}

function line(
  f: ReturnType<typeof fixture>,
  variant: Variant,
  central: boolean,
) {
  const { state, agenda, ice } = f;
  const target = central ? variant.open : "new_remote";
  const first = offered(
    state,
    "corp",
    (a) =>
      a.type === "install_card" &&
      a.source === ice &&
      a.payload?.placement === "ice" &&
      a.payload.serverId === target,
  );
  expect(first.costs).toEqual([{ clicks: 1 }]);
  const forecast = createCorpTurnForecast(state);
  expect(forecast.version).toBe(state.stateVersion);
  const firstProjection = known(forecast.start(first.actionId));
  const midway = play(state, first);
  expect(firstProjection.view).toMatchObject({
    stateVersion: midway.stateVersion,
    own: { clicks: 1, credits: 6 },
  });
  const remote = midway.corp.servers.find((s) => s.kind === "remote");
  if (!central && !remote) throw new Error("Missing ICE-created remote");
  const second = offered(midway, "corp", (a) =>
    central
      ? a.type === "gain_credit" && a.source === "basic_action"
      : a.type === "install_card" &&
        a.source === agenda &&
        a.payload?.placement === "root" &&
        a.payload.serverId === remote?.id,
  );
  const continuation = firstProjection.continuations.filter((option) =>
    option.matches(second),
  );
  expect(continuation).toHaveLength(1);
  const projected = known(continuation[0]!.project());
  if (!projected.runnerWindow.complete)
    throw new Error(projected.runnerWindow.reason);
  const finished = play(midway, second);
  const runner = play(
    finished,
    offered(finished, "corp", (a) => a.type === "end_turn"),
  );
  const actual = nativeInput(runner, "corp");
  const forecastView = projected.runnerWindow.projectedView;
  expect(forecastView.stateVersion).toBe(runner.stateVersion);
  expect(forecastView).toMatchObject({
    activeSide: "runner",
    timingPoint: "runner_action.main",
    agendaPointsToWin: 7,
    own: {
      credits: central ? 7 : 6,
      gripOrHq: actual.playerView.own.gripOrHq,
      stackOrRdCount: 8,
    },
    opponent: { agendaPoints: 5, rig: [] },
  });
  expect(actual.playerView.own.agendaPoints).toBe(
    forecastView.own.agendaPoints,
  );
  expect(actual.playerView.own.gripOrHq.map((card) => card.instanceId)).toEqual(
    central ? [agenda] : [],
  );
  expect(
    actual.playerView.servers.find(
      (s) => s.id === (central ? target : remote!.id),
    )?.ice,
  ).toContainEqual(expect.objectContaining({ instanceId: ice, rezzed: false }));
  if (!central) {
    expect(
      actual.playerView.servers.find((s) => s.id === remote!.id)?.root,
    ).toContainEqual(
      expect.objectContaining({ instanceId: agenda, agendaPoints: 2 }),
    );
  }
  const risk = assessCorpAgendaWindowRisk(actual, scoreReserve);
  const forecastRisk = assessCorpAgendaWindowRisk(
    {
      ...actual,
      playerView: { ...forecastView, legalActions: [], publicEvents: [] },
      legalActions: [],
    },
    scoreReserve,
  );
  expect(forecastRisk).toEqual(risk);
  expect(risk.knowledge).toBe("known");
  if (risk.knowledge === "unknown") throw new Error(risk.reason);
  const replay = replayEvents(
    state,
    runner.eventLog.slice(state.eventLog.length),
  );
  expect(replay.ok).toBe(true);
  expect(hashGameState(replay.state)).toBe(hashGameState(runner));
  return risk;
}

it.each(variants)(
  "compares central defense and the new agenda fort with the same ICE in $name",
  (variant) => {
    const original = fixture(variant, false);
    const reversed = fixture(variant, true);
    expect(original.state.corp.rd).toEqual(
      [...reversed.state.corp.rd].reverse(),
    );
    expect(hashGameState(original.state)).not.toBe(
      hashGameState(reversed.state),
    );
    const central = line(original, variant, true);
    const remote = line(original, variant, false);
    expect(line(reversed, variant, true)).toEqual(central);
    expect(line(reversed, variant, false)).toEqual(remote);
    const protectedWindow = {
      reservedScoreCredits: 4,
      jointRezCredits: 2,
      maximumAccessiblePoints: 0,
      conditionalPointExposure: 0,
      terminalAccessPossible: false,
    };
    expect(central).toMatchObject(protectedWindow);
    // A removes the only HQ agenda from the now empty hand while R&D remains
    // protected. B leaves both R&D agendas behind an open central; repeat
    // accesses share one Runner click budget and the six-point R&D inventory.
    expect(remote).toMatchObject(
      variant.name === "A"
        ? protectedWindow
        : {
            ...protectedWindow,
            maximumAccessiblePoints: 6,
            conditionalPointExposure: 3,
            terminalAccessPossible: true,
          },
    );
    expect(remote.servers).toContainEqual(
      expect.objectContaining({
        serverId: "rd",
        maximumPoints: 3,
        conditionalExpectedPoints: 0.75,
        accessProbability: {
          numerator: variant.name === "A" ? 0 : 1,
          denominator: 1,
        },
      }),
    );
  },
);
