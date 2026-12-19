import type { PlanInstance } from "../plans/plan-kernel-types";
import { planningCardByDefinitionId } from "@netgrid/cards/planning";
import type { AiDecisionInput, LegalAction } from "@netgrid/shared";
import type { ActionSemanticCandidate } from "../action-semantic-candidate-types";
import type { ResidentPlanPortfolio } from "../plans/resident-plan-portfolio";
import {
  exactCurrentChoiceAction,
  unresolvedChoiceFailure,
} from "../runtime/plan-bound-choice-contract";

export const NORMAL_ADVANCE_CHOICE_SOURCE = "corp.normal_root_advance_reward";
export type NormalAdvanceChoiceBinding = {
  actionId: string;
  originActionId: string;
  parentInstanceId?: string;
  parentNeedId?: string;
  choiceId: string;
  stateVersion: number;
  sourceCardId: string;
  targetCardId: string;
  selectedOptionId: "pay" | "decline";
};

export function normalAdvanceChoiceFacts(input: AiDecisionInput) {
  const choice = input.playerView.pendingChoice;
  if (input.side !== "corp" || choice?.source !== NORMAL_ADVANCE_CHOICE_SOURCE)
    return;
  const action = exactCurrentChoiceAction(input, choice);
  const pay = choice.options.find((o) => o.id === "pay" && o.value === "pay");
  const decline = choice.options.find(
    (o) => o.id === "decline" && o.value === "decline",
  );
  const m = pay?.metadata;
  const server = input.playerView.servers.find(
    (s) => s.id === m?.targetServerId,
  );
  const target = server?.root.find(
    (c) => c.instanceId === m?.targetCardInstanceId,
  );
  const source = server?.root.find(
    (c) => c.instanceId === choice.sourceCardInstanceId,
  );
  const reward =
    source?.definitionId === undefined
      ? undefined
      : planningCardByDefinitionId(source.definitionId)?.engine
          .normalAdvanceReward;
  if (
    !action ||
    !m ||
    !target?.known ||
    !source?.known ||
    !reward ||
    choice.continuation?.family !== "corp_advancement_counter" ||
    choice.continuation.mode !== "reward" ||
    !choice.continuation.originActionId ||
    source.definitionId !== choice.sourceCardDefinitionId ||
    choice.kind !== "select_option" ||
    choice.minSelections !== 1 ||
    choice.maxSelections !== 1 ||
    choice.visibility !== "hidden_info_barrier" ||
    choice.options.length !== 2 ||
    !decline ||
    decline.selectable === false ||
    reward.amount !== m.amount ||
    !source.rezzed ||
    source.maintenance ||
    typeof m.creditCost !== "number" ||
    !Number.isSafeInteger(m.creditCost) ||
    m.creditCost < 0 ||
    decline.metadata?.creditCost !== m.creditCost ||
    decline.metadata.amount !== m.amount ||
    (reward.creditCostBasis === "fixed" &&
      reward.creditCost !== m.creditCost) ||
    server!.root.indexOf(target) + 1 !== m.sourceRootPosition ||
    decline.metadata?.targetCardInstanceId !== target.instanceId
  )
    throw Error("corp_normal_advance_reward_binding_invalid");
  const canonical = planningCardByDefinitionId(target.definitionId!);
  if (
    !canonical ||
    !Number.isSafeInteger(target.advancementCounters) ||
    target.advancementCounters! < 0
  )
    throw Error("corp_normal_advance_target_facts_missing");
  return {
    choice,
    action,
    pay: pay!,
    target,
    source,
    server: server!,
    reward: { amount: reward.amount, creditCost: m.creditCost },
    canonical,
  };
}

export type NormalAdvanceChoiceFacts = NonNullable<
  ReturnType<typeof normalAdvanceChoiceFacts>
>;

/** Mechanical binding only. The domain owner supplies the decision. */
export function bindNormalAdvanceChoice(
  input: AiDecisionInput,
  f: NormalAdvanceChoiceFacts,
  selectedOptionId: "pay" | "decline",
  prior?: PlanInstance,
): NormalAdvanceChoiceBinding {
  return {
    actionId: f.action.actionId,
    originActionId: f.choice.continuation!.originActionId,
    choiceId: f.choice.choiceId,
    stateVersion: input.playerView.stateVersion,
    sourceCardId: f.source.instanceId,
    targetCardId: f.target.instanceId,
    selectedOptionId,
    ...(prior?.parentInstanceId
      ? { parentInstanceId: prior.parentInstanceId }
      : {}),
    ...(prior?.parentNeedId ? { parentNeedId: prior.parentNeedId } : {}),
  };
}

export function normalAdvanceChoiceCandidate(
  f: NormalAdvanceChoiceFacts,
  candidates: readonly ActionSemanticCandidate[],
): ActionSemanticCandidate {
  const candidate = candidates.find(
    (c) =>
      c.actionId === f.action.actionId &&
      c.semanticActionType === "choice.resolve",
  );
  if (!candidate) throw Error("corp_normal_advance_reward_semantics_missing");
  // This is the expense of the current pay option, not a new LegalAction.
  return {
    ...candidate,
    costProfile: {
      ...candidate.costProfile,
      costKnownStatus: "known",
      creditCost: f.reward.creditCost,
      clickCost: 0,
      additionalCosts: [],
    },
  };
}

export function selectedNormalAdvanceChoice(
  input: AiDecisionInput,
  action: LegalAction,
  portfolio?: ResidentPlanPortfolio,
): string[] {
  const f = normalAdvanceChoiceFacts(input);
  const executor = portfolio?.instances.find(
    (i) =>
      i.instanceId === portfolio.executorInstanceId &&
      i.executionState === "executor",
  );
  const state = executor?.moduleState as
    | {
        kind?: string;
        signal?: {
          normalAdvanceChoice?: NormalAdvanceChoiceBinding;
          actionIds?: string[];
        };
      }
    | undefined;
  const binding = state?.signal?.normalAdvanceChoice;
  if (
    !f ||
    !binding ||
    !executor ||
    !["corp.score_agenda", "corp.ambush_and_bluff", "corp.economy"].includes(
      executor.moduleId,
    ) ||
    portfolio?.stateVersion !== input.playerView.stateVersion ||
    binding.stateVersion !== input.playerView.stateVersion ||
    binding.actionId !== action.actionId ||
    action.actionId !== f.action.actionId ||
    binding.choiceId !== f.choice.choiceId ||
    binding.originActionId !== f.choice.continuation?.originActionId ||
    binding.parentInstanceId !== executor.parentInstanceId ||
    binding.parentNeedId !== executor.parentNeedId ||
    binding.sourceCardId !== f.source.instanceId ||
    binding.targetCardId !== f.target.instanceId ||
    !state?.signal?.actionIds?.includes(action.actionId) ||
    !f.choice.options.some(
      (o) => o.id === binding.selectedOptionId && o.selectable !== false,
    )
  )
    throw unresolvedChoiceFailure(
      input,
      action,
      "Bind the paid advancement bonus to its current domain plan, source, fixed target, exact action and options.",
    );
  return [binding.selectedOptionId];
}

/** Retain an exact resident executor through the paid basic action and its copies.
 * This is identity matching only; it performs no target or resource selection. */
export function previousNormalAdvanceExecutor(
  input: AiDecisionInput,
  f: NormalAdvanceChoiceFacts,
  previous: ResidentPlanPortfolio | undefined,
  moduleId: "corp.score_agenda" | "corp.ambush_and_bluff" | "corp.economy",
) {
  if (
    !previous ||
    previous.side !== "corp" ||
    previous.stateVersion !== input.playerView.stateVersion - 1
  )
    return;
  const instance = previous.instances.find(
    (i) =>
      i.instanceId === previous.executorInstanceId && i.moduleId === moduleId,
  );
  if (!instance) return;
  const state = instance.moduleState as {
    signal?: { normalAdvanceChoice?: NormalAdvanceChoiceBinding };
  };
  const binding = state.signal?.normalAdvanceChoice;
  const origin = f.choice.continuation!.originActionId;
  if (
    (binding?.originActionId === origin &&
      binding.targetCardId === f.target.instanceId) ||
    (previous.turnPlanExecutionLease?.currentBinding.actionId === origin &&
      previous.turnPlanExecutionLease.currentBinding.stateVersion ===
        previous.stateVersion)
  )
    return instance;
}
