import { expect, it } from "vitest";
import { engineCardByDefinitionId } from "../../../packages/cards/src/engine/index";
import { getPublicCardView } from "../../../packages/cards/src/server/index";
import { cardSpec as settlement } from "../../../packages/cards/src/experimental/runner-economy-draw/project-settlement.card-spec";
import { cardSpec as delivery } from "../../../packages/cards/src/experimental/runner-economy-draw/data-delivery.card-spec";
import { cardSpec as desk } from "../../../packages/cards/src/experimental/runner-economy-draw/night-desk.card-spec";
import { finalizeCardSpec } from "../../../packages/cards/src/index";

it.each([settlement, delivery, desk])(
  "keeps $identity.title experimental and absent from ordinary discovery",
  (card) => {
    expect(card.publication.status).toBe("experimental");
    expect(
      engineCardByDefinitionId(card.identity.cardDefinitionId),
    ).toBeUndefined();
    expect(getPublicCardView(card.identity.cardDefinitionId)).toBeUndefined();
    expect(card.engine).not.toHaveProperty("maintenance");
    expect(
      Object.isFrozen(
        finalizeCardSpec(JSON.parse(JSON.stringify(card))).engine,
      ),
    ).toBe(true);
  },
);
