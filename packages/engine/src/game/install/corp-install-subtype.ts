import type {
  CardInstanceId,
  GameState,
  LegalAction,
  PlayerAction,
} from "@netgrid/shared";
import { cardImplementationForDefinitionId } from "../../card-implementations/registry";
import { selectedChoiceIds } from "../choices/choice-validation";

export const CORP_INSTALL_SUBTYPE_SOURCE = "corp.install_ice_subtype";

export function corpInstallSubtypeChoices(
  state: GameState,
  cardId: CardInstanceId,
): readonly string[] | undefined {
  const instance = state.cardInstances[cardId];
  const binding =
    instance &&
    cardImplementationForDefinitionId(instance.definitionId)
      ?.installTargetBinding;
  if (binding?.kind !== "choose_ice_subtype_on_install") return undefined;
  if (
    binding.stores !== "selectedSubtype" ||
    binding.visibility !== "hidden_info_barrier" ||
    !binding.choices?.length ||
    new Set(binding.choices).size !== binding.choices.length ||
    binding.choices.some((s) => !["wall", "sentry", "code_gate"].includes(s))
  )
    throw Error("corp_install_subtype_contract_invalid");
  return binding.choices;
}

/** All ordinary and effect-owned installations use the same private binding. */
export function startCorpInstallSubtypeChoice(
  state: GameState,
  cardId: CardInstanceId,
  action: LegalAction,
): void {
  const choices = corpInstallSubtypeChoices(state, cardId);
  if (!choices) return;
  const instance = state.cardInstances[cardId]!;
  if (
    instance.owner !== "corp" ||
    instance.controller !== "corp" ||
    instance.zone.side !== "corp" ||
    instance.zone.zone !== "serverRoot" ||
    state.pendingChoice
  )
    throw Error("corp_install_subtype_install_window_invalid");
  delete instance.selectedSubtype;
  delete instance.selectedSubtypeRevealed;
  state.pendingChoice = {
    choiceId: `corp_install_subtype:${cardId}:${state.stateVersion + 1}`,
    source: CORP_INSTALL_SUBTYPE_SOURCE,
    sourceCardInstanceId: cardId,
    sourceCardDefinitionId: instance.definitionId,
    continuation: {
      family: "corp_install_subtype",
      originActionId: action.actionId,
      createdAtStateVersion: state.stateVersion + 1,
      after: "complete",
    },
    side: "corp",
    kind: "select_option",
    presentationKey: "generic_select_option",
    prompt: "ICE-Sorte für diese Installation wählen",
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
    visibility: "hidden_info_barrier",
  };
}

export function requireCorpInstallSubtype(
  state: GameState,
  cardId: CardInstanceId,
): string {
  const instance = state.cardInstances[cardId];
  const choices = corpInstallSubtypeChoices(state, cardId);
  if (
    !instance ||
    !choices ||
    !instance.selectedSubtype ||
    !choices.includes(instance.selectedSubtype)
  )
    throw Error("corp_install_subtype_binding_missing_or_invalid");
  return instance.selectedSubtype;
}

export function resolveCorpInstallSubtypeChoice(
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
    choice.source !== CORP_INSTALL_SUBTYPE_SOURCE ||
    !cardId ||
    !instance ||
    choice.continuation?.family !== "corp_install_subtype" ||
    choice.stateVersion !== state.stateVersion ||
    action.side !== "corp" ||
    playerAction.side !== "corp" ||
    instance.definitionId !== choice.sourceCardDefinitionId ||
    instance.owner !== "corp" ||
    instance.controller !== "corp" ||
    instance.zone.side !== "corp" ||
    instance.zone.zone !== "serverRoot" ||
    instance.selectedSubtype !== undefined ||
    selectedIds.length !== 1 ||
    typeof selected?.value !== "string" ||
    !corpInstallSubtypeChoices(state, cardId)?.includes(selected.value) ||
    !state.corp.servers.some((s) => s.root.includes(cardId))
  )
    throw Error("corp_install_subtype_choice_binding_invalid");
  instance.selectedSubtype = selected.value;
  if (instance.rezzed) instance.selectedSubtypeRevealed = true;
  const continuation = choice.continuation;
  delete state.pendingChoice;
  action.payload = {
    ...action.payload,
    hiddenZoneBarrier: true,
    hiddenZoneAction: "private_choice",
  };
  return continuation;
}

/** Cost-only preflight can defer this choice only after proving the whole
 * source inert until optional rez. Actual installations always resolve it.
 * No setting is invented and no active effect is projected from this state. */
export function deferInactiveInstallSubtypeInCostPreview(
  state: GameState,
): void {
  const choice = state.pendingChoice;
  if (choice?.source !== CORP_INSTALL_SUBTYPE_SOURCE) return;
  const id = choice.sourceCardInstanceId;
  const instance = id && state.cardInstances[id];
  const implementation =
    instance && cardImplementationForDefinitionId(instance.definitionId);
  if (
    !id ||
    !instance ||
    instance.rezzed ||
    instance.selectedSubtype !== undefined ||
    !corpInstallSubtypeChoices(state, id) ||
    !implementation ||
    Object.keys(implementation).some(
      (k) =>
        !["cardDefinitionId", "installTargetBinding", "modifiers"].includes(k),
    ) ||
    implementation.modifiers?.some(
      (m) => !("activeWhile" in m) || m.activeWhile !== "rezzed",
    )
  )
    throw Error("corp_install_subtype_cost_preflight_requires_inert_source");
  delete state.pendingChoice;
}

/** Called only by the actual normal rez lifecycle. */
export function revealCorpInstallSubtype(
  state: GameState,
  cardId: CardInstanceId,
  action?: LegalAction,
): void {
  if (!corpInstallSubtypeChoices(state, cardId)) return;
  const selectedSubtype = requireCorpInstallSubtype(state, cardId);
  state.cardInstances[cardId]!.selectedSubtypeRevealed = true;
  if (action)
    action.payload = {
      ...action.payload,
      selectedSubtype,
      revealedInstallSubtype: true,
      selectedSubtypeCardInstanceId: cardId,
    };
}
