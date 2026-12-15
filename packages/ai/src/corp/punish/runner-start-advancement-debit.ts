import { planningCardByDefinitionId } from "@netgrid/cards/planning";
import type { AiDecisionInput, LegalAction } from "@netgrid/shared";
import type { ActionSemanticCandidate } from "../../action-semantic-candidate-types";
import { actionMatchesCurrentDecision } from "../../actions/current-legal-action";
import { findVisibleCorpServerCard } from "../../runtime/visible-card-lookup";
import { compactCampaignId } from "../../plans/compact-plan-identity";
import type { CorpPunishCampaignSignal } from "./punish-types";

export function runnerStartAdvancementDebitSignal(
  input: AiDecisionInput,
  candidate: ActionSemanticCandidate,
  action: LegalAction,
): CorpPunishCampaignSignal | undefined {
  if (
    input.side !== "corp" ||
    !["rez_card", "advance_card"].includes(action.type) ||
    !actionMatchesCurrentDecision(input, action)
  )
    return;
  const visible = findVisibleCorpServerCard(input, action.source);
  const sourceId = visible?.card.definitionId;
  if (
    sourceId === undefined ||
    !visible ||
    !visible.server.root.some((c) => c.instanceId === action.source)
  )
    return;
  const profile = planningCardByDefinitionId(sourceId);
  const rule = profile?.engine.runnerStartAdvancementDebit;
  if (rule?.kind !== "lose_runner_credits_per_advancement") return;
  const installed = visible.card;
  const counters = installed.advancementCounters ?? 0;
  const rez = action.type === "rez_card";
  if (
    (rez ? installed.rezzed || counters < 1 : !installed.rezzed) ||
    input.playerView.opponent.credits <=
      (rez ? 0 : counters * rule.creditsPerAdvancement)
  )
    return;
  const debit = Math.min(
    input.playerView.opponent.credits,
    (rez ? counters : 1) * rule.creditsPerAdvancement,
  );
  const dueAfter = (rez ? counters : counters + 1) * rule.creditsPerAdvancement;
  const deniesAllSpend = dueAfter >= input.playerView.opponent.credits;
  const value =
    debit * 56 +
    (deniesAllSpend ? 100 : 0) -
    (candidate.costProfile.creditCost ?? 0) * 18;
  if (value <= 0) return;
  const identity = {
    ownerModuleId: "corp.punish_campaign" as const,
    objectiveKey: `start-turn-debit:${installed.instanceId}`,
  };
  return {
    campaignId: compactCampaignId(identity),
    identity,
    phase: "damage",
    sourceDefinitionIds: [sourceId],
    actionIds: [action.actionId],
    initiatingSemanticActionType: candidate.semanticActionType,
    feasible: true,
    guarantee: "visible_state_forced",
    visibleTerminalProjection: false,
    priorityClass: "P4",
    value,
    evidenceCode: rez
      ? "corp_runner_start_debit_reactivate"
      : "corp_runner_start_debit_exact_increment",
  };
}
