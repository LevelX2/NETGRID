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
import { standardDeckPlan } from "./standard-deck-guide-ui";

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
  function planText(id: string, locale: AppLocale) {
    const guide = guides.find((g) => g.standardDeckId === id)!;
    const document = parseFragment(renderGuide(guide, locale));
    const list = elements(document, (node) => node.tagName === "dl")[0]!;
    expect(lang(list)).toBe(locale);
    return elements(list, (node) => ["dt", "dd"].includes(node.tagName)).map(
      nodeText,
    );
  }

  it.each(APP_LOCALES)(
    "explains the Fixer finish in %s without guessing AI support",
    (locale) => {
      const lines = planText("standard_runner_trq14_a5_2", locale);
      const t = messages[locale].Decks.purpose;
      expect(lines).toContain(t.plan.distinct);
      expect(lines).toContain(
        `${t.plan.goals.bad_publicity.replace("{points}", "7")} · ${t.plan.methods.runner_direct_publicity} (12 × Faked Hit)`,
      );
      expect(lines).not.toContain(t.unknown);
      expect(lines).not.toContain(t.plan.goals.agenda_points);
      expect(lines).toContain(t.difficulties.hard);
    },
  );

  it("preserves competing goals and distinguishes conditional alternatives", () => {
    const t = en.Decks.purpose.plan;
    const express = planText("standard_corp_express_shutdown", "en");
    expect(express).toContain(t.competing);
    expect(express.join(" ")).toContain(t.methods.corp_agenda_scoring);
    expect(express.join(" ")).toContain(t.methods.corp_tag_and_bag);
    const mixed = planText("standard_corp_zoll_oder_zunder", "en");
    expect(mixed).toContain(t.conditionalChoices);
    expect(mixed.join(" ")).toContain(t.goals.agenda_points);
    expect(mixed.join(" ")).toContain(t.goals.flatline);
    expect(planText("standard_runner_blink_pressure_rig", "en")).toContain(
      t.conditional,
    );
  });

  it("binds the plan to side and published list version", () => {
    const guide = guides.find(
      (g) => g.standardDeckId === "standard_runner_trq14_a5_2",
    )!;
    expect(standardDeckPlan(guide, "corp")).toBeUndefined();
    const stale = { ...guide, sourceDeckVersion: "changed" };
    expect(renderGuide(stale, "en")).not.toContain("standardDeckGuidePurpose");
    expect(
      standardDeckPlan({ ...guide, standardDeckId: "local" }, "runner"),
    ).toBeUndefined();
  });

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
        const labels = messages[locale].Decks.purpose.plan;
        const headings = [
          labels.distinct,
          labels.conditional,
          labels.conditionalChoices,
          labels.competing,
        ];
        expect(
          headings.filter((label) => html.includes(`<dt>${label}</dt>`)),
          id,
        ).toHaveLength(1);
        expect(html, id).not.toContain("Decks.purpose.plan.");
        const document = parseFragment(html);
        expect(
          elements(document, (node) => node.tagName === "section").map(lang),
          id,
        ).toContain(prose);
        expect(html, id).not.toContain("{deckName");
        const refs = [
          ...JSON.stringify(content).matchAll(/\{deckName(?::([^}]+))?\}/g),
        ];
        const expected = refs.map(([, target]) =>
          [locale, standardDeckName(target ?? id, locale)].join("\u0000"),
        );
        const rendered = elements(
          document,
          (node) => node.tagName === "bdi",
        ).map((node) => [lang(node), nodeText(node)].join("\u0000"));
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
