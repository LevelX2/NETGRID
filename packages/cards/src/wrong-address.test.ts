import { describe, expect, it } from "vitest";
import {
  assertCardSpecContract,
  finalizeCardSpec,
} from "./card-spec-validation";
import type { CardSpec } from "./contracts";
import { cardSectionFingerprints } from "./fingerprints";
import { projectEngineCard } from "./projections";
import { projectCardSpecImplementation } from "./engine/card-spec-engine-projections";
import { cardSpec } from "./specs/maintenance-window/mw_r36_wrong-address.card-spec";

describe("Wrong Address condition contract", () => {
  it("projects both mandatory play conditions and the actual two-credit transfer", () => {
    const spec = finalizeCardSpec(cardSpec);
    const engine = projectEngineCard(spec, cardSectionFingerprints(spec));
    expect(engine.engine.characteristics.playCost).toEqual({ kind: "fixed", credits: 0 });
    const ability = projectCardSpecImplementation(engine, spec).abilities?.[0];
    expect(ability?.condition).toMatchObject({
      kind: "all_of",
      conditions: expect.arrayContaining([
        { kind: "corp_has_installed_unrezzed_ice" },
        { kind: "credit_pool_at_least", side: "corp", amount: 2 },
      ]),
    });
    expect(ability?.condition).toHaveProperty("conditions.length", 2);
    expect(ability?.effects).toEqual([
      expect.objectContaining({ kind: "lose_credits", recipient: "corp", amount: 2, visibility: "public" }),
      expect.objectContaining({ kind: "gain_credits", recipient: "runner", amount: 2, visibility: "public" }),
    ]);
  });

  it("accepts, serializes and freezes the approved source with its bound identities", () => {
    const finalized = finalizeCardSpec(cardSpec);
    expect(JSON.parse(JSON.stringify(finalized))).toEqual(cardSpec);
    expect(Object.isFrozen(finalized.engine.abilities![0]!.condition)).toBe(
      true,
    );
    expect(finalized.identity.cardDefinitionId).toBe(693);
    expect(finalized.printings[0]).toMatchObject({
      printingId: "maintenance_window_mw-r36",
      collectorNumber: "MW-R36",
      rarity: "common",
    });
  });
  it.each([
    { kind: "all_of", conditions: [] },
    { kind: "all_of", conditions: [null] },
    {
      kind: "all_of",
      conditions: [{ kind: "credit_pool_at_least", side: "corp", amount: -1 }],
    },
    { kind: "credit_pool_at_least", side: "opponent", amount: 2 },
    { kind: "corp_has_installed_unrezzed_ice", cardId: "hidden" },
  ])("rejects malformed or identity-bearing conditions: %j", (condition) => {
    const spec = JSON.parse(JSON.stringify(cardSpec));
    spec.engine.abilities[0].condition = condition;
    expect(() => assertCardSpecContract(spec as CardSpec)).toThrow();
  });
});
