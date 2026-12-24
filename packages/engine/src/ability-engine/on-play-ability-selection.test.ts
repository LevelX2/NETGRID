import { describe, expect, it } from "vitest";
import {
  engineCardByDefinitionId,
  canonicalCapabilityId,
  capabilityKey,
  type EngineCardView,
} from "@netgrid/cards/engine";
import { CARD_DEFINITIONS_BY_ID } from "../card-definitions";
import type { OnPlayCardAbilityImplementation } from "./definition-types";
import { selectableOnPlayBindings } from "./on-play-ability-selection";

const definition = CARD_DEFINITIONS_BY_ID[727]!;
const authority = engineCardByDefinitionId(727)!;
function sources(abilities: OnPlayCardAbilityImplementation[]) {
  return {
    engineCardForDefinitionId: () =>
      ({
        ...authority,
        engine: { ...authority.engine, abilities },
      }) as unknown as EngineCardView,
  };
}
function modes() {
  return structuredClone(
    authority.engine.abilities,
  ) as unknown as OnPlayCardAbilityImplementation[];
}
describe("explicit on-play alternatives", () => {
  it.each(["net", "meat", "core"] as const)(
    "keeps %s damage and arbitrary positive amounts bound independently of order",
    (damageType) => {
      const abilities = modes();
      abilities[0]!.effects = [
        {
          kind: "gain_credits",
          recipient: "controller",
          amount: 7,
          visibility: "public",
        },
      ];
      abilities[1]!.effects = [
        {
          kind: "damage",
          recipient: "runner",
          damageType,
          amount: 2,
          preventable: true,
          visibility: "public",
        },
      ];
      const forward = selectableOnPlayBindings(definition, sources(abilities))!;
      const reverse = selectableOnPlayBindings(
        definition,
        sources(abilities.reverse()),
      )!;
      expect(reverse.map((binding) => binding.sourceAbilityId)).toEqual(
        forward.map((binding) => binding.sourceAbilityId).reverse(),
      );
      expect(reverse[0]).toMatchObject({
        capabilityKey: "on_play_tagged_damage",
        sourceAbilityId: canonicalCapabilityId(definition.id, capabilityKey("on_play_tagged_damage")),
      });
      expect(reverse[1]).toMatchObject({
        capabilityKey: "on_play_income",
        sourceAbilityId: canonicalCapabilityId(definition.id, capabilityKey("on_play_income")),
      });
      expect(reverse[0]!.ability.effects[0]).toMatchObject({
        kind: "damage",
        damageType,
        amount: 2,
      });
      expect(reverse[1]!.ability.effects[0]).toMatchObject({
        kind: "gain_credits",
        amount: 7,
      });
    },
  );
  it("fails closed on implicit alternatives, hidden effects, zero amounts and unsupported continuations", () => {
    const invalid = [
      (a: OnPlayCardAbilityImplementation[]) => {
        delete a[1]!.playSelection;
      },
      (a: OnPlayCardAbilityImplementation[]) => {
        a.pop();
      },
      (a: OnPlayCardAbilityImplementation[]) => {
        a[0]!.effects[0]!.visibility = "hidden_info_barrier";
      },
      (a: OnPlayCardAbilityImplementation[]) => {
        a[0]!.effects = [
          {
            kind: "gain_credits",
            recipient: "controller",
            amount: 0,
            visibility: "public",
          },
        ];
      },
      (a: OnPlayCardAbilityImplementation[]) => {
        a[0]!.effects.push(a[1]!.effects[0]!);
      },
      (a: OnPlayCardAbilityImplementation[]) => {
        a[0]!.costs = { kind: "printed", additionalClicks: 1 };
      },
    ];
    for (const change of invalid) {
      const abilities = modes();
      change(abilities);
      expect(() =>
        selectableOnPlayBindings(definition, sources(abilities)),
      ).toThrow(
        expect.objectContaining({ code: "unsupported_on_play_selection" }),
      );
    }
    expect(() =>
      selectableOnPlayBindings(
        { ...definition, side: "runner", type: "event" },
        sources(modes()),
      ),
    ).toThrow();
    const single = modes().slice(0, 1);
    delete single[0]!.playSelection;
    expect(
      selectableOnPlayBindings(definition, sources(single)),
    ).toBeUndefined();
  });
});
