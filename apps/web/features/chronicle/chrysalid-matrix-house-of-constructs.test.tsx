import { markupText } from "../../test-utils/markup";
import { renderToStaticMarkup } from "react-dom/server";
import { IntlProvider } from "use-intl/react";
import { expect, it } from "vitest";
import { getPlayerView } from "../../../../packages/engine/src/index";
import { avoided } from "../../../../tests/chrysalid-matrix/house-of-constructs/fixture";
import de from "../../messages/de.json";
import en from "../../messages/en.json";
import fr from "../../messages/fr.json";
import { ChroniclePanel } from "./ChroniclePanel";

const messages = { de, en, fr };
const presentations = {
  1063: {
    title: "Madame Rousseau’s House of Constructs",
    type: "resource",
    localizations: {
      de: { title: "Madame Rousseaus Haus der Konstrukte", rulesText: "" },
    },
  },
};
const f = avoided();
it.each(
  (["de", "en", "fr"] as const).flatMap((locale) =>
    (["runner", "corp"] as const).map((side) => ({ locale, side })),
  ),
)(
  "shows the actual trace roll after bid reveal to $side in $locale",
  ({ locale, side }) => {
    const events = getPlayerView(f.after, side).publicEvents;
    expect(
      getPlayerView(f.offered, side).publicEvents.some(
        (e) => e.publicPayload.traceBaseLinkDieResult !== undefined,
      ),
    ).toBe(false);
    const event = events.find(
      (e) => e.publicPayload.traceBaseLinkDieSourceDefinitionId === 1063,
    )!;
    const roll = Number(event.publicPayload.traceBaseLinkDieResult);
    expect(roll).toBe(f.rolled.trace?.baseLinkDieRoll);
    const html = renderToStaticMarkup(
      <IntlProvider locale={locale} messages={messages[locale]} timeZone="UTC">
        <ChroniclePanel
          events={[event]}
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
      locale === "de"
        ? "Madame Rousseaus Haus der Konstrukte"
        : "Madame Rousseau’s House of Constructs",
    );
    expect(text).toContain(
      {
        de: `Wurf ${roll}, Basis-Link ${roll}`,
        en: `Rolled ${roll} for base link ${roll}`,
        fr: `résultat ${roll}, lien de base ${roll}`,
      }[locale],
    );
  },
);
