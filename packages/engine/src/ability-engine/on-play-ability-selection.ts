import {
  canonicalCapabilityId,
  engineCardByDefinitionId,
} from "@netgrid/cards/engine";
import type { CardDefinition, LegalAction } from "@netgrid/shared";
import {
  CardCapabilityBindingError,
  onPlayAbilityBindingForDefinition,
  onPlayAbilityForCapabilityIdentity,
  type OnPlayAbilityBinding,
  type CardCapabilityAuthoritySources,
} from "./card-capability-binding";

const DEFAULT_SOURCES: CardCapabilityAuthoritySources = {
  engineCardForDefinitionId: engineCardByDefinitionId,
};

/** Closed alternatives: one public fixed gain or preventable damage packet.
 * Other effect sequences keep their existing single-capability entry points. */
export function selectableOnPlayBindings(
  definition: CardDefinition,
  sources: CardCapabilityAuthoritySources = DEFAULT_SOURCES,
): readonly OnPlayAbilityBinding[] | undefined {
  const abilities =
    sources
      .engineCardForDefinitionId(definition.id)
      ?.engine.abilities?.filter((ability) => ability.kind === "on_play") ?? [];
  if (!abilities.some((ability) => ability.playSelection === "choose_one"))
    return;
  if (
    definition.side !== "corp" ||
    definition.type !== "operation" ||
    abilities.length < 2 ||
    abilities.some((ability) => {
      const effect = ability.effects[0];
      return (
        ability.playSelection !== "choose_one" ||
        ability.costs !== "printed" ||
        ability.sourceDisposition !== undefined ||
        (ability.condition !== undefined &&
          ability.condition.kind !== "runner_is_tagged") ||
        ability.effects.length !== 1 ||
        !effect ||
        !("amount" in effect) ||
        !Number.isSafeInteger(effect.amount) ||
        Number(effect.amount) <= 0 ||
        effect.visibility !== "public" ||
        (effect.kind === "gain_credits"
          ? effect.recipient !== "controller" ||
            effect.condition !== undefined ||
            effect.per !== undefined
          : effect.kind !== "damage" ||
            effect.recipient !== "runner" ||
            effect.preventable !== true)
      );
    })
  )
    throw Object.assign(new Error("Unsupported on-play selection contract."), {
      code: "unsupported_on_play_selection",
      owner: "selectableOnPlayBindings",
    });
  return abilities.map((ability) => ({
    kind: "card_spec_capability_key",
    ability: ability as unknown as OnPlayAbilityBinding["ability"],
    capabilityKey: ability.capabilityKey,
    sourceAbilityId: canonicalCapabilityId(
      definition.id,
      ability.capabilityKey,
    ),
  }));
}

export function selectedOnPlayBinding(
  definition: CardDefinition,
  action: LegalAction,
  sources: CardCapabilityAuthoritySources = DEFAULT_SOURCES,
): OnPlayAbilityBinding | undefined {
  const modes = selectableOnPlayBindings(definition, sources);
  if (!modes) return onPlayAbilityBindingForDefinition(definition, sources);
  const binding = modes.find(
    (mode) =>
      mode.sourceAbilityId === action.abilityRef?.sourceAbilityId &&
      mode.sourceAbilityId === action.payload?.cardImplementationAbilityId &&
      mode.capabilityKey === action.payload?.cardImplementationAbilityKey,
  );
  if (
    !binding ||
    action.abilityRef?.sourceCardInstanceId !== action.source ||
    action.payload?.cardId !== action.source ||
    action.payload?.cardImplementationCapabilityBindingKind !==
      "card_spec_capability_key" ||
    !onPlayAbilityForCapabilityIdentity(
      definition,
      {
        kind: "card_spec_capability_key",
        sourceCapabilityId: binding.sourceAbilityId,
      },
      sources,
    )
  )
    throw new CardCapabilityBindingError(
      "invalid_canonical_ability_binding",
      "Die Operation benötigt genau einen gebundenen Spielmodus.",
    );
  return binding;
}
