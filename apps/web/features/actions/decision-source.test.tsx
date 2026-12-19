import {
  manhuntTraceChoice,
  chooseTraceAmount,
} from "../../../../tests/fixtures/trace-choice";
import { createRuntimeCardsById } from "@netgrid/catalog";
import { fixture as sheetPileFixture } from "../../../../tests/maintenance-window/sheet-pile/fixture";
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
  nextTradeTurn,
  preparedTrade,
} from "../../../../packages/engine/src/test-fixtures/reserve-trade-fixture";
import { reserveFixture } from "../../../../tests/cards/rez-reserves/fixture";
import { apply as applyActionByType } from "../../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import { boardOverlayVisibility } from "../match-session/match-overlay-presentation";
import {
  choiceOptionPresentationLabel,
  runWindowActions,
  splitLegalActions,
} from "../../app/action-board-ui";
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
    .filter((card) =>
      [108, 351, 657, 694, 703, 1238, 1317].includes(card.cardDefinitionId),
    )
    .map((card) => [card.cardDefinitionId, card]),
);
const noop = () => {};
const details = createRuntimeCardsById();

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
            cardPreview={{
              cardDetailsById: details,
              cardDetailRequests: {
                failedDetailIds: new Set(),
                requestCardDetail: () => {},
              },
              displayMode: "placeholder",
              onFocusCard: () => {},
            }}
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

describe("ICE rez payment during approach", () => {
  const fixture = reserveFixture({
    iceTitle: "Tribunal",
    station: true,
    cash: 4,
  });
  const state = applyActionByType(
    fixture.state,
    "corp",
    (a) => a.type === "rez_ice",
  );
  const view = buildMatchPlayerOffer(getPlayerView(state, "corp"));

  it.each([
    ["classic docked", false, false, false],
    ["classic floating", false, true, false],
    ["playmat docked", true, false, false],
    ["playmat floating", true, true, false],
    ["phone", true, true, true],
  ] as const)(
    "keeps the payment form available on %s",
    (_, columns, floating, phoneBoard) => {
      const inlineRun = phoneBoard || (columns && !floating);
      const { showFloatingActionPanel, showRunWindow } = boardOverlayVisibility(
        {
          activeMatchIsGame: true,
          matchEnded: false,
          hasView: true,
          phoneBoard,
          floating,
          runActive: !!view.run,
          inlineRun,
          pendingChoice: !!view.pendingChoice,
          floatingPanelNeededDuringRun: !!view.pendingChoice,
        },
      );
      const runActions = runWindowActions(view, view.legalActions);
      const { primaryActions } = splitLegalActions(view.legalActions);
      const legalActions =
        showFloatingActionPanel || (inlineRun && showRunWindow)
          ? primaryActions.filter(
              (a) => !runActions.some((r) => r.actionId === a.actionId),
            )
          : primaryActions;
      const html = renderPanel({ ...view, legalActions }, "de", "de");
      expect(html).toContain('data-testid="ice-rez-payment-choice"');
      expect(html).toContain("mindestens 2 Credits");
      expect(html).toContain("Zahlung bestätigen");
    },
  );
});

describe("decision source card", () => {
  it.each(["de", "en", "fr"] as const)(
    "renders the reserve trade source and its installation button in %s",
    (locale) => {
      const state = nextTradeTurn(preparedTrade().state);
      const native = getPlayerView(state, "runner");
      for (const view of [native, buildMatchPlayerOffer(native)]) {
        const choice = view.pendingChoice!;
        const install = choice.options.find(
          (option) => option.runnerInstallAction,
        )!;
        const html = renderPanel(view, locale, locale);
        expect(html).toContain('data-testid="choice-source-card"');
        expect(html.match(/data-testid="generic-choice-button"/g)).toHaveLength(
          choice.options.length,
        );
        const label = choiceOptionPresentationLabel(
          choice,
          install,
          locale,
          presentations,
          view,
        );
        expect(html).toContain(`aria-label="${renderToStaticMarkup(label)}"`);
      }
    },
  );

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
          expect(html).toContain(`>${expectedTitle}</button>`);
          expect(html).toContain(
            'class="chronicleCardName decisionSourceCardLink',
          );
          expect(html).not.toContain(
            `<span>${messages[locale].Actions.cardChoice.sourceLabel}</span>`,
          );
          expect(html.indexOf('data-testid="choice-source-card"')).toBeLessThan(
            html.indexOf('<p class="meta genericChoicePrompt">'),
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

  it.each(["de", "en", "fr"] as const)(
    "shows the bound Spundwand source and separated question in %s",
    (locale) => {
      const state = sheetPileFixture().state;
      const before = hashState(state);
      const native = getPlayerView(state, "corp");
      expect(native.pendingChoice?.sourceCardDefinitionId).toBe(703);
      expect(getPlayerView(state, "runner").pendingChoice).toBeUndefined();
      for (const view of [native, buildMatchPlayerOffer(native)]) {
        const html = renderPanel(view, locale, "de");
        expect(html).toContain(">Spundwand</button>");
        expect(html).toContain('class="meta genericChoicePrompt"');
        expect(html).toContain(
          'aria-describedby="chronicle-card-tooltip-703-choice-source-',
        );
        expect(html).not.toContain(
          `<span>${messages[locale].Actions.cardChoice.sourceLabel}</span>`,
        );
        expect(html.match(/data-testid="generic-choice-button"/g)).toHaveLength(
          2,
        );
      }
      expect(hashState(state)).toBe(before);
    },
  );

  it.each(["modern_open", "classic_blind", "classic_blind_corp_ties"] as const)(
    "shows the actual Manhunt source, profile and numeric options for %s",
    (profile) => {
      const state = manhuntTraceChoice(profile);
      const before = hashState(state);
      const native = getPlayerView(state, "corp");
      expect(native.pendingChoice?.sourceCardDefinitionId).toBe(108);
      expect(native.trace?.printedTrace).toBe(6);
      expect(getPlayerView(state, "runner").pendingChoice).toBeUndefined();
      for (const locale of ["de", "en", "fr"] as const)
        for (const view of [native, buildMatchPlayerOffer(native)]) {
          const html = renderPanel(view, locale, "de");
          expect(html).toContain(">Menschenjagd</button>");
          expect(html).toContain('data-testid="trace-choice-context"');
          expect(html).toContain(
            messages[locale].Actions.traceContext.profile[profile],
          );
          const summary = messages[locale].Actions.traceContext[
            profile === "modern_open" ? "printedBase" : "limit"
          ].replace("{amount}", "6");
          expect(html).toContain(summary);
          expect(html).toContain("numericChoiceGrid");
          expect(
            html.match(/data-testid="generic-choice-button"/g),
          ).toHaveLength(profile === "modern_open" ? 18 : 7);
        }
      expect(hashState(state)).toBe(before);
    },
  );

  it.each(["modern_open", "classic_blind", "classic_blind_corp_ties"] as const)(
    "keeps private Corp bids out of the Runner's trace context for %s",
    (profile) => {
      const state = chooseTraceAmount(manhuntTraceChoice(profile), 2);
      const view = getPlayerView(state, "runner");
      expect(view.pendingChoice?.side).toBe("runner");
      expect(view.trace?.corpBid).toBe(
        profile === "modern_open" ? 2 : undefined,
      );
      expect(view.trace?.corpStrength).toBe(
        profile === "modern_open" ? 8 : undefined,
      );
      const html = renderPanel(buildMatchPlayerOffer(view), "de", "de");
      expect(html).toContain(">Menschenjagd</button>");
      if (profile === "modern_open")
        expect(html).toContain('data-testid="trace-corp-strength"');
      else expect(html).not.toContain('data-testid="trace-corp-strength"');
    },
  );

  it("fails visibly if a trace choice loses its bound source", () => {
    const view = getPlayerView(manhuntTraceChoice(), "corp");
    delete view.pendingChoice!.sourceCardDefinitionId;
    expect(() => renderPanel(view, "de")).toThrow(
      "trace_choice_context_source_missing",
    );
  });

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
