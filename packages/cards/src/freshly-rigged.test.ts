import { expect, it } from "vitest";
import {
  assertCardSpecContract,
  finalizeCardSpec,
} from "./card-spec-validation";
import type { CardSpec } from "./contracts";
import { cardSpec } from "./specs/maintenance-window/mw_r70_freshly-rigged.card-spec";

it("preserves the approved text, reserved identities and closed condition through the canonical contract", () => {
  const spec = finalizeCardSpec(cardSpec);
  expect(JSON.parse(JSON.stringify(spec))).toEqual(cardSpec);
  expect(Object.isFrozen(spec.engine.abilities![0]!.condition)).toBe(true);
  expect(spec.identity).toMatchObject({
    cardDefinitionId: 1240,
    title: "Freshly Rigged",
    cardType: "event",
  });
  expect(spec.text.rulesText).toBe(
    "Play this card only if you have installed at least 1 program or hardware card from your heap or one of your face-up spare-parts areas this turn.\nChoose HQ or R&D and make a run on that data fort.\nIf that run is successful on the chosen data fort, access 2 additional cards stored there.",
  );
  expect(spec.text.localizations).toEqual({
    de: {
      title: "Frisch zusammengesteckt",
      rulesText:
        "Spiele diese Karte nur, wenn du in diesem Zug mindestens 1 Programm oder 1 Hardwarekarte aus deiner Ablage oder von einer deiner offenen Ersatzteilablagen installiert hast.\nWähle HQ oder F&E und beginne einen Run auf dieses Fort.\nIst dieser Run auf dem gewählten Fort erfolgreich, greife auf 2 zusätzliche dort gespeicherte Karten zu.",
    },
  });
  expect(spec.rules.references).toEqual([
    {
      source: "project_ruling",
      reference:
        "studio:card:f7597447-4637-43d4-9248-9b1f676b4197-idea-e749e390-0280-4e50-96af-5dfccb94ca9f:23b46710ced16c7f936db50ba176e749e82af1fa2e0476c436bda616a2e588e2",
    },
  ]);
  expect(spec.printings[0]).toMatchObject({
    printingId: "maintenance_window_mw-r70",
    collectorNumber: "MW-R70",
    rarity: "rare",
  });
  expect(spec.engine.characteristics.playCost).toEqual({
    kind: "fixed",
    credits: 1,
  });
  expect(spec.engine.characteristics.subtypes).toEqual([]);
});

it("rejects identity-bearing or unsupported parameters on the historical condition", () => {
  const spec = JSON.parse(JSON.stringify(cardSpec));
  spec.engine.abilities[0].condition.cardId = "hidden";
  expect(() => assertCardSpecContract(spec as CardSpec)).toThrow();
});
