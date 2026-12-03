import { expect, it } from "vitest";
import {
  assertCardSpecContract,
  type CardSpec,
} from "../../../packages/cards/src/index";
import { getPublicCardView } from "../../../packages/cards/src/server/index";
import { cardSpec } from "../../../packages/cards/src/specs/maintenance-window/mw_c23_switchyard.card-spec";

it("keeps definition and printing IDs and the approved bilingual nonunique Rare region", () => {
  expect(cardSpec.identity).toMatchObject({
    cardDefinitionId: 652,
    title: "Switchyard",
    side: "corp",
    cardType: "upgrade",
  });
  expect(cardSpec.engine.characteristics.numeric).toMatchObject({
    rezCost: 2,
    trashCost: 3,
  });
  expect(cardSpec.engine.characteristics.subtypes).toEqual(["region"]);
  const engine: CardSpec["engine"] = cardSpec.engine;
  expect(engine.unique).toBeUndefined();
  expect(engine.maintenance).toBeUndefined();
  expect(engine.modifiers).toBeUndefined();
  expect(cardSpec.text.rulesText).toBe(
    "When a run on this data fort begins, before the first ice approach, you may pay 2 unrestricted credits to move 1 rezzed piece of ice you control from another data fort you control to the outermost position of this fort.\n\nRez a region when you install it. Install a region only if you can pay to rez it. Only one region may be installed in each fort. Trash older ones.",
  );
  expect(cardSpec.text.localizations.de.rulesText).toBe(
    "Wenn ein Run auf dieses Datenfort beginnt, darfst du vor der ersten ICE-Annäherung 2 allgemein verfügbare Credits bezahlen, um 1 eigenes gerezztes ICE von einem anderen eigenen Datenfort an die äußerste Position dieses Forts zu verschieben.\n\nRezze eine Region, wenn du sie installierst. Installiere eine Region nur, wenn du ihre Rezkosten bezahlen kannst. In jedem Datenfort darf nur eine Region installiert sein. Trashe ältere Regionen.",
  );
  expect(cardSpec.printings[0]).toMatchObject({
    printingId: "maintenance_window_mw-c23",
    setId: "maintenance-window",
    rarity: "rare",
  });
  expect(cardSpec.rules.references).toContainEqual({
    source: "project_ruling",
    reference:
      "studio:card:mw-c23:2c10a5e54e0bbc1b06554b99742daeaf626c6e2a0c73e13e4679cb3a14b0fb11",
  });
  expect(getPublicCardView(652)?.title).toBe("Switchyard");
  expect(() => assertCardSpecContract(cardSpec)).not.toThrow();
});

it.each([
  "extra field",
  "negative price",
  "extra cost",
  "wrong timing",
  "wrong target",
])("rejects an invalid run-start movement contract: %s", (drift) => {
  const spec = structuredClone(cardSpec) as CardSpec;
  const rule = spec.engine.fortRunWindows![0]! as unknown as Record<
    string,
    unknown
  >;
  if (drift === "extra field") rule.freeRez = true;
  if (drift === "negative price") rule.costs = [{ kind: "credit", amount: -1 }];
  if (drift === "extra cost")
    rule.costs = [
      { kind: "credit", amount: 2 },
      { kind: "enter_maintenance", amount: 1 },
    ];
  if (drift === "wrong timing") rule.timing = "pass_last_ice_on_this_fort";
  if (drift === "wrong target")
    rule.target = "rezzed_non_maintenance_ice_on_other_own_fort";
  expect(() => assertCardSpecContract(spec)).toThrow();
});
