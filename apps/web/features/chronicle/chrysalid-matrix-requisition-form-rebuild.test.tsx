import { listPublicCardViews } from "@netgrid/cards/server";
import { markupText } from "../../test-utils/markup";
import { getPlayerView } from "../../../../packages/engine/src/index";
import {
  choose,
  opened,
} from "../../../../tests/chrysalid-matrix/requisition-form-rebuild/fixture";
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
  1072: {
    title: "Requisition Form Rebuild",
    type: "event",
    localizations: {
      de: { title: "Rekonstruiertes Anforderungsformular", rulesText: "" },
    },
  },
};
const f = opened();
const options = getPlayerView(f.opened, "runner").pendingChoice!.options;
const opts = [
  options.find((o) => o.metadata?.optionKind === "root")!,
  options.find((o) => o.metadata?.targetServerId === "rd")!,
].map((o) => o.id);
const after = choose(f.opened, opts);
it.each(
  (["de", "en", "fr"] as const).flatMap((locale) =>
    (["runner", "corp"] as const).map((side) => ({ locale, side })),
  ),
)(
  "shows the native CM-R035 count and selected-Fort positions to $side in $locale",
  ({ locale, side }) => {
    const events = getPlayerView(after, side).publicEvents;
    const receipt = events.find(
      (e) => e.publicPayload.scopedFortExposureResolved === true,
    );
    expect(receipt?.publicPayload.scopedFortExposureCount).toBe(2);
    expect(receipt?.publicPayload.exposedServerIds).toBe("r1,rd");
    expect(receipt?.publicPayload.exposedPositionKeys).toBe("root:0,ice:0");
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
      locale === "de"
        ? "Rekonstruiertes Anforderungsformular"
        : "Requisition Form Rebuild",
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
