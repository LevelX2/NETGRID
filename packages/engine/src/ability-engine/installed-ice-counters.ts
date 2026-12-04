import {
  PUBLIC_COUNTER_MUTATION_SCHEMA_VERSION,
  type CardInstanceId,
  type CardDefinitionId,
  type CounterType,
  type GameState,
  type LegalAction,
  type PublicCounterMutation,
} from "@netgrid/shared";
import type {
  ActivatedCardAbilityImplementation,
  RemoveIceCountersEffectImplementation,
  AddCurrentEncounterIceStrengthEffectImplementation,
} from "./definition-types";
import { isCurrentTemporaryIceEncounter } from "../mechanics/temporary-ice-encounter";
import { CARD_IMPLEMENTATIONS } from "../card-implementations/registry";

/** Counter semantics belong to the declaration, never to live source copies. */
export function installedIceCounterStrength(
  state: GameState,
  iceId: CardInstanceId,
): number {
  const instance = state.cardInstances[iceId];
  if (
    !instance ||
    (!(instance.zone.side === "corp" && instance.zone.zone === "serverIce") &&
      !isCurrentTemporaryIceEncounter(state, iceId))
  )
    return 0;
  const byType = new Map<CounterType, number>();
  const register = (type: CounterType, amount: number) => {
    const existing = byType.get(type);
    if (existing !== undefined && existing !== amount)
      throw Error("ICE_COUNTER_STRENGTH_CONFLICT");
    byType.set(type, amount);
  };
  for (const implementation of CARD_IMPLEMENTATIONS) {
    const entry = implementation.iceEncounter;
    if (entry?.kind === "optional_counter_for_subroutine")
      register(entry.counterType, entry.counterEffect.amountPerCounter);
    if (entry?.kind === "optional_strength_with_encounter_end_counter") {
      const counter = entry.effect.encounterEndCounter;
      register(counter.counterType, counter.counterEffect.amountPerCounter);
    }
    for (const ability of implementation.abilities ?? []) {
      for (const effect of ability.effects) {
        if (
          effect.kind !== "add_current_encounter_ice_strength" ||
          !effect.encounterEndCounter
        )
          continue;
        const { counterType, counterEffect } = effect.encounterEndCounter;
        register(counterType, counterEffect.amountPerCounter);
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
    (!(instance.zone.side === "corp" && instance.zone.zone === "serverIce") &&
      !isCurrentTemporaryIceEncounter(state, iceId))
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
    const entry = implementation.iceEncounter;
    if (
      entry?.kind === "optional_counter_for_subroutine" &&
      (counters?.[entry.counterType] ?? 0) > 0
    )
      result = Math.max(result, entry.counterEffect.minimumStrength);
    if (
      entry?.kind === "optional_strength_with_encounter_end_counter" &&
      (counters?.[entry.effect.encounterEndCounter.counterType] ?? 0) > 0
    )
      result = Math.max(
        result,
        entry.effect.encounterEndCounter.counterEffect.minimumStrength,
      );
    for (const ability of implementation.abilities ?? []) {
      for (const effect of ability.effects) {
        if (
          effect.kind === "add_current_encounter_ice_strength" &&
          effect.encounterEndCounter &&
          (counters?.[effect.encounterEndCounter.counterType] ?? 0) > 0
        )
          result = Math.max(
            result,
            effect.encounterEndCounter.counterEffect.minimumStrength,
          );
      }
    }
  }
  return result;
}

export function iceCounterRemovalEffect(
  ability: ActivatedCardAbilityImplementation,
) {
  const effect = ability.effects[0];
  return ability.effects.length === 1 &&
    (effect?.kind === "remove_all_counters_from_own_same_fort_ice" ||
      effect?.kind === "remove_all_counters_from_own_ice")
    ? effect
    : undefined;
}

export function iceCounterTargets(
  state: GameState,
  sourceId: CardInstanceId,
  effect: RemoveIceCountersEffectImplementation,
): CardInstanceId[] {
  const source = state.cardInstances[sourceId];
  if (!source || source.controller !== "corp" || source.maintenance) return [];
  const allForts = effect.kind === "remove_all_counters_from_own_ice";
  if (allForts) {
    if (
      source.zone.side !== "corp" ||
      source.zone.zone !== "scoreArea" ||
      !state.corp.scoreArea.includes(sourceId)
    )
      return [];
  } else if (
    !source.rezzed ||
    source.zone.side !== "corp" ||
    source.zone.zone !== "serverRoot" ||
    !state.corp.servers.some(
      (s) =>
        s.root.includes(sourceId) &&
        source.zone.side === "corp" &&
        source.zone.zone === "serverRoot" &&
        s.id === source.zone.serverId,
    )
  )
    return [];
  return state.corp.servers
    .filter(
      (server) =>
        allForts ||
        (source.zone.side === "corp" &&
          source.zone.zone === "serverRoot" &&
          source.zone.serverId === server.id),
    )
    .flatMap((server) =>
      server.ice.filter((id) => {
        const target = state.cardInstances[id];
        return (
          target?.controller === "corp" &&
          target.zone.side === "corp" &&
          target.zone.zone === "serverIce" &&
          target.zone.serverId === server.id &&
          (target.counters?.[effect.counterType] ?? 0) > 0
        );
      }),
    )
    .sort();
}

export function validateIceCounterRemoval(
  state: GameState,
  sourceId: CardInstanceId,
  action: LegalAction,
  effect: RemoveIceCountersEffectImplementation,
): CardInstanceId {
  const targetId = action.payload?.targetCardId as CardInstanceId;
  if (
    state.run ||
    state.activeSide !== "corp" ||
    state.phase !== "corp_action_phase" ||
    !iceCounterTargets(state, sourceId, effect).includes(targetId) ||
    action.payload?.targetDefinitionId !==
      state.cardInstances[targetId]?.definitionId
  )
    throw Error("ICE_COUNTER_TARGET_INVALID");
  return targetId;
}

export function removeIceCounters(
  state: GameState,
  sourceId: CardInstanceId,
  targetId: CardInstanceId,
  effect: RemoveIceCountersEffectImplementation,
): PublicCounterMutation {
  if (
    state.run ||
    state.activeSide !== "corp" ||
    state.phase !== "corp_action_phase" ||
    !iceCounterTargets(state, sourceId, effect).includes(targetId)
  )
    throw Error("ICE_COUNTER_TARGET_INVALID");
  const counterType = effect.counterType;
  const target = state.cardInstances[targetId]!;
  const amount = target.counters![counterType]!;
  if (!Number.isSafeInteger(amount) || amount <= 0)
    throw Error("ICE_COUNTER_AMOUNT_INVALID");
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

export function recordEncounterEndIceCounter(
  state: GameState,
  sourceId: CardInstanceId,
  targetId: CardInstanceId,
  effect: AddCurrentEncounterIceStrengthEffectImplementation,
): void {
  if (!effect.encounterEndCounter) return;
  const delayed = effect.encounterEndCounter;
  if (
    delayed.counterType !== "strain" ||
    !Number.isSafeInteger(delayed.amount) ||
    delayed.amount <= 0 ||
    delayed.counterEffect.kind !== "ice_strength" ||
    delayed.counterEffect.minimumStrength !== 0 ||
    !Number.isSafeInteger(delayed.counterEffect.amountPerCounter) ||
    delayed.counterEffect.amountPerCounter >= 0
  )
    throw Error("ENCOUNTER_END_ICE_COUNTER_CONTRACT_INVALID");
  const run = state.run;
  const source = state.cardInstances[sourceId],
    target = state.cardInstances[targetId];
  if (!run || run.encounteredIceId !== targetId || !source || !target)
    throw Error("ENCOUNTER_END_ICE_COUNTER_BINDING_MISSING");
  run.encounterEndIceCounters = [
    ...(run.encounterEndIceCounters ?? []),
    {
      runId: run.runId,
      sourceCardInstanceId: sourceId,
      sourceDefinitionId: source.definitionId,
      targetIceId: targetId,
      targetDefinitionId: target.definitionId,
      activationStateVersion: state.stateVersion,
      counterType: effect.encounterEndCounter.counterType,
      amount: effect.encounterEndCounter.amount,
    },
  ];
}

type EncounterEndCounterChange = {
  sourceCardInstanceId: CardInstanceId;
  sourceDefinitionId: CardDefinitionId;
  targetIceId: CardInstanceId;
  counterType: "strain";
  before: number;
  after: number;
};
/** Resolved once with the encounter's expiring boost, even after source loss. */
export function resolveEncounterEndIceCounters(
  state: GameState,
): EncounterEndCounterChange[] {
  const run = state.run;
  if (!run) throw Error("ENCOUNTER_END_ICE_COUNTER_RUN_MISSING");
  const changes: EncounterEndCounterChange[] = [];
  for (const record of run.encounterEndIceCounters ?? []) {
    const target = state.cardInstances[record.targetIceId];
    if (
      record.runId !== run.runId ||
      record.targetIceId !== run.encounteredIceId ||
      !target ||
      target.definitionId !== record.targetDefinitionId ||
      (!(
        target.zone.side === "corp" &&
        target.zone.zone === "serverIce" &&
        state.corp.servers.some((s) => s.ice.includes(record.targetIceId))
      ) &&
        !isCurrentTemporaryIceEncounter(state, record.targetIceId))
    )
      throw Error("ENCOUNTER_END_ICE_COUNTER_BINDING_INVALID");
    const before = target.counters?.[record.counterType] ?? 0;
    const after = before + record.amount;
    if (
      !Number.isSafeInteger(before) ||
      before < 0 ||
      !Number.isSafeInteger(after) ||
      after <= before
    )
      throw Error("ENCOUNTER_END_ICE_COUNTER_AMOUNT_INVALID");
    state.cardInstances[record.targetIceId] = {
      ...target,
      counters: { ...target.counters, [record.counterType]: after },
    };
    changes.push({
      sourceCardInstanceId: record.sourceCardInstanceId,
      sourceDefinitionId: record.sourceDefinitionId,
      targetIceId: record.targetIceId,
      counterType: record.counterType,
      before,
      after,
    });
  }
  delete run.encounterEndIceCounters;
  return changes;
}
