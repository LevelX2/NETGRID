import type { AiDecisionInput, LegalAction } from "@netgrid/shared";
import type { ActionSemanticCandidate } from "../../action-semantic-candidate-types";
import { compactCampaignId } from "../../plans/compact-plan-identity";
import type { ResidentPlanPortfolio } from "../../plans/resident-plan-portfolio";
import {
  bindNegotiatedOption,
  negotiatedChoiceFacts,
  negotiatedRule,
  requireBoundNegotiatedSelection,
  visibleNegotiationReplacementCost,
} from "../../actions/negotiated-choice-facts";
import type { CorpPunishCampaignSignal, PunishState } from "./punish-types";

function pressureTarget(input: AiDecisionInput) {
  return (input.playerView.opponent.rig ?? [])
    .filter((c) => c.known && c.type !== "agenda")
    .map((card) => ({
      card,
      value: visibleNegotiationReplacementCost(card),
      amount: Math.max(1, visibleNegotiationReplacementCost(card) + 1),
    }))
    .sort(
      (a, b) =>
        b.value - a.value || a.card.instanceId.localeCompare(b.card.instanceId),
    )[0];
}

export function negotiatedPunishPlaySignal(
  input: AiDecisionInput,
  candidate: ActionSemanticCandidate,
  action: LegalAction,
): CorpPunishCampaignSignal | undefined {
  const definitionId = candidate.sourceDefinitionId;
  if (
    input.side !== "corp" ||
    action.type !== "play_operation" ||
    definitionId === undefined ||
    !negotiatedRule(definitionId) ||
    action.expiresAtStateVersion !== input.playerView.stateVersion
  )
    return;
  const target = pressureTarget(input);
  if (
    !target ||
    target.value === 0 ||
    target.amount > input.playerView.own.credits
  )
    return;
  const identity = {
    ownerModuleId: "corp.punish_campaign" as const,
    objectiveKey: `negotiate-public-board-removal:${action.source}`,
  };
  return {
    campaignId: compactCampaignId(identity),
    identity,
    phase: "damage",
    sourceDefinitionIds: [definitionId],
    actionIds: [action.actionId],
    initiatingSemanticActionType: candidate.semanticActionType,
    feasible: true,
    guarantee: "speculative",
    visibleTerminalProjection: false,
    priorityClass: "P4",
    value: 100 + target.value * 35,
    evidenceCode: "negotiated_visible_installation_pressure",
  };
}

export function negotiatedPunishChoiceSignals(
  input: AiDecisionInput,
  candidates: readonly ActionSemanticCandidate[],
): CorpPunishCampaignSignal[] {
  if (input.side !== "corp") return [];
  const f = negotiatedChoiceFacts(input);
  if (!f) return [];
  if (
    !candidates.some(
      (c) =>
        c.actionId === f.action.actionId &&
        c.semanticActionType === "choice.resolve",
    )
  )
    throw Error("negotiated_punish_missing_semantic_choice");
  const target = pressureTarget(input);
  let option: string | undefined;
  if (f.choice.source.endsWith(".amount")) {
    const amount =
      target && target.amount <= input.playerView.own.credits
        ? target.amount
        : 0;
    option = f.choice.options.find((item) => item.value === amount)?.id;
  } else if (f.choice.source.endsWith(".targets")) {
    const selected = f.choice.options.find(
      (item) =>
        item.card?.known && item.card.instanceId === target?.card.instanceId,
    );
    // An already played offer can be completed without guessing hidden card text.
    // Prefer a known Runner installation, then own installation of least investment.
    const options = f.choice.options
      .flatMap((item) => {
        const seen = item.card?.known ? item.card : undefined;
        return seen
          ? [
              {
                id: item.id,
                score:
                  (seen.controller === "runner" ? 1 : -1) *
                  visibleNegotiationReplacementCost(seen),
              },
            ]
          : [];
      })
      .sort((a, b) => b.score - a.score || a.id.localeCompare(b.id));
    option = selected?.id ?? options[0]?.id;
  } else {
    // At present the Corp is not offered cards of this template by a Runner.
    throw Error("negotiated_exchange_unowned_corp_response");
  }
  const identity = {
    ownerModuleId: "corp.punish_campaign" as const,
    objectiveKey: `negotiate-public-board-removal:${f.choice.sourceCardInstanceId}`,
  };
  return [
    {
      campaignId: compactCampaignId(identity),
      identity,
      phase: "damage",
      sourceDefinitionIds: [f.definitionId],
      actionIds: [f.action.actionId],
      initiatingSemanticActionType: "choice.resolve",
      feasible: true,
      guarantee: "speculative",
      visibleTerminalProjection: false,
      priorityClass: "P5",
      value: 1000,
      evidenceCode: "negotiated_corp_bound_offer",
      negotiatedChoice: bindNegotiatedOption(f, option),
    },
  ];
}

export function selectedCorpNegotiatedChoice(
  input: AiDecisionInput,
  action: LegalAction,
  portfolio?: ResidentPlanPortfolio,
): string[] {
  const executor = portfolio?.instances.find(
    (i) =>
      i.instanceId === portfolio.executorInstanceId &&
      i.moduleId === "corp.punish_campaign" &&
      i.executionState === "executor",
  );
  const current = executor?.moduleState as PunishState | undefined;
  return requireBoundNegotiatedSelection(
    input,
    action,
    portfolio,
    current?.kind === "punish_campaign"
      ? current.signal.negotiatedChoice
      : undefined,
  );
}
