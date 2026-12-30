import { toRunnerTurn, onrV1Game } from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import {
  addCorpCardToHqForTest,
  addInstalledRunnerProgramForTest,
  addRezzedCorpRootForTest,
} from "../../../packages/engine/src/test-fixtures/index-test-helpers";
import { moveCorpCardCopyToHq } from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import { expect, it } from "vitest";
import {
  applyAction,
  getLegalActions,
  getPlayerView,
} from "../../../packages/engine/src/index";
import {
  apply,
  assertReplay,
  breaks,
  choose,
  finishTrace,
  offer,
  spikeFixture,
} from "./fixture";

it("settles Selective Power Spike once when Voicemail redirects the run", () => {
  const f = spikeFixture(20, 1024);
  let boosted = f.encountered;
  for (let pumps = 0; pumps < 2 && !breaks(boosted, f.breaker).length; pumps++) {
    boosted = apply(boosted, offer(boosted, "runner", (a) =>
      a.type === "pump_breaker" && a.source === f.breaker,
    ));
  }
  const attempt = breaks(boosted, f.breaker)[0];
  expect(attempt).toBeDefined();
  const paid = apply(boosted, attempt!);
  const settled = finishTrace(choose(paid, f.source), 1, 0);
  expect(settled.run?.paidBreakerTracePrevention?.iceId).toBe(f.ice);
  const corp = apply(settled, offer(settled, "runner", (a) => a.type === "continue_run"));
  const redirect = choose(corp, "pay");
  expect(redirect.corp.archives).not.toContain(f.ice);
  const moved = choose(redirect, "redirect");
  expect(moved.run?.attackedServerId).not.toBe("hq");
  expect(moved.run?.paidBreakerTracePrevention).toBeUndefined();
  expect(moved.corp.archives.filter((id) => id === f.ice)).toHaveLength(1);
  expect(moved.corpActionDebt?.forgoActionsPending).toBe(1);
  expect(moved.randomCounter).toBe(redirect.randomCounter + 1);
  expect(moved.eventLog.at(-1)?.publicPayload).toMatchObject({
    randomFortRedirected: true,
    paidBreakerCountertraceTrashedIce: true,
    paidBreakerCountertraceCorpActionDebtAfter: 1,
  });
  assertReplay(f.initial, moved);
});

it("opens only after paying, prevents the chosen break and applies the exact retry surcharge", () => {
  const f = spikeFixture();
  expect(
    getLegalActions(f.onMain, "corp").some(
      (a) => a.type === "play_operation" && a.source === f.source,
    ),
  ).toBe(false);
  const first = breaks(f.encountered, f.breaker)[0]!;
  expect(first.costs[0]?.credits).toBe(2);
  const paid = apply(f.encountered, first);
  expect(paid.runner.credits).toBe(6);
  expect(paid.run?.brokenSubroutineIndexes).toEqual([]);
  expect(paid.pendingChoice?.side).toBe("corp");
  expect(JSON.stringify(getPlayerView(paid, "runner"))).not.toContain(f.source);
  const traced = choose(paid, f.source);
  expect(traced.corp.clicks).toEqual(paid.corp.clicks);
  expect(traced.corp.archives).toContain(f.source);
  expect(traced.trace?.traceLimit).toBe(0);
  const result = finishTrace(traced, 1, 0);
  expect(result.run?.paidBreakerTracePrevention).toBeDefined();
  expect(result.run?.brokenSubroutineIndexes).toEqual([]);
  const retry = breaks(result, f.breaker)[0]!;
  expect(retry.costs[0]?.credits).toBe(6);
  const broken = apply(result, retry);
  expect(broken.runner.credits).toBe(0);
  expect(broken.run?.brokenSubroutineIndexes).toEqual([0]);
  expect(broken.pendingChoice).toBeUndefined();
  expect(broken.corp.archives).not.toContain(f.ice);
  const exited = apply(
    broken,
    offer(broken, "runner", (a) => a.type === "continue_run"),
  );
  expect(exited.corp.archives).toContain(f.ice);
  expect(exited.corpActionDebt?.forgoActionsPending).toBe(1);
  assertReplay(f.initial, exited);
});

it("rejects a stale choice and does not offer a 6-credit retry for 5", () => {
  const f = spikeFixture(7);
  const paid = apply(f.encountered, breaks(f.encountered, f.breaker)[0]!);
  const stale = applyAction(paid, {
    matchId: paid.matchId,
    side: "corp",
    actionId: offer(paid, "corp", (a) => a.type === "resolve_choice").actionId,
    clientKnownStateVersion: paid.stateVersion,
    selectedChoices: {
      choiceId: paid.pendingChoice!.choiceId,
      selectedOptionIds: ["not-in-hand"],
    },
  });
  expect(stale.ok).toBe(false);
  expect(paid.corp.archives).not.toContain(f.source);
  const traced = choose(paid, f.source);
  const result = finishTrace(traced, 1, 0);
  expect(result.runner.credits).toBe(5);
  expect(breaks(result, f.breaker)).toHaveLength(0);
  const exited = apply(
    result,
    offer(result, "runner", (a) => a.type === "continue_run"),
  );
  expect(exited.corp.archives).toContain(f.ice);
  expect(exited.corpActionDebt?.forgoActionsPending).toBe(1);
  assertReplay(f.initial, exited);
});

it("resuming a declined reaction executes the original break without duplicate payment", () => {
  const f = spikeFixture();
  const paid = apply(f.encountered, breaks(f.encountered, f.breaker)[0]!);
  const declined = choose(paid, "decline");
  expect(declined.runner.credits).toEqual(6);
  expect(declined.run?.brokenSubroutineIndexes).toEqual([0]);
  expect(declined.corp.hq).toContain(f.source);
  expect(declined.corpActionDebt).toBeUndefined();
  expect(declined.run?.paidBreakerTracePrevention).toBeUndefined();
  assertReplay(f.initial, declined);
});

it("uses twice current strength and preserves the other paid subroutine after a multi-break", () => {
  // Tollkeeper: strength 1, two printed subroutines. One mark gives
  // current strength 2. Master Key's 2-credit multi-break pays once.
  const f = spikeFixture(15, 704, 665, 1);
  let encountered = f.encountered;
  const pump = getLegalActions(encountered, "runner").find(
    (a) => a.type === "pump_breaker" && a.source === f.breaker,
  )!;
  encountered = apply(encountered, pump);
  const first = breaks(encountered, f.breaker).find(
    (a) => a.subroutineIndexes?.length === 2,
  )!;
  expect(first.subroutineIndexes).toEqual([0, 1]);
  expect(first.costs[0]?.credits).toBe(2);
  const paid = apply(encountered, first);
  const active = choose(paid, f.source);
  expect(active.trace?.traceLimit).toBe(4);
  const settled = finishTrace(active, 0, 0);
  expect(settled.run?.brokenSubroutineIndexes).toEqual([1]);
  expect(settled.run?.paidBreakerTracePrevention?.preventedIndex).toBe(0);
  const retry = breaks(settled, f.breaker).find((a) =>
    a.subroutineIndexes?.includes(0),
  )!;
  expect(retry.costs[0]?.credits).toBe(6);
  assertReplay(f.initial, settled);
});

it("an unsuccessful trace keeps the paid break and does not create debt or trash", () => {
  const f = spikeFixture();
  const paid = apply(f.encountered, breaks(f.encountered, f.breaker)[0]!);
  const traced = choose(paid, f.source);
  const result = finishTrace(traced, 0, 0);
  expect(result.runner.credits).toBe(6);
  expect(result.run?.brokenSubroutineIndexes).toEqual([0]);
  expect(result.run?.paidBreakerTracePrevention).toBeUndefined();
  const passed = apply(
    result,
    offer(result, "runner", (a) => a.type === "continue_run"),
  );
  expect(passed.corp.archives).not.toContain(f.ice);
  expect(passed.corpActionDebt).toBeUndefined();
  assertReplay(f.initial, passed);
});

it("a second copy cannot play through the resolved run's reaction window", () => {
  const f = spikeFixture();
  const second = moveCorpCardCopyToHq(f.encountered, 1037);
  const paid = apply(f.encountered, breaks(f.encountered, f.breaker)[0]!);
  expect(paid.pendingChoice?.options.map((option) => option.id)).toContain(
    second,
  );
  const traced = choose(paid, f.source);
  const settled = finishTrace(traced, 1, 0);
  const retry = apply(settled, breaks(settled, f.breaker)[0]!);
  expect(retry.corp.hq).toContain(second);
  expect(retry.pendingChoice).toBeUndefined();
  expect(retry.run?.brokenSubroutineIndexes).toEqual([0]);
  assertReplay(f.encountered, retry);
});

it("trashes Dr. Dreff's temporary unrezzed ICE without fabricating a rez or a second archive entry", () => {
  let s = toRunnerTurn(onrV1Game("cm-c037-dreff"));
  s.runner.credits = 20;
  s.corp.credits = 20;
  addRezzedCorpRootForTest(s, 570, "r1", "countertrace-dreff");
  const ice = addCorpCardToHqForTest(s, 449, "countertrace-temp-wall");
  const op = addCorpCardToHqForTest(s, 1037, "countertrace-operation");
  const breaker = addInstalledRunnerProgramForTest(s, 1042, "countertrace-breaker");
  const initial = structuredClone(s);
  s = apply(s, offer(s, "runner", (a) => a.type === "start_run" && a.payload?.serverId === "r1"));
  const iceChoice = s.pendingChoice?.options.find((o) => o.value === ice);
  expect(iceChoice).toBeDefined();
  s = choose(s, iceChoice!.id);
  expect(s.cardInstances[ice]).toMatchObject({ rezzed: false, zone: { zone: "set_aside" } });
  s = apply(s, breaks(s, breaker)[0]!);
  s = finishTrace(choose(s, op), 1, 0);
  s = apply(s, breaks(s, breaker)[0]!);
  s = apply(s, offer(s, "runner", (a) => a.type === "continue_run"));
  expect(s.corp.archives.filter((id) => id === ice)).toHaveLength(1);
  expect(s.specialZones?.setAside).not.toContain(ice);
  expect(s.corpActionDebt?.forgoActionsPending).toBe(1);
  assertReplay(initial, s);
});
