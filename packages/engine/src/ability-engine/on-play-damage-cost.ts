import type {
  CardDefinition,
  CardInstanceId,
  GameState,
  LegalAction,
} from "@netgrid/shared";
import type {
  DamageEffectImplementation,
  OnPlayCardAbilityImplementation,
} from "./definition-types";
import type { CardImplementationRuntimeDependencies } from "./card-implementation-runtime-dependency-types";
import { executeCardImplementationEffects } from "./effect-interpreter";

/** A damage price is paid by suffering damage, including a possible flatline.
 * It is never a chosen discard or a minimum-grip eligibility condition. */
export function onPlayDamageCost(
  ability: OnPlayCardAbilityImplementation,
): DamageEffectImplementation | undefined {
  const amount =
    ability.costs === "printed"
      ? undefined
      : ability.costs.additionalUnpreventableNetDamage;
  if (amount === undefined) return;
  if (!Number.isSafeInteger(amount) || amount <= 0)
    throw Object.assign(new Error("on_play_damage_cost_invalid"), {
      code: "on_play_damage_cost_invalid",
      owner: "onPlayDamageCost",
      amount,
    });
  return {
    kind: "damage",
    recipient: "runner",
    damageType: "net",
    amount,
    preventable: false,
    visibility: "public",
  };
}

export function payOnPlayDamageCost(
  deps: CardImplementationRuntimeDependencies,
  state: GameState,
  action: LegalAction,
  definition: CardDefinition,
  cardId: CardInstanceId,
  ability: OnPlayCardAbilityImplementation,
  sourceCapabilityKey: string,
): boolean {
  const cost = onPlayDamageCost(ability);
  if (!cost) return false;
  const result = executeCardImplementationEffects(
    state,
    {
      sourceCardId: cardId,
      sourceDefinitionId: definition.id,
      sourceTitle: definition.title,
      sourceCapabilityKey,
      controller: deps.mustInstance(state.cardInstances, cardId).controller,
      effectIndexOffset: -1,
      unpreventableDamageRunner: (damageType, amount) =>
        deps.unpreventableDamageRunner(
          state,
          action,
          definition.id,
          damageType,
          amount,
        ),
    },
    [cost],
  );
  action.payload = { ...action.payload, ...result.publicPayload };
  deps.appendResolvedEffectsToPayload(action, result.resolvedEffects);
  return true;
}
