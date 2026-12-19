import { buildMatchPlayerOffer, getPlayerView } from "@netgrid/engine";
import { listPublicCardViews } from "@netgrid/cards/server";
import { renderToStaticMarkup } from "react-dom/server";
import { createTranslator } from "use-intl/core";
import { IntlProvider } from "use-intl/react";
import { afterEach, expect, it, vi } from "vitest";
import { bindPostPassPrice } from "../../../tests/maintenance-window/cavitation/price-fixture";
import {
  fixture,
  fullyBroken,
  counters,
  apply,
} from "../../../tests/maintenance-window/cavitation/fixture";
import { ChroniclePanel } from "../features/chronicle/ChroniclePanel";
import { CardActionsPopover } from "../features/cards/CardActionsPopover";
import { CatalogCardPresentationsProvider } from "../features/catalog/catalog-card-presentations";
import { CardImagePreferenceContext } from "../features/cards/card-display-settings";
import {
  boardCardActionLabel,
  runAwareActionButtonLabel,
} from "./action-board-ui";
import { formatChronicleEvent, type ChronicleTranslate } from "./chronicle";
import de from "../messages/de.json";
import en from "../messages/en.json";
import fr from "../messages/fr.json";

afterEach(() => vi.restoreAllMocks());

const messages = { de, en, fr };
it.each(
  (["de", "en", "fr"] as const).flatMap((locale) => [
    { locale, price: 0, cash: 0, bad: 0, temporary: 0, cap: null },
    { locale, price: 0, cash: 2, bad: 1, temporary: 0, cap: null },
    { locale, price: 2, cash: 2, bad: 0, temporary: 0, cap: null },
    { locale, price: 2, cash: 0, bad: 2, temporary: 0, cap: null },
    { locale, price: 2, cash: 0, bad: 1, temporary: 1, cap: null },
    { locale, price: 2, cash: 2, bad: 0, temporary: 0, cap: 2 },
  ]),
)(
  "renders counters costing $price in $locale with $cash/$bad/$temporary credits and run limit $cap from both sides",
  ({ locale, price, cash, bad, temporary, cap }) => {
    if (price) bindPostPassPrice(price);
    const presentations = Object.fromEntries(
      listPublicCardViews().map((c) => [
        c.cardDefinitionId,
        { ...c, title: c.localizations?.[locale]?.title ?? c.title },
      ]),
    );
    const title = locale === "de" ? "Kavitation" : "Cavitation";
    const translate = createTranslator({
      locale,
      messages: messages[locale],
      namespace: "Chronicle",
      onError: (e) => {
        throw e;
      },
    }) as unknown as ChronicleTranslate;
    const f = fixture(),
      state = fullyBroken(f);
    state.runner.credits = cash;
    state.run!.badPublicityCredits = bad;
    if (cap !== null)
      state.run!.runCreditSpendCap = {
        sourceCardInstanceId: f.ice,
        sourceDefinitionId: 446,
        announcedSpendCap: cap,
        spentDuringRun: 0,
      };
    if (temporary)
      state.run!.runnerRunTemporaryCredits = {
        sourceDefinitionId: 714,
        remaining: temporary,
        returnUnusedAtRunEnd: true,
      };
    const action = counters(state)[0]!;
    expect(action.payload?.paymentAmount).toBe(price);
    const after = apply(state, action);
    for (const side of ["corp", "runner"] as const) {
      const event = getPlayerView(after, side).publicEvents.at(-1)!;
      const item = formatChronicleEvent(event, side, {
        translate,
        cardPresentationsById: presentations,
      });
      const html = renderToStaticMarkup(
        <IntlProvider
          locale={locale}
          messages={messages[locale]}
          timeZone="UTC"
        >
          <ChroniclePanel
            events={[event]}
            side={side}
            cardDetailsById={{}}
            cardPresentationsById={presentations}
            displayMode="text-card"
            detailMode="simple"
            cardLanguage={locale}
            onFocusCard={() => {}}
          />
        </IntlProvider>,
      );
      expect(html).toContain(title);
      expect(html).toContain(presentations[446]!.title);
      expect(html).toContain("HQ");
      expect(html).toMatch(/2/);
      expect(html).toMatch(
        locale === "de" ? /Verschleiß/ : locale === "en" ? /wear/ : /tension/,
      );
      if (!price) {
        expect(html).toMatch(
          /2 (Verschleißmarker|wear counters|marqueurs de tension)/,
        );
        expect(html).not.toMatch(/\d+ (Credits|credits|crédits)/);
      } else
        expect(html).toMatch(
          locale === "de"
            ? /2 Credits/
            : locale === "en"
              ? /2 credits/
              : /2 crédits/,
        );
      expect(html).not.toMatch(
        /Aktion ausgeführt|Auswahl aufgelöst|missing|add_counters_to|iceCounter/,
      );
      expect(item.title).toContain(title);
    }
    for (const numbered of [false, true]) {
      const native = getPlayerView(state, "runner");
      const view = numbered ? buildMatchPlayerOffer(native) : native;
      const actions = view.legalActions.filter((a) => a.source === f.source);
      expect(actions).toHaveLength(1);
      const original = structuredClone(actions),
        a = actions[0]!;
      const label = boardCardActionLabel(view, a, presentations, locale);
      expect(label).toContain("HQ");
      expect(label).toContain(presentations[446]!.title);
      expect(label).not.toContain(title);
      expect(runAwareActionButtonLabel(view, a, presentations, locale)).toBe(
        label,
      );
      const html = renderToStaticMarkup(
        <IntlProvider
          locale={locale}
          messages={messages[locale]}
          timeZone="UTC"
        >
          <CatalogCardPresentationsProvider value={presentations}>
            <CardImagePreferenceContext.Provider
              value={{
                cardImageSourcePreference: "netgrid",
                cardLanguage: locale,
                showSetBadges: false,
              }}
            >
              <CardActionsPopover
                actions={actions}
                anchorRef={{ current: null }}
                disabled={false}
                actionLabelForAction={(item) =>
                  boardCardActionLabel(view, item, presentations, locale)
                }
                onAction={() => {}}
              />
            </CardImagePreferenceContext.Provider>
          </CatalogCardPresentationsProvider>
        </IntlProvider>,
      );
      expect(html).toContain("HQ");
      expect(html).toContain(presentations[446]!.title);
      expect(html).not.toContain(title);
      expect(actions).toEqual(original);
    }
  },
);
