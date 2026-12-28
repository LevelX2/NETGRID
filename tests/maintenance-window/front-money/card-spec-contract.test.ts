import { expect, it } from "vitest";
import { assertCardSpecContract } from "../../../packages/cards/src/card-spec-validation";
import { cardSpec } from "../../../packages/cards/src/specs/maintenance-window/mw_r21_front-money.card-spec";

it("accepts the ordinary active bilingual specification with its source-bound shutdown price", () => {
  expect(() => assertCardSpecContract(cardSpec)).not.toThrow();
  expect(cardSpec.printings).toContainEqual(
    expect.objectContaining({
      printingId: "maintenance_window_mw-r21",
      setId: "maintenance-window",
    }),
  );
  expect(cardSpec.text.localizations.de.title).toBe("Vorschuss");
});
it.each(["missing_contract", "nonunit", "duplicate", "extra_field"])(
  "rejects invalid activated maintenance cost: %s",
  (kind) => {
    const spec = structuredClone(cardSpec) as any;
    if (kind === "missing_contract") delete spec.engine.maintenance;
    if (kind === "nonunit") spec.engine.abilities[1].costs[1].amount = 2;
    if (kind === "duplicate")
      spec.engine.abilities[1].costs.push({
        kind: "enter_maintenance",
        amount: 1,
      });
    if (kind === "extra_field")
      spec.engine.abilities[1].costs[1].source = "foreign";
    expect(() => assertCardSpecContract(spec)).toThrow();
  },
);
