import type { CardInstanceId, GameState, LegalAction } from "@netgrid/shared";
import { CARD_DEFINITIONS_BY_ID } from "../card-definitions";

export const HAND_DISCARD_SOURCE = "card_effect.discard_from_grip";

/** Mandatory effect: perform as much as possible, never an activation cost. */
export function gripDiscardCount(handCount: number, amount: number): number {
  if (
    !Number.isSafeInteger(handCount) ||
    handCount < 0 ||
    !Number.isSafeInteger(amount) ||
    amount < 1
  )
    throw Error("hand_discard_count_invalid");
  return Math.min(handCount, amount);
}

export function startCardEffectDiscard(
  state: GameState,
  action: LegalAction,
  sourceCardId: CardInstanceId,
  amount: number,
) {
  if (state.pendingChoice || state.pendingCardEffectDiscardContinuation)
    throw Error("hand_discard_window_already_open");
  const source = state.cardInstances[sourceCardId];
  if (!source || source.controller !== "runner" || action.side !== "runner")
    throw Error("hand_discard_source_invalid");
  const count = gripDiscardCount(state.runner.grip.length, amount);
  if (count > 0) {
    state.pendingChoice = {
      choiceId: `${HAND_DISCARD_SOURCE}:${sourceCardId}:${state.stateVersion + 1}`,
      side: "runner",
      source: HAND_DISCARD_SOURCE,
      sourceCardInstanceId: sourceCardId,
      sourceCardDefinitionId: source.definitionId,
      presentationKey: "card_effect_discard_from_grip",
      prompt: "Handkarten abwerfen",
      kind: "select_cards",
      options: state.runner.grip.map((id) => ({
        id: `card_${id}`,
        value: id,
        label:
          CARD_DEFINITIONS_BY_ID[state.cardInstances[id]!.definitionId]!.title,
        publicLabel: "Handkarte",
      })),
      minSelections: count,
      maxSelections: count,
      stateVersion: state.stateVersion + 1,
      visibility: "hidden_info_barrier",
      continuation: {
        family: "card_effect_discard_from_grip",
        originActionId: action.actionId,
        sourceCardInstanceId: sourceCardId,
        sourceCardDefinitionId: source.definitionId,
        createdAtStateVersion: state.stateVersion + 1,
      },
    };
  }
  return {
    publicPayload: {
      sourceDefinitionId: source.definitionId,
      handDiscardStatus: count > 0 ? "pending" : "resolved",
      discardCount: count,
      discardSide: "runner",
      discardZone: "heap",
    },
  };
}
