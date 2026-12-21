import {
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
  apply,
  nativeInput,
} from "../../../../tests/maintenance-window/final-support/fixture";
import { assessCorpAgendaWindowRisk } from "../corp/defense/corp-agenda-window-risk";
import { RealEngineFixtureBuilder } from "../evaluation/real-engine-fixture-builder";
import { assertAiInputIsSideSafe } from "./side-safe-input";

const inner = 449; // Data Wall
const wall = 450; // Data Wall 2.0
const gate = 473; // Quandary
const dwarf = 233;

function play(s: GameState, action: LegalAction) {
  expect(action.expiresAtStateVersion).toBe(s.stateVersion);
  expect(getLegalActions(s, action.side)).toContainEqual(action);
  const next = apply(s, action);
  expect(next.stateVersion).toBe(s.stateVersion + 1);
  expect(validateGameState(next).errors).toEqual([]);
  expect(next.eventLog.at(-1)?.stateHashAfter).toBe(hashState(next));
  return next;
}

function one(s: GameState, side: Side, filter: (a: LegalAction) => boolean) {
  const actions = getLegalActions(s, side).filter(filter);
  expect(actions, `${side} at ${s.timingPoint}`).toHaveLength(1);
  return actions[0]!;
}

function position(credit: number) {
  const { corp, runner } = ORIGINALSET_DEFAULT_DECKS;
  const ids = [inner, wall, gate, 401];
  let s = createGameAfterSetup({
    seed: "corp-fort-breaker",
    corpDeck: {
      ...corp,
      cards: [
        ...corp.cards.filter(({ id }) => !ids.includes(id)),
        ...ids.map((id) => ({ id, quantity: 1 })),
      ],
    },
    runnerDeck: {
      ...runner,
      cards: [
        ...runner.cards.filter(({ id }) => id !== dwarf),
        { id: dwarf, quantity: 1 },
      ],
    },
  });
  s = play(
    s,
    one(s, "corp", (a) => a.type === "mandatory_draw"),
  );
  s.corp.clicks = 1;
  RealEngineFixtureBuilder.forState(s)
    .withCorpHqSize(0)
    .withCorpCardInHq(wall)
    .withCorpCardInHq(gate)
    .withRezzedCorpIceOnServer("r1", inner)
    .withCorpRemoteRoot("r1", 401)
    .withRunnerProgramInstalled(dwarf)
    .withRunnerCredits(9)
    .withCorpCredits(credit);
  expect(validateGameState(s).errors).toEqual([]);
  return s;
}

function attack(s: GameState) {
  let state = play(
    s,
    one(
      s,
      "runner",
      (a) => a.type === "start_run" && a.payload?.serverId === "r1",
    ),
  );
  expect(state.runner.clicks).toBe(s.runner.clicks - 1);
  const rezzed: Array<[number, number]> = [];
  const broken: Array<[number, number]> = [];
  const encountered: number[] = [];
  let accesses = 0;
  for (let i = 0; state.run && i < 16; i++) {
    const legal = getLegalActions(state, state.activeSide);
    const choices = (
      [
        "rez_ice",
        "decline_rez",
        "break_subroutine",
        "steal_agenda",
        "access_card",
        "continue_run",
      ] as const
    )
      .map((type) => legal.filter((a) => a.type === type))
      .find((a) => a.length);
    if (!choices)
      throw Error(`No prescribed continuation at ${state.timingPoint}`);
    expect(choices).toHaveLength(1);
    const a = choices[0]!;
    const before = state;
    const viewedIce = getPlayerView(before, "runner").run?.encounteredIce
      ?.definitionId;
    if (viewedIce && encountered.at(-1) !== viewedIce)
      encountered.push(viewedIce);
    state = play(state, a);
    if (a.type === "rez_ice")
      rezzed.push([
        before.cardInstances[a.source]!.definitionId,
        before.corp.credits - state.corp.credits,
      ]);
    if (a.type === "break_subroutine") {
      expect(before.cardInstances[a.source]?.definitionId).toBe(dwarf);
      expect(viewedIce).toBeDefined();
      broken.push([viewedIce!, before.runner.credits - state.runner.credits]);
    }
    if (a.type === "access_card") accesses++;
  }
  expect(state.run).toBeUndefined();
  return {
    state,
    rezzed,
    broken,
    encountered,
    accesses,
    points: getPlayerView(state, "runner").own.agendaPoints,
  };
}

it.each([
  {
    name: "same type",
    outer: wall,
    credit: 3,
    rez: [[wall, 2]],
    encounter: [wall, inner],
    breaks: [
      [wall, 1],
      [inner, 1],
    ],
    points: 1,
  },
  {
    name: "other type",
    outer: gate,
    credit: 3,
    rez: [[gate, 2]],
    encounter: [gate],
    breaks: [],
    points: 0,
  },
  {
    name: "inner only",
    outer: null,
    credit: 3,
    rez: [],
    encounter: [inner],
    breaks: [[inner, 1]],
    points: 1,
  },
  {
    name: "other type but short one credit",
    outer: gate,
    credit: 2,
    rez: [],
    encounter: [inner],
    breaks: [[inner, 1]],
    points: 1,
  },
])(
  "compares actual access for $name",
  ({ outer, credit, rez, encounter, breaks, points }) => {
    const s = position(credit);
    let next = s;
    if (outer !== null) {
      const install = one(
        s,
        "corp",
        (a) =>
          a.type === "install_card" &&
          a.payload?.serverId === "r1" &&
          s.cardInstances[a.source]?.definitionId === outer,
      );
      expect(install.payload?.iceInstallBaseCost).toBe(1);
      expect(install.payload?.iceInstallAdditionalCost).toBe(0);
      expect(install.costs).toEqual([{ clicks: 1, credits: 1 }]);
      next = play(s, install);
      expect(next.corp).toMatchObject({ credits: credit - 1, clicks: 0 });
      expect(
        next.corp.servers
          .find(({ id }) => id === "r1")
          ?.ice.map((id) => next.cardInstances[id]?.definitionId),
      ).toEqual([inner, outer]);
    }
    next = play(
      next,
      one(next, "corp", (a) => a.type === "end_turn"),
    );
    const input = nativeInput(next, "corp");
    expect(assertAiInputIsSideSafe(input)).toBe(true);
    expect(input.playerView.opponent.rig?.map((c) => c.definitionId)).toEqual([
      dwarf,
    ]);
    const forecast = assessCorpAgendaWindowRisk(input);
    const actual = attack(next);
    expect(actual).toMatchObject({
      rezzed: rez,
      encountered: encounter,
      broken: breaks,
      accesses: points > 0 ? 1 : 0,
      points,
    });
    expect(forecast.knowledge).toBe("known");
    if (forecast.knowledge === "known")
      expect(
        forecast.servers.find((r) => r.serverId === "r1")?.accessProbability,
      ).toEqual({ numerator: points > 0 ? 1 : 0, denominator: 1 });
    expect(
      replayEvents(
        s,
        actual.state.eventLog.filter(
          (e) => e.stateVersionAfter > s.stateVersion,
        ),
      ),
    ).toMatchObject({
      ok: true,
      errors: [],
      actualFinalStateHash: hashState(actual.state),
    });
  },
);
