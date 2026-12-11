import type { AiDecisionInput, LegalAction } from "@netgrid/shared";
import { exactCurrentChoiceAction } from "../../runtime/plan-bound-choice-contract";
import { PlanResolutionFailure } from "../../plans/plan-resolution-failure";
import { rolesForDeckDoctrineCard } from "../../deck-doctrine-card-roles";
import { selectedShellTradersStartTurnChoiceOptionId } from "./shell-traders-choice-option";

export type ShellTradersStartTurnState = {
  kind: "shell_traders_start_turn";
  phase: "resolve_start_turn";
  sourceCardInstanceId: string;
  targetCardInstanceId: string;
  actionId: string;
  choiceId: string;
  stateVersion: number;
  selectedOptionId: string;
};

export function shellTradersStartTurnBinding(
  input: AiDecisionInput,
): ShellTradersStartTurnState | undefined {
  const choice = input.playerView.pendingChoice;
  if (!choice?.source.startsWith("runner_start.delayed_install:")) return;
  const [, source, version, ...extra] = choice.source.split(":");
  const action = exactCurrentChoiceAction(input, choice);
  const selected = selectedShellTradersStartTurnChoiceOptionId(choice, {
    input,
    rolesForCardId: rolesForDeckDoctrineCard,
  });
  const option = choice.options.find((o) => o.id === selected);
  if (
    input.side !== "runner" ||
    choice.kind !== "select_cards" ||
    version !== String(input.playerView.stateVersion) ||
    extra.length ||
    choice.minSelections !== 1 ||
    choice.maxSelections !== 1 ||
    !action ||
    !input.playerView.own.rig?.some(
      (c) => c.known && c.instanceId === source,
    ) ||
    typeof option?.value !== "string" ||
    !input.playerView.specialZones?.setAside.some(
      (c) => c.known && c.instanceId === option.value,
    )
  ) {
    throw new PlanResolutionFailure("window_origin_missing", {
      side: input.side,
      stateVersion: input.playerView.stateVersion,
      timingPoint: input.playerView.timingPoint,
      legalActionTypes: input.legalActions.map((a) => a.type),
      owner: "plan_module",
      removalCondition:
        "Bind the free Shell counter to its current source, exact prepared target and current choice.",
    });
  }
  return {
    kind: "shell_traders_start_turn",
    phase: "resolve_start_turn",
    sourceCardInstanceId: source!,
    targetCardInstanceId: option.value,
    actionId: action.actionId,
    choiceId: choice.choiceId,
    stateVersion: input.playerView.stateVersion,
    selectedOptionId: option.id,
  };
}

export function exactShellTradersStartTurnAction(
  input: AiDecisionInput,
  binding: ShellTradersStartTurnState,
): LegalAction | undefined {
  const choice = input.playerView.pendingChoice;
  if (
    !choice ||
    choice.choiceId !== binding.choiceId ||
    input.playerView.stateVersion !== binding.stateVersion ||
    choice.source !==
      `runner_start.delayed_install:${binding.sourceCardInstanceId}:${binding.stateVersion}` ||
    !choice.options.some(
      (o) =>
        o.id === binding.selectedOptionId &&
        o.value === binding.targetCardInstanceId &&
        o.selectable !== false,
    )
  )
    return;
  const action = exactCurrentChoiceAction(input, choice);
  return action?.actionId === binding.actionId ? action : undefined;
}
