import {
  installRunnerResourceForTest,
  moveRunnerCardCopyToGrip,
  toRunnerTurn,
} from "../../test-fixtures/mechanic-smoke-fixtures";
import { removeFromAllZones } from "../../game/state/zone-mutation";
import { expect, it } from "vitest";
import {
  applyAction,
  createGameAfterSetup,
  getLegalActions,
  getPlayerView,
  hashState,
} from "../../index";
import {
  apply,
  choose,
  assertReplay,
  aubrey,
  aubreyRunnerDeck,
  aubreyCorpDeck,
  aubreyActivate,
  aubreyFixture,
  aubreyLaunch,
  driveAubreyRun,
  offer,
  toNextAubreyTurn,
} from "../../../../../tests/chrysalid-matrix/aubrey-apprentice-cowboy/fixture";
import { runnerActionDebtPending } from "../../game/turn/turn-basic-execution";

it("returns to the remaining loan after Aubrey without reopening ordinary actions", () => {
  const state = toRunnerTurn(
    createGameAfterSetup({
      seed: "aubrey-loan",
      corpDeck: aubreyCorpDeck,
      runnerDeck: {
        ...aubreyRunnerDeck,
        cards: [...aubreyRunnerDeck.cards, { id: 380, quantity: 1 }],
      },
    }),
  );
  const source = installRunnerResourceForTest(state, aubrey);
  const loan = installRunnerResourceForTest(state, 380);
  state.runner.credits = 12;
  const opening = apply(
    state,
    offer(state, "runner", (a) => a.payload?.runnerEndTurnActionsForgone === 4),
  );
  const pair = aubreyActivate({ state: opening, source });
  const first = driveAubreyRun(aubreyLaunch(pair));
  const after = driveAubreyRun(aubreyLaunch(first));
  expect(after.activeSide).toBe("runner");
  expect(getLegalActions(after, "runner").map((a) => a.source)).toEqual([
    loan,
    "game_rule",
  ]);
  const paid = apply(
    after,
    offer(after, "runner", (a) => a.source === loan),
  );
  expect(paid.runner.credits).toBe(0);
  const done = apply(
    paid,
    offer(
      paid,
      "runner",
      (a) => a.type === "end_turn" && a.source === "game_rule",
    ),
  );
  expect(done.activeSide).toBe("corp");
  expect(runnerActionDebtPending(done)).toBe(1);
  assertReplay(state, done);
});

it.each([
  [true, true, 1],
  [true, false, 2],
  [false, true, 2],
  [false, false, 2],
] as const)(
  "settles both real run outcomes %s/%s into %i actions of next-turn debt",
  (first, second, debt) => {
    const f = aubreyFixture({ credits: 2, clicks: 0, wall: !first || !second });
    let s = aubreyActivate(f);
    expect(s.runner.credits).toBe(0);
    expect(s.runner.clicks).toBe(0);
    expect(s.run).toBeUndefined();
    expect(runnerActionDebtPending(s)).toBe(0);
    expect(
      getLegalActions(s, "runner").every(
        (a) => a.payload?.runnerEndRunPairOrdinal === 1,
      ),
    ).toBe(true);
    let begun = aubreyLaunch(s, first ? "archives" : "rd");
    const firstId = getPlayerView(begun, "runner").publicEvents.at(-1)
      ?.publicPayload.runnerEndRunPairRunId;
    expect(firstId).toBeGreaterThan(0);
    s = driveAubreyRun(begun, first);
    expect(s.runnerTurnFlags?.runnerEndRunPair?.outcomes).toEqual([first]);
    expect(runnerActionDebtPending(s)).toBe(0);
    const legal = getLegalActions(s, "runner");
    expect(legal.length).toBeGreaterThan(0);
    expect(
      legal.every(
        (a) =>
          a.type === "start_run" && a.payload?.runnerEndRunPairOrdinal === 2,
      ),
    ).toBe(true);
    const before = hashState(s);
    const stale = applyAction(s, {
      side: "runner",
      matchId: s.matchId,
      actionId: legal[0]!.actionId,
      clientKnownStateVersion: s.stateVersion - 1,
    });
    expect(stale.ok).toBe(false);
    expect(hashState(s)).toBe(before);
    begun = aubreyLaunch(s, second ? "archives" : "rd");
    expect(
      getPlayerView(begun, "runner").publicEvents.at(-1)?.publicPayload
        .runnerEndRunPairRunId,
    ).not.toBe(firstId);
    s = driveAubreyRun(begun, second);
    expect(s.run).toBeUndefined();
    expect(s.runnerTurnFlags?.runnerEndRunPair).toBeUndefined();
    expect(s.activeSide).toBe("corp");
    expect(runnerActionDebtPending(s)).toBe(debt);
    expect(s.runner.credits).toBe(0);
    for (const side of ["runner", "corp"] as const) {
      const events = getPlayerView(s, side).publicEvents.filter(
        (e) => e.publicPayload.runnerEndRunPairSourceDefinitionId === aubrey,
      );
      expect(
        events.filter((e) => e.publicPayload.runnerEndRunPairStarted === true),
      ).toHaveLength(2);
      expect(
        events
          .filter((e) => e.publicPayload.runnerEndRunPairReceipt === "result")
          .map((e) => e.publicPayload.runnerEndRunPairRunSuccessful),
      ).toEqual([first, second]);
      expect(events.at(-1)?.publicPayload.runnerEndRunPairDebtAdded).toBe(debt);
    }
    const next = toNextAubreyTurn(s);
    expect(next.runner.clicks).toBe(4 - debt);
    expect(runnerActionDebtPending(next)).toBe(0);
    expect(next.cardInstances[f.source]!.counters?.bit).toBe(2);
    assertReplay(f.state, next);
  },
);

it("takes the one-click withdrawal separately and does not offer a paid pair one credit short", () => {
  const f = aubreyFixture({ credits: 1, clicks: 1 });
  expect(f.state.cardInstances[f.source]!.counters?.bit).toBe(1);
  expect(
    getLegalActions(f.state, "runner").some(
      (a) => a.payload?.runnerEndRunPairAction === "begin",
    ),
  ).toBe(false);
  const a = offer(
    f.state,
    "runner",
    (a) => a.source === f.source && a.type === "activated_card_ability",
  );
  expect(a.costs).toEqual([{ clicks: 1 }]);
  const s = apply(f.state, a);
  expect(s.runner.credits).toBe(2);
  expect(s.cardInstances[f.source]!.counters?.bit ?? 0).toBe(0);
  expect(s.runner.clicks).toBe(0);
  expect(
    getLegalActions(s, "runner").some(
      (a) => a.payload?.runnerEndRunPairAction === "begin",
    ),
  ).toBe(true);
  assertReplay(f.state, s);
});

it("re-quotes ordinary run tax, cannot start a second illegal run, and closes with two lost actions", () => {
  const f = aubreyFixture({ tax: true, credits: 3 });
  const a = aubreyActivate(f);
  expect(a.runner.credits).toBe(1);
  const b = aubreyLaunch(a);
  expect(b.runner.credits).toBe(0);
  const c = driveAubreyRun(b, true);
  expect(
    getLegalActions(c, "runner").map((a) => a.payload?.runnerEndRunPairAction),
  ).toEqual(["blocked"]);
  const d = apply(
    c,
    offer(c, "runner", (a) => a.payload?.runnerEndRunPairAction === "blocked"),
  );
  expect(d.activeSide).toBe("corp");
  expect(d.runnerTurnFlags?.runnerEndRunPair).toBeUndefined();
  expect(runnerActionDebtPending(d)).toBe(2);
  expect(
    getPlayerView(d, "corp").publicEvents.at(-1)?.publicPayload
      .runnerEndRunPairBlocked,
  ).toBe(true);
  assertReplay(f.state, d);
});

it("a winning steal in run 1 ends the match without producing another run or debt", () => {
  const f = aubreyFixture({ credits: 2 });
  const [alreadyScored, target] = Object.values(f.state.cardInstances)
    .filter((c) => c.definitionId === 432)
    .map((c) => c.instanceId);
  for (const id of [alreadyScored!, target!]) {
    f.state.corp.hq = f.state.corp.hq.filter((card) => card !== id);
    f.state.corp.rd = f.state.corp.rd.filter((card) => card !== id);
    f.state.cardInstances[id]!.faceup = true;
  }
  f.state.cardInstances[alreadyScored!]!.controller = "runner";
  f.state.cardInstances[alreadyScored!]!.zone = {
    side: "runner",
    zone: "scoreArea",
  };
  f.state.runner.scoreArea.push(alreadyScored!);
  f.state.cardInstances[target!]!.zone = { side: "corp", zone: "archives" };
  f.state.corp.archives.push(target!);
  const win = driveAubreyRun(aubreyLaunch(aubreyActivate(f)));
  expect(win.winner).toBe("runner");
  expect(getLegalActions(win, "runner")).toEqual([]);
  expect(win.runnerTurnFlags?.runnerEndRunPair).toBeUndefined();
  expect(runnerActionDebtPending(win)).toBe(0);
  assertReplay(f.state, win);
});

it("the actual end-turn Connection return still triggers Private Kelp Tank's departure reaction", () => {
  const f = aubreyFixture({
    credits: 5,
    clicks: 1,
    installed: false,
    interaction: true,
  });
  const kelp = installRunnerResourceForTest(f.state, 1055);
  const friend = moveRunnerCardCopyToGrip(f.state, 1073);
  removeFromAllZones(f.state, f.source);
  f.state.runner.stack.push(f.source);
  Object.assign(f.state.cardInstances[f.source]!, {
    zone: { side: "runner", zone: "stack" },
    faceup: false,
    rezzed: false,
  });
  const search = apply(
    f.state,
    offer(
      f.state,
      "runner",
      (a) => a.type === "play_event" && a.source === friend,
    ),
  );
  const installed = choose(search, `card_${f.source}`);
  expect(installed.runner.rig.resources).toContain(f.source);
  expect(installed.runner.rig.resources).toContain(kelp);
  const first = driveAubreyRun(
    aubreyLaunch(aubreyActivate({ ...f, state: installed })),
  );
  let done = driveAubreyRun(aubreyLaunch(first));
  expect(done.runner.grip).toContain(f.source);
  // A full Grip can suspend the observed resource departure during the
  // ordinary turn-end discard. Its reaction must survive that new choice.
  if (done.pendingChoice?.source === "discard_phase") {
    const discard = done.pendingChoice;
    const ids = discard.options
      .filter((o) => o.selectable !== false && o.value !== f.source)
      .slice(0, discard.minSelections)
      .map((o) => o.id);
    done = apply(
      done,
      offer(done, "runner", (a) => a.type === "resolve_choice"),
      { choiceId: discard.choiceId, selectedOptionIds: ids },
    );
  }
  expect(done.runner.heap).toContain(kelp);
  expect(done.runner.rig.resources).not.toContain(kelp);
  expect(runnerActionDebtPending(done)).toBe(1);
  assertReplay(f.state, done);
});
