import {
  parseCanonicalCapabilityId,
  engineCardByDefinitionId,
} from "@netgrid/cards/engine";
import type { ChoiceRequest, GameState } from "@netgrid/shared";
import { assertAdvancementDistributionEffect } from "../../mechanics/advancement-distribution";
import type { DistributeAdvancementCountersEffectImplementation } from "../../ability-engine/definition-types";

/** A paid effect keeps its mechanical binding even after its source leaves active play. */
export function assertAdvancementDistributionBinding(
  state: GameState,
  choice: ChoiceRequest,
): DistributeAdvancementCountersEffectImplementation {
  const receipt = choice.advancementDistribution;
  if (
    !receipt ||
    !receipt.effect ||
    !receipt.originActionId ||
    !choice.sourceCardInstanceId ||
    state.cardInstances[choice.sourceCardInstanceId]?.definitionId !==
      choice.sourceCardDefinitionId ||
    !Number.isSafeInteger(receipt.effectIndex) ||
    receipt.effectIndex < 0
  )
    throw Error("advancement_distribution_receipt_invalid");
  if (
    choice.continuation?.family === "corp_advancement_counter" &&
    choice.continuation.originActionId !== receipt.originActionId
  )
    throw Error("advancement_distribution_origin_binding_invalid");
  const identity = parseCanonicalCapabilityId(receipt.sourceAbilityId);
  const ability = engineCardByDefinitionId(
    identity.cardDefinitionId,
  )?.engine.abilities?.find((a) => a.capabilityKey === identity.capabilityKey);
  const effect = ability?.effects[receipt.effectIndex];
  if (
    identity.cardDefinitionId !== choice.sourceCardDefinitionId ||
    effect?.kind !== "distribute_advancement_counters" ||
    effect.amount !== receipt.effect.amount ||
    effect.distribution !== receipt.effect.distribution ||
    effect.installedSinceTurnStart !== receipt.effect.installedSinceTurnStart ||
    effect.sameServerAsSource !== receipt.effect.sameServerAsSource ||
    (effect.sameServerAsSource &&
      (!receipt.sourceServerId ||
        choice.continuation?.family !== "corp_advancement_counter" ||
        choice.continuation.sourceServerId !== receipt.sourceServerId))
  )
    throw Error("advancement_distribution_capability_binding_invalid");
  assertAdvancementDistributionEffect(effect);
  return effect;
}
