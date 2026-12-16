import {
  canonicalCapabilityId,
  planningCardByDefinitionId,
} from "@netgrid/cards/planning";
import type { AiDecisionInput, LegalAction } from "@netgrid/shared";
import { actionMatchesCurrentDecision } from "./current-legal-action";

export function coreDamageRepairFacts(
  input: AiDecisionInput,
  action: LegalAction,
) {
  const p = action.payload;
  const damage = input.playerView.own.coreDamage;
  if (
    p?.runnerCoreDamageRepair !== true ||
    input.side !== "runner" ||
    input.playerView.timingPoint !== "runner_action.main" ||
    input.playerView.run ||
    input.playerView.pendingChoice ||
    !actionMatchesCurrentDecision(input, action) ||
    action.type !== "trigger_ability" ||
    p.cardId !== action.source ||
    typeof damage !== "number" ||
    damage < 1 ||
    p.coreRepairBefore !== damage ||
    p.coreRepairAfter !== damage - 1 ||
    p.coreRepairHandLimitAfter !== input.playerView.own.maxHandSize + 1
  )
    return;
  const source = input.playerView.own.rig?.find(
    (c) =>
      c.known &&
      c.instanceId === action.source &&
      c.controller === "runner" &&
      c.rezzed === true,
  );
  if (!source?.definitionId || p.sourceDefinitionId !== source.definitionId)
    return;
  const spec = planningCardByDefinitionId(source.definitionId)?.engine
    .runnerCoreDamageRepair;
  if (
    !spec ||
    action.abilityRef?.sourceCardInstanceId !== source.instanceId ||
    action.abilityRef.sourceAbilityId !==
      canonicalCapabilityId(source.definitionId, spec.capabilityKey) ||
    action.costs.length !== 1 ||
    action.costs[0]?.clicks !== spec.cost.clicks ||
    action.costs[0].credits !== spec.cost.credits ||
    input.playerView.own.credits < spec.cost.credits
  )
    return;
  return {
    sourceId: source.instanceId,
    definitionId: source.definitionId,
    spec,
    remaining: p.coreRepairAfter,
  };
}
