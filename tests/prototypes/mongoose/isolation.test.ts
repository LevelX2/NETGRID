import { expect, it } from "vitest";
import { engineCardByDefinitionId } from "../../../packages/cards/src/engine/index";
import { getPublicCardView } from "../../../packages/cards/src/server/index";
import { finalizeCardSpec } from "../../../packages/cards/src/index";
import { cardSpec } from "../../../packages/cards/src/experimental/mongoose/mongoose.card-spec";

it("keeps Mongoose experimental and outside ordinary discovery", () => {
  expect(cardSpec.publication.status).toBe("experimental");
  expect(engineCardByDefinitionId(645)).toBeUndefined();
  expect(getPublicCardView(645)).toBeUndefined();
  expect(
    Object.isFrozen(
      finalizeCardSpec(JSON.parse(JSON.stringify(cardSpec))).engine,
    ),
  ).toBe(true);
});
