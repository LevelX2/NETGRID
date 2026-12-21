import { renderToStaticMarkup } from "react-dom/server";
import { IntlProvider } from "use-intl/react";
import { describe, expect, it } from "vitest";
import {
  cardImageLanguage,
  fullCardImageAsset,
} from "../../app/card-image-manifest";
import { maintenanceWindowCardImageData } from "@netgrid/runtime-data/display-assets";
import messages from "../../messages/en.json";
import { CardImagePreferenceContext } from "./card-display-settings";
import { CardView } from "./CardView";
import { DeckCardThumb } from "../decks/DeckCardThumb";

describe("complete set card faces follow the selected card language", () => {
  it.each([
    { cardId: 650, type: "hardware" as const, title: "Hot-Plug Bay" },
    { cardId: 649, type: "operation" as const, title: "Switch It On, Please" },
    { cardId: 658, type: "ice" as const, title: "Argus" },
  ])(
    "switches $type deck and game faces without adding a second template",
    ({ cardId, type, title }) => {
      for (const cardLanguage of ["en", "de", "fr"] as const) {
        const language = cardImageLanguage(cardId, cardLanguage),
          asset = fullCardImageAsset(cardId, language)!;
        const html = renderToStaticMarkup(
          <IntlProvider locale="en" messages={messages} timeZone="UTC">
            <CardImagePreferenceContext.Provider
              value={{
                cardImageSourcePreference: "netgrid",
                cardLanguage,
                showSetBadges: true,
              }}
            >
              <DeckCardThumb
                cardId={cardId}
                title={title}
                cardType={type}
                rulesText="rules already in the image"
              />
              <CardView
                card={{
                  instanceId: "visible",
                  definitionId: cardId,
                  title,
                  known: true,
                  type,
                }}
                displayMode="placeholder"
              />
            </CardImagePreferenceContext.Provider>
          </IntlProvider>,
        );
        expect(html).toContain(`v=${asset.sha256}`);
        expect(html).not.toContain("hardwareImageOverlay");
        expect(html).not.toContain("operationImageOverlay");
        expect(html.match(/variant=thumb/g)?.length).toBeGreaterThanOrEqual(2);
        if (language !== "en") expect(html).toContain(`skin=${language}`);
        else expect(html).not.toMatch(/skin=(de|fr)/);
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
