import { expect, it } from "vitest";
import { finalizeCardSpec } from "../../../packages/cards/src/index";
import { cardSpec } from "../../../packages/cards/src/specs/maintenance-window/mw_c04_restoration-blueprint.card-spec";

it("publishes C04 as a normal active Maintenance Window card with an immutable mechanical spec", () => {
  expect(cardSpec.publication.status).toBe("active");
  expect(cardSpec.printings).toContainEqual(
    expect.objectContaining({
      printingId: "mw_c04_restoration_blueprint",
      setId: "maintenance-window",
    }),
  );
  expect(
    Object.isFrozen(
      finalizeCardSpec(JSON.parse(JSON.stringify(cardSpec))).engine,
    ),
  ).toBe(true);
});
