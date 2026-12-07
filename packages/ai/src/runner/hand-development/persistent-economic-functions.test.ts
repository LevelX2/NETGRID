import { expect, it } from "vitest";
import { AI_HINTS_BY_CARD } from "../../ai-hints";
import { persistentEconomicFunctions } from "./persistent-economic-functions";

it.each([714, 686, 662])(
  "does not turn a non-economic effect's credit price into income (%i)",
  (id) => {
    expect(persistentEconomicFunctions(AI_HINTS_BY_CARD.get(id))).toEqual({
      permitsGeneralEconomy: false,
      coverage: [],
    });
  },
);

it.each([651])("retains an actual discount or credit output (%i)", (id) => {
  const result = persistentEconomicFunctions(AI_HINTS_BY_CARD.get(id));
  expect(result.permitsGeneralEconomy).toBe(true);
  expect(result.coverage.length).toBeGreaterThan(0);
});

it("preserves independent real income beside conditional sabotage", () => {
  const sabotage = AI_HINTS_BY_CARD.get(714)!;
  const economy = AI_HINTS_BY_CARD.get(651)!;
  const result = persistentEconomicFunctions({
    ...sabotage,
    effects: [...sabotage.effects!, ...economy.effects!],
  });
  expect(result).toEqual(persistentEconomicFunctions(economy));
});

it("keeps dynamic income distinct from a guaranteed liquid amount", () => {
  const source = structuredClone(AI_HINTS_BY_CARD.get(651)!);
  const output = source.effects!.find(
    (e) => e.resource === "credits" && e.scope === "runner",
  )!;
  delete output.amount;
  output.amountKind = "dynamic";
  expect(persistentEconomicFunctions(source).permitsGeneralEconomy).toBe(true);
});

it("does not treat a partial passive hint as the complete activated output catalog", () => {
  const partial = AI_HINTS_BY_CARD.get(155)!;
  expect(partial.actionCapabilitySemantics).toBeUndefined();
  expect(persistentEconomicFunctions(partial)).toEqual({
    permitsGeneralEconomy: true,
    coverage: [],
  });
});

it("keeps a pure install discount as conditional coverage, not general income", () => {
  const result = persistentEconomicFunctions(AI_HINTS_BY_CARD.get(647));
  expect(result.permitsGeneralEconomy).toBe(false);
  expect(result.coverage).toEqual([
    "install_discount:program.install_from_grip_discount",
  ]);
});
