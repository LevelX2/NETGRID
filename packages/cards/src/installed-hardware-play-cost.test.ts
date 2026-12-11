import { describe, expect, it } from "vitest";
import {
  assertCardSpecContract,
  CardSpecValidationError,
} from "./card-spec-validation";
import { cardSpec } from "./specs/maintenance-window/mw_r61_still-worth-something.card-spec";
describe("installed hardware play-cost contract", () => {
  it("binds the approved texts, identity, printing and project ruling", () => {
    expect(() => assertCardSpecContract(cardSpec)).not.toThrow();
    expect(cardSpec.identity).toMatchObject({
      cardDefinitionId: 1224,
      title: "Still Worth Something",
      side: "runner",
      cardType: "event",
    });
    expect(cardSpec.text.rulesText).toBe(
      "As an additional cost to play this prep, trash 1 of your installed hardware cards.\nGain 4 credits.\nDraw 1 card.",
    );
    expect(cardSpec.text.localizations).toEqual({
      de: {
        title: "Hat noch Restwert",
        rulesText:
          "Als zusätzliche Spielkosten trashe 1 deiner installierten Hardwarekarten.\nErhalte 4 Credits.\nZiehe 1 Karte.",
      },
    });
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
