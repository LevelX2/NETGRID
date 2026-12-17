import { expect, it } from "vitest";
import { getLegalActions } from "../../../packages/engine/src/index";
import {
  apply,
  assertReplay,
  offer,
  partition,
  partitionFixture,
  quote,
  runnerAccessAsset,
} from "./fixture";

it("separates the printed two-credit price and the X payment, with X=0, 1, 2 and never 3", () => {
  const f = partitionFixture();
  const op = f.ops[0]!;
  for (const x of [0, 1, 2]) {
    const a = partition(f.s, op, f.asset, x);
    expect(a.costs).toEqual([{ clicks: 1, credits: 2 + x }]);
    expect(a.payload?.partitionBasePlayCost).toBe(2);
    expect(a.payload?.partitionAdditionalCreditCost).toBe(x);
    const resolved = apply(f.s, a);
    expect(resolved.corp.credits).toBe(f.s.corp.credits - 2 - x);
    expect(resolved.cardInstances[f.asset]!.counters?.partition ?? 0).toBe(x);
    assertReplay(f.s, resolved);
  }
  expect(
    getLegalActions(f.s, "corp").some(
      (a) => a.source === op && a.payload?.xValue === 3,
    ),
  ).toBe(false);
  f.s.corp.credits = 3;
  expect(
    getLegalActions(f.s, "corp").some(
      (a) => a.source === op && a.payload?.xValue === 2,
    ),
  ).toBe(false);
  expect(partition(f.s, op, f.asset, 1).costs[0]?.credits).toBe(3);
  f.s.corp.credits = 1;
  expect(
    getLegalActions(f.s, "corp").some(
      (a) => a.source === op && a.type === "play_operation",
    ),
  ).toBe(false);
});

it("adds persistent per-target costs across two operations, stacks with C009 but never makes its global effect follow a different node", () => {
  const f = partitionFixture();
  const first = apply(f.s, partition(f.s, f.ops[0]!, f.asset, 2));
  expect(quote(first, f.asset).totalCost).toBe(3);
  expect(quote(first, f.upgrade).totalCost).toBe(4);
  const second = apply(first, partition(first, f.ops[1]!, f.asset, 2));
  expect(second.cardInstances[f.asset]!.counters?.partition).toBe(4);
  expect(quote(second, f.asset).totalCost).toBe(5);
  const third = apply(second, partition(second, f.ops[2]!, f.upgrade, 1));
  expect(quote(third, f.upgrade).totalCost).toBe(5);
  expect(quote(third, f.asset).totalCost).toBe(5);
  const runner = runnerAccessAsset(third, f.asset, 5);
  const trashed = apply(
    runner,
    offer(runner, "runner", (a) => a.type === "trash_accessed_card"),
  );
  expect(trashed.runner.credits).toBe(0);
  expect(trashed.cardInstances[f.asset]!.counters?.partition).toBeUndefined();
  expect(trashed.cardInstances[f.upgrade]!.counters?.partition).toBe(1);
  assertReplay(runner, trashed);
});

it("offers neither unrezzed nodes, upgrades, nor anything if all candidates are unrezzed", () => {
  const f = partitionFixture({ assetRezzed: false });
  expect(
    getLegalActions(f.s, "corp").some(
      (a) => a.payload?.partitionTargetCardId === f.asset,
    ),
  ).toBe(false);
  expect(
    partition(f.s, f.ops[0]!, f.upgrade, 2).payload?.partitionTargetCardId,
  ).toBe(f.upgrade);
  const hidden = partitionFixture({ assetRezzed: false, upgradeRezzed: false });
  expect(
    getLegalActions(hidden.s, "corp").some(
      (a) => a.source === hidden.ops[0] && a.type === "play_operation",
    ),
  ).toBe(false);
});
