import { expect, it } from "vitest";
import { assertCardSpecContract } from "../../../packages/cards/src/card-spec-validation";
import { cardSpec } from "../../../packages/cards/src/specs/maintenance-window/mw_r51_through-the-sparks.card-spec";
import { onPlayDamageCost } from "../../../packages/engine/src/ability-engine/on-play-damage-cost";

it("keeps the approved bilingual texts and bound production identity in a valid CardSpec", () => {
  expect(() => assertCardSpecContract(cardSpec)).not.toThrow();
  expect(cardSpec.identity.cardDefinitionId).toBe(731);
  expect(cardSpec.identity.title).toBe("Through the Sparks");
  expect(cardSpec.text.localizations.de.title).toBe("Durch die Funken");
  expect(Object.keys(cardSpec.text.localizations)).toEqual(["de"]);
  expect(cardSpec.rules.references[0]!.reference).toBe(
    "studio:card:f7597447-4637-43d4-9248-9b1f676b4197-idea-615eaec2-ad02-4e75-ac6e-e85bdb01ce2f:36d004f72a77a3b857bb2c58cc58763bb8a8c9b266c66769b14682a809574e13",
  );
  expect(cardSpec.printings[0]).toMatchObject({
    printingId: "maintenance_window_mw-r51",
    collectorNumber: "MW-R51",
    rarity: "rare",
  });
  expect(cardSpec.text.rulesText).toBe(
    "As an additional cost to play this card, suffer 1 unpreventable net damage.\nChoose HQ or R&D and make a run on that data fort.\nIf that run is successful on the chosen data fort, access 2 additional cards stored there.",
  );
  expect(cardSpec.text.localizations.de.rulesText).toBe(
    "Als zusätzliche Spielkosten erleide 1 unverhinderbaren Netzschaden.\nWähle HQ oder F&E und starte einen Run auf dieses Datenfort.\nWenn dieser Run auf dem gewählten Datenfort erfolgreich ist, greife auf 2 zusätzliche dort gespeicherte Karten zu.",
  );
});
it("validates the shared damage price independently of extra actions and rejects invalid amounts", () => {
  const ability = cardSpec.engine.abilities[0]!;
  expect(onPlayDamageCost(ability)).toMatchObject({
    damageType: "net",
    amount: 1,
    preventable: false,
  });
  expect(onPlayDamageCost({ ...ability, costs: "printed" })).toBeUndefined();
  expect(
    onPlayDamageCost({
      ...ability,
      costs: {
        kind: "printed",
        additionalClicks: 1,
        additionalUnpreventableNetDamage: 2,
      },
    }),
  ).toMatchObject({ amount: 2 });
  for (const amount of [0, -1, 0.5, NaN])
    expect(() =>
      onPlayDamageCost({
        ...ability,
        costs: {
          kind: "printed",
          additionalClicks: 0,
          additionalUnpreventableNetDamage: amount,
        },
      }),
    ).toThrow("on_play_damage_cost_invalid");
});
