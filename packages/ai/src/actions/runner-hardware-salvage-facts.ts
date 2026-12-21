import {
  canonicalCapabilityId,
  planningCardByDefinitionId,
} from "@netgrid/cards/planning";
import type { AiDecisionInput, LegalAction } from "@netgrid/shared";
import { actionMatchesCurrentDecision } from "./current-legal-action";

export function runnerHardwareSalvageFacts(
  input: AiDecisionInput,
  action: LegalAction,
) {
  const p = action.payload;
  if (
    p?.runnerDiscardHardwareSalvage !== true ||
    input.side !== "runner" ||
    input.playerView.run ||
    input.playerView.pendingChoice ||
    input.playerView.timingPoint !== "runner_action.main" ||
    action.type !== "trigger_ability" ||
    !actionMatchesCurrentDecision(input, action) ||
    action.costs.length !== 1 ||
    action.costs[0]?.clicks !== 1 ||
    p.cardId !== action.source
  )
    return;
  const source = input.playerView.own.rig?.find(
    (c) =>
      c.known &&
      c.controller === "runner" &&
      c.rezzed === true &&
      !c.maintenance &&
      c.instanceId === action.source,
  );
  const card = input.playerView.own.gripOrHq.find(
    (c) =>
      c.known &&
      c.instanceId === p.salvageDiscardId &&
      c.definitionId === p.salvageDiscardDefinitionId,
  );
  if (
    !source?.definitionId ||
    source.definitionId !== p.sourceDefinitionId ||
    !card?.definitionId
  )
    return;
  const rule = planningCardByDefinitionId(source.definitionId)?.engine
    .runnerDiscardHardwareSalvage;
  const price = p.salvageDiscardPrintedPrice;
  const isHardware = card.type === "hardware";
  if (
    !rule ||
    action.abilityRef?.sourceCardInstanceId !== source.instanceId ||
    action.abilityRef.sourceAbilityId !==
      canonicalCapabilityId(source.definitionId, rule.capabilityKey) ||
    typeof price !== "number" ||
    !Number.isSafeInteger(price) ||
    price < 0 ||
    p.salvageDiscardIsHardware !== isHardware ||
    (isHardware && price !== (card.installCost ?? 0)) ||
    p.salvageRewardCredits !== (isHardware ? Math.ceil(price / 2) : 0)
  )
    return;
  return { source, card, credits: p.salvageRewardCredits };
}
