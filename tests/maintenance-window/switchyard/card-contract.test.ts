import { expect, it } from "vitest";
import {
  assertCardSpecContract,
  type CardSpec,
} from "../../../packages/cards/src/index";
import { getPublicCardView } from "../../../packages/cards/src/server/index";
import { cardSpec } from "../../../packages/cards/src/specs/maintenance-window/mw_c23_switchyard.card-spec";

it("retains the exact active bilingual Rare, unique header, bound source revision and shared repair price", () => {
  expect(cardSpec.identity).toMatchObject({
    cardDefinitionId: 652,
    title: "Switchyard",
    side: "corp",
    cardType: "upgrade",
  });
  expect(cardSpec.text.localizations.de.title).toBe("Stellwerk");
  expect(cardSpec.engine.characteristics.numeric).toMatchObject({
    rezCost: 2,
    trashCost: 2,
  });
  expect(cardSpec.engine.unique).toEqual({
    kind: "unique_by_title",
    controller: "corp",
  });
  expect(cardSpec.engine.maintenance.repair).toEqual({
    actions: 1,
    credits: 3,
    timing: "owner_main_outside_run",
  });
  expect(cardSpec.printings[0]).toMatchObject({
    setId: "maintenance-window",
    rarity: "rare",
  });
  expect(cardSpec.publication.status).toBe("active");
  expect(getPublicCardView(652)?.title).toBe("Switchyard");
  expect(JSON.stringify(cardSpec.text)).not.toContain("\uFFFD");
  expect(cardSpec.rules.references).toContainEqual({
    source: "project_ruling",
    reference:
      "studio:card:mw-c23:bbf0baba82b2121b5adc7791a720d6e3aa223a0b25e3d5cc30911dad00cc77d3",
  });
});

it.each([
  "unknown field",
  "missing maintenance",
  "negative price",
  "missing state price",
  "wrong state amount",
  "wrong timing",
])("rejects an unsupported movement contract: %s", (drift) => {
  const spec = JSON.parse(JSON.stringify(cardSpec)) as CardSpec;
  const window = spec.engine.fortRunWindows![0]! as unknown as Record<
    string,
    unknown
  >;
  if (drift === "unknown field") window.freeRez = true;
  if (drift === "missing maintenance") delete spec.engine.maintenance;
  const costs = window.costs as Array<Record<string, unknown>>;
  if (drift === "negative price") costs[0]!.amount = -1;
  if (drift === "missing state price") costs.pop();
  if (drift === "wrong state amount") costs[1]!.amount = 0;
  if (drift === "wrong timing") window.timing = "start_of_run";
  expect(() => assertCardSpecContract(spec)).toThrow();
});
