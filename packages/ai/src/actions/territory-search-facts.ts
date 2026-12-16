import {
  canonicalCapabilityId,
  planningCardByDefinitionId,
} from "@netgrid/cards/planning";
import type { AiDecisionInput, LegalAction } from "@netgrid/shared";
import { actionMatchesCurrentDecision } from "./current-legal-action";
export function territorySearchFacts(
  input: AiDecisionInput,
  action: LegalAction,
) {
  const p = action.payload;
  if (
    input.side !== "runner" ||
    input.playerView.run ||
    input.playerView.pendingChoice ||
    !actionMatchesCurrentDecision(input, action) ||
    action.type !== "activated_card_ability" ||
    p?.cardImplementationEffectKind !== "search_stack_to_grip" ||
    (p.cardImplementationSearchFilter !== "resource" &&
      p.cardImplementationSearchFilter !== "hardware")
  )
    return;
  const source = input.playerView.own.rig?.find(
    (c) =>
      c.known && c.rezzed && !c.maintenance && c.instanceId === action.source,
  );
  if (
    !source?.definitionId ||
    action.abilityRef?.sourceCardInstanceId !== source.instanceId
  )
    return;
  const model = planningCardByDefinitionId(source.definitionId)?.engine;
  if (
    !model?.runnerTerritory ||
    !model.abilities?.some(
      (a) =>
        a.kind === "activated" &&
        canonicalCapabilityId(source.definitionId!, a.capabilityKey) ===
          action.abilityRef!.sourceAbilityId &&
        a.effects.some(
          (e) =>
            e.kind === "search_stack_to_grip" &&
            e.filter === p.cardImplementationSearchFilter &&
            e.revealToCorp,
        ),
    )
  )
    return;
  return { source, filter: p.cardImplementationSearchFilter };
}
