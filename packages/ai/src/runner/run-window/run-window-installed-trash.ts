import { isChoiceSourceOf, readCompleteChoiceBindings } from "@netgrid/shared";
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
  if (isChoiceSourceOf(choice?.source, "subroutine.runner_selected_trash"))
    return runnerEncounterInstalledTrashSelection(input, action);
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

function runnerEncounterInstalledTrashSelection(
  input: AiDecisionInput,
  action: LegalAction,
): string[] {
  const view = input.playerView,
    choice = view.pendingChoice,
    run = view.run;
  const ice = run?.encounteredIce;
  const binding = readCompleteChoiceBindings(
    choice?.source,
    "subroutine.runner_selected_trash",
  );
  const sub =
    binding && ice?.effectiveRunQuote?.subroutines[binding.subroutineIndex];
  const type = binding?.targetType;
  if (
    input.side !== "runner" ||
    choice?.side !== "runner" ||
    !run ||
    run.phase !== "encounter_ice" ||
    exactCurrentChoiceAction(input, choice) !== action ||
    !ice?.known ||
    !ice.definitionId ||
    ice.instanceId !== choice.sourceCardInstanceId ||
    ice.definitionId !== choice.sourceCardDefinitionId ||
    choice.kind !== "select_cards" ||
    choice.minSelections !== 1 ||
    choice.maxSelections !== 1 ||
    sub?.type !== "runner_select_installed_trash" ||
    sub.runnerSelectedTrashTargetType !== type ||
    !binding ||
    binding.runId !== run.runId ||
    binding.sourceIceId !== ice.instanceId
  )
    throw Error("runner_encounter_trash_binding_invalid");
  const rig = (view.own.rig ?? []).filter(
    (card) =>
      card.type === type &&
      card.owner === "runner" &&
      card.controller === "runner",
  );
  if (
    rig.length !== choice.options.length ||
    !rig.length ||
    !rig.every((card) =>
      choice.options.some(
        (option) =>
          option.id === `card_${card.instanceId}` &&
          option.value === card.instanceId &&
          option.selectable !== false,
      ),
    )
  )
    throw Error("runner_encounter_trash_payload_invalid");
  const ranked = rig.map((card) => ({
    id: card.instanceId,
    value: installedCardMaterialValue(card),
  }));
  if (ranked.some((card) => card.value === undefined))
    throw Error("runner_encounter_trash_material_unknown");
  ranked.sort((a, b) => a.value! - b.value! || a.id.localeCompare(b.id));
  return [`card_${ranked[0]!.id}`];
}
