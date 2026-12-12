import { planningCardByDefinitionId } from "@netgrid/cards/planning";
import type { AiDecisionInput, LegalAction } from "@netgrid/shared";
import { installedCardMaterialValue } from "../../run-analysis/installed-card-material-value";
import { exactCurrentChoiceAction } from "../../runtime/plan-bound-choice-contract";

/** The Run owner assesses its mandatory material sacrifice before binding
 * the payload. This makes no prediction about future hidden ICE. */
export function runnerInstalledTrashSelection(
  input: AiDecisionInput,
  action: LegalAction,
): string[] {
  const choice = input.playerView.pendingChoice;
  const sourceId = choice?.sourceCardDefinitionId;
  const effects =
    typeof sourceId === "number"
      ? planningCardByDefinitionId(sourceId)?.engine.accessEffects?.flatMap(
          (a) => a.effects,
        )
      : undefined;
  const trash = effects?.filter(
    (e) => e.kind === "trash_installed_runner_cards" && e.chooser === "runner",
  );
  if (
    input.side !== "runner" ||
    choice?.side !== "runner" ||
    choice.source !== "card_implementation.runner_installed_multi_trash" ||
    exactCurrentChoiceAction(input, choice) !== action ||
    input.playerView.run?.accessedCard?.instanceId !==
      choice.sourceCardInstanceId ||
    trash?.length !== 1 ||
    trash[0]?.kind !== "trash_installed_runner_cards" ||
    choice.minSelections !== choice.maxSelections ||
    choice.minSelections < 1
  )
    throw Error("runner_access_trash_binding_invalid");
  const target = trash[0].target;
  const rig = input.playerView.own.rig ?? [];
  const targets = choice.options
    .filter((o) => o.selectable !== false)
    .map((option) => {
      const card = rig.find((c) => c.instanceId === option.value);
      const value = card && installedCardMaterialValue(card);
      if (
        !card ||
        card.controller !== "runner" ||
        (target === "daemon"
          ? !card.subtypes?.includes("daemon")
          : card.type !== target) ||
        value === undefined
      )
        throw Error("runner_access_trash_target_facts_missing");
      return { optionId: option.id, value };
    });
  targets.sort(
    (a, b) => a.value - b.value || a.optionId.localeCompare(b.optionId),
  );
  return targets.slice(0, choice.maxSelections).map((t) => t.optionId);
}
