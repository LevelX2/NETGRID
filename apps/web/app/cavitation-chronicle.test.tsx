import { buildMatchPlayerOffer, getPlayerView } from "@netgrid/engine";
import { listPublicCardViews } from "@netgrid/cards/server";
import { cardSpec as cavitation } from "../../../packages/cards/src/specs/maintenance-window/mw_r44_cavitation.card-spec";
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
const rule = cavitation.engine.runnerUtilityLongtail;
const printedPrice = rule.cost.amount;
it.each(
  (["de", "en", "fr"] as const).flatMap((locale) => [
    { locale, price: 0, cash: 0, bad: 0, temporary: 0, cap: null },
    {
      locale,
      price: printedPrice,
      cash: printedPrice + 2,
      bad: 1,
      temporary: 0,
      cap: null,
    },
    { locale, price: 2, cash: 2, bad: 0, temporary: 0, cap: null },
    { locale, price: 2, cash: 0, bad: 2, temporary: 0, cap: null },
    { locale, price: 2, cash: 0, bad: 1, temporary: 1, cap: null },
    { locale, price: 2, cash: 2, bad: 0, temporary: 0, cap: 2 },
    // One mixed funding receipt distinguishes equal totals with a wrong source.
    ...(locale === "en"
      ? [{ locale, price: 2, cash: 2, bad: 1, temporary: 0, cap: null }]
      : []),
  ]),
)(
  "renders counters costing $price in $locale with $cash/$bad/$temporary credits and run limit $cap from both sides",
  ({ locale, price, cash, bad, temporary, cap }) => {
    if (price !== printedPrice) bindPostPassPrice(price);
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
    const available = counters(state, f.source);
    expect(available).toHaveLength(1);
    const action = available[0]!;
    expect(action.payload?.paymentAmount).toBe(price);
    const after = apply(state, action);
    // Current rule spends bad publicity, then temporary run credits, then
    // the unrestricted pool. A correct total alone could hide a wrong pool.
    const spentBad = Math.min(bad, price);
    const spentTemporary = Math.min(temporary, price - spentBad);
    const spentCash = price - spentBad - spentTemporary;
    expect([
      after.runner.credits,
      after.run!.badPublicityCredits ?? 0,
      after.run!.runnerRunTemporaryCredits?.remaining ?? 0,
    ]).toEqual([cash - spentCash, bad - spentBad, temporary - spentTemporary]);
    expect(after.cardInstances[f.ice]!.counters?.[rule.counterType]).toBe(
      (state.cardInstances[f.ice]!.counters?.[rule.counterType] ?? 0) +
        rule.amount,
    );
    for (const side of ["corp", "runner"] as const) {
      const event = getPlayerView(after, side).publicEvents.at(-1)!;
      expect(event.publicPayload.resolvedEffects).toContainEqual(
        expect.objectContaining({
          kind: "counter_change",
          sourceDefinitionId: 714,
          cardDefinitionId: 446,
          paidCredits: price,
        }),
      );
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
      expect(html).toContain(locale === "fr" ? "QG" : "HQ");
      expect(html).toMatch(
        new RegExp(`\\b${rule.amount} (?:Verschleiß|wear|marqueur)`, "i"),
      );
      expect(html).toMatch(
        locale === "de" ? /Verschleiß/ : locale === "en" ? /wear/ : /tension/,
      );
      if (!price)
        expect(html).not.toMatch(/\d+ (?:credit|crédit)/i);
      else {
        const unit = { de: "Credit", en: "credit", fr: "crédit" }[locale];
        expect(html).toContain(`${price} ${unit}${price === 1 ? "" : "s"}`);
      }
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
      expect(label).toContain(locale === "fr" ? "QG" : "HQ");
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
      expect(html).toContain(locale === "fr" ? "QG" : "HQ");
      expect(html).toContain(presentations[446]!.title);
      expect(html).not.toContain(title);
      expect(actions).toEqual(original);
    }
  },
);
