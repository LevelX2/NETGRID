import { expect, it } from "vitest";
import { assertCardSpecContract } from "./card-spec-validation";
import { cardSpec } from "./specs/chrysalid-matrix/cm_r027_mateo-apprentice-incompetent.card-spec";

it("keeps the published printing, exact Runner resource and ordered printed packets", () => {
  expect(() => assertCardSpecContract(cardSpec)).not.toThrow();
  expect(cardSpec.identity).toMatchObject({
    cardDefinitionId: 1064,
    cardType: "resource",
    side: "runner",
  });
  expect(cardSpec.printings[0]).toMatchObject({
    printingId: "chrysalid_matrix_cm-r027",
    rarity: "rare",
  });
  expect(
    cardSpec.engine.lifecycle.on_own_runner_installation_departure_damage
      .packets,
  ).toEqual([
    { damageType: "core", amount: 1 },
    { damageType: "meat", amount: 1 },
  ]);
});

it("rejects malformed departure damage and loses no capability text", () => {
  const changed: typeof cardSpec = JSON.parse(JSON.stringify(cardSpec));
  changed.engine.lifecycle.on_own_runner_installation_departure_damage.packets[0]!.amount =
    0 as never;
  expect(() => assertCardSpecContract(changed)).toThrow(/positive amount/);
  expect(cardSpec.text.capabilityText[0]?.capabilityKey).toBe(
    cardSpec.engine.runnerUtilityLongtail.capabilityKey,
  );
  expect(cardSpec.text.localizations.de.capabilityText[0]?.capabilityKey).toBe(
    cardSpec.engine.runnerUtilityLongtail.capabilityKey,
  );
});
