import { listPublicCardViews } from "@netgrid/cards/server";
import { markupText } from "../../test-utils/markup";
import { getPlayerView } from "../../../../packages/engine/src/index";
import { exposed } from "../../../../tests/chrysalid-matrix/what-you-dont-know/fixture";
import { renderToStaticMarkup } from "react-dom/server";
import { IntlProvider } from "use-intl/react";
import { expect, it } from "vitest";
import de from "../../messages/de.json";
import en from "../../messages/en.json";
import fr from "../../messages/fr.json";
import { ChroniclePanel } from "./ChroniclePanel";

const messages = { de, en, fr };
const presentations = {
  ...Object.fromEntries(
    listPublicCardViews().map((card) => [
      card.cardDefinitionId,
      { title: card.title, type: card.cardType },
    ]),
  ),
  1071: {
    title: "What You Don’t Know",
    type: "event",
    localizations: { de: { title: "Was du nicht weißt", rulesText: "" } },
  },
};
const f = exposed();
it.each(
  (["de", "en", "fr"] as const).flatMap((locale) =>
    (["runner", "corp"] as const).map((side) => ({ locale, side })),
  ),
)(
  "shows the native CM-R034 count and selected-Fort positions to $side in $locale",
  ({ locale, side }) => {
    const events = getPlayerView(f.after, side).publicEvents;
    const receipt = events.find(
      (e) => e.publicPayload.scopedFortExposureResolved === true,
    );
    expect(receipt?.publicPayload.scopedFortExposureCount).toBe(2);
    expect(receipt?.publicPayload.exposedServerIds).toBe("r1,r1");
    expect(receipt?.publicPayload.exposedPositionKeys).toBe("ice:0,ice:1");
    const html = renderToStaticMarkup(
      <IntlProvider locale={locale} messages={messages[locale]} timeZone="UTC">
        <ChroniclePanel
          events={events}
          side={side}
          cardDetailsById={{}}
          cardPresentationsById={presentations}
          cardLanguage={locale === "de" ? "de" : "en"}
          displayMode="text-card"
          detailMode="simple"
          onFocusCard={() => {}}
        />
      </IntlProvider>,
    );
    expect(markupText(html)).toContain(
      locale === "de" ? "Was du nicht weißt" : "What You Don’t Know",
    );
    expect(markupText(html)).toContain(
      {
        de: "Aufgedeckte Karten: 2",
        en: "Exposed cards: 2",
        fr: "Cartes exposées : 2",
      }[locale],
    );
  },
);
