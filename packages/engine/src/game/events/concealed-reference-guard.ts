import type { CardInstance, GameEvent, GameState } from "@netgrid/shared";
import { UnsafeEventPayloadError } from "../view/surface-policy";

/**
 * Last check before an event is published. Producers name concealed cards by
 * slot or public installation. A CardInstanceId of a card that one player
 * cannot identify would be a private reference, so the transition is refused
 * instead of repairing the payload. An event that publicly names the card's
 * definition, such as an expose, may bind that card.
 */
export function assertNoConcealedCardReference(
  state: GameState,
  event: GameEvent,
): void {
  const references = new Map<string, string>();
  const values = new Set<string>();
  function visit(value: unknown, path: string): void {
    if (typeof value === "number") {
      values.add(String(value));
      return;
    }
    if (typeof value === "string") {
      for (const token of value.split(/[^A-Za-z0-9_-]+/)) {
        values.add(token);
        if (Object.hasOwn(state.cardInstances, token))
          references.set(token, path);
      }
      return;
    }
    if (typeof value !== "object" || value === null) return;
    for (const [key, entry] of Object.entries(value))
      visit(entry, path ? `${path}.${key}` : key);
  }
  visit(event.publicPayload, "");
  for (const [id, path] of references) {
    const card = state.cardInstances[id]!;
    if (concealedFromOnePlayer(card) && !values.has(String(card.definitionId)))
      throw new UnsafeEventPayloadError(
        `Public event ${event.type} refers to a concealed card at ${path}.`,
      );
  }
}

function concealedFromOnePlayer(card: CardInstance): boolean {
  if (card.faceup || card.rezzed || card.publiclyKnownInstallation)
    return false;
  const { zone } = card;
  if (zone.side === "special") return zone.visibility !== "public";
  return zone.zone !== "scoreArea";
}
