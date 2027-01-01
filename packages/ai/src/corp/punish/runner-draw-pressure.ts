import { actionCreditCost } from "../../runtime/action-cost";
import { planningCardByDefinitionId } from "@netgrid/cards/planning";
import type { AiDecisionInput, LegalAction } from "@netgrid/shared";
import type { ActionSemanticCandidate } from "../../action-semantic-candidate-types";
import { actionMatchesCurrentDecision } from "../../actions/current-legal-action";
import { compactCampaignId } from "../../plans/compact-plan-identity";
import type { CorpPunishCampaignSignal } from "./punish-types";

export function runnerDrawPressureSignal(
  input: AiDecisionInput,
  candidate: ActionSemanticCandidate,
  action: LegalAction,
): CorpPunishCampaignSignal | undefined {
  const view = input.playerView;
  const definitionId = candidate.sourceDefinitionId;
  if (input.side !== "corp" || definitionId === undefined || action.type !== "rez_card" ||
      !actionMatchesCurrentDecision(input, action) ||
      !planningCardByDefinitionId(definitionId)?.engine.corpRunnerDrawDie)
    return;
  const tagged = view.opponent.tags > 0;
  const draws = view.publicEvents.slice(-12).reduce((sum, event) => {
    const row = event.publicPayload;
    return row.actor === "runner" && typeof row.drawnCount === "number"
      ? sum + row.drawnCount
      : sum;
  }, 0);
  const price = actionCreditCost(action);
  if (!tagged && draws < 3 || view.own.credits < price + 2)
    return;
  const identity = {
    ownerModuleId: "corp.punish_campaign" as const,
    objectiveKey: `runner-draw-pressure:${action.source}`,
  };
  return {
    campaignId: compactCampaignId(identity),
    identity,
    phase: "prepare",
    sourceDefinitionIds: [definitionId],
    actionIds: [action.actionId],
    initiatingSemanticActionType: candidate.semanticActionType,
    feasible: true,
    guarantee: "robust_but_reactive",
    visibleTerminalProjection: false,
    priorityClass: "P4",
    value: 260 + Number(tagged) * 90 + Math.min(draws, 5) * 12 - price * 10,
    evidenceCode: "corp_prepare_reaction_to_runner_draws",
  };
}
