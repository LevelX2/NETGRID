import { expect, it } from "vitest";
import {
  assertCardSpecContract,
  CardSpecValidationError,
  finalizeCardSpec,
} from "./card-spec-validation";
import { cardSpec } from "./specs/maintenance-window/mw_r76_material-sample.card-spec";
import { cardSectionFingerprints } from "./fingerprints";
import { projectEngineCard } from "./projections";
import { projectCardSpecImplementation } from "./engine/card-spec-engine-projections";

it("projects the printed two-credit hardware limit for a successful run on the chosen fort", () => {
  const spec = finalizeCardSpec(cardSpec);
  const engine = projectEngineCard(spec, cardSectionFingerprints(spec));
  expect(engine.engine.characteristics.playCost).toEqual({ kind: "fixed", credits: 0 });
  expect(projectCardSpecImplementation(engine, spec).abilities?.[0]?.effects).toEqual([
    expect.objectContaining({
      kind: "make_run",
      target: { kind: "chosen_server" },
      successfulRunMustMatchChosenTarget: true,
      successfulRunHardwareInstallMaxCost: 2,
      visibility: "public",
    }),
  ]);
});


it("allows only nonnegative integer printed hardware limits", () => {
  for (const price of [0, 2, 3, -1, 1.5, "2", null]) {
    const spec = JSON.parse(JSON.stringify(cardSpec));
    spec.engine.abilities[0].effects[0].successfulRunHardwareInstallMaxCost =
      price;
    const validate = () => assertCardSpecContract(spec);
    if (typeof price === "number" && Number.isInteger(price) && price >= 0) {
      expect(validate).not.toThrow();
      const finalized = finalizeCardSpec(spec);
      expect(projectCardSpecImplementation(
        projectEngineCard(finalized, cardSectionFingerprints(finalized)),
        finalized,
      ).abilities?.[0]?.effects?.[0]).toMatchObject({
        successfulRunMustMatchChosenTarget: true,
        successfulRunHardwareInstallMaxCost: price,
      });
    } else expect(validate).toThrow(CardSpecValidationError);
  }
});

it.each([false, undefined])("rejects a hardware reward without the success-on-chosen-target binding: %s", (condition) => {
  const spec = JSON.parse(JSON.stringify(cardSpec));
  if (condition === undefined) {
    delete spec.engine.abilities[0].effects[0].successfulRunMustMatchChosenTarget;
  } else {
    spec.engine.abilities[0].effects[0].successfulRunMustMatchChosenTarget = condition;
  }
  expect(() => assertCardSpecContract(spec)).toThrow(CardSpecValidationError);
});
