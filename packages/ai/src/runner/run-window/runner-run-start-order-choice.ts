import type { AiDecisionInput, LegalAction } from "@netgrid/shared";

import {
  runnerRunStartHostedCreditAddSourceProfile,
  runnerRunStartIndependentResourceTrashProfile,
  runnerRunStartRandomStrengthSourceProfile,
  runnerRunStartTrashSourceProfile,
} from "../../runtime/runner-canonical-card-facts";

type PendingChoice = NonNullable<
  AiDecisionInput["playerView"]["pendingChoice"]
>;
type PendingChoiceOption = PendingChoice["options"][number];

type BoundRunStartOption = Readonly<{
  optionId: string;
  sourceCardInstanceId: string;
  sourceKind: "random_strength" | "self_trash" | "hosted_credit_add";
  definitionId: number;
}>;

/**
 * Completes only the Engine's mandatory ordering payload for multiple Runner
 * run-start sources with a complete order-equivalent canonical profile.
 *
 * This is deliberately not a strategic chooser: the initiating start-run
 * action, its resident root and its executor have already been chosen.  The
 * Engine requires an order even though these independently bound
 * effects are semantically interchangeable.
 */
export function selectedRunnerRunStartOrderChoiceOptionId(
  input: AiDecisionInput,
  action: LegalAction,
  choice: PendingChoice,
  selectableOptions: readonly PendingChoiceOption[],
): string | undefined {
  const requirement = action.choiceRequirements?.[0];
  const optionIds = choice.options.map((option) => option.id);
  const exactRuleWindow =
    input.side === "runner" &&
    choice.side === "runner" &&
    choice.kind === "select_cards" &&
    choice.choiceId ===
      `runner_run_start_order_${input.playerView.stateVersion}` &&
    runnerRunStartOrderSourceRunId(choice.source) !== undefined &&
    choice.stateVersion === input.playerView.stateVersion &&
    choice.visibility === "hidden_info_barrier" &&
    choice.minSelections === 1 &&
    choice.maxSelections === 1 &&
    selectableOptions.length === choice.options.length &&
    action.side === "runner" &&
    action.type === "resolve_choice" &&
    action.source === "game_rule" &&
    action.timingPoint === input.playerView.timingPoint &&
    action.expiresAtStateVersion === input.playerView.stateVersion &&
    action.choiceRequirements?.length === 1 &&
    requirement?.choiceId === choice.choiceId &&
    requirement.minSelections === 1 &&
    requirement.maxSelections === 1 &&
    requirement.optionIds.length === optionIds.length &&
    optionIds.every((optionId) => requirement.optionIds.includes(optionId));
  if (!exactRuleWindow) return undefined;

  const bound = selectableOptions.map((option) =>
    boundRunStartOption(input, option),
  );
  if (
    bound.some((option) => option === undefined) ||
    new Set(bound.map((option) => option?.sourceCardInstanceId)).size !==
      bound.length
  ) {
    return undefined;
  }

  const complete = bound as BoundRunStartOption[];
  const sourceKinds = new Set(complete.map((option) => option.sourceKind));
  if (sourceKinds.size !== 1) {
    // Exactly one die followed by independent, pure resource departures.
    // The remaining homogeneous ordering stays with the existing owner.
    // No random outcome is sampled or used by the AI.
    const dice = complete.filter(
      (option) => option.sourceKind === "random_strength",
    );
    const trash = complete.filter(
      (option) => option.sourceKind === "self_trash",
    );
    const die = dice[0];
    if (dice.length !== 1 || !die || trash.length !== complete.length - 1)
      return undefined;
    const rig = input.playerView.own.rig ?? [];
    const breaker = rig.find(
      (card) => card.instanceId === die.sourceCardInstanceId,
    );
    if (
      breaker?.known !== true ||
      breaker.type !== "program" ||
      breaker.faceup !== true ||
      breaker.controller !== "runner" ||
      breaker.randomRunStrengthState?.status !== "unresolved"
    )
      return undefined;
    const allIndependent = trash.every((option) => {
      if (!runnerRunStartIndependentResourceTrashProfile(option.definitionId))
        return false;
      const resource = rig.find(
        (card) => card.instanceId === option.sourceCardInstanceId,
      );
      return (
        resource?.known === true &&
        resource.type === "resource" &&
        resource.faceup === true &&
        resource.controller === "runner" &&
        resource.installedAsRunnerProgram === undefined &&
        resource.hostedOn === undefined &&
        resource.deckHost === undefined &&
        !resource.orderedHostedPrograms?.length &&
        !rig.some((card) => card.hostedOn === resource.instanceId)
      );
    });
    return allIndependent ? die.optionId : undefined;
  }
  if (
    complete[0]?.sourceKind !== "self_trash" &&
    new Set(complete.map((option) => option.definitionId)).size !== 1
  ) {
    return undefined;
  }

  return complete.sort((left, right) =>
    left.sourceCardInstanceId.localeCompare(right.sourceCardInstanceId),
  )[0]?.optionId;
}

function boundRunStartOption(
  input: AiDecisionInput,
  option: PendingChoiceOption,
): BoundRunStartOption | undefined {
  const lifecyclePrefix = "card_implementation:";
  const randomStrengthPrefix = "random_strength:";
  if (
    option.selectable === false ||
    typeof option.value !== "string" ||
    option.id !== `source_${option.value}`
  ) {
    return undefined;
  }
  const prefix = option.value.startsWith(lifecyclePrefix)
    ? lifecyclePrefix
    : option.value.startsWith(randomStrengthPrefix)
      ? randomStrengthPrefix
      : undefined;
  if (!prefix) return undefined;
  const sourceCardInstanceId = option.value.slice(prefix.length);
  if (sourceCardInstanceId.trim().length === 0) return undefined;
  const source = (input.playerView.own.rig ?? []).find(
    (card) =>
      card.instanceId === sourceCardInstanceId &&
      card.known !== false &&
      typeof card.definitionId === "number",
  );
  if (!source?.definitionId) return undefined;
  const sourceKind =
    prefix === randomStrengthPrefix
      ? runnerRunStartRandomStrengthSourceProfile(source.definitionId) &&
        "random_strength"
      : runnerRunStartTrashSourceProfile(source.definitionId)
        ? "self_trash"
        : runnerRunStartHostedCreditAddSourceProfile(source.definitionId) &&
          "hosted_credit_add";
  return sourceKind
    ? {
        optionId: option.id,
        sourceCardInstanceId,
        sourceKind,
        definitionId: source.definitionId,
      }
    : undefined;
}

function runnerRunStartOrderSourceRunId(source: string): string | undefined {
  const match = /^runner_run_start\.order:([^:\s]+)$/.exec(source);
  return match?.[1];
}
