import type {
  CardInstanceId,
  GameState,
  ImminentEvent,
  LegalAction,
} from "@netgrid/shared";

/** Bind a disclosed access effect at execution, before a response can suspend it.
 * Access does not turn the physical card face up. The public receipt persists
 * with the imminent event, independently of the later prevention source. */
export function bindCardEffectEventSource(
  state: GameState,
  action: LegalAction,
  definitionId: number,
  event: ImminentEvent,
  sourceCardId?: CardInstanceId,
): void {
  const accessDefinition = action.payload?.accessEffectSourceDefinitionId;
  if (accessDefinition !== undefined) {
    const id = state.run?.accessedCardId;
    // An access effect can trash a card whose departure deals its own damage.
    if (sourceCardId !== undefined && sourceCardId !== id) {
      if (state.cardInstances[sourceCardId]?.definitionId !== definitionId)
        throw Error("card_effect_departure_source_unbound");
      event.source = {
        kind: "card",
        instanceId: sourceCardId,
        definitionId,
      };
      return;
    }
    const card = id ? state.cardInstances[id] : undefined;
    if (
      !card ||
      accessDefinition !== definitionId ||
      card.definitionId !== definitionId ||
      state.run?.phase !== "access"
    )
      throw Error("card_effect_public_access_source_unbound");
    event.source = {
      kind: "card",
      instanceId: card.instanceId,
      definitionId: card.definitionId,
    };
    event.payload.eventModificationCauseDefinitionId = card.definitionId;
    return;
  }
  const card = state.cardInstances[action.source];
  if (card?.definitionId === definitionId)
    event.source = {
      kind: "card",
      instanceId: card.instanceId,
      definitionId: card.definitionId,
    };
}
