import type {
  CardDefinitionId,
  CardInstanceId,
  GameState,
  LegalAction,
  PendingChoice,
  Side,
} from "@netgrid/shared";
import { onPlayAbilityBindingForDefinition } from "./card-capability-binding";
import { CARD_DEFINITIONS_BY_ID } from "../card-definitions";

export const MATCHED_RUNNER_DISCARD = "card_effect.matched_runner_hand_discard";
export const MATCHED_CORP_DISCARD = "card_effect.matched_corp_hand_discard";

export function isMatchedHandDiscardSource(source?: string) {
  return source === MATCHED_RUNNER_DISCARD || source === MATCHED_CORP_DISCARD;
}

type Receipt = NonNullable<PendingChoice["matchedHandDiscard"]>;
function definitionFor(state: GameState, cardId: CardInstanceId) {
  const instance = state.cardInstances[cardId];
  const definition = instance && CARD_DEFINITIONS_BY_ID[instance.definitionId];
  if (!definition) throw Error("matched_hand_discard_card_missing");
  return definition;
}

export function openMatchedHandDiscard(
  state: GameState,
  cardId: CardInstanceId,
  definitionId: CardDefinitionId,
  receipt: Receipt,
  min: number,
  max: number,
) {
  const side = receipt.stage;
  const source =
    side === "runner" ? MATCHED_RUNNER_DISCARD : MATCHED_CORP_DISCARD;
  const hand = side === "runner" ? state.runner.grip : state.corp.hq;
  state.pendingChoice = {
    choiceId: `${source}:${cardId}:${state.stateVersion + 1}`,
    kind: "select_cards",
    source,
    side,
    sourceCardInstanceId: cardId,
    sourceCardDefinitionId: definitionId,
    presentationKey:
      side === "runner"
        ? "matched_runner_hand_discard"
        : "matched_corp_hand_discard",
    prompt:
      side === "runner"
        ? `Wirf bis zu ${max} Handkarten ab.`
        : `Wirf ${min} HQ-Karten ab.`,
    minSelections: min,
    maxSelections: max,
    options: hand.map((id) => ({
      id: `card_${id}`,
      value: id,
      label: definitionFor(state, id).title,
      publicLabel: "Handkarte",
    })),
    stateVersion: state.stateVersion + 1,
    matchedHandDiscard: receipt,
    visibility: "hidden_info_barrier",
  };
  state.activeSide = side;
}

export function reportMatchedHandDiscard(
  action: LegalAction,
  sourceDefinitionId: CardDefinitionId,
  actor: Side,
  amount: number,
  required: number,
  reason: string,
) {
  (action.resolvedEffects ??= []).push({
    effectId: `matched_hand_discard:${actor}:${action.actionId}`,
    kind: "matched_hand_discard",
    visibility: "public",
    side: actor,
    sourceDefinitionId,
    amount,
    requiredMatchingDiscard: required,
    reason,
  });
  if (action.type === "resolve_choice") {
    action.payload = {
      ...action.payload,
      sourceDefinitionId,
      discardResolved: true,
      discardSide: actor,
      discardZone: actor === "runner" ? "heap" : "archives",
      discardCount: amount,
    };
  }
}

export function startMatchedHandDiscard(
  state: GameState,
  action: LegalAction,
  cardId: CardInstanceId,
  maximum: number,
): void {
  const definition = definitionFor(state, cardId);
  const binding = onPlayAbilityBindingForDefinition(definition);
  if (
    state.pendingChoice ||
    action.type !== "play_event" ||
    action.side !== "runner" ||
    action.source !== cardId ||
    !Number.isSafeInteger(maximum) ||
    maximum < 1 ||
    action.abilityRef?.sourceAbilityId !== binding?.sourceAbilityId ||
    !binding ||
    binding.ability.effects.length !== 1 ||
    typeof state.turnSerial !== "number" ||
    !Number.isSafeInteger(state.turnSerial)
  )
    throw Error("matched_hand_discard_origin_unbound");
  const count = Math.min(maximum, state.runner.grip.length);
  if (count === 0) {
    reportMatchedHandDiscard(
      action,
      definition.id,
      "runner",
      0,
      0,
      "no_discard",
    );
    return;
  }
  openMatchedHandDiscard(
    state,
    cardId,
    definition.id,
    {
      sourceAbilityId: binding.sourceAbilityId,
      turnSerial: state.turnSerial,
      maximum,
      stage: "runner",
    },
    0,
    count,
  );
}
