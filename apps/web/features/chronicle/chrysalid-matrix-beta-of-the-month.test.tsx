import { markupText } from "../../test-utils/markup";
import { renderToStaticMarkup } from "react-dom/server";
import { IntlProvider } from "use-intl/react";
import { expect, it } from "vitest";
import { getPlayerView } from "../../../../packages/engine/src/index";
import { rolledOne } from "../../../../tests/chrysalid-matrix/beta-of-the-month/fixture";
import de from "../../messages/de.json";
import en from "../../messages/en.json";
import fr from "../../messages/fr.json";
import { ChroniclePanel } from "./ChroniclePanel";

const messages = { de, en, fr };
const presentations = {
  1057: {
    title: "Beta-of-the-Month Club",
    type: "resource",
    localizations: { de: { title: "Club der Monatsbeta", rulesText: "" } },
  },
  266: {
    title: "Raptor",
    type: "program",
    localizations: { de: { title: "Raptor", rulesText: "" } },
  },
};
const f = rolledOne();
it.each(
  (["de", "en", "fr"] as const).flatMap((locale) =>
    (["runner", "corp"] as const).map((side) => ({ locale, side })),
  ),
)(
  "shows the actual end-roll and returned program to $side in $locale",
  ({ locale, side }) => {
    const events = getPlayerView(f.after, side).publicEvents;
    expect(
      events.some(
        (e) => e.publicPayload.runnerEndProgramReturnedDefinitionId === 266,
      ),
    ).toBe(true);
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
    const text = markupText(html).replace(/\s+/gu, " ");
    expect(text).toContain(
      locale === "de" ? "Club der Monatsbeta" : "Beta-of-the-Month Club",
    );
    expect(text).toContain(
      {
        de: "Zugendwurf 1",
        en: "End-of-turn roll 1",
        fr: "jet de fin de tour 1",
      }[locale],
    );
    expect(text).toContain(
      {
        de: "Raptor auf die Hand zurückgenommen",
        en: "Returned Raptor to hand",
        fr: "Raptor repris en main",
      }[locale],
    );
  },
);
