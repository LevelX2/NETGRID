import {
  getLegalActions,
  getPlayerView,
  createGameAfterSetup,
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
import { RealEngineFixtureBuilder } from "../evaluation/real-engine-fixture-builder";
import { assertAiInputIsSideSafe } from "./side-safe-input";

function play(s: GameState, a: LegalAction) {
  expect(a.expiresAtStateVersion).toBe(s.stateVersion);
  expect(getLegalActions(s, a.side)).toContainEqual(a);
  const next = apply(s, a);
  expect(next.stateVersion).toBe(s.stateVersion + 1);
  expect(validateGameState(next).errors).toEqual([]);
  expect(next.eventLog.at(-1)?.stateHashAfter).toBe(hashState(next));
  return next;
}

function step(
  s: GameState,
  side: Side,
  type: LegalAction["type"],
  filters: { source?: string; serverId?: string } = {},
) {
  const found = getLegalActions(s, side).filter(
    (a) =>
      a.type === type &&
      (!filters.source || a.source === filters.source) &&
      (!filters.serverId || a.payload?.serverId === filters.serverId),
  );
  expect(found, `${side} ${type} at ${s.timingPoint}`).toHaveLength(1);
  return play(s, found[0]!);
}

function fixture(agendaLeft: boolean) {
  const base = ORIGINALSET_DEFAULT_DECKS;
  const corpIds = [401, 500, 432, 444, 449, 473];
  const s = step(
    createGameAfterSetup({
      seed: "corp-hq-after-install",
      corpDeck: {
        ...base.corp,
        cards: [
          ...base.corp.cards.filter(({ id }) => !corpIds.includes(id)),
          ...corpIds.map((id) => ({ id, quantity: 1 })),
        ],
      },
      runnerDeck: {
        ...base.runner,
        cards: [
          ...base.runner.cards.filter(({ id }) => id !== 341),
          { id: 341, quantity: 1 },
        ],
      },
    }),
    "corp",
    "mandatory_draw",
  );
  s.corp.clicks = 2;
  RealEngineFixtureBuilder.forState(s)
    .withCorpHqSize(0)
    .withCorpCardInHq(401)
    .withCorpCardInHq(agendaLeft ? 432 : 500)
    .withCorpCardInHq(444)
    .withRezzedCorpIceOnServer("rd", 449)
    .withCorpIceOnServer("r1", 473)
    .withCorpCredits(7)
    .withRunnerCredits(9)
    .withRunnerCardInGrip(341);
  const agenda = s.corp.hq[0]!;
  const wall = s.corp.hq[2]!;
  const iface = s.runner.grip.find(
    (id) => s.cardInstances[id]?.definitionId === 341,
  )!;
  expect(validateGameState(s).errors).toEqual([]);
  return { s, agenda, wall, iface };
}

// A prescribed attack, not a prediction of the free Runner's decision.
function attack(s: GameState, serverId: "hq" | "r1") {
  let state = step(s, "runner", "start_run", { serverId });
  expect(state.runner.clicks).toBe(s.runner.clicks - 1);
  const costs: number[] = [];
  let accesses = 0;
  let stolen = 0;
  for (let i = 0; state.run && i < 16; i++) {
    const legal = getLegalActions(state, state.activeSide);
    const action = (
      [
        "rez_ice",
        "steal_agenda",
        "access_card",
        "decline_trash",
        "continue_run",
      ] as const
    )
      .map((type) => legal.filter((a) => a.type === type))
      .find((a) => a.length);
    if (!action)
      throw Error(
        `No prescribed response at ${state.timingPoint}: ${legal.map((a) => a.type)}`,
      );
    const [chosen] = action;
    expect(action).toHaveLength(1);
    const before = state;
    state = play(state, chosen!);
    if (chosen!.type === "access_card") accesses++;
    if (chosen!.type === "rez_ice")
      costs.push(before.corp.credits - state.corp.credits);
    if (chosen!.type === "steal_agenda") stolen++;
  }
  expect(state.run).toBeUndefined();
  return {
    state,
    costs,
    accesses,
    stolen,
    points: getPlayerView(state, "runner").own.agendaPoints,
  };
}

function checkReplay(start: GameState, end: GameState) {
  expect(
    replayEvents(
      start,
      end.eventLog.filter((e) => e.stateVersionAfter > start.stateVersion),
    ),
  ).toMatchObject({
    ok: true,
    errors: [],
    actualFinalStateHash: hashState(end),
  });
}

it.each([false, true])(
  "measures fixed HQ pressure with a further Agenda in hand: %s",
  (agendaLeft) => {
    const { s, agenda, wall, iface } = fixture(agendaLeft);
    const agendaInstalled = step(s, "corp", "install_card", {
      source: agenda,
      serverId: "r1",
    });
    expect(agendaInstalled.corp).toMatchObject({ clicks: 1, credits: 7 });
    expect(agendaInstalled.corp.hq).toHaveLength(2);
    expect(agendaInstalled.cardInstances[agenda]?.zone).toMatchObject({
      serverId: "r1",
    });
    for (const defend of [true, false]) {
      const choice = defend
        ? step(agendaInstalled, "corp", "install_card", {
            source: wall,
            serverId: "hq",
          })
        : step(agendaInstalled, "corp", "gain_credit");
      expect(choice.corp).toMatchObject({ clicks: 0, credits: defend ? 7 : 8 });
      const runner = step(
        step(choice, "corp", "end_turn"),
        "runner",
        "install_card",
        { source: iface },
      );
      expect(runner.runner.rig).toMatchObject({
        hardware: [iface],
        programs: [],
        resources: [],
      });
      expect(runner.runner.clicks).toBe(3);
      const input = nativeInput(runner, "corp");
      expect(assertAiInputIsSideSafe(input)).toBe(true);
      expect(
        input.playerView.corpCentralAccessQuotes?.find(
          (q) => q.serverId === "hq",
        ),
      ).toMatchObject({
        effectiveAccessCount: 2,
        stateVersion: runner.stateVersion,
      });
      const hq = attack(runner, "hq");
      expect(hq).toMatchObject({
        costs: defend ? [4] : [],
        accesses: defend ? 0 : 2,
        stolen: !defend && agendaLeft ? 1 : 0,
        points: !defend && agendaLeft ? 4 : 0,
      });
      expect(hq.state.corp.credits).toBe(defend ? 3 : 8);
      const fort = attack(hq.state, "r1");
      expect(fort).toMatchObject({
        costs: [2],
        accesses: 0,
        stolen: 0,
        points: hq.points,
      });
      expect(fort.state.corp.credits).toBe(defend ? 1 : 6);
      checkReplay(s, fort.state);
    }
  },
);
