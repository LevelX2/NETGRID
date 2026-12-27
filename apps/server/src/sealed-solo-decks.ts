import type { DeckSnapshot } from "@netgrid/decks";
import type { Side } from "@netgrid/shared";
import type { StoredMatch } from "./multiplayer";

/** Server-only, fixed sides. No unused deck slots or invented standard deck. */
export type PrivateSealedSolo = Readonly<{
  sessionId: string;
  matchId: string;
  initialSide: Side;
  pvp?: true;
  runner: DeckSnapshot;
  corp: DeckSnapshot;
}>;

export function assignedDeckSnapshot(
  record: Pick<StoredMatch, "match" | "privateDeckSnapshots" | "privateSealedSolo">,
  side: Side,
): DeckSnapshot | undefined {
  const slot = record.match.deckSetup.assignment?.[`${side}Player`];
  if (!slot) return undefined;
  const sealed = record.privateSealedSolo;
  if (sealed) {
    if (sealed.matchId !== record.match.matchId ||
        slot !== (sealed.initialSide === side ? "player_a" : "player_b")) return undefined;
    return sealed[side];
  }
  return record.privateDeckSnapshots?.participants[slot][side];
}
