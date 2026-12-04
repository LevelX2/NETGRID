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
import {
  addEncounterIceStrengthBonus,
  currentEncounterSelfStrengthTarget,
} from "../../ability-engine/encounter-ice-strength";
import { recordEncounterEndIceCounter } from "../../ability-engine/installed-ice-counters";
import { selectedChoiceIds } from "../choices/choice-validation";
import { scoredEncounterSubroutineSources } from "../../ability-engine/additional-subroutine-modifiers";

const subroutineSource = "ice_encounter.optional_counter_subroutine";
const strengthSource = "ice_encounter.optional_strength_counter";

export function isEncounterAugmentationSource(source: string) {
  return source === subroutineSource || source === strengthSource;
}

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
    (effect?.kind !== "optional_counter_for_subroutine" &&
      effect?.kind !== "optional_strength_with_encounter_end_counter") ||
    effect.visibility !== "public"
  )
    throw Error("encounter_augmentation_source_binding_invalid");
  const counter =
    effect.kind === "optional_counter_for_subroutine"
      ? effect
      : effect.effect.encounterEndCounter;
  if (
    counter.counterType !== "strain" ||
    !Number.isSafeInteger(counter.amount) ||
    counter.amount <= 0 ||
    counter.counterEffect.kind !== "ice_strength" ||
    counter.counterEffect.amountPerCounter !== -1 ||
    counter.counterEffect.minimumStrength !== 0 ||
    (effect.kind === "optional_counter_for_subroutine"
      ? effect.position !== "before_existing" ||
        effect.subroutine.kind !== "trash_installed_program" ||
        effect.subroutine.programTarget !==
          "faceup_runner_controlled_programs" ||
        effect.subroutine.visibility !== "public"
      : effect.effect.kind !== "add_current_encounter_ice_strength" ||
        effect.effect.target !== "encountered_ice" ||
        effect.effect.expires !== "encounter_end" ||
        effect.effect.visibility !== "public" ||
        !Number.isSafeInteger(effect.effect.amount) ||
        effect.effect.amount <= 0)
  )
    throw Error("encounter_augmentation_effect_invalid");
  return { card, run, effect, counter };
}

/** Mandatory decision window at actual entry; accepting remains optional. */
export function openEncounterAugmentation(
  state: GameState,
  id: CardInstanceId,
  action?: LegalAction,
) {
  const card = state.cardInstances[id];
  const kind =
    card &&
    cardImplementationForDefinitionId(card.definitionId)?.iceEncounter?.kind;
  if (
    !card ||
    card.maintenance ||
    (kind !== "optional_counter_for_subroutine" &&
      kind !== "optional_strength_with_encounter_end_counter")
  ) {
    applyScoredEncounterSubroutines(state, id, action);
    return;
  }
  const { run, effect, counter } = currentSource(state, id);
  const strength =
    effect.kind === "optional_strength_with_encounter_end_counter";
  if (state.pendingChoice || state.trace)
    throw Error("encounter_augmentation_window_occupied");
  state.pendingChoice = {
    choiceId: `encounter_augmentation_${run.runId}_${state.stateVersion + 1}`,
    source: strength ? strengthSource : subroutineSource,
    sourceCardInstanceId: id,
    sourceCardDefinitionId: card.definitionId,
    presentationKey: strength
      ? "encounter_strength_counter"
      : "encounter_counter_subroutine",
    side: "corp",
    prompt: strength
      ? "Begegnungsstärke mit anschließender Belastung wählen"
      : "Belastung für eine zusätzliche erste Subroutine wählen",
    kind: "select_option",
    options: [
      {
        id: "use",
        value: "use",
        label: strength
          ? "Stärke erhöhen und Belastung am Begegnungsende vormerken"
          : "Belastungsmarker und erste Programmtrash-Subroutine hinzufügen",
        metadata: {
          amount: counter.amount,
          ...(strength ? { strength: effect.effect.amount } : {}),
        },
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
      encounterAugmentationKind: effect.kind,
      encounterAugmentationSourceDefinitionId: card.definitionId,
      sourceDefinitionId: card.definitionId,
      ...(strength
        ? {
            encounterAugmentationStrength: effect.effect.amount,
            encounterAugmentationDelayedCounterAmount: counter.amount,
          }
        : {}),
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
    !isEncounterAugmentationSource(choice.source) ||
    !id ||
    choice.side !== "corp" ||
    playerAction.side !== "corp" ||
    choice.stateVersion !== state.stateVersion ||
    action.payload?.choiceId !== choice.choiceId
  )
    throw Error("encounter_augmentation_choice_binding_invalid");
  const { card, run, effect, counter } = currentSource(state, id);
  const strength =
    effect.kind === "optional_strength_with_encounter_end_counter";
  const selected = selectedChoiceIds(playerAction.selectedChoices);
  if (
    choice.source !== (strength ? strengthSource : subroutineSource) ||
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
  if (accepted && strength) {
    const binding = currentEncounterSelfStrengthTarget(state, id);
    addEncounterIceStrengthBonus(
      state,
      binding,
      id,
      card.definitionId,
      effect.effect.amount,
    );
    recordEncounterEndIceCounter(state, id, id, effect.effect);
  } else if (accepted && effect.kind === "optional_counter_for_subroutine") {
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
    encounterAugmentationKind: effect.kind,
    encounterAugmentationSourceDefinitionId: card.definitionId,
    encounterAugmentationAccepted: accepted,
    encounterAugmentationCounterAmount:
      accepted && !strength ? counter.amount : 0,
    encounterAugmentationCounterTotal:
      state.cardInstances[id]!.counters?.[counter.counterType] ?? 0,
    ...(strength
      ? {
          encounterAugmentationStrength: accepted ? effect.effect.amount : 0,
          encounterAugmentationDelayedCounterAmount: accepted
            ? counter.amount
            : 0,
        }
      : {}),
  };
  delete state.pendingChoice;
  state.activeSide = "runner";
  applyScoredEncounterSubroutines(state, id, action);
}

/** Snapshot only at entry, after the optional ICE decision. Later counters do not retrigger. */
function applyScoredEncounterSubroutines(
  state: GameState,
  iceId: CardInstanceId,
  action?: LegalAction,
): void {
  const ice = state.cardInstances[iceId],
    run = state.run;
  if (
    !run ||
    run.phase !== "encounter_ice" ||
    run.encounteredIceId !== iceId ||
    !ice?.rezzed ||
    ice.maintenance ||
    ice.controller !== "corp" ||
    !isInstalledCorpIce(state, iceId)
  )
    return;
  const sources = scoredEncounterSubroutineSources(state, iceId);
  if (!sources.length) return;
  if (
    state.pendingChoice ||
    run.brokenSubroutineIndexes.length ||
    run.resolvedSubroutineIndexes.length
  )
    throw Error("scored_encounter_subroutine_entry_binding_invalid");
  run.encounterAdditionalSubroutines = [
    ...(run.encounterAdditionalSubroutines ?? []),
    ...sources.map(
      ({
        sourceCardInstanceId,
        sourceDefinitionId,
        sourceDefinition,
        modifier,
      }) => ({
        sourceCardInstanceId,
        sourceDefinitionId,
        sourceTitle: sourceDefinition.title,
        targetIceId: iceId,
        subroutineKind: modifier.subroutine.kind,
        position: modifier.append,
      }),
    ),
  ];
  if (action)
    action.payload = {
      ...action.payload,
      encounterAgendaSourceDefinitionIds: sources
        .map((s) => s.sourceDefinitionId)
        .join(","),
      encounterAgendaTargetDefinitionId: ice.definitionId,
      encounterAgendaSubroutineCount: sources.length,
    };
}
