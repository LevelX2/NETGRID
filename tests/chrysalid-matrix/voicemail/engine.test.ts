import {
  addRezzedCorpRootForTest,
  setCorpRunBudgetForTest,
  addCorpCardToHqForTest,
} from "../../../packages/engine/src/test-fixtures/index-test-helpers";
import {
  onrV1Game,
  toRunnerTurn,
} from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import { expect, it } from "vitest";
import {
  applyAction,
  getLegalActions,
  getPlayerView,
  hashState,
} from "../../../packages/engine/src/index";
import { RandomPurposeCode } from "../../../packages/shared/src/index";
import {
  apply,
  offer,
  enter,
  assertReplay,
  choose,
  proceed,
  voicemail,
} from "./fixture";

it("gains exactly one bad publicity when the Runner approaches and the Corp actually rezzes", () => {
  const f = voicemail({ rezzed: false, balance: 7 });
  const result = enter(f.s, f.ice);
  expect(result.corp.credits).toBe(0);
  expect(result.corp.badPublicity).toBe(f.s.corp.badPublicity + 1);
  expect(result.cardInstances[f.ice]?.rezzed).toBe(true);
  assertReplay(f.s, result);
});

it("spends the run credit on the first Voicemail payment before redirect", () => {
  const f = voicemail();
  const encountered = enter(f.s, f.ice);
  setCorpRunBudgetForTest(encountered, "run", 1);
  const corp = proceed(encountered);
  const paid = choose(corp, "pay");
  expect(paid.corp.credits).toBe(0);
  expect(paid.run?.corpRunTemporaryCredits?.remaining).toBe(0);
  const moved = choose(paid, "redirect");
  expect(moved.run?.corpRunTemporaryCredits?.remaining).toBe(0);
  assertReplay(encountered, moved);
});

it("charges exactly once to offer Jack-out or a seeded other-fort approach; does not reveal the outer ICE", () => {
  const f = voicemail({ otherIce: true });
  const encounter = enter(f.s, f.ice);
  const corp = proceed(encounter);
  expect(corp.pendingChoice?.options.map((o) => o.id).sort()).toEqual([
    "decline",
    "pay",
  ]);
  expect(corp.corp.credits).toBe(1);
  const runner = choose(corp, "pay");
  expect(runner.corp.credits).toBe(0);
  expect(runner.pendingChoice?.options.map((o) => o.id).sort()).toEqual([
    "jack_out",
    "redirect",
  ]);
  expect(runner.randomCounter).toBe(encounter.randomCounter);
  const choice = runner.pendingChoice!;
  const action = getLegalActions(runner, "runner")[0]!;
  const hashBefore = hashState(runner);
  const rejected = applyAction(runner, {
    matchId: runner.matchId,
    side: "runner",
    actionId: action.actionId,
    clientKnownStateVersion: runner.stateVersion,
    selectedChoices: {
      choiceId: choice.choiceId,
      selectedOptionIds: ["server_rd"],
    },
  });
  expect(rejected.ok).toBe(false);
  expect(hashState(runner)).toBe(hashBefore);
  const moved = choose(runner, "redirect");
  expect(moved.randomCounter).toBe(encounter.randomCounter + 1);
  const draw = moved.randomDrawRecords.at(-1)!;
  expect(draw.purpose[0]).toBe(RandomPurposeCode.PrintedRandomOtherFort);
  const expected = draw.value < 0.5 ? "archives" : "rd";
  const dest = moved.corp.servers.find((s) => s.id === expected)!;
  expect(moved.run?.runId).toBe(encounter.run?.runId);
  expect(moved.run?.attackedServerId).toBe(expected);
  expect(moved.run?.approachedIceId).toBe(dest.ice.at(-1));
  expect(moved.run?.phase).toBe("approach_ice");
  expect(moved.run?.encounteredIceId).toBeUndefined();
  expect(
    getPlayerView(moved, "runner")
      .servers.find((s) => s.id === expected)
      ?.ice.at(-1)?.known,
  ).toBe(false);
  expect(moved.corp.credits).toBe(0);
  assertReplay(f.s, moved);
});

it("jack-out consumes no random draw; accepting an empty fort moves before its access", () => {
  const f = voicemail();
  const corp = proceed(enter(f.s, f.ice));
  const choice = choose(corp, "pay");
  const quit = choose(choice, "jack_out");
  expect(quit.run).toBeUndefined();
  expect(quit.randomCounter).toBe(corp.randomCounter);
  expect(quit.corp.credits).toBe(0);
  assertReplay(f.s, quit);
  const redirected = choose(choice, "redirect");
  expect(redirected.timingPoint).toBe("run.jack_out_window");
  expect(redirected.run?.phase).toBe("movement");
  expect(redirected.run?.position.kind).toBe("server");
  expect(redirected.run?.accessedCardId).toBeUndefined();
  assertReplay(f.s, redirected);
});

it("supports declining the first, independently paying the second, and cannot pay one credit short", () => {
  const f = voicemail();
  const first = proceed(enter(f.s, f.ice));
  const second = choose(first, "decline");
  expect(second.run?.resolvedSubroutineIndexes).toEqual([0, 1]);
  expect(second.corp.credits).toBe(1);
  expect(second.pendingChoice?.source).toBe("printed_subroutine.corp_paid_run");
  const paid = choose(second, "pay");
  expect(paid.run).toBeUndefined();
  expect(paid.corp.credits).toBe(0);
  assertReplay(f.s, paid);
  const noMoney = voicemail({ balance: 0 });
  const zeroEncounter = enter(noMoney.s, noMoney.ice);
  let zeroResult = proceed(zeroEncounter);
  for (let i = 0; i < 3 && zeroResult.run; i++) {
    expect(zeroResult.pendingChoice).toBeUndefined();
    zeroResult = proceed(zeroResult);
  }
  expect(zeroResult.run).toBeUndefined();
  expect(zeroResult.corp.credits).toBe(0);
  expect(zeroResult.randomCounter).toBe(zeroEncounter.randomCounter);
  assertReplay(noMoney.s, zeroResult);
});

it("Dr. Dreff's temporary Voicemail is not rezzed, trashes on redirect, and does not complete the original run", () => {
  const started = toRunnerTurn(onrV1Game("cm-c024-dreff"));
  started.corp.credits = 20;
  addRezzedCorpRootForTest(started, 570, "r1", "dreff");
  const source = addCorpCardToHqForTest(started, 1024, "voicemail");
  const run = apply(
    started,
    offer(
      started,
      "runner",
      (a) => a.type === "start_run" && a.payload?.serverId === "r1",
    ),
  );
  const selected = run.pendingChoice!.options.find((o) => o.value === source)!;
  const encounter = choose(run, selected.id);
  expect(encounter.run?.encounteredIceId).toBe(source);
  expect(encounter.cardInstances[source]!.rezzed).toBe(false);
  expect(encounter.corp.badPublicity).toBe(started.corp.badPublicity);
  const moved = choose(choose(proceed(encounter), "pay"), "redirect");
  expect(moved.corp.archives).toContain(source);
  expect(moved.specialZones?.setAside).not.toContain(source);
  expect(moved.run?.attackedServerId).not.toBe("r1");
  expect(moved.run?.delayedSuccessfulRun).toBeUndefined();
  expect(moved.run?.successful).toBe(false);
  assertReplay(started, moved);
});

it("honors the already incurred Jack-out surcharge; an unaffordable exit cannot be manufactured", () => {
  const exact = voicemail();
  const paidStart = enter(exact.s, exact.ice);
  const before = structuredClone(paidStart);
  before.run!.jackOutAdditionalCostForRun = 3;
  before.runner.credits = 3;
  const choosePath = choose(proceed(before), "pay");
  expect(
    choosePath.pendingChoice?.options.find((o) => o.id === "jack_out")?.metadata
      ?.creditCost,
  ).toBe(3);
  const exited = choose(choosePath, "jack_out");
  expect(exited.runner.credits).toBe(0);
  expect(exited.run).toBeUndefined();
  assertReplay(before, exited);

  const short = structuredClone(before);
  short.runner.credits = 2;
  const onlyRedirect = choose(proceed(short), "pay");
  expect(onlyRedirect.pendingChoice?.options.map((o) => o.id)).toEqual([
    "redirect",
  ]);
});
