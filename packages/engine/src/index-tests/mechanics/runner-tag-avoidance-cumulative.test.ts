import { expect, it } from "vitest";
import {
  getLegalActions,
  getPlayerView,
  applyAction,
  hashState,
  replayEvents,
} from "../../index";
import {
  AUTOMATIC_TAG_AVOIDANCE_CHOICE,
  type GameState,
} from "@netgrid/shared";
import {
  apply,
  applyChoice,
} from "../../test-fixtures/mechanic-smoke-fixtures";
import {
  cumulativeTagAvoidanceFixture,
  advanceCumulativeTagAvoidanceRun,
  openCumulativeTagVault,
} from "../../test-fixtures/cumulative-tag-avoidance-fixture";

const consumed = (s: GameState, initial: GameState) =>
  s.eventLog
    .slice(initial.eventLog.length)
    .flatMap((e) => e.publicPayload.resolvedEffects ?? [])
    .filter((e) => e.tagPrevention?.kind === "one_shot_consumed");
function proof(before: GameState, after: GameState) {
  const events = after.eventLog.slice(before.eventLog.length),
    replay = replayEvents(before, events);
  expect(replay).toMatchObject({
    ok: true,
    actualFinalStateHash: hashState(after),
  });
  expect(replay.state.randomCounter).toBe(after.randomCounter);
  for (const side of ["runner", "corp"] as const) {
    const view = getPlayerView(after, side).publicEvents.filter(
      (e) => e.stateVersionAfter > before.stateVersion,
    );
    expect(
      view
        .flatMap((e) => e.publicPayload.resolvedEffects ?? [])
        .filter((e) => e.tagPrevention?.kind === "one_shot_consumed"),
    ).toEqual(consumed(after, before));
  }
}
function assertGrants(
  state: GameState,
  initial: GameState,
  sources: string[],
  n: number,
) {
  expect(
    state.runnerTagAvoidance?.grants.map((g) => g.sourceCardInstanceId) ?? [],
  ).toEqual(sources.slice(n));
  const receipts = consumed(state, initial);
  expect(receipts).toHaveLength(n);
  const issued = state.eventLog
    .slice(initial.eventLog.length)
    .flatMap((e) => e.publicPayload.resolvedEffects ?? [])
    .filter((e) => e.tagPrevention?.kind === "one_shot_granted");
  expect(
    receipts.map((e) =>
      e.tagPrevention?.kind === "one_shot_consumed"
        ? e.tagPrevention.grantId
        : undefined,
    ),
  ).toEqual(
    issued
      .slice(0, n)
      .map((e) =>
        e.tagPrevention?.kind === "one_shot_granted"
          ? e.tagPrevention.grantId
          : undefined,
      ),
  );
  expect(
    receipts.map((e) =>
      e.tagPrevention?.kind === "one_shot_consumed"
        ? e.tagPrevention.remaining
        : undefined,
    ),
  ).toEqual(Array.from({ length: n }, (_, i) => sources.length - i - 1));
  expect(
    receipts.every(
      (e) =>
        e.amount === 1 &&
        e.side === "runner" &&
        e.tagPrevention?.kind === "one_shot_consumed" &&
        e.tagPrevention.shieldDefinitionId === 328,
    ),
  ).toBe(true);
  for (const e of receipts)
    for (const id of sources) expect(JSON.stringify(e)).not.toContain(id);
}
it.each([0, 1, 2, 3])(
  "native simultaneous two-tag Vault packet with %i played Retrofit grants",
  (grants) => {
    const f = cumulativeTagAvoidanceFixture({ grants });
    const opened = openCumulativeTagVault(
      advanceCumulativeTagAvoidanceRun(f.state),
    );
    const end = applyChoice(opened, "corp", "pay"),
      n = Math.min(grants, 2);
    expect(end.runner.tags).toBe(2 - n);
    assertGrants(end, f.initial, f.sources, n);
    expect(end.corp.credits).toBe(opened.corp.credits - 2);
    expect(end.randomCounter).toBe(opened.randomCounter);
    // This access owner does not bind a public tag-prevention cause; preserve absence rather than infer an ID.
    expect(
      consumed(end, f.initial).every((e) => e.sourceDefinitionId === undefined),
    ).toBe(true);
    proof(f.initial, end);
  },
);
it.each([0, 1, 2, 3])(
  "two distinct native Hunter traces with %i played Retrofit grants",
  (grants) => {
    const f = cumulativeTagAvoidanceFixture({ grants, hunters: true });
    const end = advanceCumulativeTagAvoidanceRun(f.state, true),
      n = Math.min(grants, 2);
    const traces = end.eventLog
      .slice(f.initial.eventLog.length)
      .filter(
        (e) =>
          e.publicPayload.traceSuccessful === true &&
          e.publicPayload.sourceDefinitionId === 461,
      );
    expect(traces).toHaveLength(2);
    expect(new Set(traces.map((e) => e.publicPayload.traceId)).size).toBe(2);
    expect(end.runner.tags).toBe(2 - n);
    assertGrants(end, f.initial, f.sources, n);
    proof(f.initial, end);
  },
);
it.each([0, 1, 2])(
  "native Sidecar payment %i with two played Retrofit grants",
  (paid) => {
    const f = cumulativeTagAvoidanceFixture({ grants: 2, shield: true });
    const opened = openCumulativeTagVault(
      advanceCumulativeTagAvoidanceRun(f.state),
    );
    const shield = applyChoice(opened, "corp", "pay");
    expect(shield.pendingChoice?.source).toBe(AUTOMATIC_TAG_AVOIDANCE_CHOICE);
    assertGrants(shield, f.initial, f.sources, 0);
    const end = applyChoice(shield, "corp", `buy_through_${paid}`);
    expect(end.runner.tags).toBe(0);
    assertGrants(end, f.initial, f.sources, paid);
    expect(end.corp.credits).toBe(shield.corp.credits - paid);
    expect(end.randomCounter).toBe(shield.randomCounter);
    expect(end.eventLog.at(-1)?.publicPayload).toMatchObject({
      tagShieldCreditsPaid: paid,
      tagShieldPassed: paid,
      tagShieldAvoided: 2 - paid,
    });
    proof(f.initial, end);
  },
);
it("one actual Retrofit before Fall Guy, both native choices", () => {
  const f = cumulativeTagAvoidanceFixture({ grants: 1, fallGuy: true });
  const opened = openCumulativeTagVault(
    advanceCumulativeTagAvoidanceRun(f.state),
  );
  const choice = applyChoice(opened, "corp", "pay");
  assertGrants(choice, f.initial, f.sources, 1);
  const option = choice.pendingChoice!.options.find((o) =>
    o.id.includes(f.fall!),
  )!;
  const yes = applyChoice(choice, "runner", option.id),
    no = applyChoice(choice, "runner", "pass");
  expect(yes.runner.tags).toBe(0);
  expect(yes.runner.heap).toContain(f.fall);
  expect(no.runner.tags).toBe(1);
  expect(no.runner.rig.resources).toContain(f.fall);
  for (const end of [yes, no]) {
    assertGrants(end, f.initial, f.sources, 1);
    proof(f.initial, end);
  }
});
it("a stale or unaffordable shield decision never consumes grants or payment", () => {
  const f = cumulativeTagAvoidanceFixture({
    grants: 2,
    shield: true,
    reserve: 4,
  });
  const opened = openCumulativeTagVault(
    advanceCumulativeTagAvoidanceRun(f.state),
  );
  const shield = applyChoice(opened, "corp", "pay");
  expect(shield.corp.credits).toBe(5);
  expect(shield.pendingChoice!.options.map((o) => o.id)).toEqual([
    "buy_through_0",
    "buy_through_1",
  ]);
  const action = getLegalActions(shield, "corp").find(
      (a) => a.type === "resolve_choice",
    )!,
    snapshot = structuredClone(shield);
  for (const [version, id] of [
    [shield.stateVersion, "buy_through_2"],
    [shield.stateVersion - 1, "buy_through_1"],
  ] as const) {
    const bad = applyAction(shield, {
      matchId: shield.matchId,
      side: "corp",
      actionId: action.actionId,
      clientKnownStateVersion: version,
      selectedChoices: {
        choiceId: shield.pendingChoice!.choiceId,
        selectedOptionIds: [id],
      },
    });
    expect(bad.ok).toBe(false);
    expect(shield).toEqual(snapshot);
    expect(hashState(bad.state)).toBe(hashState(snapshot));
  }
  const end = applyChoice(shield, "corp", "buy_through_1");
  expect(end.corp.credits).toBe(4);
  expect(end.corpTemporaryInstallRezCredits?.remaining).toBe(4);
  assertGrants(end, f.initial, f.sources, 1);
  proof(f.initial, end);
});
it("two avoided Hunter tags do not consume the first actual tag trigger; Vault actual packet triggers once", () => {
  const f = cumulativeTagAvoidanceFixture({
    grants: 2,
    hunters: true,
    mandate: true,
  });
  let state = advanceCumulativeTagAvoidanceRun(f.state, true);
  expect(state.runner.tags).toBe(0);
  expect(state.runnerTagReceiptTurnSerial).toBeUndefined();
  assertGrants(state, f.initial, f.sources, 2);
  for (
    let i = 0;
    i < 8 &&
    !getLegalActions(state, "runner").some((a) => a.type === "access_card");
    i++
  ) {
    const a = [
      ...getLegalActions(state, "corp"),
      ...getLegalActions(state, "runner"),
    ].find((a) => ["decline_rez", "continue_run"].includes(a.type))!;
    state = apply(state, a.side, (x) => x.actionId === a.actionId);
  }
  const opened = openCumulativeTagVault(state);
  const grip = opened.runner.grip.length;
  const end = applyChoice(opened, "corp", "pay");
  expect(end.runner.tags).toBe(2);
  expect(end.runnerTagReceiptTurnSerial).toBe(end.turnSerial);
  expect(end.runner.grip).toHaveLength(grip - 2);
  const damage = end.eventLog
    .slice(f.initial.eventLog.length)
    .flatMap((e) => e.publicPayload.resolvedEffects ?? [])
    .filter((e) => e.reason === "first_runner_tag_damage");
  expect(damage).toMatchObject([{ amount: 2, sourceDefinitionId: 724 }]);
  proof(f.initial, end);
});
