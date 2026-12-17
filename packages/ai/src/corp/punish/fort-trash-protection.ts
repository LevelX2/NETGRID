import { planningCardByDefinitionId } from "@netgrid/cards/planning";
import { isRemoteServerId, type AiDecisionInput, type LegalAction } from "@netgrid/shared";
import type { ActionSemanticCandidate } from "../../action-semantic-candidate-types";
import { actionMatchesCurrentDecision } from "../../actions/current-legal-action";
import { compactCampaignId } from "../../plans/compact-plan-identity";
import type { CorpPunishCampaignSignal } from "./punish-types";

export function fortTrashProtectionSignal(
  input: AiDecisionInput, candidate: ActionSemanticCandidate, action: LegalAction,
): CorpPunishCampaignSignal | undefined {
  const definitionId = candidate.sourceDefinitionId;
  const view = input.playerView;
  if (input.side !== "corp" || definitionId === undefined ||
      (action.type !== "install_card" && action.type !== "rez_card") ||
      !actionMatchesCurrentDecision(input, action) ||
      !planningCardByDefinitionId(definitionId)?.engine.corpFortTrashProtection) return;
  const server = action.type === "install_card"
    ? view.servers.find((s) => s.id === action.payload?.serverId)
    : view.servers.find((s) => s.root.some((c) => c.known && c.instanceId === action.source));
  if (!server || !isRemoteServerId(server.id) || view.own.credits < 5) return;
  const defendedRoot = server.root.filter((c) => c.known && c.instanceId !== action.source);
  if (!defendedRoot.length) return;
  const agenda = server.root.some((c) => c.known && c.type === "agenda");
  const exposedValue = defendedRoot.some((c) => c.type === "asset" || c.type === "upgrade");
  const advanced = defendedRoot.some((c) => (c.advancementCounters ?? 0) > 0);
  if (!exposedValue && !advanced) return;
  if (action.type === "rez_card" && view.run?.attackedServerId !== server.id) return;
  const identity = {
    ownerModuleId: "corp.punish_campaign" as const,
    objectiveKey: `fort-trash-protection:${action.source}:${server.id}`,
  };
  return {
    campaignId: compactCampaignId(identity), identity, phase: "prepare", sourceDefinitionIds: [definitionId],
    actionIds: [action.actionId], initiatingSemanticActionType: candidate.semanticActionType,
    feasible: true, guarantee: "robust_but_reactive", visibleTerminalProjection: false,
    priorityClass: advanced || agenda || server.ice.length >= 2 ? "P3" : "P4",
    value: 270 + 52 * Math.min(4, server.ice.length) + Number(advanced) * 90 + Number(exposedValue) * 100,
    evidenceCode: "corp_fort_trash_protection_defends_root_and_ice",
  };
}
