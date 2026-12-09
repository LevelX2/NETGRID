import {
  canonicalCapabilityId,
  planningCardByDefinitionId,
} from "@netgrid/cards/planning";
import type { AiDecisionInput, LegalAction } from "@netgrid/shared";
import { actionMatchesCurrentDecision } from "./current-legal-action";
import { currentEncounteredIceCard } from "../runtime/current-encounter";

/** The exact current break capability, without choosing or valuing a payment. */
export function currentRunnerBreakAbility(
  input: AiDecisionInput,
  action: LegalAction,
) {
  const source = input.playerView.own.rig?.find(
    (card) => card.instanceId === action.source,
  );
  const ice = currentEncounteredIceCard(input);
  if (
    input.side !== "runner" ||
    action.type !== "break_subroutine" ||
    !actionMatchesCurrentDecision(input, action) ||
    !input.legalActions.includes(action) ||
    !source?.known ||
    !source.definitionId ||
    source.owner !== "runner" ||
    source.controller !== "runner" ||
    !ice?.known ||
    action.payload?.breakerId !== source.instanceId ||
    action.payload.iceId !== ice.instanceId ||
    action.payload.cardImplementationCapabilityBindingKind !==
      "card_spec_capability_key"
  )
    return undefined;
  const ability = planningCardByDefinitionId(
    source.definitionId,
  )?.engine.icebreakerAbilities?.find(
    (ability) =>
      ability.capabilityKey === action.payload?.cardImplementationAbilityKey,
  );
  if (
    ability?.kind !== "break_subroutine" ||
    action.abilityRef?.sourceCardInstanceId !== source.instanceId ||
    action.abilityRef.sourceAbilityId !==
      canonicalCapabilityId(source.definitionId, ability.capabilityKey) ||
    action.payload.cardImplementationAbilityId !==
      action.abilityRef.sourceAbilityId
  )
    return undefined;
  return { sourceCardInstanceId: source.instanceId, ability };
}
