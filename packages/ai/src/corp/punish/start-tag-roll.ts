import { visibleInstalledRoot } from "../../runtime/visible-server-cards";
import type { AiDecisionInput, LegalAction } from "@netgrid/shared";
import type { ActionSemanticCandidate } from "../../action-semantic-candidate-types";
import { compactCampaignId } from "../../plans/compact-plan-identity";
import type { ResidentPlanPortfolio } from "../../plans/resident-plan-portfolio";
import {
  exactCurrentChoiceAction,
  unresolvedChoiceFailure,
} from "../../runtime/plan-bound-choice-contract";
import { visibleSingleTagAvoidanceCosts } from "../../runtime/visible-runner-tag-prevention";
import type { CorpPunishCampaignSignal, PunishState } from "./punish-types";

function startTagRollFacts(input: AiDecisionInput) {
  const choice = input.playerView.pendingChoice;
  if (input.side !== "corp" || choice?.source !== "corp.start_turn_tag_roll")
    return undefined;
  const action = exactCurrentChoiceAction(input, choice);
  const receipt = choice.continuation;
  const source = input.playerView.servers.some(
    (server) =>
      visibleInstalledRoot(server).some(
        (card) =>
          card.known &&
          card.rezzed === true &&
          card.instanceId === choice.sourceCardInstanceId &&
          card.definitionId === choice.sourceCardDefinitionId,
      ),
  );
  if (
    !action ||
    !source ||
    choice.kind !== "select_option" ||
    choice.visibility !== "public" ||
    choice.minSelections !== 1 ||
    choice.maxSelections !== 1 ||
    receipt?.family !== "corp_start_turn_tag_roll" ||
    receipt.createdAtStateVersion !== input.playerView.stateVersion ||
    !receipt.originActionId ||
    receipt.sourceCardInstanceId !== choice.sourceCardInstanceId ||
    receipt.sourceCardDefinitionId !== choice.sourceCardDefinitionId ||
    !Number.isSafeInteger(receipt.runAttempts) ||
    receipt.runAttempts <= 0 ||
    receipt.dieFaces !== 6 ||
    !Number.isSafeInteger(receipt.tagOn) ||
    receipt.tagOn < 1 ||
    receipt.tagOn > receipt.dieFaces ||
    action.costs.some((cost) => Object.keys(cost).length !== 0) ||
    choice.options.length !== 2 ||
    !["use", "decline"].every((id) =>
      choice.options.some(
        (option) =>
          option.id === id &&
          option.value === id &&
          option.selectable !== false,
      ),
    )
  )
    throw Error("corp_start_turn_tag_roll_engine_binding_invalid");
  return { action, choice, receipt };
}

export function corpStartTagRollSignals(
  input: AiDecisionInput,
  candidates: readonly ActionSemanticCandidate[],
): CorpPunishCampaignSignal[] {
  const facts = startTagRollFacts(input);
  if (!facts) return [];
  const { action, choice, receipt } = facts;
  if (
    !candidates.some(
      (candidate) =>
        candidate.actionId === action.actionId &&
        candidate.semanticActionType === "choice.resolve",
    )
  )
    throw Error("corp_start_turn_tag_roll_semantics_missing");
  // A positive chance of tagging or consuming Runner resources is useful at
  // zero Corp cost. A visible repeatable, resource-free avoid can absorb every
  // possible tag; single-use avoidance still spends a Runner resource.
  const freelyAvoidable = (input.playerView.opponent.rig ?? []).some(
    (card) =>
      !card.maintenance &&
      !card.lifecycleMarkers?.length &&
      visibleSingleTagAvoidanceCosts(card).some(
        (cost) => cost.kind === "credit" && cost.amount === 0,
      ),
  );
  const identity = {
    ownerModuleId: "corp.punish_campaign" as const,
    objectiveKey: `start-tag-roll:${receipt.sourceCardInstanceId}`,
  };
  return [
    {
      campaignId: compactCampaignId(identity),
      identity,
      phase: "tag",
      sourceDefinitionIds: [receipt.sourceCardDefinitionId],
      actionIds: [action.actionId],
      initiatingSemanticActionType: "choice.resolve",
      feasible: true,
      guarantee: "speculative",
      visibleTerminalProjection: false,
      priorityClass: "P5",
      value: 1000,
      evidenceCode: freelyAvoidable
        ? "corp_start_tag_roll_freely_avoidable"
        : "corp_start_tag_roll_cost_free_pressure",
      startTagRollChoice: {
        actionId: action.actionId,
        choiceId: choice.choiceId,
        stateVersion: choice.stateVersion,
        originActionId: receipt.originActionId,
        sourceCardInstanceId: receipt.sourceCardInstanceId,
        sourceDefinitionId: receipt.sourceCardDefinitionId,
        runAttempts: receipt.runAttempts,
        tagOn: receipt.tagOn,
        selectedOptionId: freelyAvoidable ? "decline" : "use",
      },
    },
  ];
}

export function selectedCorpStartTagRoll(
  input: AiDecisionInput,
  action: LegalAction,
  portfolio?: ResidentPlanPortfolio,
): string[] {
  const facts = startTagRollFacts(input);
  const executor = portfolio?.instances.find(
    (instance) =>
      instance.instanceId === portfolio.executorInstanceId &&
      instance.moduleId === "corp.punish_campaign" &&
      instance.executionState === "executor",
  );
  const current = executor?.moduleState as PunishState | undefined;
  const binding = current?.signal.startTagRollChoice;
  if (
    !facts ||
    facts.action !== action ||
    current?.kind !== "punish_campaign" ||
    portfolio?.stateVersion !== input.playerView.stateVersion ||
    binding?.stateVersion !== input.playerView.stateVersion ||
    binding.actionId !== action.actionId ||
    binding.choiceId !== facts.choice.choiceId ||
    binding.originActionId !== facts.receipt.originActionId ||
    binding.sourceCardInstanceId !== facts.receipt.sourceCardInstanceId ||
    binding.sourceDefinitionId !== facts.receipt.sourceCardDefinitionId ||
    binding.runAttempts !== facts.receipt.runAttempts ||
    binding.tagOn !== facts.receipt.tagOn ||
    (binding.selectedOptionId !== "use" &&
      binding.selectedOptionId !== "decline")
  )
    throw unresolvedChoiceFailure(
      input,
      action,
      "Bind the current start-of-turn tag roll and chosen option to the Punish executor.",
    );
  return [binding.selectedOptionId];
}
