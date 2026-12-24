import { describe, expect, it } from "vitest";
import {
  assertCardSpecContract,
  CardSpecValidationError,
  finalizeCardSpec,
} from "./card-spec-validation";
import { cardSpec } from "./specs/maintenance-window/mw_r61_still-worth-something.card-spec";
import { cardSectionFingerprints } from "./fingerprints";
import { projectEngineCard } from "./projections";
import { projectCardSpecImplementation } from "./engine/card-spec-engine-projections";
describe("installed hardware play-cost contract", () => {
  it("projects the printed one-hardware sacrifice and both distinct rewards", () => {
    const spec = finalizeCardSpec(cardSpec);
    const engine = projectEngineCard(spec, cardSectionFingerprints(spec));
    expect(engine.engine.characteristics.playCost).toEqual({ kind: "fixed", credits: 0 });
    const ability = projectCardSpecImplementation(engine, spec).abilities?.[0];
    expect(ability?.costs).toMatchObject({
      kind: "printed",
      additionalClicks: 0,
      additionalInstalledCardTrash: { cardType: "hardware", amount: 1 },
    });
    expect(ability?.effects).toEqual([
      expect.objectContaining({ kind: "gain_credits", recipient: "controller", amount: 4, visibility: "public" }),
      expect.objectContaining({ kind: "draw_cards", recipient: "controller", amount: 1, visibility: "public" }),
    ]);
  });

  it("binds the identity, printing and project ruling", () => {
    expect(() => assertCardSpecContract(cardSpec)).not.toThrow();
    expect(cardSpec.identity).toMatchObject({
      cardDefinitionId: 1224,
      title: "Still Worth Something",
      side: "runner",
      cardType: "event",
    });
    expect(cardSpec.text.localizations.de.title).toBe("Hat noch Restwert");
    expect(cardSpec.printings).toEqual([
      {
        schemaVersion: "printing-spec-v1",
        printingId: "maintenance_window_mw-r61",
        setId: "maintenance-window",
        collectorNumber: "MW-R61",
        rarity: "common",
      },
    ]);
    expect(cardSpec.rules.references).toEqual([
      {
        source: "project_ruling",
        reference:
          "studio:card:f7597447-4637-43d4-9248-9b1f676b4197-idea-bd8bb9f6-ecdf-4ff9-b851-8d49a82e5d01:b01d98c390657a6e8e2af3c9d935e61ebb8ca744b22786712f45522038449ca1",
      },
    ]);
  });
  it("validates the cost independently of click, damage and credit prices and rejects unsupported targets", () => {
    for (const additionalClicks of [0, 1])
      for (const damage of [0, 2])
        for (const credits of [0, 3]) {
          const s = JSON.parse(JSON.stringify(cardSpec));
          Object.assign(s.engine.abilities[0].costs, {
            additionalClicks,
            ...(damage ? { additionalUnpreventableNetDamage: damage } : {}),
          });
          s.engine.characteristics.playCost.credits = credits;
          expect(() => assertCardSpecContract(s)).not.toThrow();
          const spec = finalizeCardSpec(s);
          const engine = projectEngineCard(spec, cardSectionFingerprints(spec));
          expect(engine.engine.characteristics.playCost).toEqual({ kind: "fixed", credits });
          const projected = projectCardSpecImplementation(engine, spec).abilities?.[0];
          expect(projected?.costs).toMatchObject({
            kind: "printed",
            additionalClicks,
            additionalInstalledCardTrash: { cardType: "hardware", amount: 1 },
          });
          if (damage) {
            expect(projected?.costs).toMatchObject({ additionalUnpreventableNetDamage: damage });
          } else {
            expect(projected?.costs).not.toHaveProperty("additionalUnpreventableNetDamage");
          }
        }
    for (const patch of [
      { amount: 0 },
      { amount: 2 },
      { cardType: "program" },
      { extra: true },
    ]) {
      const s = JSON.parse(JSON.stringify(cardSpec));
      Object.assign(
        s.engine.abilities[0].costs.additionalInstalledCardTrash,
        patch,
      );
      expect(() => assertCardSpecContract(s)).toThrow(CardSpecValidationError);
    }
    const corp = JSON.parse(JSON.stringify(cardSpec));
    corp.identity.side = "corp";
    expect(() => assertCardSpecContract(corp)).toThrow(CardSpecValidationError);
  });
});
