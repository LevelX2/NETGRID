import { listPublicCardViews } from "@netgrid/cards/server";
import {
  buildMatchPlayerOffer,
  getPlayerView,
  hashState,
} from "@netgrid/engine";
import { renderToStaticMarkup } from "react-dom/server";
import { IntlProvider } from "use-intl/react";
import { describe, expect, it } from "vitest";
import {
  apply,
  fixture,
  offer,
} from "../../../../tests/maintenance-window/for-the-next-breakdown/fixture";
import type { AppLocale } from "../../i18n/locale";
import type { PlayerView } from "../../lib/presented-player-view";
import de from "../../messages/de.json";
import en from "../../messages/en.json";
import fr from "../../messages/fr.json";
import { CatalogCardPresentationsProvider } from "../catalog/catalog-card-presentations";
import { CardImagePreferenceContext } from "../cards/card-display-settings";
import { LegalActionsPanel } from "./LegalActionsPanel";

const messages = { de, en, fr };
const presentations = Object.fromEntries(
  listPublicCardViews()
    .filter((card) => card.cardDefinitionId === 694)
    .map((card) => [card.cardDefinitionId, card]),
);
const noop = () => {};

function renderPanel(
  view: PlayerView,
  locale: AppLocale,
  cardLanguage: AppLocale = "en",
  cards = presentations,
) {
  return renderToStaticMarkup(
    <IntlProvider locale={locale} messages={messages[locale]} timeZone="UTC">
      <CatalogCardPresentationsProvider value={cards}>
        <CardImagePreferenceContext.Provider
          value={{
            cardImageSourcePreference: "netgrid",
            cardLanguage,
            showSetBadges: false,
          }}
        >
          <LegalActionsPanel
            view={view}
            primaryActions={view.legalActions}
            contextualActions={[]}
            selectedContext={null}
            hasHiddenContextActions={false}
            actionCapacities={{ corp: 3, runner: 4 }}
            priorityWindowHoldEnabled={false}
            disabled={false}
            selectedDiscardOptionIds={[]}
            selectedFieldCardChoiceOptionIds={[]}
            onAction={noop}
            onChoiceOption={noop}
            onChoiceOptions={noop}
            onDiscardChoiceToggle={noop}
            onFieldCardChoiceClear={noop}
            onPriorityWindowHoldEnabled={noop}
            enrichCard={(card) => card}
            connection="online"
            onClearContext={noop}
          />
        </CardImagePreferenceContext.Provider>
      </CatalogCardPresentationsProvider>
    </IntlProvider>,
  );
}

function maintenanceChoice() {
  const f = fixture(0, false, true);
  return apply(
    f.state,
    offer(
      f.state,
      (action) => action.type === "repair_card" && action.source === f.target,
    ),
  );
}

describe("decision source card", () => {
  it.each(["de", "en", "fr"] as const)(
    "uses the selected card name above the real maintenance prompt in %s",
    (locale) => {
      const state = maintenanceChoice();
      const before = hashState(state);
      const native = getPlayerView(state, "runner");
      expect(native.pendingChoice?.sourceCardDefinitionId).toBe(694);
      expect(getPlayerView(state, "corp").pendingChoice).toBeUndefined();
      for (const view of [native, buildMatchPlayerOffer(native)]) {
        for (const cardLanguage of ["de", "en", "fr"] as const) {
          const expectedTitle =
            cardLanguage === "de" ? "Wieder am Netz" : "Back Online";
          const html = renderPanel(view, locale, cardLanguage);
          expect(html).toContain('data-testid="generic-choice-panel"');
          expect(html).toContain(
            `<span>${messages[locale].Actions.cardChoice.sourceLabel}</span><strong>${expectedTitle}</strong>`,
          );
          expect(html.indexOf('data-testid="choice-source-card"')).toBeLessThan(
            html.indexOf('<p class="meta">'),
          );
          expect(
            html.match(/data-testid="generic-choice-button"/g),
          ).toHaveLength(2);
          expect(html).not.toContain(state.pendingChoice!.sourceCardInstanceId);
        }
      }
      expect(hashState(state)).toBe(before);
    },
  );

  it("does not infer an undisclosed source from cards or technical source strings", () => {
    const native = getPlayerView(maintenanceChoice(), "runner");
    const choice = { ...native.pendingChoice! };
    delete choice.sourceCardDefinitionId;
    delete choice.sourceCardInstanceId;
    native.pendingChoice = choice;
    for (const view of [native, buildMatchPlayerOffer(native)]) {
      const html = renderPanel(view, "de");
      expect(html).toContain('data-testid="generic-choice-panel"');
      expect(html).not.toContain('data-testid="choice-source-card"');
      expect(html).not.toContain("Wieder am Netz");
    }
  });

  it("reports a missing presentation for a bound source instead of omitting it", () => {
    const view = getPlayerView(maintenanceChoice(), "runner");
    expect(() => renderPanel(view, "en", "en", {})).toThrow(
      "choice_source_card_presentation_missing",
    );
  });
});
