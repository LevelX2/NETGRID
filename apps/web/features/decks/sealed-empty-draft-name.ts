import type { SealedSessionView } from "@netgrid/decks";
import type { Side } from "@netgrid/shared";

/** Only called for new empty drafts, never for import/duplicate/update. UTC
 * keeps the encounter's creation date stable across reopen and timezones. */
export function sealedEmptyDraftName(
  view: Pick<SealedSessionView, "createdAt" | "sessionId" | "drafts">,
  side: Side,
  sideLabel: string,
  locale: string,
): string {
  const date = new Intl.DateTimeFormat(locale, {
    day: "2-digit",
    month: "2-digit",
    year: "2-digit",
    timeZone: "UTC",
  }).format(new Date(view.createdAt));
  const base = `${sideLabel} · Sealed · ${date} · ${view.sessionId.slice(-8)}`;
  const own = view.drafts.filter((d) => d.deck.side === side);
  const names = new Set(own.map((d) => d.deck.name));
  if (!own.length) return base;
  let number = own.length + 1;
  while (names.has(`${base} · ${number}`)) number++;
  return `${base} · ${number}`;
}
