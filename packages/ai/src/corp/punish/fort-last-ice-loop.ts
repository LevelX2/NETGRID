import { planningCardByDefinitionId } from "@netgrid/cards/planning";
import type { AiDecisionInput, LegalAction } from "@netgrid/shared";
import type { ActionSemanticCandidate } from "../../action-semantic-candidate-types";
import { actionMatchesCurrentDecision } from "../../actions/current-legal-action";
import { compactCampaignId } from "../../plans/compact-plan-identity";
import type { CorpPunishCampaignSignal } from "./punish-types";

export function fortLastIceLoopSignal(
  input: AiDecisionInput, candidate: ActionSemanticCandidate, action: LegalAction,
): CorpPunishCampaignSignal | undefined {
  const definitionId = candidate.sourceDefinitionId;
  const view = input.playerView;
  if (input.side !== "corp" || definitionId === undefined ||
      (action.type !== "install_card" && action.type !== "rez_card") ||
      !actionMatchesCurrentDecision(input, action) ||
      !planningCardByDefinitionId(definitionId)?.engine.corpFortLastIceLoop) return;
  const server = action.type === "install_card"
    ? view.servers.find((s) => s.id === action.payload?.serverId)
    : view.servers.find((s) => s.root.some((c) => c.known && c.instanceId === action.source));
  if (!server?.ice.length || view.own.credits < 4) return;
  const agenda = server.root.some((c) => c.known && c.type === "agenda");
  if (action.type === "install_card" && !agenda && server.ice.length < 2) return;
  if (action.type === "rez_card" && view.run?.attackedServerId !== server.id) return;
  const identity = {
    ownerModuleId: "corp.punish_campaign" as const,
    objectiveKey: `fort-last-ice-loop:${action.source}:${server.id}`,
  };
  return {
    campaignId: compactCampaignId(identity), identity, phase: "prepare", sourceDefinitionIds: [definitionId],
    actionIds: [action.actionId], initiatingSemanticActionType: candidate.semanticActionType,
    feasible: true, guarantee: "robust_but_reactive", visibleTerminalProjection: false,
    priorityClass: agenda || server.ice.length >= 2 ? "P3" : "P4",
    value: 240 + 62 * Math.min(4, server.ice.length) + Number(agenda) * 100,
    evidenceCode: "corp_fort_last_ice_loop_binds_protected_fort",
  };
}
