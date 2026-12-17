import { planningCardByDefinitionId } from "@netgrid/cards/planning";
import type { AiDecisionInput, LegalAction } from "@netgrid/shared";
import type { ActionSemanticCandidate } from "../../action-semantic-candidate-types";
import { actionMatchesCurrentDecision } from "../../actions/current-legal-action";
import { visibleNegotiationReplacementCost } from "../../actions/negotiated-choice-facts";
import { compactCampaignId } from "../../plans/compact-plan-identity";
import type { ResidentPlanPortfolio } from "../../plans/resident-plan-portfolio";
import {
  exactCurrentChoiceAction,
  unresolvedChoiceFailure,
} from "../../runtime/plan-bound-choice-contract";
import type { CorpPunishCampaignSignal, PunishState } from "./punish-types";

export const runnerStackRecallChoice = "operation.runner_stack_recall";
export type RunnerStackRecallBinding = {
  actionId: string;
  choiceId: string;
  stateVersion: number;
  selectedOptionId: string;
  fingerprint: string;
};

function actualRecallRule(definitionId: number) {
  const rule = planningCardByDefinitionId(definitionId)?.engine.corpUtility;
  return rule?.kind === "recall_runner_stack_definition" ? rule : undefined;
}

function identityFor(id: string) {
  return {
    ownerModuleId: "corp.punish_campaign" as const,
    objectiveKey: `runner-stack-recall:${id}`,
  };
}

export function runnerStackRecallPlaySignal(
  input: AiDecisionInput,
  candidate: ActionSemanticCandidate,
  action: LegalAction,
): CorpPunishCampaignSignal | undefined {
  const definitionId = candidate.sourceDefinitionId;
  if (
    input.side !== "corp" ||
    action.type !== "play_operation" ||
    !actionMatchesCurrentDecision(input, action) ||
    definitionId === undefined ||
    input.playerView.opponent.tags < 1 ||
    input.playerView.opponent.deckCount === 0 ||
    !input.playerView.own.gripOrHq.some(
      (card) =>
        card.known &&
        card.instanceId === action.source &&
        card.definitionId === definitionId,
    )
  )
    return;
  const rule = actualRecallRule(definitionId);
  if (!rule) return;
  const publicity =
    input.playerView.own.identity.counterDisplays?.find(
      (counter) => counter.counterType === "bad_publicity",
    )?.amount ?? 0;
  if (publicity + rule.badPublicity >= 7) return;
  const rig = new Map<number, number>();
  for (const card of input.playerView.opponent.rig ?? []) {
    if (!card.known || card.definitionId === undefined) continue;
    rig.set(
      card.definitionId,
      (rig.get(card.definitionId) ?? 0) +
        visibleNegotiationReplacementCost(card) +
        1,
    );
  }
  const impact = Math.max(0, ...rig.values());
  const cost = candidate.costProfile.creditCost ?? 8;
  // No hidden deck list is assumed; an important visible rig is the
  // justification for buying the private search in the first place.
  if (
    impact < cost + (publicity >= 2 ? 3 : 1) ||
    input.playerView.own.credits < cost + 4
  )
    return;
  const identity = identityFor(action.source);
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
    value: 260 + (impact - cost) * 55,
    evidenceCode: "corp_recall_visible_concentrated_runner_rig",
  };
}

function recallBinding(input: AiDecisionInput) {
  const choice = input.playerView.pendingChoice;
  if (input.side !== "corp" || choice?.source !== runnerStackRecallChoice)
    return;
  const action = exactCurrentChoiceAction(input, choice);
  const sourceId = choice.sourceCardInstanceId;
  const definitionId = choice.sourceCardDefinitionId;
  if (
    !action ||
    !sourceId ||
    definitionId === undefined ||
    !actualRecallRule(definitionId)
  )
    throw Error("corp_recall_current_choice_unbound");
  const options = choice.options
    .flatMap((option) => {
      const selected = option.value;
      const copies = option.metadata?.amount;
      const installed = option.metadata?.secondaryAmount;
      if (
        typeof selected !== "number" ||
        option.id !== `recall:${selected}` ||
        !copies ||
        installed === undefined ||
        option.selectable === false
      )
        return [];
      const spec = planningCardByDefinitionId(selected);
      const price = spec?.engine.characteristics.numeric.installCost ?? 0;
      const breaker =
        spec?.engine.characteristics.subtypes.includes("icebreaker") === true;
      return [
        {
          id: option.id,
          value:
            installed * (5 + price + (breaker ? 5 : 0)) +
            copies * (2 + (breaker ? 1 : 0)),
        },
      ];
    })
    .sort((a, b) => b.value - a.value || a.id.localeCompare(b.id));
  const selected = options[0];
  if (!selected) throw Error("corp_recall_current_target_unbound");
  const binding: RunnerStackRecallBinding = {
    actionId: action.actionId,
    choiceId: choice.choiceId,
    stateVersion: choice.stateVersion,
    selectedOptionId: selected.id,
    fingerprint: JSON.stringify(choice.options),
  };
  return { binding, sourceId, definitionId };
}

export function runnerStackRecallChoiceSignal(
  input: AiDecisionInput,
): CorpPunishCampaignSignal | undefined {
  const facts = recallBinding(input);
  if (!facts) return;
  const identity = identityFor(facts.sourceId);
  return {
    campaignId: compactCampaignId(identity),
    identity,
    phase: "damage",
    sourceDefinitionIds: [facts.definitionId],
    actionIds: [facts.binding.actionId],
    initiatingSemanticActionType: "choice.resolve",
    feasible: true,
    guarantee: "robust_but_reactive",
    visibleTerminalProjection: false,
    priorityClass: "P5",
    value: 1300,
    evidenceCode: "corp_recall_private_current_target",
    stackRecallChoice: facts.binding,
  };
}

export function selectedRunnerStackRecallChoice(
  input: AiDecisionInput,
  action: LegalAction,
  portfolio?: ResidentPlanPortfolio,
): string[] {
  const executor = portfolio?.instances.find(
    (instance) =>
      instance.instanceId === portfolio.executorInstanceId &&
      instance.moduleId === "corp.punish_campaign" &&
      instance.executionState === "executor",
  );
  const current = executor?.moduleState as PunishState | undefined;
  const saved = current?.signal.stackRecallChoice;
  const fresh = recallBinding(input)?.binding;
  if (
    !saved ||
    !fresh ||
    portfolio?.stateVersion !== input.playerView.stateVersion ||
    action.actionId !== fresh.actionId ||
    JSON.stringify(saved) !== JSON.stringify(fresh)
  )
    throw unresolvedChoiceFailure(
      input,
      action,
      "Stack recall requires a current private target.",
    );
  return [saved.selectedOptionId];
}
