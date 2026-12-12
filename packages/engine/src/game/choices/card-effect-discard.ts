import type { GameState, LegalAction, PlayerAction } from "@netgrid/shared";
import {
  HAND_DISCARD_SOURCE,
  gripDiscardCount,
} from "../../ability-engine/hand-discard";
import {
  activatedAbilityBindingForPersistedIdentity,
  onPlayAbilityBindingForDefinition,
} from "../../ability-engine/card-capability-binding";
import { definitionFor } from "../state/card-server-lookup";
import { discardHandCard } from "../state/zone-mutation";
import { selectedChoiceIds } from "./choice-validation";

export function resolveCardEffectDiscard(
  state: GameState,
  action: LegalAction,
  playerAction: PlayerAction,
): void {
  const choice = state.pendingChoice;
  const paid = state.pendingCardEffectDiscardContinuation;
  if (
    !choice ||
    choice.source !== HAND_DISCARD_SOURCE ||
    !paid ||
    choice.side !== "runner" ||
    action.side !== "runner" ||
    choice.choiceId !== action.payload?.choiceId ||
    choice.stateVersion !== state.stateVersion ||
    choice.sourceCardInstanceId !== paid.sourceCardId ||
    choice.sourceCardDefinitionId !== paid.sourceDefinitionId
  )
    throw Error("hand_discard_choice_binding_invalid");
  const definition = definitionFor(state, paid.sourceCardId);
  const binding =
    paid.kind === "card_effect_activated"
      ? activatedAbilityBindingForPersistedIdentity(definition, paid)
      : onPlayAbilityBindingForDefinition(definition);
  const effect = binding?.ability.effects[paid.discardEffectIndex];
  if (
    definition.id !== paid.sourceDefinitionId ||
    binding?.sourceAbilityId !== paid.sourceAbilityId ||
    effect?.kind !== "discard_from_grip" ||
    paid.nextEffectIndex !== paid.discardEffectIndex + 1
  )
    throw Error("hand_discard_effect_binding_invalid");
  const count = gripDiscardCount(state.runner.grip.length, effect.amount);
  const selected = selectedChoiceIds(playerAction.selectedChoices);
  if (
    count !== choice.minSelections ||
    count !== choice.maxSelections ||
    selected.length !== count ||
    new Set(selected).size !== count
  )
    throw Error("hand_discard_selection_count_invalid");
  const ids = selected.map((id) => {
    const value = choice.options.find((o) => o.id === id)?.value;
    if (typeof value !== "string" || !state.runner.grip.includes(value))
      throw Error("hand_discard_selection_invalid");
    return value;
  });
  ids.forEach((id) => discardHandCard(state, "runner", id));
  delete state.pendingChoice;
  action.payload = {
    ...action.payload,
    sourceDefinitionId: paid.sourceDefinitionId,
    handDiscardStatus: "resolved",
    discardResolved: true,
    discardSide: "runner",
    discardZone: "heap",
    discardCount: count,
  };
}
