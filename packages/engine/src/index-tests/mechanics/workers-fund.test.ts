import { expect, it } from "vitest";
import { cardSpec as program } from "../../../../cards/src/specs/chrysalid-matrix/cm_r009_one-hand-clapping.card-spec";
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
  amounts,
  installationCost,
  payments,
  reserve,
  withdrawals,
  withdraw,
  applyFundAction,
} from "../../test-fixtures/workers-fund-fixture";
import { spendCardCounter } from "../../game/state/turn-flags-counters";
import { removeFromAllZones } from "../../game/state/zone-mutation";
import type { GameState } from "@netgrid/shared";
import {
  apply,
  moveRunnerCardCopyToGrip,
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
it("pays out the printed reserve and trashes the empty source", () => {
  const f = workersFundFixture();
  const installed = f.before.runner.credits - installationCost;
  expect(f.state.runner.credits).toBe(installed);
  expect(f.state.cardInstances[f.source]!.counters?.bit).toBe(reserve);
  let s = f.state;
  let remaining = reserve;
  for (const amount of payments) {
    const pool = s.runner.credits;
    const clicks = s.runner.clicks;
    s = withdraw(s, f.source, amount);
    remaining -= amount;
    expect(s.runner.credits).toBe(pool + amount);
    expect(s.runner.clicks).toBe(clicks - 1);
    expect(s.cardInstances[f.source]!.counters?.bit ?? 0).toBe(remaining);
  }
  expect(s.runner.credits).toBe(installed + reserve);
  expect(s.runner.clicks).toBe(f.before.runner.clicks - 1 - payments.length);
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
    ).toEqual(payments);
    expect(
      effects.filter((e) => e.kind === "trash_source_when_empty"),
    ).toHaveLength(1);
  }
  replay(f.before, s);
});
it.each(amounts)(
  "offers and executes exactly %i with one action and no refill",
  (amount) => {
    const f = workersFundFixture();
    expect(
      withdrawals(f.state, f.source).map(
        (a) => a.payload?.hostedCreditTakeAmount,
      ),
    ).toEqual(amounts);
    const s = withdraw(f.state, f.source, amount);
    expect(s.runner.clicks).toBe(2);
    expect(s.runner.credits).toBe(
      f.before.runner.credits - installationCost + amount,
    );
    expect(s.cardInstances[f.source]!.counters?.bit).toBe(reserve - amount);
    expect(s.runner.rig.resources).toContain(f.source);
    replay(f.before, s);
  },
);
it.each([1, 2])(
  "bounds a remaining reserve of %i and trashes after the last payment",
  (remaining) => {
    const f = workersFundFixture();
    spendCardCounter(f.state, f.source, "bit", reserve - remaining);
    expect(
      withdrawals(f.state, f.source).map(
        (a) => a.payload?.hostedCreditTakeAmount,
      ),
    ).toEqual(Array.from({ length: remaining + 1 }, (_, n) => n));
    const before = structuredClone(f.state);
    const s = withdraw(f.state, f.source, remaining);
    expect(s.runner.credits).toBe(f.state.runner.credits + remaining);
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
  expect(s.cardInstances[other]!.counters?.bit).toBe(reserve);
  spendCardCounter(s, f.source, "bit", reserve - 2);
  const pool = s.runner.credits;
  const credit = getLegalActions(s, "runner").find(
    (a) => a.type === "gain_credit",
  )!;
  s = applyFundAction(s, credit);
  expect(s.runner.heap).toContain(f.source);
  expect(s.runner.credits).toBe(pool + 1);
  expect(s.cardInstances[other]!.counters?.bit).toBe(reserve);
  removeFromAllZones(s, other);
  s.runner.heap.push(other);
  s.cardInstances[other]!.zone = { side: "runner", zone: "heap" };
  expect(s.cardInstances[other]!.counters?.bit ?? 0).toBe(0);
  expect(s.runner.credits).toBe(pool + 1);
});
it("rejects stale/foreign variants and checks affordability without spending hosted credits", () => {
  const f = workersFundFixture();
  const old = withdrawals(f.state, f.source).at(-1)!;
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
  ).toBe(installationCost === 0);
  expect(broke.state.cardInstances[broke.source]!.counters?.bit ?? 0).toBe(0);
  const loaded = workersFundFixture(true, installationCost);
  const other = Object.values(loaded.state.cardInstances).find(
    (c) => c.definitionId === 1222 && c.instanceId !== loaded.source,
  )!.instanceId;
  removeFromAllZones(loaded.state, other);
  loaded.state.runner.grip.push(other);
  loaded.state.cardInstances[other]!.zone = { side: "runner", zone: "grip" };
  expect(loaded.state.runner.credits).toBe(0);
  expect(loaded.state.cardInstances[loaded.source]!.counters?.bit).toBe(
    reserve,
  );
  expect(
    getLegalActions(loaded.state, "runner").some(
      (a) => a.type === "install_card" && a.source === other,
    ),
  ).toBe(installationCost === 0);
});

it("cannot spend the hosted reserve to cover a missing installation credit", () => {
  const cost = program.engine.characteristics.numeric.installCost;
  expect(cost).toBeGreaterThan(0);
  const { state, source } = workersFundFixture(
    true,
    installationCost + cost - 1,
  );
  const target = moveRunnerCardCopyToGrip(
    state,
    program.identity.cardDefinitionId,
  );
  const offered = () =>
    getLegalActions(state, "runner").some(
      (action) => action.type === "install_card" && action.source === target,
    );
  expect(state.cardInstances[source]!.counters?.bit).toBe(reserve);
  expect(state.runner.credits).toBe(cost - 1);
  expect(offered()).toBe(false);
  state.runner.credits += 1;
  expect(offered()).toBe(true);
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
  expect(s.cardInstances[f.source]!.counters?.bit).toBe(reserve);
  expect(s.runner.credits).toBe(credits - installationCost);
  replay(recovered, s);
});
