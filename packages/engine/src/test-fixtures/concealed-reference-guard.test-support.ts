import type { CardInstance, GameEvent, GameState } from "@netgrid/shared";
import { UnsafeEventPayloadError } from "../game/view/surface-policy";

/** Audit an event against the state immediately after its action.
 * A later reveal or zone change would give the wrong visibility. */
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
