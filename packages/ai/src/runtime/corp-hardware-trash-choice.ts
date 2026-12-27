import { rankPunishHardware } from "../corp/punish/punish-hardware";
import type { AiDecisionInput, LegalAction } from "@netgrid/shared";
import { corpInstalledHardwareTrashOperationProfile } from "./corp-canonical-card-facts";
import { exactCurrentChoiceAction } from "./plan-bound-choice-contract";

const RUNNER_INSTALLED_MULTI_TRASH_CHOICE_SOURCE =
  "card_implementation.runner_installed_multi_trash";

/**
 * Resolves the exact public target choice opened by the Engine-certified
 * variable-X hardware-trash operation.
 *
 * Recompute marginal loss on the current public options. Stable option
 * identity only breaks ties.
 */
export function selectedCorpHardwareTrashChoiceOptionIds(
  input: AiDecisionInput,
  action: LegalAction,
): string[] | undefined {
  const choice = input.playerView.pendingChoice;
  if (!choice) return undefined;
  const trashCount = choice.minSelections;
  const selectableOptions = choice.options.filter(
    (option) => option.selectable !== false,
  );
  if (
    input.side !== "corp" ||
    choice.source !== RUNNER_INSTALLED_MULTI_TRASH_CHOICE_SOURCE ||
    typeof choice.sourceCardInstanceId !== "string" ||
    choice.sourceCardInstanceId.length === 0 ||
    !corpInstalledHardwareTrashOperationProfile(
      choice.sourceCardDefinitionId,
    ) ||
    !Number.isSafeInteger(trashCount) ||
    trashCount < 1 ||
    choice.side !== "corp" ||
    choice.kind !== "select_cards" ||
    choice.visibility !== "public" ||
    choice.stateVersion !== input.playerView.stateVersion ||
    choice.maxSelections !== trashCount ||
    choice.selectionOrdering !== "ordered" ||
    exactCurrentChoiceAction(input, choice) !== action ||
    selectableOptions.length < trashCount
  ) {
    return undefined;
  }
  const targets: string[] = [];
  for (const option of selectableOptions) {
    if (
      typeof option.value !== "string" ||
      option.id !== `target_${option.value}`
    )
      return undefined;
    targets.push(option.value);
  }
  return rankPunishHardware(
    input.playerView.opponent.rig ?? [],
    targets,
    trashCount,
  )?.map(({ optionId }) => optionId);
}
