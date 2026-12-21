import {
  applyAction,
  createCorpTurnForecast,
  createGameAfterSetup,
  hashState,
  replayEvents,
  validateGameState,
} from "@netgrid/engine";
import { DEMO_DECKS, type GameState, type LegalAction } from "@netgrid/shared";
import { expect, it } from "vitest";
import {
  nativeInput,
  offered,
} from "../../../../tests/maintenance-window/final-support/fixture";
import { assessCorpAgendaWindowRisk } from "../corp/defense/corp-agenda-window-risk";
import { RealEngineFixtureBuilder } from "../evaluation/real-engine-fixture-builder";
import { visibleInstalledRoot } from "../runtime/visible-server-cards";

const agendaDefinition = 65; // Project Venice: four advancements, two points.
const wallDefinition = 450; // Data Wall 2.0: rezzed, ends the run.
const remotes = ["r1", "r2"] as const;

function advance(state: GameState, action: LegalAction) {
  expect(action.expiresAtStateVersion).toBe(state.stateVersion);
  const result = applyAction(state, {
    matchId: state.matchId,
    side: action.side,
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

function position(progress: readonly [number, number], reverse: boolean) {
  const setup = createGameAfterSetup({
    seed: "corp-draw-agenda-bonus-target",
    corpDeck: {
      ...DEMO_DECKS.demo_corp_001,
      cards: [
        { id: agendaDefinition, quantity: 2 },
        { id: wallDefinition, quantity: 43 },
      ],
    },
    runnerDeck: DEMO_DECKS.demo_runner_001,
  });
  const state = advance(
    setup,
    offered(setup, "corp", (a) => a.type === "mandatory_draw"),
  );
  const fixture = RealEngineFixtureBuilder.forState(state)
    .withCorpCredits(5)
    .withRunnerCredits(0);
  for (const id of reverse ? [...remotes].reverse() : remotes)
    fixture.ensureServer(id);
  fixture
    .withCorpRemoteRoot("r1", agendaDefinition, progress[0])
    .withRezzedCorpIceOnServer("r2", wallDefinition);

  // The builder selects the first instance per definition. Move distinct
  // copies from the native deck or hand for the duplicate fixture placements.
  fixture.withCorpHqSize(0);
  function take(definitionId: number) {
    const index = state.corp.rd.findIndex(
      (id) => state.cardInstances[id]?.definitionId === definitionId,
    );
    if (index < 0) throw Error(`Missing fixture copy: ${definitionId}`);
    const [instance] = state.corp.rd.splice(index, 1);
    return state.cardInstances[instance!]!;
  }
  const r2 = state.corp.servers.find((s) => s.id === "r2")!;
  const agenda = take(agendaDefinition);
  Object.assign(agenda, {
    zone: { side: "corp", zone: "serverRoot", serverId: "r2" },
    advancementCounters: progress[1],
  });
  r2.root.push(agenda.instanceId);
  for (const central of state.corp.servers.filter((s) => s.kind !== "remote")) {
    const ice = take(wallDefinition);
    Object.assign(ice, {
      zone: { side: "corp", zone: "serverIce", serverId: central.id },
      faceup: true,
      rezzed: true,
    });
    central.ice.push(ice.instanceId);
  }
  state.corp.clicks = 1;
  expect(validateGameState(state)).toMatchObject({ ok: true, errors: [] });
  return state;
}

function probe(progress: readonly [number, number], reverse = false) {
  const initial = position(progress, reverse);
  const credit = offered(initial, "corp", (a) => a.type === "gain_credit");
  const forecast = createCorpTurnForecast(initial, true);
  expect(forecast.version).toBe(initial.stateVersion);
  const step = forecast.start(credit.actionId);
  if (!step.known) throw Error(step.reason);
  if (!step.runnerWindow.complete) throw Error(step.runnerWindow.reason);

  const paid = advance(initial, credit);
  expect(step.view.own).toMatchObject({
    credits: paid.corp.credits,
    clicks: 0,
  });
  const final = advance(
    paid,
    offered(paid, "corp", (a) => a.type === "end_turn"),
  );
  const replay = replayEvents(
    initial,
    final.eventLog.slice(initial.eventLog.length),
  );
  if (!replay.ok) throw Error(replay.errors.join(", "));
  expect(hashState(replay.state)).toBe(hashState(final));

  const actual = nativeInput(final, "corp");
  const projected = {
    ...actual,
    playerView: {
      ...step.runnerWindow.projectedView,
      legalActions: [],
      publicEvents: [],
    },
    legalActions: [],
  };
  function details(view: typeof actual.playerView) {
    return remotes.map((id) => {
      const server = view.servers.find((s) => s.id === id);
      if (!server) throw Error(`Missing ${id}`);
      const [card] = visibleInstalledRoot(server);
      if (
        card?.type !== "agenda" ||
        card.definitionId !== agendaDefinition ||
        card.advancementRequirement === undefined ||
        card.advancementCounters === undefined
      )
        throw Error(`Missing native Agenda facts for ${id}`);
      return {
        id,
        remaining: card.advancementRequirement - card.advancementCounters,
      };
    });
  }
  expect(projected.playerView).toMatchObject({
    activeSide: "runner",
    timingPoint: "runner_action.main",
    stateVersion: final.stateVersion,
    own: { credits: final.corp.credits },
    opponent: { clicks: final.runner.clicks, credits: final.runner.credits },
  });
  const agendas = details(actual.playerView);
  expect(details(projected.playerView)).toEqual(agendas);
  const reserve = Math.min(...agendas.map((a) => a.remaining));
  const risks = [0, reserve].map((credits) => {
    const risk = assessCorpAgendaWindowRisk(actual, credits);
    if (risk.knowledge === "unknown") throw Error(risk.reason);
    const predicted = assessCorpAgendaWindowRisk(projected, credits);
    if (predicted.knowledge === "unknown") throw Error(predicted.reason);
    expect(predicted).toEqual(risk);
    expect(risk.reservedScoreCredits).toBe(credits);
    return {
      maximum: risk.maximumAccessiblePoints,
      conditional: risk.conditionalPointExposure,
      forts: agendas.map(({ id, remaining }) => ({
        id,
        remaining,
        access: risk.servers.find((s) => s.serverId === id)?.accessProbability,
      })),
    };
  });
  return risks;
}

function expected(r1: number, r2: number) {
  return {
    maximum: 2,
    conditional: 2,
    forts: [
      { id: "r1", remaining: r1, access: { numerator: 1, denominator: 1 } },
      { id: "r2", remaining: r2, access: { numerator: 0, denominator: 1 } },
    ],
  };
}

it("preserves aggregate exposure when the one-click Agenda swaps forts", () => {
  expect(probe([3, 0])).toEqual([expected(1, 4), expected(1, 4)]);
  expect(probe([0, 3])).toEqual([expected(4, 1), expected(4, 1)]);
});

it("associates progress and access with the fort even when tied and built in reverse", () => {
  for (const reverse of [false, true]) {
    expect(probe([3, 3], reverse)).toEqual([expected(1, 1), expected(1, 1)]);
    expect(probe([3, 0], reverse)).toEqual([expected(1, 4), expected(1, 4)]);
  }
});
