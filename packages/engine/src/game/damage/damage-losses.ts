import {
  isCardDefinitionId,
  type CardDefinitionId,
  type GameEvent,
  type GameState,
  type PublicGameEvent,
} from "@netgrid/shared";

// The transition's working copy binds all hits until buildEvent. Never infer
// losses from the Heap, which can change again during the same action.
const losses = new WeakMap<GameState, CardDefinitionId[]>();

export function recordDamageLosses(state: GameState, cards: CardDefinitionId[]) {
  const prior = losses.get(state);
  if (prior) prior.push(...cards);
  else losses.set(state, cards);
}

export function takeDamageLosses(state: GameState) {
  const cards = losses.get(state);
  if (cards) losses.delete(state);
  return cards;
}

export function projectRunnerDamageLosses(
  event: Pick<GameEvent, "eventId" | "type" | "stateVersionBefore" | "stateVersionAfter" | "privatePayload">,
  projected: PublicGameEvent,
): PublicGameEvent {
  const cards = event.privatePayload?.runner?.runnerDamageLosses;
  if (cards === undefined) return projected;
  if (event.eventId !== projected.eventId || event.type !== projected.type ||
      event.stateVersionBefore !== projected.stateVersionBefore ||
      event.stateVersionAfter !== projected.stateVersionAfter ||
      projected.publicPayload.damageResolved !== true ||
      !Array.isArray(cards) || !cards.length || !cards.every(isCardDefinitionId))
    throw Error("runner_damage_losses_invalid");
  return {
    ...projected,
    publicPayload: { ...projected.publicPayload, runnerDamageLosses: [...cards] },
  };
}
