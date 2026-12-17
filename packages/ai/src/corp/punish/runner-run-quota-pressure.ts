import { planningCardByDefinitionId } from "@netgrid/cards/planning";
import type { AiDecisionInput, LegalAction } from "@netgrid/shared";
import type { ActionSemanticCandidate } from "../../action-semantic-candidate-types";
import { actionMatchesCurrentDecision } from "../../actions/current-legal-action";
import { compactCampaignId } from "../../plans/compact-plan-identity";
import type { CorpPunishCampaignSignal } from "./punish-types";

export function runnerRunQuotaPressureSignal(
  input: AiDecisionInput,
  candidate: ActionSemanticCandidate,
  action: LegalAction,
): CorpPunishCampaignSignal | undefined {
  const id = candidate.sourceDefinitionId;
  if (
    input.side !== "corp" ||
    action.type !== "play_operation" ||
    id === undefined ||
    !actionMatchesCurrentDecision(input, action)
  )
    return;
  const card = planningCardByDefinitionId(id);
  const rule = card?.engine.corpUtility;
  const runner = input.playerView.opponent;
  if (
    rule?.kind !== "grant_runner_run_quota" ||
    runner.tags < rule.minimumRunnerTags ||
    !input.playerView.own.gripOrHq.some(
      (c) => c.known && c.definitionId === id && c.instanceId === action.source,
    ) ||
    action.costs.length !== 1 ||
    action.costs[0]?.clicks !== 1 ||
    action.costs[0]?.credits !== 0
  )
    return;
  const already = runner.runnerRunQuota?.markers ?? 0;
  // This sets a future choice for the Runner, not an immediate damage quote.
  const pressure =
    170 +
    Math.min(4, already) * 24 +
    (runner.handCount <= 1 ? 100 : runner.handCount === 2 ? 45 : 0);
  const identity = {
    ownerModuleId: "corp.punish_campaign" as const,
    objectiveKey: `runner-run-quota:${id}`,
  };
  return {
    campaignId: compactCampaignId(identity),
    identity,
    phase: "damage",
    sourceDefinitionIds: [id],
    actionIds: [candidate.actionId],
    initiatingSemanticActionType: candidate.semanticActionType,
    feasible: true,
    guarantee: "robust_but_reactive",
    visibleTerminalProjection: false,
    priorityClass: "P4",
    value: pressure,
    evidenceCode: "corp_runner_run_quota_pressure",
  };
}
