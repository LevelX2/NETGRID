import { expect, it } from "vitest";
import { getPlayerView, buildMatchPlayerOffer } from "@netgrid/engine";
import { listPublicCardViews } from "@netgrid/cards/server";
import { createTranslator } from "use-intl/core";
import { IntlProvider } from "use-intl/react";
import { renderToStaticMarkup } from "react-dom/server";
import { ChroniclePanel } from "../features/chronicle/ChroniclePanel";
import { CardActionsPopover } from "../features/cards/CardActionsPopover";
import { CatalogCardPresentationsProvider } from "../features/catalog/catalog-card-presentations";
import { CardImagePreferenceContext } from "../features/cards/card-display-settings";
import {
  boardCardActionLabel,
  counterDisplayBadgeView,
  runAwareActionButtonLabel,
} from "./action-board-ui";
import { formatChronicleEvent, type ChronicleTranslate } from "./chronicle";
import {
  apply,
  fixture,
  install,
  repair,
  start,
} from "../../../tests/maintenance-window/for-the-next-breakdown/fixture";
import de from "../messages/de.json";
import en from "../messages/en.json";
import fr from "../messages/fr.json";

const messages = { de, en, fr };
it.each(["de", "en", "fr"] as const)(
  "renders real loading, payment, completion and empty-source trash for both sides in %s",
  (locale) => {
    const cards = Object.fromEntries(
      listPublicCardViews().map((c) => [
        c.cardDefinitionId,
        { ...c, title: c.localizations?.[locale]?.title ?? c.title },
      ]),
    );
    const translate = createTranslator({
      locale,
      messages: messages[locale],
      namespace: "Chronicle",
      onError: (e) => {
        throw e;
      },
    }) as unknown as ChronicleTranslate;
    const installed = install(start(), 715).state;
    const f = fixture();
    f.state.runner.credits = 1;
    const paid = apply(f.state, repair(f.state, f.target, [2]));
    const empty = apply(paid, repair(paid, f.second, [1]));
    for (const [kind, state] of [
      ["install", installed],
      ["paid", paid],
      ["empty", empty],
    ] as const) {
      for (const side of ["runner", "corp"] as const) {
        const view = getPlayerView(state, side);
        const event = view.publicEvents.at(-1)!;
        const item = formatChronicleEvent(event, side, {
          translate,
          cardPresentationsById: cards,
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
              cardPresentationsById={cards}
              displayMode="text-card"
              detailMode="simple"
              cardLanguage={locale}
              onFocusCard={() => {}}
            />
          </IntlProvider>,
        );
        expect(html).toContain(cards[715]!.title);
        expect(html).not.toMatch(
          /Aktion ausgeführt|Auswahl aufgelöst|missing|undefined/,
        );
        if (kind === "install") {
          expect(html).toContain("3");
          const visibleSource = (
            side === "runner" ? view.own.rig! : view.opponent.rig!
          ).find((c) => c.definitionId === 715)!;
          const display = visibleSource.counterDisplays!.find((d) =>
            d.creditPool?.uses?.includes("normal_maintenance"),
          )!;
          const badge = counterDisplayBadgeView(
            display,
            "maintenance-credits",
            locale,
          );
          expect(badge.label).toContain("3");
          expect(badge.tooltip).toMatch(
            /normale Wartungsaktionen|normal maintenance actions|actions normales de maintenance/,
          );
          expect(badge.tooltip).toMatch(/getrasht|Trash|Effacez/);
        } else {
          expect(item.title).toContain(
            cards[kind === "paid" ? 701 : 689]!.title,
          );
          expect(item.description).toMatch(/Credits|credits|crédits/);
          expect(item.title).toContain(item.description);
          expect(html).toContain(kind === "paid" ? "2" : "1");
          if (kind === "empty") {
            expect(item.description).toMatch(/getrasht|trashed|effacé/);
            expect(html).toMatch(/getrasht|trashed|effacé/);
          }
        }
        const hidden =
          side === "runner"
            ? [...state.corp.hq, ...state.corp.rd]
            : state.runner.grip;
        for (const id of hidden)
          expect(JSON.stringify(event)).not.toContain('"' + id + '"');
      }
    }
  },
);

it.each(["de", "en", "fr"] as const)(
  "keeps all voluntary source splits distinguishable in native and numbered card menus in %s",
  (locale) => {
    const cards = Object.fromEntries(
      listPublicCardViews().map((c) => [
        c.cardDefinitionId,
        { ...c, title: c.localizations?.[locale]?.title ?? c.title },
      ]),
    );
    const f = fixture(2);
    for (const numbered of [false, true]) {
      const native = getPlayerView(f.state, "runner");
      const view = numbered ? buildMatchPlayerOffer(native) : native;
      const actions = view.legalActions.filter(
        (a) => a.type === "repair_card" && a.source === f.target,
      );
      const original = structuredClone(actions);
      const labels = actions.map((a) =>
        boardCardActionLabel(view, a, cards, locale),
      );
      expect(new Set(labels).size).toBe(actions.length);
      expect(labels.every((label) => !label.includes(cards[701]!.title))).toBe(
        true,
      );
      expect(labels.join(" ")).toContain("#1");
      expect(labels.join(" ")).toContain("#2");
      expect(labels.join(" ")).toContain(cards[715]!.title);
      actions.forEach((a, i) =>
        expect(
          runAwareActionButtonLabel(view, a, cards, locale).split("(")[1],
        ).toBe(labels[i]!.split("(")[1]),
      );
      const html = renderToStaticMarkup(
        <IntlProvider
          locale={locale}
          messages={messages[locale]}
          timeZone="UTC"
        >
          <CatalogCardPresentationsProvider value={cards}>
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
                  boardCardActionLabel(view, a, cards, locale)
                }
              />
            </CardImagePreferenceContext.Provider>
          </CatalogCardPresentationsProvider>
        </IntlProvider>,
      );
      expect(html.match(/role="menuitem"/g)).toHaveLength(actions.length);
      expect(actions).toEqual(original);
    }
  },
);
