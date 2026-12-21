import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { IntlProvider } from "use-intl/react";
import { describe, expect, it } from "vitest";
import {
  resolveStandardDeckGuideContent,
  type StandardDeckGuideEntry,
} from "@netgrid/decks";
import {
  standardDeckCatalogData,
  standardDeckGuidesData,
} from "@netgrid/runtime-data/standard-decks";
import { APP_LOCALES, type AppLocale } from "../../i18n/locale";
import { standardDeckName } from "../../i18n/standard-deck-names";
import de from "../../messages/de.json";
import en from "../../messages/en.json";
import fr from "../../messages/fr.json";
import { StandardDeckGuideDialog } from "./StandardDeckGuideDialog";

const messages = { de, en, fr };
const guides = standardDeckGuidesData.guides as StandardDeckGuideEntry[];

function renderGuide(guide: StandardDeckGuideEntry, locale: AppLocale) {
  const deck = standardDeckCatalogData.decks.find(
    (d) => d.standardDeckId === guide.standardDeckId,
  );
  if (!deck || (deck.side !== "corp" && deck.side !== "runner"))
    throw Error("missing_guide_deck");
  return renderToStaticMarkup(
    createElement(IntlProvider, {
      locale,
      messages: messages[locale],
      timeZone: "Europe/Berlin",
      children: createElement(StandardDeckGuideDialog, {
        guide,
        side: deck.side,
        onDismiss() {},
      }),
    }),
  );
}

describe("standard deck guide dialog localization", () => {
  it.each(APP_LOCALES)(
    "renders all guide references with the %s title, including cross-references",
    (locale) => {
      for (const guide of guides) {
        const id = guide.standardDeckId;
        const { content, locale: prose } = resolveStandardDeckGuideContent(
          guide,
          locale,
        );
        const html = renderGuide(guide, locale);
        expect(html, id).toContain(
          'class="standardDeckGuidePanel" lang="' + prose + '"',
        );
        expect(html, id).not.toContain("{deckName");
        const refs = [
          ...JSON.stringify(content).matchAll(/\{deckName(?::([^}]+))?\}/g),
        ];
        const expected = refs.map(([, target]) =>
          renderToStaticMarkup(
            createElement(
              "bdi",
              { lang: locale },
              standardDeckName(target ?? id, locale),
            ),
          ),
        );
        const rendered = html.match(/<bdi lang="[^"]+">[^<]*<\/bdi>/g) ?? [];
        expect(rendered.sort(), id).toEqual(expected.sort());
      }
    },
  );

  it("uses the French name within the English guide and preserves its language", () => {
    const guide = guides.find(
      (g) => g.standardDeckId === "standard_corp_express_shutdown",
    )!;
    const html = renderGuide(guide, "fr");
    expect(html).toContain(">Coupure express</h2>");
    expect(html).toContain(
      '<p lang="en">“<bdi lang="fr">Coupure express</bdi>”',
    );
    expect(html).not.toContain("Express Shutdown");
  });

  it("keeps literal deck titles out of guide prose", () => {
    const titles = standardDeckCatalogData.decks.map((d) => d.name);
    for (const guide of guides) {
      for (const content of Object.values(guide.contentByLocale)) {
        const { keyCards, ...prose } = content;
        const text = JSON.stringify([prose, keyCards.map((card) => card.role)]);
        expect(
          titles.filter((title) => text.includes(title)),
          guide.standardDeckId,
        ).toEqual([]);
      }
    }
  });
});
