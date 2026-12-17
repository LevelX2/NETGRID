import { listPublicCardViews } from "@netgrid/cards/server";
import { getPlayerView } from "@netgrid/engine";
import { renderToStaticMarkup } from "react-dom/server";
import { IntlProvider } from "use-intl/react";
import { expect, it } from "vitest";
import { perpetualAccessPatternTranscript } from "../../../tests/cards/perpetual-access/fixture";
import { ChroniclePanel } from "../features/chronicle/ChroniclePanel";
import en from "../messages/en.json";
import de from "../messages/de.json";
import fr from "../messages/fr.json";

it.each([
  [
    "de",
    de,
    "auf Dauerzugriff gelegt",
    "am Runende mit 5 RIP-Markern getrasht",
  ],
  [
    "en",
    en,
    "on Perpetual Access instead of",
    "trashed at the end of the run with 5",
  ],
  [
    "fr",
    fr,
    "sur Perpetual Access au lieu de",
    "détruit à la fin du piratage avec 5",
  ],
] as const)(
  "shows both actual directions of the RIP receipt on the %s chronicle",
  (locale, messages, mark, trash) => {
    const f = perpetualAccessPatternTranscript();
    const cards = Object.fromEntries(
      listPublicCardViews().map((card) => [card.cardDefinitionId, card]),
    );
    for (const side of ["corp", "runner"] as const) {
      const events = getPlayerView(f.end, side).publicEvents.filter((event) =>
        event.publicPayload.resolvedEffects?.some(
          (effect) =>
            effect.redirectedCounterFromDefinitionId ||
            effect.reason === "run_end_rip_counter_threshold",
        ),
      );
      expect(events.length).toBeGreaterThanOrEqual(2);
      const html = renderToStaticMarkup(
        <IntlProvider locale={locale} messages={messages} timeZone="UTC">
          <ChroniclePanel
            events={events}
            side={side}
            cardDetailsById={{}}
            cardPresentationsById={cards}
            displayMode="text-card"
            detailMode="full"
            cardLanguage={locale === "de" ? "de" : "en"}
            onFocusCard={() => {}}
          />
        </IntlProvider>,
      )
        .replace(/<[^>]+>/gu, " ")
        .replace(/\s+/gu, " ");
      expect(html).toContain(mark);
      expect(html).toContain(trash);
      expect(html).not.toContain(f.sinks[0]);
    }
  },
);
