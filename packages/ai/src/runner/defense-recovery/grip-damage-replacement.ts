import type { AiDecisionInput, LegalAction } from "@netgrid/shared";
import { AI_HINTS_BY_CARD } from "../../ai-hints";
import type { ResidentPlanPortfolio } from "../../plans/resident-plan-portfolio";
import {
  exactCurrentChoiceAction,
  unresolvedChoiceFailure,
} from "../../runtime/plan-bound-choice-contract";
import type { DefenseState, RunnerDefenseSignals } from "./defense-types";

type ReplacementOption = NonNullable<
  AiDecisionInput["playerView"]["pendingChoice"]
>["options"][number];

function replacementSource(input: AiDecisionInput, option: ReplacementOption) {
  const kind = option.metadata?.optionKind;
  const flatline = kind === "flatline_replacement_from_grip";
  const meat = kind === "play_identity_donor";
  const installed = kind === "flatline_replacement_installed";
  if (!flatline && !meat && !installed) return;
  if (meat && input.playerView.activeSide !== "corp") return;
  const prefix = installed
    ? "installed_flatline_prevention_"
    : flatline
      ? "flatline_tag_replacement_from_grip_"
      : "grip_meat_damage_replacement_";
  const sources = installed
    ? (input.playerView.own.rig ?? [])
    : input.playerView.own.gripOrHq;
  const card = sources.find(
    (c) =>
      c.known &&
      (!installed || c.instanceId === option.metadata?.sourceCardInstanceId) &&
      option.id === `${prefix}${c.instanceId}`,
  );
  const hint = card?.definitionId
    ? AI_HINTS_BY_CARD.get(card.definitionId)
    : undefined;
  if (!card?.definitionId || option.metadata?.amount !== 1) return;
  // The Engine offers this semantic option only against an actual flatline.
  // Survival takes precedence over its permanent hand/action penalties.
  if (installed)
    return { card, replacementKind: "installed_flatline_prevention" as const };
  const supported = flatline
    ? hint?.effects?.some(
        (e) =>
          e.kind === "flatline_prevention" && e.timing === "prevention_window",
      )
    : hint?.effects?.some(
        (e) =>
          e.kind === "meat_damage_prevention" &&
          e.timing === "prevention_window",
      ) &&
      hint.effects.some(
        (e) =>
          e.kind === "run_tax" &&
          e.scope === "corp" &&
          e.target === "bad_publicity_pressure" &&
          e.timing === "prevention_window",
      );
  if (!supported) return;
  return {
    card,
    replacementKind: flatline
      ? ("flatline_to_tag" as const)
      : ("prevent_meat_add_bad_publicity" as const),
  };
}

export function isRunnerDamageReplacementWindow(
  input: AiDecisionInput,
): boolean {
  const choice = input.playerView.pendingChoice;
  return (
    choice?.source === "v121.replacement.damage" &&
    choice.options.some(
      (option) =>
        option.selectable !== false &&
        [
          "flatline_replacement_from_grip",
          "flatline_replacement_installed",
          "play_identity_donor",
        ].includes(String(option.metadata?.optionKind)),
    )
  );
}

const replacementPriority = {
  flatline_to_tag: 0,
  prevent_meat_add_bad_publicity: 1,
  installed_flatline_prevention: 2,
} as const;

export function runnerDamageReplacementBinding(
  input: AiDecisionInput,
): RunnerDefenseSignals["damageReplacementBinding"] {
  const choice = input.playerView.pendingChoice;
  if (!choice || !isRunnerDamageReplacementWindow(input)) return;
  const action = input.legalActions.find((a) => a.type === "resolve_choice");
  if (!action) return;
  const eligible = choice.options
    .filter((option) => option.selectable !== false)
    .flatMap((option) => {
      const source = replacementSource(input, option);
      return source ? [{ option, ...source }] : [];
    })
    .sort(
      (a, b) =>
        replacementPriority[a.replacementKind] -
          replacementPriority[b.replacementKind] ||
        a.card.instanceId.localeCompare(b.card.instanceId),
    );
  const selected = eligible[0];
  if (
    input.side !== "runner" ||
    choice.kind !== "select_option" ||
    choice.minSelections !== 1 ||
    choice.maxSelections !== 1 ||
    exactCurrentChoiceAction(input, choice) !== action ||
    !selected
  ) {
    throw unresolvedChoiceFailure(
      input,
      action,
      "Bind damage replacement to the current Engine window, exact own source and offered option before payload resolution.",
    );
  }
  return {
    actionId: action.actionId,
    choiceId: choice.choiceId,
    stateVersion: choice.stateVersion,
    sourceCardInstanceId: selected.card.instanceId,
    sourceDefinitionId: selected.card.definitionId!,
    replacementKind: selected.replacementKind,
    selectedOptionId: selected.option.id,
    optionIds: choice.options.map((option) => option.id),
  };
}

export function selectedRunnerDamageReplacement(
  input: AiDecisionInput,
  action: LegalAction,
  portfolio: ResidentPlanPortfolio | undefined,
): string[] {
  const executor = portfolio?.instances.find(
    (i) =>
      i.instanceId === portfolio.executorInstanceId &&
      i.moduleId === "runner.defense_and_recovery",
  );
  const state = executor?.moduleState as DefenseState | undefined;
  const binding = state?.signals.damageReplacementBinding;
  const choice = input.playerView.pendingChoice;
  const sources =
    binding?.replacementKind === "installed_flatline_prevention"
      ? (input.playerView.own.rig ?? [])
      : input.playerView.own.gripOrHq;
  const source = sources.find(
    (c) =>
      c.known &&
      c.instanceId === binding?.sourceCardInstanceId &&
      c.definitionId === binding?.sourceDefinitionId,
  );
  const option = choice?.options.find(
    (o) => o.id === binding?.selectedOptionId && o.selectable !== false,
  );
  const currentSource = option ? replacementSource(input, option) : undefined;
  if (
    portfolio?.stateVersion !== input.playerView.stateVersion ||
    state?.phase !== "replace_damage" ||
    !binding ||
    input.side !== "runner" ||
    choice?.side !== "runner" ||
    choice.source !== "v121.replacement.damage" ||
    choice.kind !== "select_option" ||
    choice.stateVersion !== binding.stateVersion ||
    choice.choiceId !== binding.choiceId ||
    binding.stateVersion !== input.playerView.stateVersion ||
    action.actionId !== binding.actionId ||
    exactCurrentChoiceAction(input, choice) !== action ||
    choice.minSelections !== 1 ||
    choice.maxSelections !== 1 ||
    choice.options.length !== binding.optionIds.length ||
    choice.options.some(({ id }) => !binding.optionIds.includes(id)) ||
    !source ||
    currentSource?.card.instanceId !== source.instanceId ||
    currentSource?.replacementKind !== binding.replacementKind
  ) {
    throw unresolvedChoiceFailure(
      input,
      action,
      "Complete damage replacement only from the exact current defense plan, source, state and selected option.",
    );
  }
  return [binding.selectedOptionId];
}
