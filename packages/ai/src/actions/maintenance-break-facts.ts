import { canonicalCapabilityId } from "@netgrid/cards";
import { planningCardByDefinitionId } from "@netgrid/cards/planning";
import { visibleBreakerEncounterQuote } from "@netgrid/engine";
import type { AiDecisionInput, LegalAction } from "@netgrid/shared";
import { actionMatchesCurrentDecision } from "./current-legal-action";
import {
  currentEncounterCompleteSubroutineIndexes,
  currentEncounteredIceCard,
} from "../runtime/current-encounter";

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
  const ice = currentEncounteredIceCard(input),
    index = action.payload?.subroutineIndex;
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
    typeof index !== "number" ||
    !Number.isSafeInteger(index) ||
    index < 0 ||
    !currentEncounterCompleteSubroutineIndexes(input)?.has(index) ||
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
        ability.strengthRequirement === "ignore" &&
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
    subroutines: ice.effectiveRunQuote.subroutines,
  });
  const options = quote?.breakOptions.filter(
    (option) =>
      option.strengthRequirement === "ignore" &&
      option.maximumSubroutinesPerUse === 1 &&
      option.breakableSubroutineIndexes.includes(index) &&
      option.consequences.length === 1 &&
      option.consequences[0]?.kind === "enter_maintenance" &&
      option.creditCost === ability.cost.amount,
  );
  if (
    options?.length !== 1 ||
    ice.effectiveRunQuote.subroutines[index] === undefined ||
    action.costs[0]!.credits !==
      options[0]!.creditCost +
        (ice.effectiveRunQuote.breakSubroutineAdditionalCostPerSubroutine ?? 0)
  )
    return undefined;
  return {
    sourceCardInstanceId: source.instanceId,
    sourceDefinitionId: source.definitionId,
    iceInstanceId: ice.instanceId,
    subroutineIndex: index,
    creditCost: action.costs[0]!.credits!,
  };
}
