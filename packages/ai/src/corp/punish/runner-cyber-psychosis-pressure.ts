import { planningCardByDefinitionId } from "@netgrid/cards/planning";
import type { AiDecisionInput, LegalAction } from "@netgrid/shared";
import type { ActionSemanticCandidate } from "../../action-semantic-candidate-types";
import { actionMatchesCurrentDecision } from "../../actions/current-legal-action";
import { compactCampaignId } from "../../plans/compact-plan-identity";
import type { CorpPunishCampaignSignal } from "./punish-types";

export function runnerCyberPsychosisPressureSignal(
  input: AiDecisionInput, candidate: ActionSemanticCandidate, action: LegalAction,
): CorpPunishCampaignSignal | undefined {
  const id = candidate.sourceDefinitionId;
  if (input.side !== "corp" || id === undefined || action.type !== "play_operation" ||
      !actionMatchesCurrentDecision(input, action)) return;
  const runner = input.playerView.opponent;
  const rule = planningCardByDefinitionId(id)?.engine.corpUtility;
  const cyber = runner.rig?.filter((c) => c.known && c.type === "hardware" && c.subtypes?.includes("cybernetics")) ?? [];
  if (rule?.kind !== "grant_runner_cyber_psychosis" || runner.tags < rule.minimumRunnerTags || !cyber.length) return;
  const already = runner.runnerCyberPsychosis?.markers ?? 0;
  if (already >= 2 || already >= cyber.length) return;
  const identity = { ownerModuleId: "corp.punish_campaign" as const, objectiveKey: `cyber-psychosis:${id}` };
  return {
    campaignId: compactCampaignId(identity), identity, phase: "prepare", sourceDefinitionIds: [id],
    actionIds: [action.actionId], initiatingSemanticActionType: candidate.semanticActionType,
    feasible: true, guarantee: "robust_but_reactive", visibleTerminalProjection: false,
    priorityClass: "P4", value: 260 + Math.min(60, runner.agendaPoints * 10) - already * 80,
    evidenceCode: "corp_cyber_psychosis_changes_future_run_routes",
  };
}
