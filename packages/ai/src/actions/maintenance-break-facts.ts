import {
  canonicalCapabilityId,
  planningCardByDefinitionId,
} from "@netgrid/cards/planning";
import {
  visibleBreakerEncounterQuote,
  icebreakerStrengthMeetsRequirement,
} from "@netgrid/engine";
import type { AiDecisionInput, LegalAction } from "@netgrid/shared";
import { actionMatchesCurrentDecision } from "./current-legal-action";
import {
  currentEncounterCompleteSubroutineIndexes,
  currentEncounteredIceCard,
} from "../runtime/current-encounter";

/** A current canonical pump can prepare one complete, strength-bound overload.
 * These are Engine quote facts, not an action selection or a future offer. */
export function currentMaintenancePumpFacts(
  input: AiDecisionInput,
  action: LegalAction,
) {
  const source = input.playerView.own.rig?.find(
    (card) => card.instanceId === action.source,
  );
  const ice = currentEncounteredIceCard(input);
  const remaining = currentEncounterCompleteSubroutineIndexes(input);
  if (
    input.side !== "runner" ||
    input.playerView.run?.phase !== "encounter_ice" ||
    action.type !== "pump_breaker" ||
    !actionMatchesCurrentDecision(input, action) ||
    !source?.known ||
    !source.definitionId ||
    source.strength === undefined ||
    source.owner !== "runner" ||
    source.controller !== "runner" ||
    source.maintenance ||
    !ice?.known ||
    !ice.definitionId ||
    !ice.effectiveRunQuote ||
    !remaining?.size ||
    action.payload?.breakerId !== source.instanceId ||
    action.payload.iceId !== ice.instanceId ||
    action.costs.length !== 1 ||
    Object.keys(action.costs[0]!).some((key) => key !== "credits") ||
    action.payload.cardImplementationCapabilityBindingKind !==
      "card_spec_capability_key"
  )
    return undefined;
  const ability = planningCardByDefinitionId(
    source.definitionId,
  )?.engine.icebreakerAbilities?.find(
    (ability) =>
      ability.kind === "increase_strength" &&
      ability.capabilityKey === action.payload?.cardImplementationAbilityKey,
  );
  if (
    !ability ||
    action.abilityRef?.sourceCardInstanceId !== source.instanceId ||
    action.abilityRef.sourceAbilityId !==
      canonicalCapabilityId(source.definitionId, ability.capabilityKey) ||
    action.payload.cardImplementationAbilityId !==
      action.abilityRef.sourceAbilityId
  )
    return undefined;
  const quote = visibleBreakerEncounterQuote({
    breakerDefinitionId: source.definitionId,
    breakerInstanceId: source.instanceId,
    breakerStrength: source.strength,
    iceDefinitionId: ice.definitionId,
    iceInstanceId: ice.instanceId,
    iceGeometry: ice.effectiveRunQuote.iceGeometry,
    ...(source.selectedSubtype
      ? { selectedSubtype: source.selectedSubtype }
      : {}),
    ...(source.selectedTargetCardId
      ? { selectedTargetCardId: source.selectedTargetCardId }
      : {}),
    ...(ice.subtypes ? { iceSubtypes: ice.subtypes } : {}),
    subroutines: ice.effectiveRunQuote.subroutines,
  });
  if (
    !quote ||
    (ice.effectiveRunQuote.effectiveStrength - quote.effectiveStrength) *
      Number(action.payload?.pumpStrengthAmount) <=
      0 ||
    !quote.pumpOptions.some(
      (option) =>
        option.creditCost === action.costs[0]!.credits &&
        option.strengthGain === action.payload?.pumpStrengthAmount,
    )
  )
    return undefined;
  const options = quote.breakOptions.filter(
    (option) =>
      option.strengthRequirement !== "ignore" &&
      !icebreakerStrengthMeetsRequirement(
        quote.effectiveStrength,
        ice.effectiveRunQuote!.effectiveStrength,
        option.strengthRequirement,
      ) &&
      option.maximumSubroutinesPerUse >= remaining.size &&
      [...remaining].every((index) =>
        option.breakableSubroutineIndexes.includes(index),
      ) &&
      option.consequences.length === 1 &&
      option.consequences[0]?.kind === "enter_maintenance",
  );
  if (!options.length) return undefined;
  return {
    sourceCardInstanceId: source.instanceId,
    subroutineIndexes: [...remaining],
    breakCreditCost:
      Math.min(...options.map((option) => option.creditCost)) +
      remaining.size *
        (ice.effectiveRunQuote.breakSubroutineAdditionalCostPerSubroutine ?? 0),
  };
}

/** Current Engine offer only. No valuation, choice, or fabricated action. */
export function currentMaintenanceBreakFacts(
  input: AiDecisionInput,
  action: LegalAction,
) {
  if (!action.costs.some((cost) => cost.maintenanceSourceCardId !== undefined))
    return undefined;
  const source = input.playerView.own.rig?.find(
    (card) => card.instanceId === action.source,
  );
  const ice = currentEncounteredIceCard(input);
  const remaining = currentEncounterCompleteSubroutineIndexes(input);
  const indexes =
    action.subroutineIndexes ??
    (typeof action.payload?.subroutineIndex === "number"
      ? [action.payload.subroutineIndex]
      : []);
  if (
    input.side !== "runner" ||
    input.playerView.run?.phase !== "encounter_ice" ||
    !actionMatchesCurrentDecision(input, action) ||
    action.type !== "break_subroutine" ||
    action.payload?.breakerId !== action.source ||
    !source ||
    source.known !== true ||
    source.owner !== "runner" ||
    source.controller !== "runner" ||
    source.maintenance === true ||
    !source.definitionId ||
    source.strength === undefined ||
    !ice?.known ||
    !ice.definitionId ||
    !ice.effectiveRunQuote ||
    ice.instanceId !== action.payload.iceId ||
    ice.definitionId !== action.payload.targetIceDefinitionId ||
    indexes.length === 0 ||
    new Set(indexes).size !== indexes.length ||
    indexes.some(
      (index) =>
        !Number.isSafeInteger(index) || index < 0 || !remaining?.has(index),
    ) ||
    action.costs.length !== 2 ||
    Object.keys(action.costs[0]!).some((key) => key !== "credits") ||
    Object.keys(action.costs[1]!).length !== 1 ||
    action.costs[1]!.maintenanceSourceCardId !== source.instanceId ||
    action.payload.cardImplementationCapabilityBindingKind !==
      "card_spec_capability_key"
  )
    return undefined;
  const definition = planningCardByDefinitionId(source.definitionId);
  const ability = definition?.engine.icebreakerAbilities
    ?.filter((ability) => ability.kind === "break_subroutine")
    .find(
      (ability) =>
        ability.capabilityKey ===
          action.payload?.cardImplementationAbilityKey &&
        ability.additionalCost?.kind === "enter_maintenance" &&
        ability.additionalCost.amount === 1 &&
        ability.cost.kind === "credit",
    );
  if (
    !ability ||
    action.abilityRef?.sourceCardInstanceId !== source.instanceId ||
    action.abilityRef.sourceAbilityId !==
      canonicalCapabilityId(source.definitionId, ability.capabilityKey) ||
    action.payload.cardImplementationAbilityId !==
      action.abilityRef.sourceAbilityId
  )
    return undefined;
  const maximum =
    ability.breakTarget !== undefined
      ? Number.MAX_SAFE_INTEGER
      : (ability.count ?? 1);
  const grouped = maximum > 1;
  if (
    indexes.length > maximum ||
    (grouped
      ? !Array.isArray(action.subroutineIndexes) ||
        action.payload.subroutineIndex !== undefined
      : action.subroutineIndexes !== undefined)
  )
    return undefined;
  const quote = visibleBreakerEncounterQuote({
    breakerDefinitionId: source.definitionId,
    breakerInstanceId: source.instanceId,
    breakerStrength: source.strength,
    ...(source.selectedSubtype
      ? { selectedSubtype: source.selectedSubtype }
      : {}),
    ...(source.selectedTargetCardId
      ? { selectedTargetCardId: source.selectedTargetCardId }
      : {}),
    iceDefinitionId: ice.definitionId,
    iceInstanceId: ice.instanceId,
    ...(ice.subtypes ? { iceSubtypes: ice.subtypes } : {}),
    iceGeometry: ice.effectiveRunQuote.iceGeometry,
    subroutines: ice.effectiveRunQuote.subroutines,
  });
  const options = quote?.breakOptions.filter(
    (option) =>
      option.strengthRequirement === ability.strengthRequirement &&
      option.maximumSubroutinesPerUse === maximum &&
      indexes.every((index) =>
        option.breakableSubroutineIndexes.includes(index),
      ) &&
      (ability.breakTarget !== "all_matching_subroutines" ||
        option.breakableSubroutineIndexes
          .filter((index) => remaining!.has(index))
          .every((index) => indexes.includes(index))) &&
      option.consequences.length === 1 &&
      option.consequences[0]?.kind === "enter_maintenance" &&
      option.creditCost === ability.cost.amount,
  );
  if (
    options?.length !== 1 ||
    !icebreakerStrengthMeetsRequirement(
      quote!.effectiveStrength,
      ice.effectiveRunQuote.effectiveStrength,
      ability.strengthRequirement,
    ) ||
    indexes.some(
      (index) => ice.effectiveRunQuote!.subroutines[index] === undefined,
    ) ||
    action.costs[0]!.credits !==
      options[0]!.creditCost +
        indexes.length *
          (ice.effectiveRunQuote.breakSubroutineAdditionalCostPerSubroutine ??
            0)
  )
    return undefined;
  return {
    sourceCardInstanceId: source.instanceId,
    sourceDefinitionId: source.definitionId,
    iceInstanceId: ice.instanceId,
    subroutineIndexes: [...indexes],
    creditCost: action.costs[0]!.credits!,
  };
}
