import { sameOrder } from "../../mechanics/same-order";
import type {
  CardInstanceId,
  ChoiceRequest,
  GameState,
  LegalAction,
  PlayerAction,
  ServerId,
  Side,
} from "@netgrid/shared";
import { cardImplementationForDefinitionId } from "../../card-implementations/registry";
import {
  corpInstalledCardIds,
  definitionFor,
  runnerInstalledCardIds,
} from "../state/card-server-lookup";
import { selectedChoiceIds } from "../choices/choice-validation";

export const UNIQUE_CLEANUP_SOURCE = "rules.unique_cleanup";

export function uniqueConflict(state: GameState) {
  for (const side of ["runner", "corp"] as const) {
    const groups = new Map<number, CardInstanceId[]>();
    for (const id of side === "runner"
      ? runnerInstalledCardIds(state)
      : corpInstalledCardIds(state)) {
      const definition = definitionFor(state, id);
      const unique = cardImplementationForDefinitionId(definition.id)?.unique;
      if (
        !definition.subtypes?.some(
          (subtype) => subtype.toLowerCase() === "unique",
        ) &&
        !(
          unique &&
          (!unique.onlyInFormats ||
            unique.onlyInFormats.includes(state.rulesFormatId))
        )
      )
        continue;
      const ids = groups.get(definition.id) ?? [];
      ids.push(id);
      groups.set(definition.id, ids);
    }
    for (const [definitionId, candidateIds] of groups)
      if (candidateIds.length > 1)
        return { side, definitionId, candidateIds: candidateIds.sort() };
  }
}

/** Installation succeeds first. Cleanup precedes another ordinary action or choice. */
export function startUniqueCheckpoint(
  state: GameState,
  action: LegalAction,
): boolean {
  if (state.pendingChoice?.source === UNIQUE_CLEANUP_SOURCE) return true;
  const conflict = uniqueConflict(state);
  if (!conflict) return false;
  if (state.uniqueCleanup)
    throw Error("unique_cleanup_continuation_already_bound");
  const suspendedChoice = state.pendingChoice;
  const originAction = structuredClone(
    state.choiceContinuationOriginAction ?? action,
  );
  delete state.choiceContinuationOriginAction;
  state.uniqueCleanup = {
    ...conflict,
    originActionId: originAction.actionId,
    originAction,
    ...(suspendedChoice ? { suspendedChoice } : {}),
  };
  state.pendingChoice = {
    choiceId: `unique_cleanup_${state.stateVersion + 1}`,
    source: UNIQUE_CLEANUP_SOURCE,
    side: conflict.side,
    prompt: "Eine Unique-Kopie behalten",
    presentationKey: "unique_cleanup",
    kind: "select_cards",
    minSelections: 1,
    maxSelections: 1,
    stateVersion: state.stateVersion + 1,
    visibility: "hidden_info_barrier",
    options: conflict.candidateIds.map((id, index) => ({
      id: `keep_${id}`,
      value: id,
      label: definitionFor(state, id).title,
      publicLabel: "Installierte Unique-Kopie",
      metadata: {
        amount: index + 1,
        optionKind:
          action.type === "install_card" &&
          typeof action.payload?.cardId === "string"
            ? action.payload.cardId === id
              ? "unique_new"
              : "unique_existing"
            : "unique_copy",
        ...(state.cardInstances[id]!.zone.side === "corp" &&
        (state.cardInstances[id]!.zone.zone === "serverRoot" ||
          state.cardInstances[id]!.zone.zone === "serverIce")
          ? {
              targetServerId: (
                state.cardInstances[id]!.zone as {
                  serverId: Exclude<ServerId, "new_remote">;
                }
              ).serverId,
            }
          : {}),
      },
    })),
  };
  return true;
}

export function uniqueCheckpointValid(state: GameState): boolean {
  const binding = state.uniqueCleanup,
    choice = state.pendingChoice;
  if (!binding)
    return choice?.source !== UNIQUE_CLEANUP_SOURCE && !uniqueConflict(state);
  const conflict = uniqueConflict(state);
  return Boolean(
    conflict &&
    choice?.source === UNIQUE_CLEANUP_SOURCE &&
    choice.side === binding.side &&
    choice.stateVersion === state.stateVersion &&
    binding.originActionId &&
    binding.originAction?.actionId === binding.originActionId &&
    binding.definitionId === conflict.definitionId &&
    sameOrder(binding.candidateIds, conflict.candidateIds) &&
    choice.options.length === binding.candidateIds.length &&
    choice.minSelections === 1 &&
    choice.maxSelections === 1 &&
    choice.options.every(
      (option, index) =>
        option.value === binding.candidateIds[index] &&
        option.id === `keep_${option.value}`,
    ),
  );
}

export function resolveUniqueCheckpoint(
  state: GameState,
  action: LegalAction,
  playerAction: PlayerAction,
  trash: (side: Side, id: CardInstanceId, action: LegalAction) => void,
  resumeChoice: (
    choice: ChoiceRequest,
    originAction: LegalAction,
    trashedIds: CardInstanceId[],
  ) => void,
): void {
  if (
    !uniqueCheckpointValid(state) ||
    !state.uniqueCleanup ||
    !state.pendingChoice
  )
    throw Error("unique_cleanup_binding_invalid");
  const binding = state.uniqueCleanup;
  if (action.side !== binding.side || playerAction.side !== binding.side)
    throw Error("unique_cleanup_wrong_side");
  const selected = selectedChoiceIds(playerAction.selectedChoices);
  const keepId = state.pendingChoice.options.find(
    (option) => option.id === selected[0],
  )?.value;
  if (
    selected.length !== 1 ||
    typeof keepId !== "string" ||
    !binding.candidateIds.includes(keepId)
  )
    throw Error("unique_cleanup_selection_invalid");
  delete state.pendingChoice;
  delete state.uniqueCleanup;
  const trashedIds = binding.candidateIds.filter((id) => id !== keepId);
  for (const id of trashedIds) trash(binding.side, id, action);
  if (state.pendingChoice && binding.suspendedChoice)
    throw Error("unique_cleanup_nested_choice_conflict");
  if (binding.suspendedChoice && !state.winner) {
    resumeChoice(binding.suspendedChoice, binding.originAction, trashedIds);
    if (state.pendingChoice)
      state.choiceContinuationOriginAction = binding.originAction;
  }
  // Private targets stay in the choice receipt; public history only names revealed cards.
  const publicId =
    binding.side === "runner" ||
    state.cardInstances[keepId]?.faceup ||
    trashedIds.some((id) => state.cardInstances[id]?.faceup)
      ? binding.definitionId
      : undefined;
  action.payload = {
    ...(action.payload ?? {}),
    uniqueCleanupResolved: true,
    uniqueCleanupCount: trashedIds.length,
    ...(publicId ? { uniqueDefinitionId: publicId } : {}),
  };
}
