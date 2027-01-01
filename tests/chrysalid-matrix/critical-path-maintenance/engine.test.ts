import { afterEach, expect, it, vi } from "vitest";
import {
  applyAction,
  getLegalActions,
  getPlayerView,
  hashState,
} from "../../../packages/engine/src/index";
import { maxHandSize } from "../../../packages/engine/src/ability-engine/effective-values";
import { payForRdMaintenanceSearch } from "../../../packages/engine/src/game/corp/scored-agenda/paid-rd-maintenance-search";
import {
  prepareEngineSelectionDraw,
  shuffleStateIds,
} from "../../../packages/engine/src/game/state/draw-random";
import { addCorpCardToHqForTest } from "../../../packages/engine/src/test-fixtures/index-test-helpers";
import { RandomPurposeCode } from "../../../packages/shared/src/index";
import { varyCardRule } from "../../../packages/engine/src/test-fixtures/card-rule-variant";
import {
  activateCritical,
  apply,
  assertReplay,
  chooseCriticalTarget,
  offer,
  runnerUseCritical,
  setupCritical,
} from "./fixture";

afterEach(() => vi.restoreAllMocks());

it("discards the printed number of random HQ cards and needs that many", () => {
  varyCardRule(1002, "scoredAgenda", { randomHqDiscardCount: 2 });
  const f = setupCritical(2, "two-discards");
  const afterPay = activateCritical(f.state, "click");
  expect(afterPay.corp.archives).toEqual(expect.arrayContaining(f.held));
  expect(afterPay.corp.hq).toEqual([]);
  expect(afterPay.eventLog.at(-1)?.publicPayload).toMatchObject({
    criticalPathDiscardedCount: 2,
  });
  f.state.corp.rd.push(f.state.corp.hq.pop()!);
  f.state.cardInstances[f.state.corp.rd.at(-1)!]!.zone = {
    side: "corp",
    zone: "rd",
  };
  expect(
    getLegalActions(f.state, "corp").some((a) => a.payload?.criticalPathMode),
  ).toBe(false);
});

it.each([
  { mode: "click", payment: 2, clicks: 3 },
  { mode: "credits", payment: 6, clicks: 0 },
] as const)(
  "pays the $mode alternative and all other costs, discards randomly in private, then actually shuffles",
  ({ mode, payment, clicks }) => {
    const f = setupCritical(payment, mode, clicks);
    const record = prepareEngineSelectionDraw(f.state, [
      RandomPurposeCode.PaidMaintenanceHqDiscard,
      1002,
      f.source,
      f.state.stateVersion,
    ]);
    const discarded = f.held[Math.floor(record.record.value * f.held.length)]!;
    const afterPay = activateCritical(f.state, mode);
    expect(afterPay.corp.credits).toBe(0);
    expect(afterPay.corp.clicks).toBe(clicks - (mode === "click" ? 1 : 0));
    expect(afterPay.corp.scoreArea).toContain(f.source);
    expect(afterPay.cardInstances[f.source]!.agendaPointsSpent).toBe(1);
    expect(afterPay.corp.permanentHandSizeLoss).toBe(1);
    expect(maxHandSize(afterPay, "corp")).toBe(4);
    expect(afterPay.corp.archives).toContain(discarded);
    expect(afterPay.cardInstances[discarded]).toMatchObject({
      faceup: false,
      zone: { side: "corp", zone: "archives" },
    });
    expect(afterPay.randomDrawRecords.at(-1)).toEqual(record.record);
    expect(afterPay.pendingChoice?.options).toHaveLength(
      f.state.corp.rd.length,
    );
    const runner = getPlayerView(afterPay, "runner");
    expect(runner.pendingChoice?.options ?? []).toHaveLength(0);
    expect(JSON.stringify(runner)).not.toContain(discarded);
    expect(JSON.stringify(runner)).not.toContain(f.target);
    const projected = structuredClone(afterPay);
    const expected = shuffleStateIds(
      projected,
      projected.corp.rd.filter((id) => id !== f.target),
      [
        RandomPurposeCode.PaidMaintenanceRdShuffle,
        1002,
        f.source,
        afterPay.stateVersion,
      ],
    );
    const final = chooseCriticalTarget(afterPay, f.target);
    expect(final.corp.rd).toEqual(expected);
    expect(final.corp.hq).toContain(f.target);
    expect(final.randomDrawRecords).toEqual(projected.randomDrawRecords);
    expect(JSON.stringify(getPlayerView(final, "runner"))).not.toContain(
      f.target,
    );
    assertReplay(f.state, final);
  },
);

it("uses the credit route, but not a click, at the existing Runner paid window", () => {
  const f = setupCritical(6, "runner-paid");
  const { started, opened } = runnerUseCritical(f.state);
  const variants = getLegalActions(started, "corp").filter(
    (a) => a.payload?.criticalPathMode,
  );
  expect(variants.map((a) => a.payload?.criticalPathMode)).toEqual(["credits"]);
  expect(opened.activeSide).toBe("runner");
  const final = chooseCriticalTarget(opened, f.target);
  expect(final.activeSide).toBe("runner");
  expect(final.timingPoint).toBe("runner_action.main");
  expect(final.corp.credits).toBe(0);
  assertReplay(started, final);
});

it("uses the credit route while approaching actual ICE, and returns to the same run window", () => {
  const setup = setupCritical(6, "run-paid");
  const ctx = runnerUseCritical(setup.state);
  const state = ctx.started;
  const ice = state.corp.rd.find(
    (id) => state.cardInstances[id]!.definitionId === 444,
  )!;
  // Keep the tutor target in R&D and install a different existing card on HQ.
  const other = state.corp.rd.find(
    (id) => id !== ice && state.cardInstances[id]!.definitionId === 456,
  )!;
  state.corp.rd.splice(state.corp.rd.indexOf(other), 1);
  state.corp.servers.find((s) => s.id === "hq")!.ice.push(other);
  state.cardInstances[other]!.zone = {
    side: "corp",
    zone: "serverIce",
    serverId: "hq",
  };
  const approaching = apply(
    state,
    offer(
      state,
      "runner",
      (a) => a.type === "start_run" && a.payload?.serverId === "hq",
    ),
  );
  expect(approaching.timingPoint).toBe("run.approach_ice");
  expect(
    getLegalActions(approaching, "corp")
      .filter((a) => a.payload?.criticalPathMode)
      .map((a) => a.payload?.criticalPathMode),
  ).toEqual(["credits"]);
  const done = chooseCriticalTarget(
    activateCritical(approaching, "credits"),
    setup.target,
  );
  expect(done.run?.runId).toBe(approaching.run?.runId);
  expect(done.timingPoint).toBe("run.approach_ice");
  expect(done.run?.approachedIceId).toBe(other);
  assertReplay(state, done);
});

it.each([
  "no-point",
  "zero-limit",
  "no-hq",
  "no-rd",
  "short-credit",
  "restricted",
] as const)("offers no unpayable route (%s)", (condition) => {
  const f = setupCritical(6, condition, 0);
  if (condition === "no-point")
    f.state.cardInstances[f.source]!.agendaPointsSpent = 1;
  if (condition === "zero-limit")
    f.state.corp.permanentHandSizeLoss = f.state.corp.maxHandSize;
  if (condition === "short-credit") f.state.corp.credits = 5;
  if (condition === "restricted")
    f.state.corpTemporaryInstallRezCredits = {
      sourceCardInstanceId: f.source,
      sourceDefinitionId: 1002,
      remaining: 1,
      usableFor: "corp_install_or_rez",
      returnUnusedAtTurnEnd: true,
    };
  if (condition === "no-hq")
    for (const id of f.state.corp.hq.splice(0)) {
      f.state.corp.rd.push(id);
      f.state.cardInstances[id]!.zone = { side: "corp", zone: "rd" };
    }
  if (condition === "no-rd")
    for (const id of f.state.corp.rd.splice(0)) {
      f.state.corp.archives.push(id);
      f.state.cardInstances[id]!.zone = { side: "corp", zone: "archives" };
    }
  expect(
    getLegalActions(f.state, "corp").some((a) => a.payload?.criticalPathMode),
  ).toBe(false);
});

it("zero is a legal result at hand limit one and the agenda-point payment uses bonus points first", () => {
  const f = setupCritical(8, "one-limit");
  f.state.corp.maxHandSize = 1;
  f.state.corpBonusAgendaPoints = 1;
  const opened = activateCritical(f.state, "click");
  expect(opened.corpBonusAgendaPoints).toBe(0);
  expect(opened.cardInstances[f.source]!.agendaPointsSpent).toBeUndefined();
  expect(maxHandSize(opened, "corp")).toBe(0);
  const after = chooseCriticalTarget(opened, f.target);
  expect(
    getLegalActions(after, "corp").some((a) => a.payload?.criticalPathMode),
  ).toBe(false);
  assertReplay(f.state, after);
});

it("rejects stale/underpaid activation and a forged private choice without partial mutation", () => {
  const f = setupCritical(6, "atomic");
  const legal = offer(
    f.state,
    "corp",
    (a) => a.payload?.criticalPathMode === "credits",
  );
  const before = hashState(f.state);
  expect(() =>
    payForRdMaintenanceSearch(f.state, { ...legal, costs: [{ credits: 5 }] }),
  ).toThrow("paid_rd_maintenance_costs_unbound");
  expect(hashState(f.state)).toBe(before);
  const next = activateCritical(f.state, "click");
  const snapshot = hashState(next);
  const resolve = offer(next, "corp", (a) => a.type === "resolve_choice");
  const forged = applyAction(next, {
    matchId: next.matchId,
    side: "corp",
    actionId: resolve.actionId,
    clientKnownStateVersion: next.stateVersion,
    selectedChoices: {
      choiceId: next.pendingChoice!.choiceId,
      selectedOptionIds: [`card_${f.held[0]}`],
    },
  });
  expect(forged.ok).toBe(false);
  expect(hashState(next)).toBe(snapshot);
});

it("scores through the usual agenda flow and then uses the new scored ability", () => {
  const f = setupCritical(6, "score-flow");
  f.state.corp.scoreArea.splice(0);
  f.state.corp.hq.push(f.source);
  f.state.cardInstances[f.source]!.zone = { side: "corp", zone: "hq" };
  f.state.cardInstances[f.source]!.faceup = false;
  f.state.cardInstances[f.source]!.rezzed = false;
  const state = apply(
    f.state,
    offer(
      f.state,
      "corp",
      (a) =>
        a.type === "install_card" &&
        a.source === f.source &&
        a.payload?.serverId === "new_remote",
    ),
  );
  const drafted = state.cardInstances[f.source]!;
  // Put the required counters on an already natively installed source.
  drafted.advancementCounters = 4;
  const scored = apply(
    state,
    offer(
      state,
      "corp",
      (a) => a.type === "score_agenda" && a.source === f.source,
    ),
  );
  expect(scored.corp.scoreArea).toContain(f.source);
  expect(activateCritical(scored, "click").pendingChoice?.source).toBe(
    "corp.paid_rd_maintenance_search",
  );
});
