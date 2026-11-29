import { expect, it } from "vitest";
import { engineCardByDefinitionId } from "../../../packages/cards/src/engine/index";
import { getPublicCardView } from "../../../packages/cards/src/server/index";
import { finalizeCardSpec } from "../../../packages/cards/src/index";
import { cardSpec as wall } from "../../../packages/cards/src/experimental/corp-functions/composite-wall.card-spec";
import { cardSpec as gate } from "../../../packages/cards/src/experimental/corp-functions/turnstile.card-spec";
import { cardSpec as exchange } from "../../../packages/cards/src/experimental/corp-functions/bandwidth-exchange.card-spec";

it.each([wall, gate, exchange])(
  "keeps $identity.title experimental and absent from normal discovery",
  (spec) => {
    expect(spec.publication.status).toBe("experimental");
    expect(
      engineCardByDefinitionId(spec.identity.cardDefinitionId),
    ).toBeUndefined();
    expect(getPublicCardView(spec.identity.cardDefinitionId)).toBeUndefined();
    expect(spec.engine).not.toHaveProperty("maintenance");
    expect(
      Object.isFrozen(
        finalizeCardSpec(JSON.parse(JSON.stringify(spec))).engine,
      ),
    ).toBe(true);
  },
);
