import type { AiDecisionInput, LegalAction } from "@netgrid/shared";
import { traceRulesDefinition, traceCorpBaseStrength } from "@netgrid/engine";
import type { ActionSemanticCandidate } from "../../action-semantic-candidate-types";
import { compactCampaignId } from "../../plans/compact-plan-identity";
import type { ResidentPlanPortfolio } from "../../plans/resident-plan-portfolio";
import {
  exactCurrentChoiceAction,
  unresolvedChoiceFailure,
} from "../../runtime/plan-bound-choice-contract";
import { assessCorpTraceBid } from "../../runtime/corp-trace-bid-assessment";
import { visibleRunnerTraceEstimateAtCorpBid } from "../../runtime/trace-context";
import type { CorpPunishCampaignSignal, PunishState } from "./punish-types";

const source = "card_effect.optional_trace";

function facts(input: AiDecisionInput) {
  const choice = input.playerView.pendingChoice;
  if (input.side !== "corp" || choice?.source !== source) return;
  const action = exactCurrentChoiceAction(input, choice);
  const receipt = choice.continuation;
  if (
    !action ||
    receipt?.family !== "optional_trace" ||
    choice.kind !== "select_option" ||
    choice.minSelections !== 1 ||
    choice.maxSelections !== 1 ||
    receipt.createdAtStateVersion !== input.playerView.stateVersion ||
    receipt.sourceCardInstanceId !== choice.sourceCardInstanceId ||
    receipt.sourceCardDefinitionId !== choice.sourceCardDefinitionId ||
    receipt.successEffect.type !== "add_tag" ||
    choice.options.length !== 2 ||
    ["trace", "decline"].some(
      (id) =>
        !choice.options.some(
          (o) => o.id === id && o.value === id && o.selectable !== false,
        ),
    ) ||
    choice.options.find((o) => o.id === "trace")?.metadata?.amount !==
      receipt.traceLimit
  )
    throw Error("corp_optional_trace_engine_binding_invalid");
  return { choice, action, receipt };
}

/** Punish owns the optional tag attempt. Reuse its existing bid/value assessment:
 * accept an affordable visible payoff; otherwise keep the credited liquidity.
 * No bid is committed here: the actual trace response remains a fresh window. */
export function optionalTraceSignals(
  input: AiDecisionInput,
  candidates: readonly ActionSemanticCandidate[],
): CorpPunishCampaignSignal[] {
  const f = facts(input);
  if (!f) return [];
  if (
    !candidates.some(
      (c) =>
        c.actionId === f.action.actionId &&
        c.semanticActionType === "choice.resolve",
    )
  )
    throw Error("corp_optional_trace_semantics_missing");
  const rules = traceRulesDefinition(input.playerView.traceRulesProfile);
  const visible = visibleRunnerTraceEstimateAtCorpBid(input);
  const assessment = assessCorpTraceBid({
    input,
    sourceDefinitionId: f.receipt.sourceCardDefinitionId,
    maxBid:
      rules.corpBidLimitMode === "payment_capacity"
        ? input.playerView.own.credits
        : Math.min(input.playerView.own.credits, f.receipt.traceLimit),
    traceContext: {
      traceRulesProfile: rules.profile,
      traceLimit: f.receipt.traceLimit,
      runnerLink: visible.runnerLink,
      runnerMaximumPreRevealStrength: visible.maximumPreRevealStrength,
    },
  });
  const freeStrength = traceCorpBaseStrength({
    traceLimit: f.receipt.traceLimit,
    traceRulesProfile: rules.profile,
  });
  const freePressure =
    rules.tieWinner === "corp"
      ? freeStrength >= visible.maximumPreRevealStrength
      : freeStrength > visible.maximumPreRevealStrength;
  const accept =
    freePressure ||
    assessment.reason === "guaranteed_native_trace_payoff" ||
    assessment.reason === "guaranteed_visible_payoff";
  const identity = {
    ownerModuleId: "corp.punish_campaign" as const,
    objectiveKey: `optional-trace:${f.receipt.sourceCardInstanceId}`,
  };
  return [
    {
      campaignId: compactCampaignId(identity),
      identity,
      phase: "trace",
      sourceDefinitionIds: [f.receipt.sourceCardDefinitionId],
      actionIds: [f.action.actionId],
      initiatingSemanticActionType: "choice.resolve",
      feasible: true,
      guarantee: "speculative",
      visibleTerminalProjection: false,
      priorityClass: "P5",
      value: 1000,
      evidenceCode: accept
        ? "optional_trace_affordable_payoff"
        : "optional_trace_preserve_liquidity",
      optionalTraceChoice: {
        actionId: f.action.actionId,
        choiceId: f.choice.choiceId,
        stateVersion: input.playerView.stateVersion,
        sourceCardInstanceId: f.receipt.sourceCardInstanceId,
        sourceDefinitionId: f.receipt.sourceCardDefinitionId,
        selectedOptionId: accept ? "trace" : "decline",
        optionsFingerprint: JSON.stringify(f.choice.options),
      },
    },
  ];
}

export function selectedOptionalTrace(
  input: AiDecisionInput,
  action: LegalAction,
  portfolio?: ResidentPlanPortfolio,
): string[] {
  const f = facts(input);
  const executor = portfolio?.instances.find(
    (i) =>
      i.instanceId === portfolio.executorInstanceId &&
      i.moduleId === "corp.punish_campaign" &&
      i.executionState === "executor",
  );
  const current = executor?.moduleState as PunishState | undefined;
  const binding = current?.signal.optionalTraceChoice;
  if (
    !f ||
    !executor ||
    current?.kind !== "punish_campaign" ||
    portfolio?.stateVersion !== input.playerView.stateVersion ||
    binding?.stateVersion !== input.playerView.stateVersion ||
    binding.actionId !== action.actionId ||
    action.actionId !== f.action.actionId ||
    binding.choiceId !== f.choice.choiceId ||
    binding.sourceCardInstanceId !== f.receipt.sourceCardInstanceId ||
    binding.sourceDefinitionId !== f.receipt.sourceCardDefinitionId ||
    binding.optionsFingerprint !== JSON.stringify(f.choice.options) ||
    !current.signal.actionIds?.includes(action.actionId) ||
    !f.choice.options.some(
      (o) => o.id === binding.selectedOptionId && o.selectable !== false,
    )
  )
    throw unresolvedChoiceFailure(
      input,
      action,
      "Bind the optional trace to its Punish plan, step, source and current Engine options.",
    );
  return [binding.selectedOptionId];
}
