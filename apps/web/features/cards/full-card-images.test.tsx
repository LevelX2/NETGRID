import type { ReactElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { IntlProvider } from "use-intl/react";
import { describe, expect, it } from "vitest";
import { maintenanceWindowCardImageData } from "@netgrid/runtime-data/display-assets";
import messages from "../../messages/en.json";
import { markupAttributes } from "../../test-utils/markup";
import { CardImagePreferenceContext } from "./card-display-settings";
import { CardView } from "./CardView";
import { DeckCardThumb } from "../decks/DeckCardThumb";

describe("complete set card faces follow the selected card language", () => {
  it.each([
    { cardId: 650, type: "hardware" as const, title: "Hot-Plug Bay" },
    { cardId: 649, type: "operation" as const, title: "Switch It On, Please" },
    { cardId: 658, type: "ice" as const, title: "Argus" },
  ])(
    "binds $type thumbnails to the selected language and the NETGRID fallback without a local pack",
    ({ cardId, type, title }) => {
      const printed = maintenanceWindowCardImageData.cards.find(
        (card) => card.cardId === cardId,
      )!;
      for (const cardLanguage of ["en", "de", "fr"] as const) {
        for (const source of ["netgrid", "personal"] as const) {
          const render = (child: ReactElement) =>
            renderToStaticMarkup(
              <IntlProvider locale="en" messages={messages} timeZone="UTC">
                <CardImagePreferenceContext.Provider
                  value={{
                    cardImageSourcePreference: source,
                    cardLanguage,
                    showSetBadges: true,
                  }}
                >
                  {child}
                </CardImagePreferenceContext.Provider>
              </IntlProvider>,
            );
          const deck = render(
            <DeckCardThumb
              cardId={cardId}
              title={title}
              cardType={type}
              rulesText="rules already in the image"
            />,
          );
          const board = render(
            <CardView
              card={{
                instanceId: "visible",
                definitionId: cardId,
                title,
                known: true,
                type,
              }}
              displayMode="placeholder"
            />,
          );
          for (const html of [deck, board]) {
            // Inspect the actual image rather than counting URL substrings
            // that a preload tag or the other surface could also provide.
            const path = `/api/card-images/${cardId}`;
            const sources = markupAttributes(html, "img", "src")
              .map((src) => new URL(src, "http://netgrid.local"))
              .filter((url) => url.pathname === path);
            expect(sources).toHaveLength(1);
            const image = sources[0]!;
            expect(image.origin).toBe("http://netgrid.local");
            expect(image.searchParams.get("v")).toBe(
              printed[cardLanguage].sha256,
            );
            // Even a personal preference keeps the HTTP fallback NETGRID
            // when no imported browser package is present.
            expect(image.searchParams.get("source")).toBe("netgrid");
            expect(image.searchParams.get("variant")).toBe("thumb");
            expect(image.searchParams.get("skin")).toBe(
              cardLanguage === "en" ? null : cardLanguage,
            );
            expect(html).not.toContain("hardwareImageOverlay");
            expect(html).not.toContain("operationImageOverlay");
          }
        }
      }
    },
  );
  it.each([
    {
      mode: "placeholder",
      known: true,
      enabled: false,
      back: false,
      visible: false,
    },
    {
      mode: "placeholder",
      known: false,
      enabled: true,
      back: false,
      visible: false,
    },
    {
      mode: "placeholder",
      known: true,
      enabled: true,
      back: true,
      visible: false,
    },
    {
      mode: "text-card",
      known: true,
      enabled: true,
      back: false,
      visible: true,
    },
    { mode: "compact", known: true, enabled: true, back: false, visible: true },
  ] as const)(
    "respects set visibility on $mode (known=$known, enabled=$enabled, back=$back)",
    ({ mode, known, enabled, back, visible }) => {
      const html = renderToStaticMarkup(
        <IntlProvider locale="en" messages={messages} timeZone="UTC">
          <CardImagePreferenceContext.Provider
            value={{
              cardImageSourcePreference: "netgrid",
              cardLanguage: "en",
              showSetBadges: enabled,
            }}
          >
            <CardView
              card={{
                instanceId: "test",
                definitionId: 622,
                title: "Boreas",
                known,
                setId: "maintenance-window",
                setDetailLabel: "Maintenance Window #C06",
              }}
              displayMode={mode}
              {...(back ? { forceCardBack: "corp" as const } : {})}
            />
          </CardImagePreferenceContext.Provider>
        </IntlProvider>,
      );
      expect(html.includes('data-set-symbol="maintenance-window"')).toBe(
        visible,
      );
      if (visible)
        expect(html).toMatch(/aria-label="[^"]*Maintenance Window #C06/);
      if (!known || back) {
        expect(
          markupAttributes(html, "img", "src").map(
            (src) => new URL(src, "http://netgrid.local").pathname,
          ),
        ).not.toContain("/api/card-images/622");
      }
    },
  );
  it("retains the existing overlay for bare generated demo art", () => {
    const html = renderToStaticMarkup(
      <DeckCardThumb
        cardId={602}
        title="Simple Setup Hardware"
        cardType="hardware"
      />,
    );
    expect(html).toContain("hardwareImageOverlay");
  });
  it("adds one optional set symbol without duplicating printed content", () => {
    for (const card of maintenanceWindowCardImageData.cards) {
      const html = renderToStaticMarkup(
        <IntlProvider locale="en" messages={messages} timeZone="UTC">
          <CardView
            card={{
              instanceId: "visible",
              definitionId: card.cardId,
              title: card.title.en,
              known: true,
              setId: "maintenance-window",
              setDetailLabel: "Maintenance Window",
              rulesText: "printed in the PNG",
            }}
            displayMode="placeholder"
          />
        </IntlProvider>,
      );
      expect(html).toContain(`v=${card.en.sha256}`);
      expect(html.match(/data-set-symbol="maintenance-window"/g)).toHaveLength(
        1,
      );
      expect(html).not.toContain('class="cardTitle"');
      expect(html).not.toContain('class="cardRulesPreview"');
      expect(html).not.toContain("hardwareImageOverlay");
    }
  });
});
