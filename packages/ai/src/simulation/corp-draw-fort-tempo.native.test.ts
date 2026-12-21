import {
  applyAction,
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
import { fortTiming } from "./corp-fort-value";
import { RealEngineFixtureBuilder } from "../evaluation/real-engine-fixture-builder";

const agendaDefinition = 401;
const discount = 414;
const stopper = 473;

function offer(
  s: GameState,
  side: Side,
  type: LegalAction["type"],
  target?: string,
) {
  return getLegalActions(s, side).find(
    (a) =>
      a.type === type &&
      (!target ||
        a.actionId === target ||
        a.source === target ||
        a.payload?.serverId === target),
  );
}

function go(
  s: GameState,
  side: Side,
  type: LegalAction["type"],
  target?: string,
) {
  const a = offer(s, side, type, target);
  expect(a, `${type} at ${s.timingPoint}`).toBeDefined();
  expect(a!.expiresAtStateVersion).toBe(s.stateVersion);
  const result = applyAction(s, {
    matchId: s.matchId,
    side,
    actionId: a!.actionId,
    clientKnownStateVersion: s.stateVersion,
  });
  if (!result.ok) throw Error(result.error.message);
  const next = result.state;
  expect(next.stateVersion).toBe(s.stateVersion + 1);
  expect(validateGameState(next).errors).toEqual([]);
  expect(next.eventLog.at(-1)?.stateHashAfter).toBe(hashState(next));
  return next;
}

function replay(start: GameState, end: GameState) {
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

function position(markers: number, credits: number) {
  const { corp, runner } = ORIGINALSET_DEFAULT_DECKS;
  const ids = [agendaDefinition, discount, stopper, 449, 491, 444];
  const s = go(
    createGameAfterSetup({
      seed: "corp-fort-tempo-known",
      corpDeck: {
        ...corp,
        cards: [
          ...corp.cards.filter(({ id }) => !ids.includes(id)),
          ...ids.map((id) => ({ id, quantity: 1 })),
        ],
      },
      runnerDeck: runner,
    }),
    "corp",
    "mandatory_draw",
  );
  s.corp.clicks = 1;
  RealEngineFixtureBuilder.forState(s)
    .withCorpHqSize(0)
    .withCorpCardInHq(agendaDefinition)
    .withCorpCardInHq(stopper)
    .withCorpCardInHq(discount)
    .withRezzedCorpIceOnServer("hq", 449)
    .withRezzedCorpIceOnServer("rd", 491)
    .withRezzedCorpIceOnServer("archives", 444)
    .withCorpCredits(credits)
    .withRunnerCredits(0);
  const [agenda, ice, bonus] = s.corp.hq as [string, string, string];
  // Public setup fact: the same agenda needs one less advancement
  // with Genetics Visionary Acquisition already in the score area.
  s.corp.hq.pop();
  if (markers === 2) {
    s.corp.scoreArea.push(bonus);
    Object.assign(s.cardInstances[bonus]!, {
      zone: { side: "corp", zone: "scoreArea" },
      faceup: true,
    });
  } else {
    s.corp.rd.push(bonus);
    s.cardInstances[bonus]!.zone = { side: "corp", zone: "rd" };
  }
  expect(validateGameState(s).errors).toEqual([]);
  expect(s.corp.servers.some(({ id }) => id === "r1")).toBe(false);
  return { s, agenda, ice };
}

function nextCorp(s: GameState) {
  const r = go(s, "corp", "end_turn");
  return go(go(r, "runner", "end_turn"), "corp", "mandatory_draw");
}

function finish(
  { s, agenda, ice }: ReturnType<typeof position>,
  early: boolean,
  markers: number,
) {
  const rezReserve = 2;
  let state = early
    ? go(s, "corp", "install_card", iceForNew(s, ice))
    : go(s, "corp", "gain_credit");
  expect(state.corp).toMatchObject({
    clicks: 0,
    credits: s.corp.credits + (early ? 0 : 1),
  });
  let moneyClicks = 0;
  let advances = 0;
  for (let turn = 1; turn <= 3; turn++) {
    state = nextCorp(state);
    expect(state.corp.clicks).toBe(3);
    if (!early && turn === 1)
      state = go(state, "corp", "install_card", iceForNew(state, ice));
    if (turn === 1) {
      expect(state.corp.hq).toContain(agenda);
      const install = getLegalActions(state, "corp").find(
        (a) =>
          a.type === "install_card" &&
          a.source === agenda &&
          a.payload?.serverId === "r1",
      )!;
      state = go(state, "corp", "install_card", install.actionId);
    }
    while (state.corp.clicks && advances < markers) {
      if (state.corp.credits <= rezReserve) {
        state = go(state, "corp", "gain_credit");
        moneyClicks++;
      } else {
        const before = state;
        state = go(state, "corp", "advance_card", agenda);
        expect(state.corp.credits).toBe(before.corp.credits - 1);
        advances++;
      }
    }
    const scoring = offer(state, "corp", "score_agenda", agenda);
    if (advances < markers) expect(scoring).toBeUndefined();
    if (!scoring) continue;
    // Independent prescribed approach verifies the retained reserve,
    // without replacing the identical Runner passes in the tempo comparison.
    const approached = go(
      go(state, "corp", "end_turn"),
      "runner",
      "start_run",
      "r1",
    );
    const rezzed = go(approached, "corp", "rez_ice", ice);
    expect(rezzed.corp.credits).toBe(state.corp.credits - rezReserve);
    expect(rezzed.cardInstances[ice]?.rezzed).toBe(true);
    const stop = go(rezzed, "runner", "continue_run");
    expect(stop.run).toBeUndefined();
    expect(stop.cardInstances[agenda]?.zone).toMatchObject({ serverId: "r1" });
    replay(s, stop);
    state = go(state, "corp", "score_agenda", agenda);
    expect(state.cardInstances[agenda]?.zone.zone).toBe("scoreArea");
    expect(getPlayerView(state, "corp").own.agendaPoints).toBe(
      markers === 2 ? 2 : 1,
    );
    replay(s, state);
    return [turn, state.corp.clicks, state.corp.credits, moneyClicks];
  }
  throw Error("No scoring in the controlled three-turn horizon");
}

function iceForNew(s: GameState, ice: string) {
  const target = getLegalActions(s, "corp").find(
    (a) =>
      a.type === "install_card" &&
      a.source === ice &&
      a.payload?.serverId === "new_remote",
  );
  expect(target?.costs).toEqual([{ clicks: 1 }]);
  // Action is reselected by its exact ID in go, not by an arbitrary fort.
  return target!.actionId;
}

it.each([
  { markers: 2, credits: 6, early: [1, 0, 4, 0], late: [2, 2, 5, 0] },
  { markers: 3, credits: 6, early: [2, 2, 3, 0], late: [2, 1, 4, 0] },
  { markers: 2, credits: 3, early: [2, 2, 2, 1], late: [2, 2, 2, 0] },
])(
  "compares protected timing at $markers advances and $credits credits",
  ({ markers, credits, early, late }) => {
    const start = position(markers, credits);
    const held = getPlayerView(start.s, "corp").own.gripOrHq.find(
      (c) => c.instanceId === start.agenda,
    );
    expect(held?.advancementRequirement).toBe(markers);
    expect(finish(start, true, markers)).toEqual(early);
    expect(finish(start, false, markers)).toEqual(late);
    const timing = fortTiming(
      { kind: "agenda", advance: markers, delay: false, afterScore: 0 },
      credits - 2,
      [3, 3],
      2,
    );
    expect(timing).toMatchObject({
      prepared: early[0],
      deferred: late[0],
      earlier: early[0]! < late[0]!,
    });
  },
);
