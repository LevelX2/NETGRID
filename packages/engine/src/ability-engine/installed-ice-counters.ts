import {
  PUBLIC_COUNTER_MUTATION_SCHEMA_VERSION,
  type CardInstanceId,
  type CounterType,
  type GameState,
  type LegalAction,
  type PublicCounterMutation,
} from "@netgrid/shared";
import type {
  ActivatedCardAbilityImplementation,
  AddCurrentEncounterIceStrengthEffectImplementation,
} from "./definition-types";
import { CARD_IMPLEMENTATIONS } from "../card-implementations/registry";

/** Counter semantics belong to the declaration, never to live source copies. */
export function installedIceCounterStrength(
  state: GameState,
  iceId: CardInstanceId,
): number {
  const instance = state.cardInstances[iceId];
  if (
    !instance ||
    instance.zone.side !== "corp" ||
    instance.zone.zone !== "serverIce"
  )
    return 0;
  const byType = new Map<CounterType, number>();
  for (const implementation of CARD_IMPLEMENTATIONS) {
    for (const ability of implementation.abilities ?? []) {
      for (const effect of ability.effects) {
        if (
          effect.kind !== "add_current_encounter_ice_strength" ||
          !effect.runEndCounter
        )
          continue;
        const { counterType, counterEffect } = effect.runEndCounter;
        const existing = byType.get(counterType);
        if (
          existing !== undefined &&
          existing !== counterEffect.amountPerCounter
        )
          throw Error("ICE_COUNTER_STRENGTH_CONFLICT");
        byType.set(counterType, counterEffect.amountPerCounter);
      }
    }
  }
  return [...byType].reduce(
    (sum, [type, amount]) => sum + (instance.counters?.[type] ?? 0) * amount,
    0,
  );
}

/** Apply the declared floor only after ALL strength contributions on marked ICE. */
export function applyIceCounterStrengthMinimum(
  state: GameState,
  iceId: CardInstanceId,
  strength: number,
): number {
  const instance = state.cardInstances[iceId];
  if (
    !instance ||
    instance.zone.side !== "corp" ||
    instance.zone.zone !== "serverIce"
  )
    return strength;
  return applyDeclaredIceCounterMinimum(instance.counters, strength);
}

/** Shared with projections that can only add further strength reductions. */
export function applyDeclaredIceCounterMinimum(
  counters: Partial<Record<CounterType, number>> | undefined,
  strength: number,
): number {
  let result = strength;
  for (const implementation of CARD_IMPLEMENTATIONS) {
    for (const ability of implementation.abilities ?? []) {
      for (const effect of ability.effects) {
        if (
          effect.kind === "add_current_encounter_ice_strength" &&
          effect.runEndCounter &&
          (counters?.[effect.runEndCounter.counterType] ?? 0) > 0
        )
          result = Math.max(
            result,
            effect.runEndCounter.counterEffect.minimumStrength,
          );
      }
    }
  }
  return result;
}

export function sameFortIceCounterRemovalEffect(
  ability: ActivatedCardAbilityImplementation,
) {
  const effect = ability.effects[0];
  return ability.effects.length === 1 &&
    effect?.kind === "remove_all_counters_from_own_same_fort_ice"
    ? effect
    : undefined;
}

export function sameFortIceCounterTargets(
  state: GameState,
  sourceId: CardInstanceId,
  counterType: "strain",
): CardInstanceId[] {
  const source = state.cardInstances[sourceId];
  if (
    !source?.rezzed ||
    source.maintenance ||
    source.controller !== "corp" ||
    source.zone.side !== "corp" ||
    source.zone.zone !== "serverRoot"
  )
    return [];
  const serverId = source.zone.serverId;
  const server = state.corp.servers.find(
    (s) => s.id === serverId && s.root.includes(sourceId),
  );
  return (server?.ice ?? [])
    .filter((id) => {
      const target = state.cardInstances[id];
      return (
        target?.controller === "corp" &&
        target.zone.side === "corp" &&
        target.zone.zone === "serverIce" &&
        target.zone.serverId === serverId &&
        (target.counters?.[counterType] ?? 0) > 0
      );
    })
    .sort();
}

export function validateSameFortIceCounterRemoval(
  state: GameState,
  sourceId: CardInstanceId,
  action: LegalAction,
  counterType: "strain",
): CardInstanceId {
  const targetId = action.payload?.targetCardId as CardInstanceId;
  if (
    state.run ||
    state.activeSide !== "corp" ||
    state.phase !== "corp_action_phase" ||
    !sameFortIceCounterTargets(state, sourceId, counterType).includes(
      targetId,
    ) ||
    action.payload?.targetDefinitionId !==
      state.cardInstances[targetId]?.definitionId
  )
    throw Error("LOCAL_ICE_COUNTER_TARGET_INVALID");
  return targetId;
}

export function removeSameFortIceCounters(
  state: GameState,
  sourceId: CardInstanceId,
  targetId: CardInstanceId,
  counterType: "strain",
): PublicCounterMutation {
  if (
    state.run ||
    state.activeSide !== "corp" ||
    state.phase !== "corp_action_phase" ||
    !sameFortIceCounterTargets(state, sourceId, counterType).includes(targetId)
  )
    throw Error("LOCAL_ICE_COUNTER_TARGET_INVALID");
  const target = state.cardInstances[targetId]!;
  const amount = target.counters![counterType]!;
  if (!Number.isSafeInteger(amount) || amount <= 0)
    throw Error("LOCAL_ICE_COUNTER_AMOUNT_INVALID");
  const server = state.corp.servers.find((s) => s.ice.includes(targetId))!;
  const counters = { ...target.counters };
  delete counters[counterType];
  const { counters: _previous, ...rest } = target;
  state.cardInstances[targetId] = Object.keys(counters).length
    ? { ...rest, counters }
    : rest;
  return {
    schemaVersion: PUBLIC_COUNTER_MUTATION_SCHEMA_VERSION,
    operation: "remove",
    counterType,
    before: amount,
    amount,
    after: 0,
    scope: {
      kind: "installed_corp_card",
      serverId: server.id,
      area: "ice",
      positionKey: `ice:${server.ice.indexOf(targetId)}`,
    },
  };
}

export function recordRunEndIceCounter(
  state: GameState,
  sourceId: CardInstanceId,
  targetId: CardInstanceId,
  effect: AddCurrentEncounterIceStrengthEffectImplementation,
): void {
  if (!effect.runEndCounter) return;
  const delayed = effect.runEndCounter;
  if (
    delayed.counterType !== "strain" ||
    !Number.isSafeInteger(delayed.amount) ||
    delayed.amount <= 0 ||
    delayed.counterEffect.kind !== "ice_strength" ||
    delayed.counterEffect.minimumStrength !== 0 ||
    !Number.isSafeInteger(delayed.counterEffect.amountPerCounter) ||
    delayed.counterEffect.amountPerCounter >= 0
  )
    throw Error("RUN_END_ICE_COUNTER_CONTRACT_INVALID");
  const run = state.run;
  const source = state.cardInstances[sourceId],
    target = state.cardInstances[targetId];
  if (!run || run.encounteredIceId !== targetId || !source || !target)
    throw Error("RUN_END_ICE_COUNTER_BINDING_MISSING");
  run.runEndIceCounters = [
    ...(run.runEndIceCounters ?? []),
    {
      runId: run.runId,
      sourceCardInstanceId: sourceId,
      sourceDefinitionId: source.definitionId,
      targetIceId: targetId,
      targetDefinitionId: target.definitionId,
      activationStateVersion: state.stateVersion,
      counterType: effect.runEndCounter.counterType,
      amount: effect.runEndCounter.amount,
    },
  ];
}
