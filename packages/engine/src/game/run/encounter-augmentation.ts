import type {
  CardInstanceId,
  GameState,
  LegalAction,
  PlayerAction,
} from "@netgrid/shared";
import { CARD_DEFINITIONS_BY_ID } from "../../card-definitions";
import { cardImplementationForDefinitionId } from "../../card-implementations/registry";
import { isInstalledCorpIce } from "../../mechanics/maintenance-state";
import { isCurrentTemporaryIceEncounter } from "../../mechanics/temporary-ice-encounter";
import { selectedChoiceIds } from "../choices/choice-validation";

const choiceSource = "ice_encounter.optional_counter_subroutine";

function currentSource(state: GameState, id: CardInstanceId) {
  const card = state.cardInstances[id],
    run = state.run;
  const effect =
    card && cardImplementationForDefinitionId(card.definitionId)?.iceEncounter;
  if (
    !card ||
    !run ||
    run.phase !== "encounter_ice" ||
    run.encounteredIceId !== id ||
    card.maintenance ||
    card.controller !== "corp" ||
    (!(card.rezzed && isInstalledCorpIce(state, id)) &&
      !isCurrentTemporaryIceEncounter(state, id)) ||
    effect?.kind !== "optional_counter_for_subroutine" ||
    effect.counterType !== "strain" ||
    !Number.isSafeInteger(effect.amount) ||
    effect.amount <= 0 ||
    effect.counterEffect.kind !== "ice_strength" ||
    effect.counterEffect.amountPerCounter !== -1 ||
    effect.counterEffect.minimumStrength !== 0 ||
    effect.position !== "before_existing" ||
    effect.subroutine.kind !== "trash_installed_program" ||
    effect.subroutine.programTarget !== "faceup_runner_controlled_programs" ||
    effect.visibility !== "public" ||
    effect.subroutine.visibility !== "public"
  )
    throw Error("encounter_augmentation_source_binding_invalid");
  return { card, run, effect };
}

/** Mandatory decision window at actual entry; accepting remains optional. */
export function openEncounterAugmentation(
  state: GameState,
  id: CardInstanceId,
  action?: LegalAction,
) {
  const card = state.cardInstances[id];
  if (
    !card ||
    card.maintenance ||
    cardImplementationForDefinitionId(card.definitionId)?.iceEncounter?.kind !==
      "optional_counter_for_subroutine"
  )
    return;
  const { run, effect } = currentSource(state, id);
  if (state.pendingChoice || state.trace)
    throw Error("encounter_augmentation_window_occupied");
  state.pendingChoice = {
    choiceId: `encounter_augmentation_${run.runId}_${state.stateVersion + 1}`,
    source: choiceSource,
    sourceCardInstanceId: id,
    sourceCardDefinitionId: card.definitionId,
    presentationKey: "encounter_counter_subroutine",
    side: "corp",
    prompt: "Belastung für eine zusätzliche erste Subroutine wählen",
    kind: "select_option",
    options: [
      {
        id: "use",
        value: "use",
        label: "Belastungsmarker und erste Programmtrash-Subroutine hinzufügen",
        metadata: { amount: effect.amount },
      },
      {
        id: "decline",
        value: "decline",
        label: "Ohne zusätzliche Belastung begegnen",
      },
    ],
    minSelections: 1,
    maxSelections: 1,
    visibility: "public",
    stateVersion: state.stateVersion + 1,
  };
  state.activeSide = "corp";
  if (action)
    action.payload = {
      ...action.payload,
      encounterAugmentationOpened: true,
      encounterAugmentationSourceDefinitionId: card.definitionId,
      sourceDefinitionId: card.definitionId,
    };
}

export function resolveEncounterAugmentation(
  state: GameState,
  action: LegalAction,
  playerAction: PlayerAction,
) {
  const choice = state.pendingChoice,
    id = choice?.sourceCardInstanceId;
  if (
    !choice ||
    choice.source !== choiceSource ||
    !id ||
    choice.side !== "corp" ||
    playerAction.side !== "corp" ||
    choice.stateVersion !== state.stateVersion ||
    action.payload?.choiceId !== choice.choiceId
  )
    throw Error("encounter_augmentation_choice_binding_invalid");
  const { card, run, effect } = currentSource(state, id);
  const selected = selectedChoiceIds(playerAction.selectedChoices);
  if (
    card.definitionId !== choice.sourceCardDefinitionId ||
    selected.length !== 1 ||
    !["use", "decline"].includes(selected[0]!) ||
    !choice.options.some(
      (o) => o.id === selected[0] && o.selectable !== false,
    ) ||
    run.brokenSubroutineIndexes.length ||
    run.resolvedSubroutineIndexes.length
  )
    throw Error("encounter_augmentation_option_binding_invalid");
  const accepted = selected[0] === "use";
  if (accepted) {
    const before = card.counters?.[effect.counterType] ?? 0;
    const after = before + effect.amount;
    if (
      !Number.isSafeInteger(before) ||
      before < 0 ||
      !Number.isSafeInteger(after)
    )
      throw Error("encounter_augmentation_counter_invalid");
    state.cardInstances[id] = {
      ...card,
      counters: { ...card.counters, [effect.counterType]: after },
    };
    run.encounterAdditionalSubroutines = [
      ...(run.encounterAdditionalSubroutines ?? []),
      {
        sourceCardInstanceId: id,
        sourceDefinitionId: card.definitionId,
        sourceTitle: CARD_DEFINITIONS_BY_ID[card.definitionId]!.title,
        subroutineKind: effect.subroutine.kind,
        position: effect.position,
        programTarget: effect.subroutine.programTarget,
      },
    ];
  }
  action.payload = {
    ...action.payload,
    sourceDefinitionId: card.definitionId,
    encounterAugmentationSourceDefinitionId: card.definitionId,
    encounterAugmentationAccepted: accepted,
    encounterAugmentationCounterAmount: accepted ? effect.amount : 0,
    encounterAugmentationCounterTotal:
      state.cardInstances[id]!.counters?.[effect.counterType] ?? 0,
  };
  delete state.pendingChoice;
  state.activeSide = "runner";
}
