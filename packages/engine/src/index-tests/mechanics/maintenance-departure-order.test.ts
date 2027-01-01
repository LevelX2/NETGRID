import { expect, it } from "vitest";
import {
  applyAction,
  getLegalActions,
  getPlayerView,
  hashState,
  replayEvents,
} from "../../index";
import type { GameState } from "@netgrid/shared";
import {
  apply,
  applyChoice,
} from "../../test-fixtures/mechanic-smoke-fixtures";
import {
  addRunnerFixtureGripCard,
  installPreparedRunnerFixtureCard,
} from "../../test-fixtures/runner-fixture-setup";
import {
  maintenanceDeparturePosition,
  maintenanceDepartureFixture,
} from "../../test-fixtures/maintenance-departure-order";

function kelpReaction(state: GameState) {
  return (
    state.eventLog
      .at(-1)
      ?.publicPayload.resolvedEffects?.filter(
        (e) =>
          e.kind === "trash_card" &&
          e.reason === "another_runner_resource_left_play" &&
          e.cardDefinitionId === 1055,
      ) ?? []
  );
}
function assertReceipt(
  state: GameState,
  expected: boolean,
  sourceDefinition = 1257,
  sourceId?: string,
  targetId?: string,
) {
  expect(kelpReaction(state)).toHaveLength(expected ? 1 : 0);
  if (expected)
    expect(kelpReaction(state)[0]).toMatchObject({
      sourceDefinitionId: sourceDefinition,
      cardDefinitionId: 1055,
      kind: "trash_card",
      reason: "another_runner_resource_left_play",
    });
  if (expected && sourceId)
    expect(kelpReaction(state)[0]?.sourceCardInstanceId).toBe(
      `heap-${state.runner.heap.indexOf(sourceId) + 1}`,
    );
  if (expected && targetId)
    expect(kelpReaction(state)[0]?.targetCardInstanceId).toBe(
      `heap-${state.runner.heap.indexOf(targetId) + 1}`,
    );
  for (const side of ["corp", "runner"] as const) {
    const effects =
      getPlayerView(state, side)
        .publicEvents.at(-1)
        ?.publicPayload.resolvedEffects?.filter(
          (e) =>
            e.kind === "trash_card" &&
            e.reason === "another_runner_resource_left_play" &&
            e.cardDefinitionId === 1055,
        ) ?? [];
    expect(effects).toHaveLength(expected ? 1 : 0);
    if (expected)
      expect(effects[0]).toMatchObject({
        sourceDefinitionId: sourceDefinition,
        cardDefinitionId: 1055,
        reason: "another_runner_resource_left_play",
        kind: "trash_card",
      });
    if (expected && sourceId) {
      expect(effects[0]?.sourceCardInstanceId).toBeDefined();
      if (side === "runner")
        expect(effects[0]?.sourceCardInstanceId).toBe(sourceId);
      else
        expect(effects[0]?.sourceCardInstanceId).toBe(
          `heap-${state.runner.heap.indexOf(sourceId) + 1}`,
        );
    }
    if (expected && targetId) {
      expect(effects[0]?.targetCardInstanceId).toBeDefined();
      if (side === "runner")
        expect(effects[0]?.targetCardInstanceId).toBe(targetId);
      else
        expect(effects[0]?.targetCardInstanceId).toBe(
          `heap-${state.runner.heap.indexOf(targetId) + 1}`,
        );
    }
  }
}
function assertWearEvent(state: GameState, accepted: boolean) {
  const event = state.eventLog.at(-1)!.publicPayload;
  expect(event.normalMaintenanceWearSourceDefinitionId).toBe(1257);
  expect(event.normalMaintenanceWearAccepted).toBe(accepted);
  const wear =
    event.counterMutations?.filter(
      (m) => m.counterType === "strain" && m.operation === "add",
    ) ?? [];
  expect(wear).toHaveLength(accepted ? 1 : 0);
  if (accepted) {
    expect(event.normalMaintenanceWearTargetDefinitionId).toBe(461);
    expect(wear[0]).toMatchObject({
      amount: 2,
      scope: { kind: "installed_corp_card", serverId: "hq", area: "ice" },
    });
  } else expect(event.normalMaintenanceWearTargetDefinitionId).toBeUndefined();
}
function replay(initial: GameState, state: GameState) {
  const events = state.eventLog.slice(initial.eventLog.length);
  const r = replayEvents(initial, events);
  expect(r.ok).toBe(true);
  expect(r.actualFinalStateHash).toBe(hashState(state));
  expect(r.state.randomDrawRecords).toEqual(state.randomDrawRecords);
  const restored: GameState = JSON.parse(JSON.stringify(state));
  for (const side of ["corp", "runner"] as const) {
    const { publicEvents: a, ...av } = getPlayerView(r.state, side);
    const { publicEvents: b, ...bv } = getPlayerView(state, side);
    expect(av).toEqual(bv);
    expect(a.filter((e) => e.stateVersionAfter > initial.stateVersion)).toEqual(
      b.filter((e) => e.stateVersionAfter > initial.stateVersion),
    );
    expect(JSON.parse(JSON.stringify(getPlayerView(restored, side)))).toEqual(
      JSON.parse(JSON.stringify(getPlayerView(state, side))),
    );
  }
}
function assertWearChoice(
  state: GameState,
  id: string,
  ice: string,
  unrezzed: string,
) {
  expect(state.pendingChoice).toMatchObject({
    source: "maintenance.normal_completion_optional_ice_wear",
    sourceCardInstanceId: id,
    side: "runner",
    visibility: "public",
  });
  expect(new Set(state.pendingChoice!.options.map((o) => o.id))).toEqual(
    new Set([ice, "decline"]),
  );
  expect(state.pendingChoice!.options.some((o) => o.id === unrezzed)).toBe(
    false,
  );
  expect(
    getLegalActions(state, "runner").every((a) => a.type === "resolve_choice"),
  ).toBe(true);
}
function assertNoDamageOrExtraCost(
  initial: GameState,
  state: GameState,
  poolCredits: number,
) {
  expect(state.runner.credits).toBe(initial.runner.credits - poolCredits);
  expect(state.runner.clicks).toBe(initial.runner.clicks - 1);
  expect(state.runner.grip).toEqual(initial.runner.grip);
  expect(state.randomDrawRecords).toEqual(initial.randomDrawRecords);
  expect(state.pendingRunnerOwnDepartureDamage).toBeUndefined();
  expect(
    state.eventLog
      .at(-1)
      ?.publicPayload.resolvedEffects?.some(
        (e) => e.kind === "damage" || e.kind === "damage_pending",
      ),
  ).not.toBe(true);
}
it.each([
  { wearCount: 1, takeFirst: true, takeSecond: false },
  { wearCount: 1, takeFirst: false, takeSecond: false },
  { wearCount: 2, takeFirst: true, takeSecond: false },
  { wearCount: 2, takeFirst: false, takeSecond: true },
  { wearCount: 2, takeFirst: true, takeSecond: true },
  { wearCount: 2, takeFirst: false, takeSecond: false },
] as const)(
  "native maintenance and mandatory departure $wearCount/$takeFirst/$takeSecond",
  ({ wearCount, takeFirst, takeSecond }) => {
    const f = maintenanceDepartureFixture(wearCount, takeFirst, takeSecond);
    const {
      initial,
      repaired,
      afterFirst,
      final,
      kelp,
      ice,
      unrezzed,
      firstSource,
      secondSource,
    } = f;
    const repair = getLegalActions(initial, "runner").find(
      (a) => a.type === "repair_card" && a.source === f.targets[0],
    )!;
    expect(repair.costs).toEqual([{ clicks: 1, credits: 2 }]);
    expect(repaired.cardInstances[f.targets[0]!]!.maintenance).toBeUndefined();
    assertWearChoice(repaired, firstSource, ice, unrezzed);
    expect(firstSource).toBe([...f.wear].sort()[0]);
    expect(repaired.runner.rig.resources).toContain(kelp);
    expect(kelpReaction(repaired)).toHaveLength(0);
    expect(afterFirst.runner.heap.includes(firstSource)).toBe(takeFirst);
    expect(afterFirst.runner.heap.includes(kelp)).toBe(takeFirst);
    expect(afterFirst.runner.rig.resources.includes(kelp)).toBe(!takeFirst);
    expect(afterFirst.pendingRunnerDepartureReactions).toBeUndefined();
    expect(afterFirst.cardInstances[ice]!.counters?.strain ?? 0).toBe(
      takeFirst ? 2 : 0,
    );
    assertReceipt(afterFirst, takeFirst, 1257, firstSource, kelp);
    assertWearEvent(afterFirst, takeFirst);
    assertNoDamageOrExtraCost(initial, afterFirst, 2);
    replay(initial, afterFirst);
    if (wearCount === 2) {
      expect(secondSource).toBe([...f.wear].sort()[1]);
      assertWearChoice(afterFirst, secondSource!, ice, unrezzed);
      expect(afterFirst.runner.rig.resources).toContain(secondSource);
      const old = getLegalActions(repaired, "runner").find(
        (a) => a.type === "resolve_choice",
      )!;
      const before = structuredClone(afterFirst);
      // Stale exact native first offer and original choice, including forged fresh version.
      for (const version of [repaired.stateVersion, afterFirst.stateVersion]) {
        const result = applyAction(afterFirst, {
          matchId: afterFirst.matchId,
          side: "runner",
          actionId: old.actionId,
          clientKnownStateVersion: version,
          selectedChoices: {
            choiceId: repaired.pendingChoice!.choiceId,
            selectedOptionIds: [ice],
          },
        });
        expect(result.ok).toBe(false);
        expect(result.state).toEqual(before);
        expect(afterFirst).toEqual(before);
      }
      expect(final.runner.heap.includes(secondSource!)).toBe(takeSecond);
      assertReceipt(final, !takeFirst && takeSecond, 1257, secondSource, kelp);
      assertWearEvent(final, takeSecond);
    }
    expect(final.runner.heap.filter((x) => x === kelp)).toHaveLength(
      takeFirst || takeSecond ? 1 : 0,
    );
    expect(final.runner.rig.resources.includes(kelp)).toBe(
      !takeFirst && !takeSecond,
    );
    expect(final.cardInstances[ice]!.counters?.strain ?? 0).toBe(
      (Number(takeFirst) + Number(takeSecond)) * 2,
    );
    expect(final.cardInstances[unrezzed]!.counters?.strain ?? 0).toBe(0);
    expect(final.pendingChoice).toBeUndefined();
    expect(final.pendingRunnerDepartureReactions).toBeUndefined();
    expect(final.pendingNormalMaintenanceFollowup).toBeUndefined();
    assertNoDamageOrExtraCost(initial, final, 2);
    replay(initial, final);
  },
);

it("retains concealed Corp-turn-only resource protection without revealing or offering it in Runner maintenance", () => {
  const f = maintenanceDepartureFixture(2, true, true, true);
  expect(f.initial.cardInstances[f.hidden!]!.faceup).toBe(false);
  for (const stage of [f.repaired, f.afterFirst, f.final]) {
    expect(stage.runner.rig.resources).toContain(f.hidden);
    expect(stage.eventModificationWindow).toBeUndefined();
    const publicText = JSON.stringify(getPlayerView(stage, "corp"));
    expect(publicText).not.toContain(JSON.stringify(f.hidden));
    expect(publicText).not.toContain("Time to Collect");
    expect(publicText).not.toContain('"definitionId":211');
  }
  assertReceipt(f.afterFirst, true, 1257, f.firstSource, f.kelp);
  assertReceipt(f.final, false);
  // Controlled concealed twin: only the unrelated resource definition changes
  // in the prepared board. Every repair and wear decision is a native offer.
  const twin = structuredClone(f.initial);
  twin.cardInstances[f.hidden!]!.definitionId = 191;
  let t = apply(
    twin,
    "runner",
    (a) => a.type === "repair_card" && a.source === f.targets[0],
  );
  expect(getPlayerView(t, "corp")).toEqual(getPlayerView(f.repaired, "corp"));
  t = applyChoice(t, "runner", f.ice);
  expect(getPlayerView(t, "corp")).toEqual(getPlayerView(f.afterFirst, "corp"));
  t = applyChoice(t, "runner", f.ice);
  expect(getPlayerView(t, "corp")).toEqual(getPlayerView(f.final, "corp"));
  replay(twin, t);
  replay(f.initial, f.final);
});

it("does not present the optional Back Online run until both wear decisions and the mandatory trash finish", () => {
  const f = maintenanceDepartureFixture(2, true, false, false, true);
  expect(f.afterFirst.runner.heap).toContain(f.kelp);
  expect(f.afterFirst.runnerTurnFlags?.bonusRunPending).not.toBe(true);
  expect(
    getLegalActions(f.afterFirst, "runner").every(
      (a) => a.type === "resolve_choice",
    ),
  ).toBe(true);
  expect(f.final.runnerTurnFlags?.maintenanceBonusRunSource).toBe(694);
  expect(f.final.runnerTurnFlags?.bonusRunPending).toBe(true);
  const decline = apply(
    f.final,
    "runner",
    (a) => a.payload?.runnerAbility === "decline_optional_bonus_run",
  );
  expect(decline.runnerTurnFlags?.bonusRunPending).not.toBe(true);
  assertNoDamageOrExtraCost(f.initial, decline, 2);
  replay(f.initial, decline);
});

it.each([true, false])(
  "existing real hardware-trash prevention completes before wear choice (prevent=%s)",
  (prevent) => {
    const f = maintenanceDeparturePosition(2);
    let state = f.state;
    // This prepared interruption board has exactly one overloaded card;
    // unrelated multi-repair funding-quote recursion is not part of this test.
    delete state.cardInstances[f.targets[1]!]!.maintenance;
    const install = (definition: number, id: string) => {
      addRunnerFixtureGripCard(state, definition, id);
      state = installPreparedRunnerFixtureCard(state, id);
      return id;
    };
    const kit = install(715, "u58-just-in-case");
    const wutech = install(1259, "u58-wutech");
    const umbrella = install(398, "u58-umbrella");
    const initial = structuredClone(state);
    const repair = getLegalActions(initial, "runner").find(
      (a) =>
        a.type === "repair_card" &&
        a.source === f.targets[0] &&
        a.payload?.maintenancePaymentHostedCredits === 2,
    )!;
    expect(repair).toBeDefined();
    const interrupted = apply(
      initial,
      "runner",
      (a) => a.actionId === repair.actionId,
    );
    expect(interrupted.runner.heap).toContain(kit);
    expect(interrupted.runner.rig.hardware).toContain(wutech);
    expect(interrupted.runner.rig.resources).toContain(f.kelp);
    expect(interrupted.pendingNormalMaintenanceFollowup?.wearSources).toEqual(
      [...f.wear].sort(),
    );
    expect(interrupted.eventModificationWindow).toBeDefined();
    expect(interrupted.pendingChoice?.source).not.toBe(
      "maintenance.normal_completion_optional_ice_wear",
    );
    expect(interrupted.runner.credits).toBe(initial.runner.credits);
    expect(interrupted.runner.clicks).toBe(initial.runner.clicks - 1);
    expect(
      interrupted.cardInstances[f.targets[0]!]!.maintenance,
    ).toBeUndefined();
    const candidate = interrupted.eventModificationWindow!.candidates.find(
      (c) => c.sourceRef.kind === "card" && c.sourceRef.instanceId === umbrella,
    )!;
    expect(candidate?.preventedTrashTargetIds).toContain(wutech);
    state = applyChoice(
      interrupted,
      "runner",
      prevent ? candidate.candidateId : "pass",
    );
    if (
      prevent &&
      state.pendingChoice?.source !==
        "maintenance.normal_completion_optional_ice_wear"
    ) {
      const option = state.pendingChoice?.options.find(
        (o) => o.value === wutech || o.id === wutech,
      )!;
      expect(option).toBeDefined();
      state = applyChoice(state, "runner", option.id);
    }
    expect(state.eventModificationWindow).toBeUndefined();
    expect(state.pendingRunnerDepartureReactions).toBeUndefined();
    assertWearChoice(state, [...f.wear].sort()[0]!, f.ice, f.unrezzed);
    expect(state.runner.heap.includes(umbrella)).toBe(prevent);
    expect(state.runner.heap.includes(wutech)).toBe(!prevent);
    expect(state.runner.heap.includes(f.kelp)).toBe(prevent);
    assertReceipt(state, prevent, 398, umbrella, f.kelp);
    assertNoDamageOrExtraCost(initial, state, 0);
    replay(initial, state);
    state = applyChoice(state, "runner", f.ice);
    assertWearChoice(state, [...f.wear].sort()[1]!, f.ice, f.unrezzed);
    assertReceipt(state, !prevent, 1257, [...f.wear].sort()[0], f.kelp);
    expect(state.runner.heap).toContain(f.kelp);
    state = applyChoice(state, "runner", "decline");
    assertReceipt(state, false);
    expect(state.cardInstances[f.ice]!.counters?.strain).toBe(2);
    expect(state.runner.heap.filter((x) => x === f.kelp)).toHaveLength(1);
    expect(state.pendingNormalMaintenanceFollowup).toBeUndefined();
    assertNoDamageOrExtraCost(initial, state, 0);
    replay(initial, state);
  },
);
