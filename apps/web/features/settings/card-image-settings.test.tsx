import { isProfileOptions, SELECTABLE_CARD_SETS } from "@netgrid/shared";
import { parseFragment, type DefaultTreeAdapterTypes } from "parse5";
import { markupAttributes, markupText } from "../../test-utils/markup";
import { renderToStaticMarkup } from "react-dom/server";
import { IntlProvider } from "use-intl/react";
import { describe, expect, it } from "vitest";
import de from "../../messages/de.json";
import en from "../../messages/en.json";
import fr from "../../messages/fr.json";
import { CardSetSymbol } from "../cards/CardSetSymbol";
import { CardImageSkinSettings } from "./OptionsPanel";
import { normalizeCardImageSourcePreference } from "./settings-model";
import { parseCardImages } from "./useCardPreferences";

function selectedValues(html: string, label: string) {
  type Node = DefaultTreeAdapterTypes.ChildNode;
  type Element = DefaultTreeAdapterTypes.Element;
  const elements = (nodes: Node[], tag: string): Element[] => nodes.flatMap((node) =>
    "tagName" in node ? [...(node.tagName === tag ? [node] : []), ...elements(node.childNodes, tag)] : [],
  );
  const attribute = (node: Element, name: string) => node.attrs.find((attr)=>attr.name===name)?.value;
  const select = elements(parseFragment(html).childNodes, "select").find((node)=>attribute(node,"aria-label")===label);
  expect(select).toBeDefined();
  return elements(select!.childNodes,"option").filter((node)=>attribute(node,"selected")!==undefined).map((node)=>attribute(node,"value"));
}

describe("preferred card image source", () => {
  it("defaults an unset preference to NETGRID and preserves an explicit personal choice", () => {
    for (const value of [undefined, null, false, "unknown", "netgrid"])
      expect(normalizeCardImageSourcePreference(value)).toBe("netgrid");
    expect(normalizeCardImageSourcePreference("personal")).toBe("personal");
  });

  it("gives each selectable set a distinct drawing without relying on color", () => {
    const drawings = SELECTABLE_CARD_SETS.map(({ setId }) => {
      const icon = renderToStaticMarkup(<CardSetSymbol setId={setId} />);
      const paths = markupAttributes(icon, "path", "d");
      expect(paths.length).toBeGreaterThan(0);
      return paths.join("|");
    });
    expect(new Set(drawings).size).toBe(SELECTABLE_CARD_SETS.length);
  });

  for (const locale of ["de", "en", "fr"] as const) {
    const messages = { de, en, fr }[locale];
    it.each(["netgrid", "personal"] as const)(
      `offers both image sources in ${locale} and displays the saved %s selection`,
      (cardImageSourcePreference) => {
        const html = renderToStaticMarkup(
          <IntlProvider locale={locale} messages={messages} timeZone="UTC">
            <CardImageSkinSettings
              cardLanguage="fr"
              cardImageSourcePreference={cardImageSourcePreference}
              showSetBadges
              onCardLanguage={() => {}}
              onCardImageSourcePreference={() => {}}
              onShowSetBadges={() => {}}
            />
          </IntlProvider>,
        );
        for (const set of SELECTABLE_CARD_SETS) {
          expect(html).toContain(`data-set-symbol="${set.setId}"`);
          expect(html).toContain(set.displayNames[locale]);
        }
        expect(markupText(html)).toContain(messages.Settings.cardImages.preferredSource);
        expect(markupText(html)).toContain(messages.Settings.cardImages.preferNetgrid);
        expect(markupText(html)).toContain(messages.Settings.cardImages.preferPersonal);
        expect(html).toContain(
          cardImageSourcePreference === "personal"
            ? messages.Settings.cardImages.sourceHelp
            : messages.Settings.cardImages.netgridHelp,
        );
        expect(selectedValues(html, messages.Settings.cardImages.preferredSource)).toEqual([cardImageSourcePreference]);
        expect(selectedValues(html, messages.Settings.cardImages.language)).toEqual(["fr"]);
      },
    );
  }
});

describe("set symbol visibility", () => {
  const saved = { cardLanguage: "fr", cardImageSourcePreference: "personal", showSetBadges: true };
  it("uses the stored visibility and keeps the language and image source", () => {
    expect(parseCardImages("{}").showSetBadges).toBe(true);
    for (const mode of [undefined, "set", "rarity", "hidden"] as const) {
      const expected = { ...saved, showSetBadges: mode !== "hidden" };
      const raw = JSON.stringify({ ...expected, setBadgeMode: mode });
      expect(isProfileOptions({ images: raw })).toBe(true);
      const restored = parseCardImages(raw);
      expect(restored).toEqual(expected);
      expect(isProfileOptions({ images: JSON.stringify(restored) })).toBe(true);
      expect(parseCardImages(JSON.stringify(restored))).toEqual(expected);
    }
    expect(isProfileOptions({ images: JSON.stringify({ ...saved, setBadgeMode: "unrecognized" }) })).toBe(false);
    expect(isProfileOptions({ images: JSON.stringify({ ...saved, setBadgeMode: "hidden" }) })).toBe(false);
    expect(isProfileOptions({ images: JSON.stringify({ ...saved, setBadgeMode: "rarity", extra: true }) })).toBe(false);
  });

  for (const locale of ["de", "en", "fr"] as const) {
    const messages = { de, en, fr }[locale];
    it.each([true, false])(`shows one switch and the matching legend in ${locale}: %s`, (visible) => {
      const html = renderToStaticMarkup(
        <IntlProvider locale={locale} messages={messages} timeZone="UTC">
          <CardImageSkinSettings
            cardLanguage="en"
            cardImageSourcePreference="netgrid"
            showSetBadges={visible}
            onCardLanguage={() => {}}
            onCardImageSourcePreference={() => {}}
            onShowSetBadges={() => {}}
          />
        </IntlProvider>,
      );
      const toggles = html.match(/<input[^>]*type="checkbox"[^>]*>/g)!;
      expect(toggles).toHaveLength(1);
      expect(toggles[0]).toContain(messages.Settings.cardImages.showSetBadges);
      expect(toggles[0]!.includes("checked=")).toBe(visible);
      expect(html).toContain(messages.Settings.cardImages.badgeModeHelp);
      if (!visible) {
        expect(html).not.toContain("data-set-symbol");
        expect(html).not.toContain("cardSetLegend");
        return;
      }
      const rows = html.match(/<tr>.*?<\/tr>/g)!;
      expect(rows).toHaveLength(SELECTABLE_CARD_SETS.length + 1);
      for (const rarity of ["common", "uncommon", "rare", "vital"] as const)
        expect(rows[0]).toContain(messages.Catalog.rarityFilter[rarity]);
      SELECTABLE_CARD_SETS.forEach((set, i) => {
        const row = rows[i + 1]!;
        expect(row).toContain(set.displayNames[locale]);
        expect(row.split(`data-set-symbol="${set.setId}"`)).toHaveLength(5);
        expect([...row.matchAll(/data-rarity-symbol="([^"]+)"/g)].map((m) => m[1]))
          .toEqual(["common", "uncommon", "rare", "vital"]);
      });
      expect(html).toContain(messages.Settings.cardImages.badgeRarityUnknown);
    });
  }
});
