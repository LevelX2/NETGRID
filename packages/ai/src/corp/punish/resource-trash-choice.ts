import { installedTrashShieldProfile } from "../../runner/defense-recovery/installed-trash-shield";
import type { AiDecisionInput, LegalAction } from "@netgrid/shared";
import type { ResidentPlanPortfolio } from "../../plans/resident-plan-portfolio";
import type {
  EngineWindowResolution,
  PlanSchedulerContext,
} from "../../plans/plan-scheduler";
import { PlanResolutionFailure } from "../../plans/plan-resolution-failure";
import { corpResourceTrashOperationProfile } from "../../runtime/corp-canonical-card-facts";
import {
  exactCurrentChoiceAction,
  unresolvedChoiceFailure,
} from "../../runtime/plan-bound-choice-contract";
import type { PunishState } from "./punish-types";

const CHOICE_SOURCE = "card_implementation.runner_installed_multi_trash";

/** Punish assesses the public slots before playing the removal operation. */
export function corpResourceTrashTargetSlots(
  input: AiDecisionInput,
  range: Readonly<{ min: number; max: number }>,
): string[] | undefined {
  if (
    !Number.isSafeInteger(range.min) ||
    range.min < 0 ||
    !Number.isSafeInteger(range.max) ||
    range.max < 1 ||
    range.max < range.min
  )
    throw new Error("corp_resource_trash_target_range_invalid");
  const allResources = (input.playerView.opponent.rig ?? []).filter(
    (card) => card.type === "resource" && card.controller === "runner",
  );
  const shields = allResources.filter(
    (card) =>
      card.known &&
      card.faceup &&
      !card.maintenance &&
      installedTrashShieldProfile(card)?.kind ===
        "protect_other_installed_runner_resources",
  );
  // The face-up continuous rule is public. Do not assign a hidden slot a
  // definition or price; any other resource is protected.
  const resources = allResources.filter((card) =>
    shields.every((shield) => card.definitionId === shield.definitionId),
  );
  if (resources.length < range.min) return undefined;
  const selected = resources.slice().sort((left, right) => {
    // Unknown identities receive no invented card or counter value. Prefer an
    // assessed public target; if all are hidden, choose a legal slot blindly.
    if (left.known !== right.known) return left.known ? -1 : 1;
    if (left.known && right.known) {
      const counters = (card: typeof left) =>
        Object.values(card.counters ?? {}).reduce(
          (sum, amount) => sum + Math.max(0, amount),
          0,
        );
      const difference = counters(right) - counters(left);
      if (difference !== 0) return difference;
    }
    return left.instanceId.localeCompare(right.instanceId);
  });
  return selected.slice(0, range.max).map((card) => card.instanceId);
}

/** The immediate Engine choice retains the actual Punish root and executor. */
export function resolveCorpResourceTrashWindow(
  context: PlanSchedulerContext,
  previous: ResidentPlanPortfolio | undefined,
): EngineWindowResolution | undefined {
  const input = context.input;
  const choice = input.playerView.pendingChoice;
  if (
    input.side !== "corp" ||
    choice?.source !== CHOICE_SOURCE ||
    !corpResourceTrashOperationProfile(choice.sourceCardDefinitionId)
  )
    return undefined;
  const action = exactCurrentChoiceAction(input, choice);
  if (!action)
    throw new PlanResolutionFailure("window_origin_missing", {
      side: input.side,
      stateVersion: input.playerView.stateVersion,
      timingPoint: input.playerView.timingPoint,
      legalActionTypes: input.legalActions.map((offer) => offer.type),
      owner: "continuation",
      removalCondition:
        "The resource-trash continuation needs its exact current Engine choice action.",
    });
  selectedCorpResourceTrashOptionIdsFromResidentPunishPlan(
    input,
    action,
    previous,
  );
  return {
    actionId: action.actionId,
    reasonCode: "corp_punish_resource_trash_continuation",
    origin: {
      rootPlanInstanceId: previous!.rootForegroundInstanceId!,
      leafPlanInstanceId: previous!.executorInstanceId!,
      side: "corp",
      windowKind: "mandatory_choice",
      windowId: choice.choiceId,
      stateVersion: input.playerView.stateVersion,
      timingPoint: input.playerView.timingPoint,
    },
  };
}

/** Copies the target set already chosen by Punish; never reopens assessment. */
export function selectedCorpResourceTrashOptionIdsFromResidentPunishPlan(
  input: AiDecisionInput,
  action: LegalAction,
  portfolio: ResidentPlanPortfolio | undefined,
): string[] {
  const choice = input.playerView.pendingChoice;
  const executor = portfolio?.instances.find(
    (instance) => instance.instanceId === portfolio.executorInstanceId,
  );
  const state = executor?.moduleState as PunishState | undefined;
  const binding = state?.signal?.resourceTrashChoiceBinding;
  const profile = corpResourceTrashOperationProfile(
    choice?.sourceCardDefinitionId,
  );
  const options =
    choice?.options.filter((option) => option.selectable !== false) ?? [];
  const maximum = profile ? Math.min(profile.max, options.length) : undefined;
  const minimum = profile?.min;
  if (
    input.side !== "corp" ||
    portfolio?.side !== "corp" ||
    executor?.moduleId !== "corp.punish_campaign" ||
    executor.executionState !== "executor" ||
    portfolio.rootForegroundInstanceId !== executor.instanceId ||
    state?.kind !== "punish_campaign" ||
    !choice ||
    !binding ||
    !profile ||
    options.length < profile.min ||
    portfolio.stateVersion !== binding.selectedAtStateVersion ||
    binding.selectedAtStateVersion + 1 !== input.playerView.stateVersion ||
    !state.signal.actionIds?.includes(binding.sourceActionId) ||
    choice.source !== CHOICE_SOURCE ||
    choice.kind !== "select_cards" ||
    choice.visibility !== "public" ||
    choice.minSelections !== minimum ||
    choice.maxSelections !== maximum ||
    binding.targetSlotIds.length < choice.minSelections ||
    binding.targetSlotIds.length > choice.maxSelections ||
    new Set(binding.targetSlotIds).size !== binding.targetSlotIds.length ||
    choice.selectionOrdering !== profile.selectionOrdering ||
    binding.sourceCardInstanceId !== choice.sourceCardInstanceId ||
    binding.sourceDefinitionId !== choice.sourceCardDefinitionId ||
    exactCurrentChoiceAction(input, choice) !== action ||
    binding.targetSlotIds.some(
      (slotId) =>
        options.filter((option) => option.value === slotId).length !== 1,
    )
  )
    throw unresolvedChoiceFailure(
      input,
      action,
      "The resident Punish plan must bind the removal operation and its exact current target set and range before the Engine Choice payload is resolved.",
    );
  return binding.targetSlotIds.map(
    (slotId) => options.find((option) => option.value === slotId)!.id,
  );
}
