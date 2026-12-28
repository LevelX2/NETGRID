import { isProfileOptions, SELECTABLE_CARD_SETS } from "@netgrid/shared";
import { renderToStaticMarkup } from "react-dom/server";
import { IntlProvider } from "use-intl/react";
import { describe, expect, it } from "vitest";
import de from "../../messages/de.json";
import en from "../../messages/en.json";
import fr from "../../messages/fr.json";
import { CardSetSymbol } from "../cards/CardSetSymbol";
import { CardImageSkinSettings } from "./OptionsPanel";
import { normalizeCardImageSourcePreference, resolveCardSetBadgeMode } from "./settings-model";
import { cardImagesWithBadgeMode, parseCardImages } from "./useCardPreferences";
import { CardImagePreferenceContext, CardSetBadgeScopeContext, useCardSetBadgeMode } from "../cards/card-display-settings";

describe("preferred card image source", () => {
  it("defaults an unset preference to NETGRID and preserves an explicit personal choice", () => {
    for (const value of [undefined, null, false, "unknown", "netgrid"])
      expect(normalizeCardImageSourcePreference(value)).toBe("netgrid");
    expect(normalizeCardImageSourcePreference("personal")).toBe("personal");
  });

  it("gives each selectable set a distinct drawing without relying on color", () => {
    const drawings = SELECTABLE_CARD_SETS.map(({ setId }) => {
      const icon = renderToStaticMarkup(<CardSetSymbol setId={setId} />);
      expect(icon).toContain("<path");
      return icon.match(/<path[^>]+>/g)?.join("");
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
              onSetBadgeMode={() => {}}
            />
          </IntlProvider>,
        );
        for (const set of SELECTABLE_CARD_SETS) {
          expect(html).toContain(`data-set-symbol="${set.setId}"`);
          expect(html).toContain(set.displayNames[locale]);
        }
        expect(html).toContain(messages.Settings.cardImages.preferredSource);
        expect(html).toContain(messages.Settings.cardImages.preferNetgrid);
        expect(html).toContain(messages.Settings.cardImages.preferPersonal);
        expect(html).toContain(
          cardImageSourcePreference === "personal"
            ? messages.Settings.cardImages.sourceHelp
            : messages.Settings.cardImages.netgridHelp,
        );
        expect(html).toContain(
          `<option value="${cardImageSourcePreference}" selected="">`,
        );
        expect(html).toContain('<option value="fr" selected="">');
      },
    );
  }
});


describe("set badge mode preferences", () => {
  const legacy = { cardLanguage: "fr", cardImageSourcePreference: "personal", showSetBadges: true };
  it("keeps missing and legacy true automatic, legacy false hidden, and respects explicit selections", () => {
    for (const raw of [{}, legacy, { ...legacy, setBadgeMode: "bad" }]) {
      const p = parseCardImages(JSON.stringify(raw));
      expect(p.setBadgeMode).toBeUndefined();
      expect(resolveCardSetBadgeMode(p.showSetBadges, p.setBadgeMode, false)).toBe("set");
      expect(resolveCardSetBadgeMode(p.showSetBadges, p.setBadgeMode, true)).toBe("rarity");
    }
    const hidden = parseCardImages(JSON.stringify({ ...legacy, showSetBadges: false }));
    expect(resolveCardSetBadgeMode(hidden.showSetBadges, hidden.setBadgeMode, true)).toBe("hidden");
    const raw = JSON.stringify(parseCardImages(JSON.stringify(legacy)));
    expect(JSON.parse(raw)).toEqual(legacy);
    expect(isProfileOptions({ images: raw })).toBe(true);
    expect(isProfileOptions({ images: JSON.stringify({ ...legacy, showSetBadges: false }) })).toBe(true);
    for (const mode of ["set", "rarity", "hidden"] as const) {
      const chosen = cardImagesWithBadgeMode(parseCardImages(raw), mode);
      expect(chosen.showSetBadges).toBe(mode !== "hidden");
      expect(chosen.cardLanguage).toBe("fr");
      expect(chosen.cardImageSourcePreference).toBe("personal");
      const persisted = JSON.stringify(chosen);
      expect(isProfileOptions({ images: persisted })).toBe(true);
      const restored = parseCardImages(persisted);
      const automatic = JSON.stringify(cardImagesWithBadgeMode(restored, undefined));
      expect(JSON.parse(automatic)).toEqual(legacy);
      expect(isProfileOptions({ images: automatic })).toBe(true);
      expect(resolveCardSetBadgeMode(restored.showSetBadges, restored.setBadgeMode, true)).toBe(mode);
      expect(resolveCardSetBadgeMode(restored.showSetBadges, restored.setBadgeMode, false)).toBe(mode);
    }
    expect(isProfileOptions({ images: JSON.stringify({ ...legacy, setBadgeMode: "unrecognized" }) })).toBe(false);
    expect(isProfileOptions({ images: JSON.stringify({ ...legacy, setBadgeMode: "hidden" }) })).toBe(false);
    expect(isProfileOptions({ images: JSON.stringify({ ...legacy, setBadgeMode: "rarity", extra: true }) })).toBe(false);
  });

  it("resolves context only within Sealed scope and respects explicit persisted override", () => {
    function Probe() { return <span>{useCardSetBadgeMode()}</span>; }
    const render = (sealed: boolean, explicitMode?: "set" | "rarity" | "hidden", visible = true) => renderToStaticMarkup(
      <CardImagePreferenceContext.Provider value={{ cardLanguage: "en", cardImageSourcePreference: "netgrid", showSetBadges: visible, setBadgeMode: explicitMode }}>
        <Probe />
        <CardSetBadgeScopeContext.Provider value={sealed}><Probe /></CardSetBadgeScopeContext.Provider>
        <Probe />
      </CardImagePreferenceContext.Provider>,
    );
    expect(render(true)).toBe("<span>set</span><span>rarity</span><span>set</span>");
    expect(render(false)).toBe("<span>set</span><span>set</span><span>set</span>");
    expect(render(true, "set")).toBe("<span>set</span><span>set</span><span>set</span>");
    expect(render(false, "rarity")).toBe("<span>rarity</span><span>rarity</span><span>rarity</span>");
    expect(render(true, undefined, false)).toBe("<span>hidden</span><span>hidden</span><span>hidden</span>");
  });

  for (const locale of ["de", "en", "fr"] as const) {
    const messages = { de, en, fr }[locale];
    it.each([undefined, "set", "rarity", "hidden"] as const)(`exposes all options, selection, and visible legends in ${locale}: %s`, (mode) => {
      const html = renderToStaticMarkup(<IntlProvider locale={locale} messages={messages} timeZone="UTC">
        <CardImageSkinSettings cardLanguage="en" cardImageSourcePreference="netgrid" showSetBadges={mode !== "hidden"} setBadgeMode={mode} onCardLanguage={() => {}} onCardImageSourcePreference={() => {}} onSetBadgeMode={() => {}} />
      </IntlProvider>);
      for (const key of ["auto", "set", "rarity", "hidden"] as const) {
        expect(html).toContain(`aria-pressed="${(mode ?? "auto") === key}">${messages.Settings.cardImages.badgeMode[key]}</button>`);
      }
      expect(html).toContain(messages.Settings.cardImages.badgeModeHelp);
      if (mode === "hidden") expect(html).not.toContain('class="cardSetLegend"');
      else {
        for (const { setId } of SELECTABLE_CARD_SETS) expect(html).toContain(`data-set-symbol="${setId}"`);
        for (const rarity of ["common", "uncommon", "rare", "vital"] as const) expect(html).toContain(messages.Catalog.rarityFilter[rarity]);
        expect(html).toContain(messages.Settings.cardImages.badgeRarityUnknown);
      }
    });
  }
});
