import { createElement } from "react";
import { parseFragment, type DefaultTreeAdapterTypes } from "parse5";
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

type Node = DefaultTreeAdapterTypes.Node;
function nodeText(node: Node): string {
  return "value" in node ? node.value : "childNodes" in node
    ? node.childNodes.map(nodeText).join("") : "";
}
function elements(root: Node, predicate: (node: DefaultTreeAdapterTypes.Element) => boolean) {
  const found: DefaultTreeAdapterTypes.Element[] = [];
  function visit(node: Node) {
    if ("tagName" in node && predicate(node)) found.push(node);
    if ("childNodes" in node) node.childNodes.forEach(visit);
  }
  visit(root);
  return found;
}
const lang = (node: DefaultTreeAdapterTypes.Element) =>
  node.attrs.find((attribute) => attribute.name === "lang")?.value;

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
        const document = parseFragment(html);
        expect(elements(document, (node) => node.tagName === "section").map(lang), id)
          .toContain(prose);
        expect(html, id).not.toContain("{deckName");
        const refs = [
          ...JSON.stringify(content).matchAll(/\{deckName(?::([^}]+))?\}/g),
        ];
        const expected = refs.map(([, target]) =>
          [locale, standardDeckName(target ?? id, locale)].join("\u0000"),
        );
        const rendered = elements(document, (node) => node.tagName === "bdi")
          .map((node) => [lang(node), nodeText(node)].join("\u0000"));
        expect(rendered.sort(), id).toEqual(expected.sort());
      }
    },
  );

  it("uses the French name within the English guide and preserves its language", () => {
    const guide = guides.find(
      (g) => g.standardDeckId === "standard_corp_express_shutdown",
    )!;
    const html = renderGuide(guide, "fr");
    const document = parseFragment(html);
    expect(elements(document, (node) => /^h[1-6]$/.test(node.tagName)).map(nodeText))
      .toContain("Coupure express");
    const englishProse = elements(document, (node) => node.tagName === "p" && lang(node) === "en");
    expect(englishProse.some((paragraph) => elements(paragraph, (node) =>
      node.tagName === "bdi" && lang(node) === "fr" && nodeText(node) === "Coupure express",
    ).length > 0)).toBe(true);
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
