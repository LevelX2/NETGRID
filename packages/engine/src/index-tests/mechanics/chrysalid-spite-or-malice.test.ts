import { expect, it } from "vitest";
import {
  applyAction,
  getLegalActions,
  getPlayerView,
  hashState,
} from "../../index";
import {
  assertReplay,
  choose,
  chooseSpiteSource,
  offer,
  spiteFixture,
  spitePlay,
  spiteReach,
} from "../../../../../tests/chrysalid-matrix/spite-or-malice/fixture";
import { COUNTER_SABOTAGE_CHOICES as CHOICE } from "@netgrid/shared";

function noAccess(
  state: ReturnType<typeof spitePlay>,
  start: ReturnType<typeof spitePlay>,
) {
  expect(state.run).toBeUndefined();
  expect(state.activeSide).toBe("runner");
  const events = getPlayerView(state, "runner").publicEvents.slice(
    start.eventLog.length,
  );
  expect(events.some((e) => e.publicPayload.accessSkipped === true)).toBe(true);
  expect(
    events.some(
      (e) =>
        e.type === "access_card" ||
        e.publicPayload.actionType === "access_card",
    ),
  ).toBe(false);
  expect(getPlayerView(state, "runner").own.agendaPoints).toBe(
    getPlayerView(start, "runner").own.agendaPoints,
  );
  expect(state.corp.hq).toEqual(start.corp.hq);
  expect(state.corp.rd).toEqual(start.corp.rd);
  assertReplay(start, state);
}

it("takes the exact budget, removes mixed counters atomically from the selected rezzed ICE and does not access the agenda", () => {
  const f = spiteFixture({ ice: true, credits: 2, advancement: 0 });
  const started = spitePlay(f);
  expect(started.runner.clicks).toBe(f.state.runner.clicks - 1);
  expect(started.runner.credits).toBe(2);
  const window = spiteReach(started);
  expect(window.pendingChoice?.source).toBe(CHOICE.source);
  expect(getPlayerView(window, "corp").pendingChoice).toBeUndefined();
  let s = chooseSpiteSource(window, "remove_ice");
  s = choose(s, "add:power");
  s = choose(s, "add:quality");
  expect(s.pendingChoice?.options.map((o) => o.id)).toEqual(["pass", "commit"]);
  expect(s.cardInstances[f.iceTarget!]!.counters).toMatchObject({
    power: 3,
    quality: 2,
    bug: 1,
  });
  expect(s.runner.credits).toBe(2);
  const paid = choose(s, "commit");
  expect(paid.runner.credits).toBe(0);
  expect(paid.cardInstances[f.iceTarget!]!.counters).toMatchObject({
    power: 2,
    quality: 1,
    bug: 1,
  });
  const mutations = getPlayerView(paid, "runner").publicEvents.at(-1)!
    .publicPayload.counterMutations;
  expect(mutations?.map((m) => [m.counterType, m.before, m.after])).toEqual([
    ["power", 3, 2],
    ["quality", 2, 1],
  ]);
  noAccess(paid, f.state);
});

it("gives Corp the private target decision, moves exactly the chosen advancement counters, and publishes only positions", () => {
  const f = spiteFixture({ alternate: true, credits: 0 });
  const choice = spiteReach(spitePlay(f));
  const r = getPlayerView(choice, "runner");
  expect(r.pendingChoice?.source).toBe(CHOICE.source);
  expect(JSON.stringify(r.pendingChoice)).not.toContain(f.root);
  expect(JSON.stringify(r.pendingChoice)).not.toContain("Tycho");
  const c = chooseSpiteSource(choice, "move_advancement", 1);
  expect(c.pendingChoice?.source).toBe(CHOICE.destination);
  expect(c.pendingChoice?.side).toBe("corp");
  expect(getPlayerView(c, "runner").pendingChoice).toBeUndefined();
  expect(getLegalActions(c, "runner")).toEqual([]);
  expect(
    getPlayerView(c, "corp")
      .pendingChoice?.options.map((o) => o.value)
      .sort(),
  ).toEqual([f.dest, f.fork].sort());
  const a = offer(c, "corp", (action) => action.type === "resolve_choice");
  const before = hashState(c);
  const forbidden = applyAction(c, {
    matchId: c.matchId,
    side: "runner",
    actionId: a.actionId,
    clientKnownStateVersion: c.stateVersion,
    selectedChoices: {
      choiceId: c.pendingChoice!.choiceId,
      selectedOptionIds: [`destination:${f.dest}`],
    },
  });
  expect(forbidden.ok).toBe(false);
  expect(hashState(c)).toBe(before);
  const final = choose(c, `destination:${f.dest}`);
  expect(final.cardInstances[f.root]!.advancementCounters).toBe(1);
  expect(final.cardInstances[f.dest!]!.advancementCounters).toBe(4);
  expect(final.cardInstances[f.fork!]!.advancementCounters).toBe(0);
  expect(final.runner.credits).toBe(0);
  for (const e of getPlayerView(final, "runner").publicEvents.slice(
    f.state.eventLog.length,
  )) {
    const publicText = JSON.stringify(e);
    expect(publicText).not.toContain(f.dest);
    expect(publicText).not.toContain(f.fork);
  }
  noAccess(final, f.state);
});

it.each([4, 3])(
  "only offers 2×X removal when the exact price is available (%i credits); no normal-access fallback",
  (credits) => {
    const f = spiteFixture({ credits });
    const c = chooseSpiteSource(
      spiteReach(spitePlay(f)),
      "move_advancement",
      2,
    );
    expect(c.pendingChoice?.source).toBe(CHOICE.fallback);
    expect(c.pendingChoice?.options.map((o) => o.id)).toEqual(
      credits === 4 ? ["pass", "pay"] : ["pass"],
    );
    if (credits === 3) {
      const hash = hashState(c);
      const action = offer(c, "runner", (a) => a.type === "resolve_choice");
      expect(
        applyAction(c, {
          matchId: c.matchId,
          side: "runner",
          actionId: action.actionId,
          clientKnownStateVersion: c.stateVersion,
          selectedChoices: {
            choiceId: c.pendingChoice!.choiceId,
            selectedOptionIds: ["pay"],
          },
        }).ok,
      ).toBe(false);
      expect(hashState(c)).toBe(hash);
    }
    const final = choose(c, credits === 4 ? "pay" : "pass");
    expect(final.runner.credits).toBe(credits === 4 ? 0 : 3);
    expect(final.cardInstances[f.root]!.advancementCounters).toBe(
      credits === 4 ? 0 : 2,
    );
    noAccess(final, f.state);
  },
);

it("a successful run without applicable markers ends without accessing; a basic run can still access", () => {
  const f = spiteFixture({ credits: 0, advancement: 0 });
  noAccess(spiteReach(spitePlay(f)), f.state);
  const rawRun = applyAction(f.state, {
    matchId: f.state.matchId,
    side: "runner",
    actionId: offer(
      f.state,
      "runner",
      (a) => a.type === "start_run" && a.payload?.serverId === "r1",
    ).actionId,
    clientKnownStateVersion: f.state.stateVersion,
  });
  expect(rawRun.ok).toBe(true);
  if (!rawRun.ok) throw Error(rawRun.error.message);
  let s = rawRun.state;
  for (let i = 0; i < 8; i++) {
    if (getLegalActions(s, "runner").some((a) => a.type === "access_card"))
      break;
    const a = offer(s, s.activeSide, (x) => x.type === "continue_run");
    const result = applyAction(s, {
      matchId: s.matchId,
      side: a.side,
      actionId: a.actionId,
      clientKnownStateVersion: s.stateVersion,
    });
    if (!result.ok) throw Error(result.error.message);
    s = result.state;
  }
  expect(
    getLegalActions(s, "runner").some((a) => a.type === "access_card"),
  ).toBe(true);
});

it("removing the final Puzzle counter invokes the unchanged unpreventable ICE state-based trash", () => {
  const f = spiteFixture({ puzzle: true, advancement: 0, credits: 1 });
  const window = spiteReach(spitePlay(f));
  expect(window.pendingChoice?.source).toBe(CHOICE.source);
  expect(window.cardInstances[f.iceTarget!]!.counters?.puzzle).toBe(1);
  const marker = choose(chooseSpiteSource(window, "remove_ice"), "add:puzzle");
  const final = choose(marker, "commit");
  expect(final.runner.credits).toBe(0);
  expect(final.corp.servers.find((s) => s.id === "r1")!.ice).toEqual([]);
  expect(final.corp.archives).toContain(f.iceTarget);
  expect(final.cardInstances[f.iceTarget!]!.faceup).toBe(true);
  expect(
    getPlayerView(final, "runner").publicEvents.at(-1)?.publicPayload
      .strengthCounterSelfTrashed,
  ).toBe(true);
  noAccess(final, f.state);
});
