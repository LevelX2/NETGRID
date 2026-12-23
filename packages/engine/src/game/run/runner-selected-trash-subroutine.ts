import { bindChoiceSource, readChoiceBindings } from "@netgrid/shared";
import type {
  ChoiceSource,
  CardDefinition,
  CardInstanceId,
  GameState,
  LegalAction,
  PlayerAction,
  SubroutineDefinition,
} from "@netgrid/shared";
import { selectedChoiceIds } from "../choices/choice-validation";
import { openRunnerInstalledTrashPreventionWindow } from "../damage/damage-core";
import {
  createRunnerInstalledTrashImminentEvent,
  resolveRunnerInstalledTrashImminentEvent,
} from "../damage/damage-event-resolution";
import { definitionFor } from "../state/card-server-lookup";
import { effectiveIceRunSubroutines } from "./effective-ice-run-subroutines";
import { appendResolvedSubroutineEffect } from "./encounter-resolution";

export const RUNNER_SELECTED_TRASH_SOURCE = "subroutine.runner_selected_trash";

function targetType(subroutine: SubroutineDefinition) {
  const type = subroutine.runnerSelectedTrashTargetType;
  if (
    subroutine.type !== "runner_select_installed_trash" ||
    (type !== "program" && type !== "hardware")
  )
    throw Error("runner_selected_trash_rule_invalid");
  return type;
}

function sourceName(
  runId: number,
  iceId: string,
  index: number,
  type: "program" | "hardware",
): ChoiceSource {
  return bindChoiceSource(RUNNER_SELECTED_TRASH_SOURCE, {
    runId,
    sourceIceId: iceId,
    subroutineIndex: index,
    targetType: type,
  });
}

function targets(state: GameState, type: "program" | "hardware") {
  return (
    type === "program" ? state.runner.rig.programs : state.runner.rig.hardware
  ).filter((id) => {
    const card = state.cardInstances[id];
    return card?.controller === "runner" && card.owner === "runner";
  });
}

export function openRunnerSelectedTrashChoice(
  state: GameState,
  definition: CardDefinition,
  subroutine: SubroutineDefinition,
  index: number,
  action: LegalAction | undefined,
): boolean {
  const run = state.run;
  const iceId = run?.encounteredIceId;
  if (
    !run ||
    !iceId ||
    state.pendingChoice ||
    run.phase !== "encounter_ice" ||
    definitionFor(state, iceId).id !== definition.id ||
    !action
  )
    throw Error("runner_selected_trash_encounter_unbound");
  const type = targetType(subroutine);
  const options = targets(state, type);
  if (!options.length) {
    appendResolvedSubroutineEffect(
      action,
      definition,
      index,
      subroutine,
      undefined,
      { cardsTrashed: 0 },
    );
    return false;
  }
  const choiceId = `runner_selected_trash_${state.stateVersion + 1}`;
  state.pendingChoice = {
    choiceId,
    source: sourceName(run.runId, iceId, index, type),
    side: "runner",
    kind: "select_cards",
    presentationKey:
      type === "program"
        ? "trash_installed_program"
        : "trash_installed_hardware",
    sourceCardInstanceId: iceId,
    sourceCardDefinitionId: definition.id,
    prompt:
      type === "program"
        ? "Wähle ein eigenes installiertes Programm zum Trashen."
        : "Wähle eine eigene installierte Hardware zum Trashen.",
    visibility: "private_to_side",
    stateVersion: state.stateVersion + 1,
    minSelections: 1,
    maxSelections: 1,
    options: options.map((id) => ({
      id: `card_${id}`,
      value: id,
      label: definitionFor(state, id).title,
      publicLabel: type === "program" ? "Programm" : "Hardware",
    })),
  };
  if (!run.resolvedSubroutineIndexes.includes(index))
    run.resolvedSubroutineIndexes.push(index);
  state.activeSide = "runner";
  return true;
}

export function resolveRunnerSelectedTrashChoice(
  state: GameState,
  action: LegalAction,
  player: PlayerAction,
) {
  const run = state.run,
    choice = state.pendingChoice;
  const iceId = run?.encounteredIceId,
    definition = iceId && definitionFor(state, iceId);
  const index = readChoiceBindings(
    choice?.source,
    RUNNER_SELECTED_TRASH_SOURCE,
  )?.subroutineIndex;
  if (
    !run ||
    run.phase !== "encounter_ice" ||
    !iceId ||
    !definition ||
    !choice ||
    choice.side !== "runner" ||
    state.activeSide !== "runner" ||
    choice.kind !== "select_cards" ||
    choice.visibility !== "private_to_side" ||
    player.side !== "runner" ||
    action.side !== "runner" ||
    choice.choiceId !== action.payload?.choiceId ||
    choice.stateVersion !== state.stateVersion ||
    choice.sourceCardInstanceId !== iceId ||
    choice.sourceCardDefinitionId !== definition.id ||
    index === undefined ||
    !run.resolvedSubroutineIndexes.includes(index) ||
    run.brokenSubroutineIndexes.includes(index)
  )
    throw Error("runner_selected_trash_choice_unbound");
  const sub = effectiveIceRunSubroutines(state, iceId, definition)[index];
  if (!sub) throw Error("runner_selected_trash_subroutine_missing");
  const type = targetType(sub);
  if (choice.source !== sourceName(run.runId, iceId, index, type))
    throw Error("runner_selected_trash_choice_source_changed");
  const selection = selectedChoiceIds(player.selectedChoices);
  const targetId = choice.options.find(
    (option) => option.id === selection[0] && option.selectable !== false,
  )?.value;
  if (
    selection.length !== 1 ||
    typeof targetId !== "string" ||
    !targets(state, type).includes(targetId as CardInstanceId)
  )
    throw Error("runner_selected_trash_target_changed");
  delete state.pendingChoice;
  action.payload = {
    ...action.payload,
    cardId: iceId,
    sourceDefinitionId: definition.id,
  };
  if (
    openRunnerInstalledTrashPreventionWindow(
      state,
      action,
      [targetId as CardInstanceId],
      RUNNER_SELECTED_TRASH_SOURCE,
    )
  )
    return;
  const event = createRunnerInstalledTrashImminentEvent(
    state,
    [targetId as CardInstanceId],
    RUNNER_SELECTED_TRASH_SOURCE,
    "sequential",
    iceId,
    definition.id,
  );
  const result = resolveRunnerInstalledTrashImminentEvent(
    state,
    event,
    action,
    [],
  );
  if (result.trashedCount > 0) {
    const target = definitionFor(state, targetId as CardInstanceId);
    (action.resolvedEffects ??= []).push({
      effectId: `runner-selected-trash:${run.runId}:${iceId}:${index}:${state.stateVersion + 1}`,
      kind: "trash_card",
      visibility: "public",
      side: "runner",
      amount: result.trashedCount,
      reason: "subroutine_runner_selected_trash",
      sourceTitle: definition.title,
      sourceDefinitionId: definition.id,
      cardDefinitionId: target.id,
      cardTitle: target.title,
      sourceCardInstanceId: iceId,
      targetCardInstanceId: targetId as CardInstanceId,
    });
  }
  appendResolvedSubroutineEffect(action, definition, index, sub, undefined, {
    cardsTrashed: result.trashedCount,
    ...(result.trashedCount > 0
      ? {
          cardDefinitionId: definitionFor(state, targetId as CardInstanceId).id,
        }
      : {}),
  });
}
