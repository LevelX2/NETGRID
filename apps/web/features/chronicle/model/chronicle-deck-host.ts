import type { PublicGameEvent } from "@netgrid/shared";
import { requirePublicCardTitle } from "../../cards/public-card-presentation";
import { germanChronicleTranslate } from "./german-chronicle";
import type { ChronicleContext, ChronicleItem, ChronicleTranslate } from "./types";
import type { ChronicleDetail } from "./detail-types";
import type { EventDetailContext } from "./event-detail-context";

// A host leaving play can coincide with another choice, a replacement and
// damage. Report the Decks independently of that action's main description.
export function deckDepartureItems(
  event: PublicGameEvent,
  cards: ChronicleContext["cardPresentationsById"],
  t: ChronicleTranslate = germanChronicleTranslate,
): ChronicleItem[] | undefined {
  return event.publicPayload.deckHostDepartures?.map(({ sourceDefinitionId, decks }, index) => {
    const source = requirePublicCardTitle(sourceDefinitionId, cards);
    const outcomes = decks.map(entry => {
      const deck = requirePublicCardTitle(entry.cardDefinitionId, cards);
      return entry.destination === "grip"
        ? t("details.deckHostReturned", {
            deck, source: requirePublicCardTitle(entry.replacementSourceDefinitionId, cards),
          })
        : t("details.deckHostTrashed", { deck });
    });
    return {
      id: `${event.eventId}:deck-departure:${index}`, category: "card", importance: "important",
      visibility: "public", title: [t("details.deckHostDeparted", { source }), ...outcomes].join(" "),
      cardDefinitionId: sourceDefinitionId, cardTitle: source,
      chips: [], cardDetailLines: [], groupLabel: t("category.card"),
    };
  });
}

export function deckHostDetail(
  f: EventDetailContext,
): ChronicleDetail | undefined {
  const { d, n, context, say, detail, b } = f;
  const title = (id: number) => requirePublicCardTitle(id, context.cardPresentationsById);
  const sourceId = d("deckHostSourceDefinitionId");
  const opened = d("deckHostSwitchOpenedDefinitionId");
  const parked = d("deckHostParkedDefinitionId");
  const restored = d("deckHostRestoredDefinitionId");
  const installed = d("deckHostInstalledDefinitionId");
  if (restored !== undefined && sourceId !== undefined)
    return say("deckHostRestored", {
      source: title(sourceId),
      deck: title(restored),
    });
  if (installed !== undefined && sourceId !== undefined) {
    const paid = n("deckHostCreditsPaid");
    if (paid === undefined)
      throw Error("chronicle_deck_host_install_cost_missing");
    return say(
      b("deckHostOrdinaryInstall")
        ? "deckHostOrdinaryInstalled"
        : "deckHostSwitchInstalled",
      { source: title(sourceId), deck: title(installed), paid },
    );
  }
  if (parked !== undefined && sourceId !== undefined) {
    const click = n("deckHostSwitchClickPaid");
    if (click !== 1) throw Error("chronicle_deck_host_switch_cost_missing");
    const first = say("deckHostParked", {
      source: title(sourceId),
      deck: title(parked),
    });
    if (opened !== undefined)
      return {
        ...first,
        title: `${first.title} ${detail("deckHostMustChoose", { source: title(opened) })}`,
      };
    return first;
  }
  if (opened !== undefined)
    return say("deckHostMustChoose", { source: title(opened) });
}
