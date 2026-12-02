import type {
  CardInstanceId,
  GameState,
  LegalAction,
  PlayerAction,
} from "@netgrid/shared";
import { cardImplementationForDefinitionId } from "../../card-implementations/registry";
import { selectedChoiceIds } from "../choices/choice-validation";

export const CORP_REZ_SUBTYPE_SOURCE = "corp.rez_ice_subtype";

export function corpRezSubtypeChoices(
  state: GameState,
  cardId: CardInstanceId,
): readonly string[] | undefined {
  const instance = state.cardInstances[cardId];
  const binding =
    instance &&
    cardImplementationForDefinitionId(instance.definitionId)?.rezTargetBinding;
  if (!binding) return undefined;
  if (
    binding.kind !== "choose_ice_subtype_on_rez" ||
    binding.stores !== "selectedSubtype" ||
    binding.visibility !== "public" ||
    !Array.isArray(binding.choices) ||
    !binding.choices.length ||
    new Set(binding.choices).size !== binding.choices.length ||
    binding.choices.some((s) => !["wall", "sentry", "code_gate"].includes(s))
  )
    throw Error("corp_rez_subtype_contract_invalid");
  return binding.choices;
}

/** Each actual rez replaces the previous setting before play continues. */
export function startCorpRezSubtypeChoice(
  state: GameState,
  cardId: CardInstanceId,
  action: LegalAction,
): void {
  const choices = corpRezSubtypeChoices(state, cardId);
  if (!choices) return;
  const instance = state.cardInstances[cardId]!;
  if (
    instance.owner !== "corp" ||
    instance.controller !== "corp" ||
    instance.zone.side !== "corp" ||
    instance.zone.zone !== "serverRoot" ||
    !instance.rezzed ||
    !instance.faceup ||
    state.pendingChoice
  )
    throw Error("corp_rez_subtype_rez_window_invalid");
  delete instance.selectedSubtype;
  state.pendingChoice = {
    choiceId: `corp_rez_subtype:${cardId}:${state.stateVersion + 1}`,
    source: CORP_REZ_SUBTYPE_SOURCE,
    sourceCardInstanceId: cardId,
    sourceCardDefinitionId: instance.definitionId,
    continuation: {
      family: "corp_rez_subtype",
      sourceCardInstanceId: cardId,
      originActionId: action.actionId,
      createdAtStateVersion: state.stateVersion + 1,
      after: "complete",
    },
    side: "corp",
    kind: "select_option",
    presentationKey: "generic_select_option",
    prompt: "ICE-Sorte für diesen Rez wählen",
    options: choices.map((subtype) => ({
      id: subtype,
      value: subtype,
      label:
        subtype === "wall"
          ? "Wall"
          : subtype === "sentry"
            ? "Sentry"
            : "Code Gate",
    })),
    minSelections: 1,
    maxSelections: 1,
    stateVersion: state.stateVersion + 1,
    visibility: "public",
  };
  action.payload = {
    ...action.payload,
    rezSubtypeChoiceOpened: true,
    rezSubtypeChoiceCardInstanceId: cardId,
    rezSubtypeChoiceCardDefinitionId: instance.definitionId,
  };
}

export function requireCorpRezSubtype(
  state: GameState,
  cardId: CardInstanceId,
): string {
  const instance = state.cardInstances[cardId];
  const choices = corpRezSubtypeChoices(state, cardId);
  if (
    !instance ||
    !choices ||
    !instance.selectedSubtype ||
    !choices.includes(instance.selectedSubtype)
  )
    throw Error("corp_rez_subtype_binding_missing_or_invalid");
  return instance.selectedSubtype;
}

export function resolveCorpRezSubtypeChoice(
  state: GameState,
  action: LegalAction,
  playerAction: PlayerAction,
) {
  const choice = state.pendingChoice;
  const cardId = choice?.sourceCardInstanceId;
  const instance = cardId && state.cardInstances[cardId];
  const selectedIds = selectedChoiceIds(playerAction.selectedChoices);
  const selected = choice?.options.find((o) => o.id === selectedIds[0]);
  if (
    !choice ||
    choice.source !== CORP_REZ_SUBTYPE_SOURCE ||
    !cardId ||
    !instance ||
    choice.continuation?.family !== "corp_rez_subtype" ||
    choice.continuation.sourceCardInstanceId !== cardId ||
    choice.visibility !== "public" ||
    choice.stateVersion !== state.stateVersion ||
    action.side !== "corp" ||
    playerAction.side !== "corp" ||
    instance.definitionId !== choice.sourceCardDefinitionId ||
    instance.owner !== "corp" ||
    instance.controller !== "corp" ||
    instance.zone.side !== "corp" ||
    instance.zone.zone !== "serverRoot" ||
    !instance.rezzed ||
    !instance.faceup ||
    instance.selectedSubtype !== undefined ||
    selectedIds.length !== 1 ||
    typeof selected?.value !== "string" ||
    !corpRezSubtypeChoices(state, cardId)?.includes(selected.value) ||
    !state.corp.servers.some((s) => s.root.includes(cardId))
  )
    throw Error("corp_rez_subtype_choice_binding_invalid");
  instance.selectedSubtype = selected.value;
  const continuation = choice.continuation;
  delete state.pendingChoice;
  action.payload = {
    ...action.payload,
    rezSubtypeChosen: true,
    selectedSubtype: selected.value,
    selectedSubtypeCardInstanceId: cardId,
    selectedSubtypeCardDefinitionId: instance.definitionId,
  };
  return continuation;
}
