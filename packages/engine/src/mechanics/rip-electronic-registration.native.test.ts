import { runnerTagAvoidanceRemaining } from "../test-fixtures/runner-tag-avoidance-fixture";
import { expect, it } from "vitest";
import {
  applyAction,
  getLegalActions,
  getPlayerView,
  hashState,
  replayEvents,
} from "../index";
import { apply, applyChoices } from "../test-fixtures/mechanic-smoke-fixtures";
import {
  autopingId,
  completeRegistrationRequiredRun,
  icepickId,
  ninjaId,
  registrationFixture,
} from "../../../../tests/cards/electronic-registration/fixture";

it.each([false, true])(
  "returns and reinstalls the same physical program at zero credits; hardware present: %s",
  (hardware) => {
    const f = registrationFixture({
      hardware,
      programs: [ninjaId, ninjaId],
      seed: `register-credits-${hardware}`,
    });
    f.before.runner.credits = 0;
    const before = f.before;
    before.cardInstances[f.installed[0]!.instanceId]!.counters = { rip: 1 };
    before.cardInstances[f.installed[1]!.instanceId]!.counters = { rip: 1 };
    const offers = getLegalActions(before, "runner").filter(
      (a) => a.type === "play_event" && a.source === f.source,
    );
    expect(offers).toHaveLength(2);
    expect(new Set(offers.map((a) => a.actionId)).size).toBe(2);
    for (const a of offers) {
      expect(a.payload?.targetCardId).toEqual(a.payload?.secondTargetCardId);
      expect(a.payload?.targetCardId).not.toBe(f.second);
      expect(a.costs.reduce((total, c) => total + (c.credits ?? 0), 0)).toBe(0);
    }
    const offer = offers.find(
      (a) => a.payload?.targetCardId === f.installed[0]!.instanceId,
    )!;
    const stale = applyAction(before, {
      matchId: before.matchId,
      side: "runner",
      actionId: offer.actionId,
      clientKnownStateVersion: before.stateVersion - 1,
      idempotencyKey: "registration-stale",
    });
    expect(stale.ok).toBe(false);
    const after = apply(before, "runner", (a) => a.actionId === offer.actionId);
    expect(after.runner.clicks).toBe(before.runner.clicks - 1);
    expect(after.runner.credits).toBe(0);
    expect(after.runner.tags).toBe(1);
    expect(after.runner.rig.programs.slice().sort()).toEqual(
      before.runner.rig.programs.slice().sort(),
    );
    expect(
      after.cardInstances[f.installed[0]!.instanceId]?.counters?.rip,
    ).toBeUndefined();
    expect(after.cardInstances[f.installed[1]!.instanceId]?.counters?.rip).toBe(
      1,
    );
    expect(after.runner.grip).toContain(f.second);
    expect(after.runner.heap).toContain(f.source);
    expect(after.pendingRunnerProgramSwap).toBeUndefined();
    expect(after.pendingChoice).toBeUndefined();
    for (const c of f.hardwareCards) {
      expect(after.runner.heap).toContain(c.instanceId);
      expect(after.runner.rig.hardware).not.toContain(c.instanceId);
    }
    for (const side of ["runner", "corp"] as const) {
      const event = getPlayerView(after, side).publicEvents.at(-1)!;
      expect(event.publicPayload).toMatchObject({
        returnedProgramDefinitionId: ninjaId,
        installedProgramDefinitionId: ninjaId,
        programSwapInstallCredits: 0,
        tagsAdded: 1,
      });
      expect(JSON.stringify(event)).not.toContain(f.second);
    }
    expect(
      replayEvents(before, after.eventLog.slice(before.eventLog.length))
        .actualFinalStateHash,
    ).toBe(hashState(after));
  },
);

it.each([false, true])(
  "normal install income applies, then a normal Corp tag (avoidance %s)",
  (avoidance) => {
    const f = registrationFixture({
      avoidance,
      seed: `register-income-${avoidance}`,
    });
    const after = apply(
      f.before,
      "runner",
      (a) => a.type === "play_event" && a.source === f.source,
    );
    expect(after.runner.credits - f.before.runner.credits).toBe(1);
    expect(after.runner.tags).toBe(avoidance ? 0 : 1);
    if (avoidance) expect(runnerTagAvoidanceRemaining(after)).toBe(0);
    expect(after.cardInstances[f.installed[0]!.instanceId]?.definitionId).toBe(
      icepickId,
    );
    expect(
      replayEvents(f.initial, after.eventLog.slice(f.initial.eventLog.length))
        .actualFinalStateHash,
    ).toBe(hashState(after));
  },
);

it("offers no target for a same-name program that is only in grip", () => {
  const f = registrationFixture({ programs: [] });
  expect(
    getLegalActions(f.before, "runner").some((a) => a.source === f.source),
  ).toBe(false);
});

it("loses WuTech's MU before the required make-room choice and tags only after the same target is installed", () => {
  const f = registrationFixture({
    hardware: true,
    programs: Array<number>(5).fill(ninjaId),
    seed: "registration-mu",
  });
  f.before.runner.credits = 0;
  const chosen = f.installed[0]!.instanceId;
  const sacrifice = f.installed[1]!.instanceId;
  const returned = apply(
    f.before,
    "runner",
    (a) => a.source === f.source && a.payload?.targetCardId === chosen,
  );
  expect(returned.runner.grip).toContain(chosen);
  expect(returned.runner.rig.hardware).toEqual([]);
  expect(returned.runner.tags).toBe(0);
  expect(returned.pendingRunnerProgramSwap?.programCardId).toBe(chosen);
  expect(returned.pendingChoice?.source).toMatch(
    /^runner_program_trash_before_install/,
  );
  expect(getPlayerView(returned, "corp").pendingChoice).toBeUndefined();
  const option = returned.pendingChoice!.options.find(
    (o) => o.value === sacrifice,
  )!;
  const completed = applyChoices(returned, "runner", [option.id]);
  expect(completed.runner.rig.programs).toContain(chosen);
  expect(completed.runner.heap).toContain(sacrifice);
  expect(completed.runner).toMatchObject({
    credits: 0,
    tags: 1,
    clicks: 0,
    memoryUsed: 4,
  });
  expect(completed.pendingRunnerProgramSwap).toBeUndefined();
  expect(
    replayEvents(f.before, completed.eventLog.slice(f.before.eventLog.length))
      .actualFinalStateHash,
  ).toBe(hashState(completed));
});

it("reruns the mandatory AutoPing install trigger with no credits and no extra click", () => {
  const f = registrationFixture({
    programs: [autopingId],
    seed: "registration-autoping",
  });
  f.before.runner.credits = 0;
  const target = f.installed[0]!.instanceId;
  const installed = apply(f.before, "runner", (a) => a.source === f.source);
  expect(installed.runner).toMatchObject({ credits: 0, tags: 1, clicks: 0 });
  const nextOffers = getLegalActions(installed, "runner");
  expect(nextOffers.length).toBeGreaterThan(0);
  expect(
    nextOffers.every(
      (a) => a.payload?.requiredInstallRun === "start" && a.source === target,
    ),
  ).toBe(true);
  const after = completeRegistrationRequiredRun(installed, target);
  expect(after.runner).toMatchObject({ credits: 0, tags: 1, clicks: 0 });
  expect(after.runner.rig.programs).toContain(target);
  expect(
    replayEvents(f.before, after.eventLog.slice(f.before.eventLog.length))
      .actualFinalStateHash,
  ).toBe(hashState(after));
});
