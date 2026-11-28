import { describe, expect, it } from "vitest";
import {
  assertCardSpecContract,
  cardSectionFingerprints,
  finalizeCardSpec,
  type CardSpec,
} from "../../../packages/cards/src/index";
import { engineCardByDefinitionId } from "../../../packages/cards/src/engine/index";
import { CARD_REGISTRY } from "../../../packages/cards/src/registry-runtime";
import { publicCardViews } from "../../../packages/cards/src/registry";
import {
  BRIDGE_FUNDING_SPEC,
  NEUTRAL_OPERATION_SOURCE,
  NEUTRAL_OPERATION_SPECS,
} from "../../../packages/cards/src/test-fixtures/maintenance-window-neutral-operations";

describe("isolated original-source prototypes", () => {
  it("does not register the prototypes in the ordinary runtime or public catalog", () => {
    for (const id of [627, 628]) {
      expect(engineCardByDefinitionId(id)).toBeUndefined();
      expect(
        publicCardViews(CARD_REGISTRY).some(
          (card) => card.cardDefinitionId === id,
        ),
      ).toBe(false);
    }
  });
  it("keeps exact DE/EN texts and unchanged serializable experimental CardSpecs", () => {
    expect(NEUTRAL_OPERATION_SOURCE["mw-c26"].texts.de.rulesText).toBe(
      "Spiele Überbrückungszahlung nur, wenn du höchstens 1 Credit hast. Erhalte 4 Credits.",
    );
    expect(NEUTRAL_OPERATION_SOURCE["mw-c26"].texts.en.rulesText).toBe(
      "Play Bridge Funding only if you have no more than 1 credit. Gain 4 credits.",
    );
    expect(NEUTRAL_OPERATION_SOURCE["mw-c27"].texts.de.rulesText).toBe(
      "Ziehe 4 Karten.",
    );
    expect(NEUTRAL_OPERATION_SOURCE["mw-c27"].texts.en.rulesText).toBe(
      "Draw 4 cards.",
    );
    for (const spec of NEUTRAL_OPERATION_SPECS) {
      expect(spec.publication.status).toBe("experimental");
      expect(spec.engine.characteristics.subtypes).toEqual([]);
      expect(spec.engine.unique).toBeUndefined();
      const roundTrip = JSON.parse(JSON.stringify(spec));
      expect(cardSectionFingerprints(roundTrip)).toEqual(
        cardSectionFingerprints(spec),
      );
      expect(Object.isFrozen(finalizeCardSpec(roundTrip).engine)).toBe(true);
    }
  });
  it.each([-1, 1.5, Number.MAX_SAFE_INTEGER + 1])(
    "rejects malformed credit thresholds: %s",
    (amount) => {
      const spec = structuredClone(BRIDGE_FUNDING_SPEC);
      Object.assign(spec.engine.abilities![0]!, {
        condition: { kind: "corp_general_credits_at_most", amount },
      });
      expect(() => assertCardSpecContract(spec)).toThrow(
        "must be a non-negative safe integer",
      );
    },
  );
  it("rejects extra condition fields", () => {
    const spec = structuredClone(BRIDGE_FUNDING_SPEC);
    Object.assign(spec.engine.abilities![0]!, {
      condition: {
        kind: "corp_general_credits_at_most",
        amount: 1,
        fallback: true,
      },
    });
    expect(() => assertCardSpecContract(spec as CardSpec)).toThrow(
      "unknown_contract_field",
    );
  });
});
