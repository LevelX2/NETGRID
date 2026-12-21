import {
  applyAction,
  createCorpTurnForecast,
  createGameAfterSetup,
  getLegalActions,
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
  nativeInput,
  offered,
} from "../../../../tests/maintenance-window/final-support/fixture";
import { assessCorpAgendaWindowRisk } from "../corp/defense/corp-agenda-window-risk";
import { RealEngineFixtureBuilder } from "../evaluation/real-engine-fixture-builder";
import { visibleInstalledRoot } from "../runtime/visible-server-cards";

const agendaDefinition = 1110; // Synthetic Intelligence: two advancements, two points.
const wallDefinition = 450; // Data Wall 2.0: rezzed, ends the run.
const target = "r1";

function play(
  state: GameState,
  side: Side,
  type: LegalAction["type"],
  match: (action: LegalAction) => boolean = () => true,
) {
  const action = offered(state, side, (a) => a.type === type && match(a));
  expect(action.expiresAtStateVersion).toBe(state.stateVersion);
  const result = applyAction(state, {
    matchId: state.matchId,
    side,
    actionId: action.actionId,
    clientKnownStateVersion: state.stateVersion,
  });
  if (!result.ok) throw Error(`${result.error.code}: ${result.error.message}`);
  expect(result.state.stateVersion).toBe(state.stateVersion + 1);
  expect(validateGameState(result.state)).toMatchObject({
    ok: true,
    errors: [],
  });
  return result.state;
}

function position(protectedFort: boolean) {
  const setup = createGameAfterSetup({
    seed: "corp-draw-agenda-bonus-run",
    corpDeck: {
      ...DEMO_DECKS.demo_corp_001,
      cards: [
        { id: agendaDefinition, quantity: 1 },
        { id: wallDefinition, quantity: 44 },
      ],
    },
    runnerDeck: DEMO_DECKS.demo_runner_001,
  });
  const state = play(setup, "corp", "mandatory_draw");
  const fixture = RealEngineFixtureBuilder.forState(state)
    .withCorpHqSize(0)
    .withCorpCardInHq(agendaDefinition)
    .withCorpCredits(5)
    .withRunnerCredits(0)
    .ensureServer(target);
  if (protectedFort) fixture.withRezzedCorpIceOnServer(target, wallDefinition);
  for (const server of state.corp.servers.filter((s) => s.kind !== "remote")) {
    // Use a distinct real copy; the fixture builder selects the first
    // instance of a definition on each call.
    const index = state.corp.rd.findIndex(
      (id) => state.cardInstances[id]?.definitionId === wallDefinition,
    );
    if (index < 0) throw Error("Missing central ICE copy");
    const [instance] = state.corp.rd.splice(index, 1);
    const ice = state.cardInstances[instance!]!;
    ice.zone = { side: "corp", zone: "serverIce", serverId: server.id };
    ice.faceup = true;
    ice.rezzed = true;
    server.ice.push(ice.instanceId);
  }
  state.corp.clicks = 1;
  expect(validateGameState(state)).toMatchObject({ ok: true, errors: [] });
  return state;
}

function reachRunner(protectedFort: boolean) {
  const before = position(protectedFort);
  const [agenda] = before.corp.hq;
  if (!agenda) throw Error("Missing test agenda");
  const installTarget = (action: LegalAction) =>
    action.source === agenda &&
    action.payload?.serverId === target &&
    action.payload?.placement === "root";
  const install = offered(
    before,
    "corp",
    (a) => a.type === "install_card" && installTarget(a),
  );
  expect(install.costs.reduce((n, c) => n + (c.clicks ?? 0), 0)).toBe(1);
  expect(install.costs.reduce((n, c) => n + (c.credits ?? 0), 0)).toBe(0);
  const forecast = createCorpTurnForecast(before);
  expect(forecast.version).toBe(before.stateVersion);
  const projected = forecast.start(install.actionId);
  if (!projected.known) throw Error(projected.reason);
  const window = projected.runnerWindow;
  if (!window.complete) throw Error(window.reason);
  const installed = play(before, "corp", "install_card", installTarget);
  expect(installed.cardInstances[agenda]).toMatchObject({
    definitionId: agendaDefinition,
    zone: { zone: "serverRoot", serverId: target },
    advancementCounters: 0,
  });
  expect(installed.corp).toMatchObject({
    clicks: 0,
    credits: before.corp.credits,
  });
  expect(projected.view.own).toMatchObject({
    clicks: 0,
    credits: before.corp.credits,
  });

  const runner = play(installed, "corp", "end_turn");
  const actual = nativeInput(runner, "corp");
  const predicted = {
    ...actual,
    playerView: { ...window.projectedView, legalActions: [], publicEvents: [] },
    legalActions: [],
  };
  expect(predicted.playerView).toMatchObject({
    activeSide: "runner",
    timingPoint: "runner_action.main",
    stateVersion: runner.stateVersion,
    own: { credits: runner.corp.credits },
    opponent: { clicks: runner.runner.clicks, credits: runner.runner.credits },
  });
  for (const input of [predicted, actual]) {
    const remote = input.playerView.servers.find((s) => s.id === target);
    if (!remote) throw Error("Missing projected remote");
    expect(visibleInstalledRoot(remote)).toMatchObject([
      { instanceId: agenda, advancementCounters: 0, advancementRequirement: 2 },
    ]);
  }
  for (const reserve of [0, 2]) {
    const risk = assessCorpAgendaWindowRisk(actual, reserve);
    expect(assessCorpAgendaWindowRisk(predicted, reserve)).toEqual(risk);
    expect(risk).toMatchObject({
      knowledge: "known",
      reservedScoreCredits: reserve,
      maximumAccessiblePoints: protectedFort ? 0 : 2,
      conditionalPointExposure: protectedFort ? 0 : 2,
      servers: expect.arrayContaining([
        expect.objectContaining({
          serverId: target,
          accessProbability: {
            numerator: protectedFort ? 0 : 1,
            denominator: 1,
          },
        }),
      ]),
    });
  }
  return { before, runner, agenda };
}

function attack(start: GameState, agenda: string, protectedFort: boolean) {
  let state = play(
    start,
    "runner",
    "start_run",
    (a) => a.payload?.serverId === target,
  );
  let accessed = false;
  for (let step = 0; state.run && step < 12; step++) {
    const actions = getLegalActions(state, "runner");
    if (protectedFort)
      expect(
        actions.some(
          (a) => a.type === "access_card" || a.type === "steal_agenda",
        ),
      ).toBe(false);
    if (actions.some((a) => a.type === "access_card")) {
      state = play(state, "runner", "access_card");
      accessed = true;
    } else if (actions.some((a) => a.type === "steal_agenda")) {
      state = play(state, "runner", "steal_agenda", (a) => a.source === agenda);
    } else {
      state = play(state, "runner", "continue_run");
    }
  }
  expect(state.run).toBeUndefined();
  expect(accessed).toBe(!protectedFort);
  return state;
}

function expectReplay(before: GameState, after: GameState) {
  const replay = replayEvents(
    before,
    after.eventLog.slice(before.eventLog.length),
  );
  if (!replay.ok) throw Error(replay.errors.join(", "));
  expect(hashState(replay.state)).toBe(hashState(after));
}

it("same open fort: only the actual run steals the agenda", () => {
  const { before, runner, agenda } = reachRunner(false);
  const startingHash = hashState(runner);
  const attacked = attack(runner, agenda, false);
  expect(attacked.runner.scoreArea).toContain(agenda);
  expect(attacked.cardInstances[agenda]?.zone).toMatchObject({
    side: "runner",
    zone: "scoreArea",
  });
  expect(nativeInput(attacked, "runner").playerView.own.agendaPoints).toBe(2);
  expectReplay(before, attacked);

  expect(hashState(runner)).toBe(startingHash);
  let safe = runner;
  for (let click = 0; click < runner.runner.clicks; click++)
    safe = play(safe, "runner", "gain_credit");
  safe = play(safe, "runner", "end_turn");
  safe = play(safe, "corp", "mandatory_draw");
  const next = nativeInput(safe, "corp").playerView;
  expect(next.own.agendaPoints).toBe(0);
  expect(next.opponent.agendaPoints).toBe(0);
  expect(safe.cardInstances[agenda]?.zone).toMatchObject({
    zone: "serverRoot",
    serverId: target,
  });
  expectReplay(before, safe);

  // Prove the surviving Agenda is actually scoreable in the next Corp turn.
  for (let n = 0; n < 2; n++)
    safe = play(safe, "corp", "advance_card", (a) => a.source === agenda);
  const scored = play(safe, "corp", "score_agenda", (a) => a.source === agenda);
  expect(scored.corp.scoreArea).toContain(agenda);
  expect(nativeInput(scored, "corp").playerView.own.agendaPoints).toBe(2);
  expectReplay(before, scored);
});

it("the same run against already rezzed ICE ends without access", () => {
  const { before, runner, agenda } = reachRunner(true);
  const stopped = attack(runner, agenda, true);
  expect(stopped.cardInstances[agenda]?.zone).toMatchObject({
    zone: "serverRoot",
    serverId: target,
  });
  const view = nativeInput(stopped, "runner").playerView;
  expect(view.own.agendaPoints).toBe(0);
  expect(view.opponent.agendaPoints).toBe(0);
  expectReplay(before, stopped);
});
