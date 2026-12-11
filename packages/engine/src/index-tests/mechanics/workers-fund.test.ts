import { expect, it } from "vitest";
import {
  applyAction,
  getLegalActions,
  getPlayerView,
  hashState,
  replayEvents,
  validateGameState,
} from "../../index";
import {
  workersFundFixture,
  withdrawals,
  withdraw,
  applyFundAction,
} from "../../test-fixtures/workers-fund-fixture";
import { spendCardCounter } from "../../game/state/turn-flags-counters";
import { removeFromAllZones } from "../../game/state/zone-mutation";
import type { GameState } from "@netgrid/shared";
import {
  apply,
  toRunnerTurnFromCorpMain,
} from "../../test-fixtures/mechanic-smoke-fixtures";

function replay(before: GameState, after: GameState) {
  expect(validateGameState(after)).toMatchObject({ ok: true });
  const result = replayEvents(
    before,
    after.eventLog.filter((e) => e.stateVersionAfter > before.stateVersion),
  );
  expect(result.ok).toBe(true);
  expect(result.actualFinalStateHash).toBe(hashState(after));
}
it("installs a visible nine-credit reserve and pays net eight over four actions", () => {
  const f = workersFundFixture();
  expect(f.state.runner.credits).toBe(4);
  expect(f.state.cardInstances[f.source]!.counters?.bit).toBe(9);
  let s = f.state;
  for (let n = 0; n < 3; n++) s = withdraw(s, f.source, 3);
  expect(s.runner.credits).toBe(13);
  expect(s.runner.clicks).toBe(0);
  expect(s.runner.heap).toContain(f.source);
  expect(s.cardInstances[f.source]!.counters?.bit ?? 0).toBe(0);
  for (const side of ["runner", "corp"] as const) {
    const effects = getPlayerView(s, side).publicEvents.flatMap(
      (e) => e.publicPayload.resolvedEffects ?? [],
    );
    expect(
      effects
        .filter((e) => e.kind === "take_hosted_credits")
        .map((e) => e.amount),
    ).toEqual([3, 3, 3]);
    expect(
      effects.filter((e) => e.kind === "trash_source_when_empty"),
    ).toHaveLength(1);
  }
  replay(f.before, s);
});
it.each([0, 1, 2, 3])(
  "offers and executes exactly %i with one action and no refill",
  (amount) => {
    const f = workersFundFixture();
    expect(
      withdrawals(f.state, f.source).map(
        (a) => a.payload?.hostedCreditTakeAmount,
      ),
    ).toEqual([0, 1, 2, 3]);
    const s = withdraw(f.state, f.source, amount);
    expect(s.runner.clicks).toBe(2);
    expect(s.runner.credits).toBe(4 + amount);
    expect(s.cardInstances[f.source]!.counters?.bit).toBe(9 - amount);
    expect(s.runner.rig.resources).toContain(f.source);
    replay(f.before, s);
  },
);
it.each([1, 2])(
  "bounds a remaining reserve of %i and trashes after the last payment",
  (remaining) => {
    const f = workersFundFixture();
    spendCardCounter(f.state, f.source, "bit", 9 - remaining);
    expect(
      withdrawals(f.state, f.source).map(
        (a) => a.payload?.hostedCreditTakeAmount,
      ),
    ).toEqual(Array.from({ length: remaining + 1 }, (_, n) => n));
    const before = structuredClone(f.state);
    const s = withdraw(f.state, f.source, remaining);
    expect(s.runner.credits).toBe(4 + remaining);
    expect(s.runner.heap).toContain(f.source);
    replay(before, s);
  },
);
it("keeps copies independent, uses the common empty checkpoint and pays no premature-trash refund", () => {
  const f = workersFundFixture();
  const other = Object.values(f.state.cardInstances).find(
    (c) => c.definitionId === 1222 && c.instanceId !== f.source,
  )!.instanceId;
  removeFromAllZones(f.state, other);
  f.state.runner.grip.push(other);
  f.state.cardInstances[other]!.zone = { side: "runner", zone: "grip" };
  let s = applyFundAction(
    f.state,
    getLegalActions(f.state, "runner").find(
      (a) => a.type === "install_card" && a.source === other,
    )!,
  );
  s = withdraw(s, f.source, 2);
  expect(s.cardInstances[other]!.counters?.bit).toBe(9);
  spendCardCounter(s, f.source, "bit", 7);
  const pool = s.runner.credits;
  const credit = getLegalActions(s, "runner").find(
    (a) => a.type === "gain_credit",
  )!;
  s = applyFundAction(s, credit);
  expect(s.runner.heap).toContain(f.source);
  expect(s.runner.credits).toBe(pool + 1);
  expect(s.cardInstances[other]!.counters?.bit).toBe(9);
  removeFromAllZones(s, other);
  s.runner.heap.push(other);
  s.cardInstances[other]!.zone = { side: "runner", zone: "heap" };
  expect(s.cardInstances[other]!.counters?.bit ?? 0).toBe(0);
  expect(s.runner.credits).toBe(pool + 1);
});
it("rejects stale/foreign variants without changing state and offers no unaffordable installation", () => {
  const f = workersFundFixture();
  const old = withdrawals(f.state, f.source)[3]!;
  const s = withdraw(f.state, f.source, 1);
  const hash = hashState(s);
  for (const side of ["runner", "corp"] as const) {
    expect(
      applyAction(s, {
        matchId: s.matchId,
        side,
        actionId: old.actionId,
        clientKnownStateVersion: f.state.stateVersion,
      }).ok,
    ).toBe(false);
    expect(hashState(s)).toBe(hash);
  }
  expect(
    withdrawals({ ...s, runner: { ...s.runner, clicks: 0 } }, f.source),
  ).toEqual([]);
  const broke = workersFundFixture(false, 0);
  expect(
    getLegalActions(broke.state, "runner").some(
      (a) => a.type === "install_card" && a.source === broke.source,
    ),
  ).toBe(false);
  expect(broke.state.cardInstances[broke.source]!.counters?.bit ?? 0).toBe(0);
  const loaded = workersFundFixture(true, 1);
  const other = Object.values(loaded.state.cardInstances).find(
    (c) => c.definitionId === 1222 && c.instanceId !== loaded.source,
  )!.instanceId;
  removeFromAllZones(loaded.state, other);
  loaded.state.runner.grip.push(other);
  loaded.state.cardInstances[other]!.zone = { side: "runner", zone: "grip" };
  expect(loaded.state.runner.credits).toBe(0);
  expect(loaded.state.cardInstances[loaded.source]!.counters?.bit).toBe(9);
  expect(
    getLegalActions(loaded.state, "runner").some(
      (a) => a.type === "install_card" && a.source === other,
    ),
  ).toBe(false);
});

it("loses the reserve to native tagged-resource trash and reloads only on a fresh installation", () => {
  const f = workersFundFixture();
  let s = withdraw(f.state, f.source, 1);
  s.runner.tags = 1;
  s.runner.clicks = 0;
  s = apply(s, "runner", (a) => a.type === "end_turn");
  s = apply(s, "corp", (a) => a.type === "mandatory_draw");
  const before = structuredClone(s),
    credits = s.runner.credits;
  s = apply(
    s,
    "corp",
    (a) => a.type === "trash_resource" && a.payload?.cardId === f.source,
  );
  expect(s.runner.heap).toContain(f.source);
  expect(s.runner.credits).toBe(credits);
  expect(s.cardInstances[f.source]!.counters?.bit ?? 0).toBe(0);
  replay(before, s);
  s = toRunnerTurnFromCorpMain(s);
  // Controlled recovery fixture; the second installation itself is native.
  removeFromAllZones(s, f.source);
  s.runner.grip.push(f.source);
  s.cardInstances[f.source]!.zone = { side: "runner", zone: "grip" };
  const recovered = structuredClone(s);
  s = apply(
    s,
    "runner",
    (a) => a.type === "install_card" && a.source === f.source,
  );
  expect(s.cardInstances[f.source]!.counters?.bit).toBe(9);
  expect(s.runner.credits).toBe(credits - 1);
  replay(recovered, s);
});
