import { expect, it } from "vitest";
import {
  assertCardSpecContract,
  CardSpecValidationError,
} from "./card-spec-validation";
import { cardSpec } from "./specs/maintenance-window/mw_r76_material-sample.card-spec";

it("allows only nonnegative integer printed hardware limits", () => {
  for (const price of [0, 2, 3, -1, 1.5, "2", null]) {
    const spec = JSON.parse(JSON.stringify(cardSpec));
    spec.engine.abilities[0].effects[0].successfulRunHardwareInstallMaxCost =
      price;
    const validate = () => assertCardSpecContract(spec);
    if (typeof price === "number" && Number.isInteger(price) && price >= 0)
      expect(validate).not.toThrow();
    else expect(validate).toThrow(CardSpecValidationError);
  }
});
