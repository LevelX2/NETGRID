import {
  canonicalCapabilityId,
  planningCardByDefinitionId,
} from "@netgrid/cards/planning";
import type { AiDecisionInput, LegalAction } from "@netgrid/shared";
import { actionMatchesCurrentDecision } from "./current-legal-action";

export function discardPriceHqInspectionFacts(
  input: AiDecisionInput,
  action: LegalAction,
) {
  const p = action.payload;
  if (
    p?.runnerDiscardPriceInspection !== true ||
    input.side !== "runner" ||
    input.playerView.pendingChoice ||
    action.type !== "trigger_ability" ||
    !actionMatchesCurrentDecision(input, action) ||
    typeof p.runnerDiscardPriceInspectionQuote !== "number" ||
    !Number.isSafeInteger(p.runnerDiscardPriceInspectionQuote) ||
    p.runnerDiscardPriceInspectionQuote < 0 ||
    action.costs.length !== 1 ||
    action.costs[0]?.clicks !== 1
  )
    return undefined;
  const source = input.playerView.own.rig?.find(
    (c) =>
      c.known &&
      c.instanceId === action.source &&
      c.controller === "runner" &&
      c.rezzed === true,
  );
  const discard = input.playerView.own.gripOrHq.find(
    (c) =>
      c.known &&
      c.instanceId === p.runnerDiscardPriceInspectionTarget &&
      c.definitionId === p.runnerDiscardPriceInspectionTargetDefinitionId,
  );
  const rule =
    source?.definitionId &&
    planningCardByDefinitionId(source.definitionId)?.engine
      .runnerDiscardPriceInspection;
  if (
    !source?.definitionId ||
    !discard?.definitionId ||
    !rule ||
    rule.kind !== "discard_grip_then_corp_reveals_hq" ||
    action.abilityRef?.sourceCardInstanceId !== source.instanceId ||
    action.abilityRef.sourceAbilityId !==
      canonicalCapabilityId(source.definitionId, rule.capabilityKey)
  )
    return undefined;
  return {
    source,
    discard,
    count: Math.min(
      input.playerView.opponent.handCount,
      p.runnerDiscardPriceInspectionQuote,
    ),
  };
}
