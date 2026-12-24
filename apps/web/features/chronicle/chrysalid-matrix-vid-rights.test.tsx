import { accessibleCreditText } from "../../test-utils/markup";
import { renderToStaticMarkup } from "react-dom/server";
import { IntlProvider } from "use-intl/react";
import { expect, it } from "vitest";
import { getPlayerView } from "../../../../packages/engine/src/index";
import { paid } from "../../../../tests/chrysalid-matrix/vid-rights/fixture";
import de from "../../messages/de.json";
import en from "../../messages/en.json";
import fr from "../../messages/fr.json";
import { createTranslator } from "use-intl";
import { ChroniclePanel } from "./ChroniclePanel";
const messages = { de, en, fr };
const presentations = {
  1069: {
    title: "Vid Rights",
    type: "event",
    localizations: { de: { title: "Videorechte", rulesText: "" } },
  },
};
const f = paid();
it.each(
  (["de", "en", "fr"] as const).flatMap((locale) =>
    (["runner", "corp"] as const).map((side) => ({ locale, side })),
  ),
)(
  "shows two removed Bad Publicity and six awarded credits to $side in $locale",
  ({ locale, side }) => {
    expect(f.after.corp.badPublicity).toBe(f.opened.corp.badPublicity - 2);
    expect(f.after.runner.credits).toBe(f.opened.runner.credits + 6);
    const events = getPlayerView(f.after, side).publicEvents;
    const event = events.find(
      (e) => e.publicPayload.badPublicityTradeResolved === true,
    )!;
    expect(event.publicPayload).toMatchObject({
      badPublicityTradeSourceDefinitionId: 1069,
      badPublicityTradeCreditsGained: 6,
      badPublicityTradeRemoved: 2,
    });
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
    const normalize = (text: string) =>
      text.replace(/\s+/gu, " ").replace(/\s+([.,;:])/gu, "$1");
    const text = normalize(accessibleCreditText(html));
    const t = createTranslator({
      locale,
      messages: messages[locale],
      namespace: "Chronicle.details",
    });
    const source = locale === "de" ? "Videorechte" : "Vid Rights";
    expect(text).toContain(
      normalize(
        t("runnerBadPublicityCreditSwap", { source, amount: 2, gained: 6 }),
      ).replace(/\.$/u, ""),
    );
  },
);
