import { addCardCounter, cardCounter } from "../state/turn-flags-counters";
import { publicCounterMutation } from "../../mechanics/public-counter-mutations";
import type {
  CardInstanceId,
  GameState,
  LegalAction,
  SubroutineDefinition,
} from "@netgrid/shared";
import { CARD_DEFINITIONS_BY_ID } from "../../card-definitions";
import { cardImplementationForDefinitionId } from "../../card-implementations/registry";
import { addCurrentEncounterIceCounters } from "../../ability-engine/installed-ice-counters";

/** Resolve once at actual encounter completion; bypass, empty or partially broken ICE is not full break evidence. */
export function applyEncounterCompletionIceCounters(
  state: GameState,
  subroutines: readonly SubroutineDefinition[],
  action?: LegalAction,
): void {
  const run = state.run;
  const iceId = run?.encounteredIceId;
  if (
    !run ||
    !iceId ||
    subroutines.length === 0 ||
    !subroutines.every((_, index) =>
      run.brokenSubroutineIndexes.includes(index),
    )
  )
    return;
  const ice = state.cardInstances[iceId];
  if (!ice) throw Error("ENCOUNTER_COUNTER_ICE_BINDING_MISSING");
  const target = CARD_DEFINITIONS_BY_ID[ice.definitionId];
  if (!target || target.type !== "ice")
    throw Error("ENCOUNTER_COUNTER_ICE_DEFINITION_INVALID");
  const sources: CardInstanceId[] = [];
  if (
    cardImplementationForDefinitionId(ice.definitionId)
      ?.encounterCompletionIceCounters?.when === "all_subroutines_broken"
  )
    sources.push(iceId);

  const breakSources = run.breakerState?.brokenSubroutineBreakerByIndex;
  const breakerId = breakSources?.[0];
  const breaker = breakerId ? state.cardInstances[breakerId] : undefined;
  if (
    breakerId &&
    breaker?.controller === "runner" &&
    breaker.faceup &&
    !breaker.maintenance &&
    state.runner.rig.programs.includes(breakerId) &&
    subroutines.every((_, index) => breakSources?.[index] === breakerId) &&
    cardImplementationForDefinitionId(breaker.definitionId)
      ?.encounterCompletionIceCounters?.when ===
      "all_subroutines_broken_by_source"
  )
    sources.push(breakerId);

  for (const sourceId of sources) {
    if (!action) throw Error("ENCOUNTER_COUNTER_ACTION_MISSING");
    const source = state.cardInstances[sourceId]!;
    const definition = CARD_DEFINITIONS_BY_ID[source.definitionId];
    const rule = cardImplementationForDefinitionId(
      source.definitionId,
    )?.encounterCompletionIceCounters;
    if (!definition || !rule)
      throw Error("ENCOUNTER_COUNTER_SOURCE_BINDING_INVALID");
    const mutation = addCurrentEncounterIceCounters(
      state,
      iceId,
      rule.counterType,
      rule.amount,
    );
    const effect = {
      effectId: `encounter-full-break-counter:${run.runId}:${state.stateVersion}:${sourceId}`,
      kind: "counter_change",
      visibility: rule.visibility,
      reason: "card_resolver",
      side: source.controller,
      sourceDefinitionId: definition.id,
      sourceTitle: definition.title,
      cardDefinitionId: target.id,
      cardTitle: target.title,
      counterType: rule.counterType,
      addedCounterAmount: rule.amount,
      remainingCounters: mutation.after,
      counterMutation: mutation,
    } as const;
    (action.resolvedEffects ??= []).push(effect);
    if (rule.sourceStrain !== undefined) {
      const before = cardCounter(state, sourceId, rule.counterType);
      addCardCounter(state, sourceId, rule.counterType, rule.sourceStrain);
      const after = cardCounter(state, sourceId, rule.counterType);
      action.resolvedEffects.push({
        ...effect,
        effectId: `${effect.effectId}:source`,
        cardDefinitionId: definition.id,
        cardTitle: definition.title,
        addedCounterAmount: rule.sourceStrain,
        remainingCounters: after,
        counterMutation: publicCounterMutation({
          operation: "add",
          counterType: rule.counterType,
          scope: {
            kind: "public_card",
            side: "runner",
            cardInstanceId: sourceId,
          },
          before,
          after,
        }),
      });
    }
  }
}
