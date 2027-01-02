import { expect, it } from "vitest";
import { fortTiming, missingReserve, priceFort, fortChange, fortUseValue } from "./corp-fort-value";
import { protectedTransferValue } from "./corp-linear-comparison";
import { recordRunPair, runEconomy } from "../corp/defense/agenda-run-economy";
import { sustainedPressure } from "./corp-run-economy-review";

it("prices only one funded transfer and retires it when the site is consumed", () => {
  const full = protectedTransferValue(3, 5, 0, 0, 5);
  expect(full).toBe(39 / 2 - 15);
  expect(protectedTransferValue(3, 5, 1, 0, 5)).toBe(0);
  expect(protectedTransferValue(3, 5, 0, 1, 5)).toBe(0);
  expect(protectedTransferValue(3, 5, 0, 0.1, 5)).toBeLessThan(full);
  const slot = fortUseValue(1, 10, 5, true, full);
  expect(slot.value).toBe(full);
  expect(fortChange(slot, slot, 0).total).toBe(0);
});

it.each(["hq", "rd", "r1"])("prices two payments at %s only once against the unchanged credit route", target => {
  const before = runEconomy(5, 4);
  const after = runEconomy(5, 4);
  for (const [record, cost] of [[before, 0], [after, 1]] as const) {
    record.result.repeated = [];
    recordRunPair(record.result.repeated, target, 5, cost);
  }
  expect(sustainedPressure(before.result, after.result, 0)).toMatchObject({
    pair: { target, first: 1, second: 1 }, value: 2,
  });
  expect(sustainedPressure(before.result, after.result, 1)).toBeUndefined();
  expect(sustainedPressure(after.result, after.result, 0)).toBeUndefined();
  after.result.uncertain = true;
  expect(sustainedPressure(before.result, after.result, 0)).toBeUndefined();
});


it("charges only the joint event of another target and no matching replacement", () => {
  // Four cards. A, A, ICE and an operation have twelve ordered pairs.
  expect(missingReserve("second_agenda", 4, 2, 1, 0)).toBeCloseTo(2 / 12);
  expect(missingReserve("next_agenda", 4, 2, 1, 0)).toBeCloseTo(6 / 12);
  expect(missingReserve("central", 4, 2, 1, 0)).toBeCloseTo(6 / 12);
  expect(missingReserve("next_agenda", 4, 2, 0, 0)).toBeCloseTo(10 / 12);
  expect(missingReserve("central", 4, 2, 0, 1)).toBe(0);
  expect(missingReserve("covered", 4, 2, 0, 0)).toBe(0);
  expect(missingReserve("next_agenda", 1, 1, 0, 0)).toBeNull();
  expect(() => missingReserve("central", 4, 2, 3, 0)).toThrow("inventory");
});

it("changes the sign with the available supply, keeping the visible project and credits fixed", () => {
  const delta = (stoppers: number, held = 0) =>
    priceFort(0.5, missingReserve("next_agenda", 5, 2, stoppers, held)!, 8, 4);
  expect(delta(0).total).toBeLessThan(0);
  expect(delta(2).total).toBeGreaterThan(0);
  expect(delta(0, 1).total).toBe(1.5);
  expect(priceFort(0, 0, 4, 0).total).toBe(-2);
});

it("does not spend a click twice or count a payment that only recoups activation", () => {
  const income = { kind: "income" as const, cost: 3, payout: 3 };
  expect(fortTiming(income, 3, [1, 3], 2).earlier).toBe(false);
  const profitable = { ...income, payout: 5 };
  expect(fortTiming(profitable, 3, [1, 3], 2)).toMatchObject({
    prepared: 2,
    deferred: null,
    earlier: true,
  });
  expect(fortTiming(profitable, 3, [3, 3], 2).earlier).toBe(false);
  expect(fortTiming(profitable, 2, [1, 3], 2).earlier).toBe(false);
  expect(fortTiming(profitable, 3, [1, 3], 1).earlier).toBe(false);
  const agenda = {
    kind: "agenda" as const,
    advance: 2,
    afterScore: 0,
    delay: true,
  };
  expect(fortTiming(agenda, 4, [3, 3], 2)).toMatchObject({
    prepared: 2,
    deferred: 2,
    earlier: false,
  });
  expect(
    fortTiming({ ...agenda, delay: false, afterScore: 1 }, 2, [3, 3], 2)
      .earlier,
  ).toBe(false);
});
