import { isRemoteServerId, type AiDecisionInput, type LegalAction } from "@netgrid/shared";
import type { ActionSemanticCandidate } from "../../action-semantic-candidate-types";
import { actionMatchesCurrentDecision } from "../../actions/current-legal-action";
import { compactCampaignId } from "../../plans/compact-plan-identity";
import { exactCurrentChoiceAction, unresolvedChoiceFailure } from "../../runtime/plan-bound-choice-contract";
import type { CorpPunishCampaignSignal } from "./punish-types";

export function localInstallDieSignal(
  input: AiDecisionInput,
  candidate: ActionSemanticCandidate,
  action: LegalAction,
): CorpPunishCampaignSignal | undefined {
  const view = input.playerView;
  if (input.side !== "corp" || action.type !== "activated_card_ability" ||
      action.payload?.localCorpInstallThenDie !== true || candidate.sourceDefinitionId === undefined ||
      !actionMatchesCurrentDecision(input, action)) return;
  const fort = view.servers.find((s) => s.root.some((c) => c.known && c.instanceId === action.source));
  if (!fort || !isRemoteServerId(fort.id) || !fort.ice.length || view.own.credits < 4 ||
      fort.root.some((c) => c.type === "agenda") ||
      !view.own.gripOrHq.some((c) => c.type === "agenda")) return;
  const secure = ["hq", "rd"].every((id) => view.servers.some((s) => s.id === id && s.ice.some((c) => c.rezzed)));
  const identity = {
    ownerModuleId: "corp.punish_campaign" as const,
    objectiveKey: `funded-local-install-die:${action.source}`,
  };
  return {
    campaignId: compactCampaignId(identity),
    identity,
    phase: "prepare",
    sourceDefinitionIds: [candidate.sourceDefinitionId],
    actionIds: [action.actionId],
    initiatingSemanticActionType: candidate.semanticActionType,
    feasible: true,
    guarantee: "robust_but_reactive",
    visibleTerminalProjection: false,
    priorityClass: secure && view.own.credits >= 6 ? "P3" : "P4",
    value: 435 + Math.min(fort.ice.length, 3) * 20,
    evidenceCode: "corp_local_die_install_into_guarded_fort",
  };
}

export function selectLocalDieAdvance(input: AiDecisionInput, action: LegalAction): string[] | undefined {
  const choice = input.playerView.pendingChoice;
  if (input.side !== "corp" || choice?.source !== "corp.local_install_die_advance") return;
  const advance = choice.options.find((o) => o.id === "advance" && o.selectable !== false);
  if (!advance || exactCurrentChoiceAction(input, choice)?.actionId !== action.actionId)
    throw unresolvedChoiceFailure(input, action, "Free advancement must bind the current local installation.");
  return [advance.id];
}
