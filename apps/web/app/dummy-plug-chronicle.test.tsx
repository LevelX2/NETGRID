import { buildMatchPlayerOffer, getPlayerView } from "@netgrid/engine";
import { listPublicCardViews } from "@netgrid/cards/server";
import { renderToStaticMarkup } from "react-dom/server";
import { createTranslator } from "use-intl/core";
import { IntlProvider } from "use-intl/react";
import { afterEach, expect, it, vi } from "vitest";
import * as registry from "../../../packages/engine/src/card-implementations/registry";
import {
  trioFixture,
  useTrioAction,
} from "../../../tests/cards/breaker-trio/fixture";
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
it.each(
  (["de", "en", "fr"] as const).flatMap((locale) =>
    [0, 2, 3].map((price) => ({ locale, price })),
  ),
)(
  "shows the native consumed source, chosen subroutine and actual price $price in $locale",
  ({ locale, price }) => {
    const original = registry.cardImplementationForDefinitionId;
    vi.spyOn(registry, "cardImplementationForDefinitionId").mockImplementation(
      (id) => {
        const impl = original(id);
        return id !== 1220 || !impl
          ? impl
          : {
              ...impl,
              icebreakerAbilities: impl.icebreakerAbilities!.map((a) => ({
                ...a,
                cost: { kind: "credit" as const, amount: price },
              })),
            };
      },
    );
    const messages = { de, en, fr }[locale];
    const presentations = Object.fromEntries(
      listPublicCardViews().map((c) => [
        c.cardDefinitionId,
        { ...c, title: c.localizations?.[locale]?.title ?? c.title },
      ]),
    );
    const translate = createTranslator({
      locale,
      messages,
      namespace: "Chronicle",
      onError: (e) => {
        throw e;
      },
    }) as unknown as ChronicleTranslate;
    const f = trioFixture([1220], "Cortical Scanner");
    const broken = useTrioAction(
      f.state,
      (a) => a.type === "break_subroutine" && a.payload?.subroutineIndex === 1,
    );
    // The test prices are deliberately injected; the actual Engine action and receipt remain native.
    expect(broken.runner.credits).toBe(f.state.runner.credits - price);
    expect(broken.runner.heap).toContain(f.ids[0]);
    expect(broken.run?.brokenSubroutineIndexes).toContain(1);
    const title = presentations[1220]!.title,
      iceTitle = presentations[f.iceDef.id]!.title;
    for (const side of ["runner", "corp"] as const) {
      const event = getPlayerView(broken, side).publicEvents.at(-1)!;
      expect(event.publicPayload.breakerTrashedAsCost).toBe(true);
      expect(event.publicPayload.subroutineIndex).toBe(1);
      expect(event.publicPayload.breakerCreditsPaid).toBe(price);
      const item = formatChronicleEvent(event, side, {
        translate,
        cardPresentationsById: presentations,
      });
      expect(item.title).toContain(title);
      expect(item.title).toContain(iceTitle);
      expect(item.title).toContain("2");
      expect(item.title).toMatch(/getrasht|trashed|effacé/);
      if (price === 0) {
        expect(item.title).toContain(
          translate("event.breakerPaymentPoolOnly", { amount: 0 }),
        );
        expect(item.title).not.toContain(translate("event.breakerPaymentFree"));
      } else expect(item.title).toContain(String(price));
      for (const detailMode of ["simple", "full"] as const) {
        const html = renderToStaticMarkup(
          <IntlProvider locale={locale} messages={messages} timeZone="UTC">
            <ChroniclePanel
              events={[event]}
              side={side}
              cardDetailsById={{}}
              cardPresentationsById={presentations}
              displayMode="text-card"
              detailMode={detailMode}
              cardLanguage={locale}
              onFocusCard={() => {}}
            />
          </IntlProvider>,
        );
        expect(html).toContain(title);
        expect(html).toContain(iceTitle);
        expect(html).toMatch(/getrasht|trashed|effacé/);
        expect(html).not.toMatch(
          /Aktion ausgeführt|Auswahl aufgelöst|undefined|missing/,
        );
      }
      const hidden =
        side === "runner"
          ? [...broken.corp.hq, ...broken.corp.rd]
          : broken.runner.grip;
      for (const id of hidden)
        expect(JSON.stringify(event)).not.toContain('"' + id + '"');
    }
    for (const numbered of [false, true]) {
      const native = getPlayerView(f.state, "runner");
      const view = numbered ? buildMatchPlayerOffer(native) : native;
      const actions = view.legalActions.filter(
        (a) => a.type === "break_subroutine" && a.source === f.ids[0],
      );
      const labels = actions.map((a) =>
        boardCardActionLabel(view, a, presentations, locale),
      );
      expect(new Set(labels).size).toBe(3);
      for (const [i, a] of actions.entries()) {
        expect(a.costs.reduce((sum, cost) => sum + (cost.credits ?? 0), 0)).toBe(price);
        expect(a.costs.flatMap(cost => cost.trashInstalledCardId ? [cost.trashInstalledCardId] : [])).toEqual([f.ids[0]]);
        expect(labels[i]).toMatch(/(?:HQ|QG) ICE 1/);
        expect(labels[i]).toMatch(
          /Diese Karte trashen|Trash this card|Effacer cette carte/,
        );
        expect(labels[i]).not.toContain(title);
        expect(runAwareActionButtonLabel(view, a, presentations, locale)).toBe(
          labels[i],
        );
        if (numbered) expect(a).not.toHaveProperty("runnerRunActionQuote");
      }
      const html = renderToStaticMarkup(
        <IntlProvider locale={locale} messages={messages} timeZone="UTC">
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
                onAction={() => {}}
                actionLabelForAction={(a) =>
                  boardCardActionLabel(view, a, presentations, locale)
                }
              />
            </CardImagePreferenceContext.Provider>
          </CatalogCardPresentationsProvider>
        </IntlProvider>,
      );
      expect(html).toContain(iceTitle);
      expect(html).toMatch(
        /Diese Karte trashen|Trash this card|Effacer cette carte/,
      );
    }
  },
);
