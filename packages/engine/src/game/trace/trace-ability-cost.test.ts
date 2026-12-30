import { describe, expect, it } from "vitest";
import type { ActivatedCardAbilityImplementation } from "../../ability-engine/definition-types";
import { costForTraceAbility } from "./trace-ability-cost";

type Costs = ActivatedCardAbilityImplementation["costs"];
const tap = { kind: "tap_source", amount: 1 } as const;
const trash = { kind: "trash_source", amount: 1 } as const;
const credit = (amount: number) => ({ kind: "credit", amount }) as const;

describe("declared trace ability costs", () => {
  it.each([
    {
      costs: [credit(0)],
      expected: { creditCost: 0, tapSource: false, trashSource: false },
    },
    {
      costs: [credit(3)],
      expected: { creditCost: 3, tapSource: false, trashSource: false },
    },
    {
      costs: [tap],
      expected: { creditCost: 0, tapSource: true, trashSource: false },
    },
    {
      costs: [trash],
      expected: { creditCost: 0, tapSource: false, trashSource: true },
    },
    {
      costs: [credit(2), tap],
      expected: { creditCost: 2, tapSource: true, trashSource: false },
    },
    {
      costs: [credit(1), trash],
      expected: { creditCost: 1, tapSource: false, trashSource: true },
    },
  ] satisfies {
    costs: Costs;
    expected: { creditCost: number; tapSource: boolean; trashSource: boolean };
  }[])("reads declared cost $costs", ({ costs, expected }) => {
    expect(costForTraceAbility({ costs })).toEqual(expected);
  });

  it.each([
    { kind: "credit" },
    { kind: "tap_source", amount: 0 },
    { kind: "trash_source", amount: 2 },
  ])("rejects a malformed $kind amount outside the typed contract", (cost) => {
    const costs = [cost] as unknown as Costs;
    expect(() => costForTraceAbility({ costs })).toThrow(
      "Trace CardImplementation ability supports nonnegative credit and optional source costs.",
    );
  });

  it.each([
    { costs: [] },
    { costs: [credit(1), credit(2)] },
    { costs: [tap, trash] },
    { costs: [tap, tap] },
    { costs: [credit(-1)] },
    { costs: [credit(1.5)] },
    { costs: [{ kind: "action", amount: 1 }] },
  ] satisfies { costs: Costs }[])(
    "rejects unsupported cost $costs",
    ({ costs }) => {
      expect(() => costForTraceAbility({ costs })).toThrow(
        "Trace CardImplementation ability supports nonnegative credit and optional source costs.",
      );
    },
  );
});
