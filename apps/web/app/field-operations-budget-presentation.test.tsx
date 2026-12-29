import { buildMatchPlayerOffer, getPlayerView } from "@netgrid/engine";
import { listPublicCardViews } from "@netgrid/cards/server";
import { renderToStaticMarkup } from "react-dom/server";
import { createTranslator } from "use-intl/core";
import { IntlProvider } from "use-intl/react";
import { expect, it } from "vitest";
import { markupElementTexts } from "../test-utils/markup";
import {
  fixture,
  play,
  prevent,
} from "../../../tests/maintenance-window/field-operations-budget/fixture";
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

const messages = { de, en, fr };
it.each(["de", "en", "fr"] as const)(
  "renders exclusive modes and actual effects in %s for both sides",
  (locale) => {
    const presentations = Object.fromEntries(
      listPublicCardViews().map((c) => [
        c.cardDefinitionId,
        { ...c, title: c.localizations?.[locale]?.title ?? c.title },
      ]),
    );
    const title = presentations[727]!.title;
    const before = fixture({ tags: 1 });
    const native = getPlayerView(before, "corp");
    for (const numbered of [false, true]) {
      const view = numbered ? buildMatchPlayerOffer(native) : native;
      const actions = view.legalActions.filter(
        (a) => a.type === "play_operation",
      );
      const labels = actions.map((a) =>
        boardCardActionLabel(view, a, presentations, locale),
      );
      expect(new Set(labels).size).toBe(2);
      const byEffect = new Map(actions.map((action, index) => [
        action.payload?.cardImplementationEffectKind, labels[index],
      ]));
      expect(byEffect.get("gain_credits")).toMatch(/5.*(?:Credits|credits|crédits)/);
      expect(byEffect.get("damage")).toMatch(
        /3.*(?:Körperschaden|meat damage|dégâts physiques)/,
      );
      for (const [index, action] of actions.entries()) {
        expect(labels[index]).not.toContain(title);
        expect(
          runAwareActionButtonLabel(view, action, presentations, locale),
        ).toBe(labels[index]);
      }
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
                onAction={() => {}}
                actionLabelForAction={(a) =>
                  boardCardActionLabel(view, a, presentations, locale)
                }
              />
            </CardImagePreferenceContext.Provider>
          </CatalogCardPresentationsProvider>
        </IntlProvider>,
      );
      const menuLabels = markupElementTexts(html, "button", { name: "role", value: "menuitem" }, true);
      expect(menuLabels).toHaveLength(2);
      for (const label of labels) expect(menuLabels.some(text => text.includes(label)), JSON.stringify({menuLabels,label})).toBe(true);
    }
    const protectedBefore = fixture({ tags: 1, prevention: true });
    const pending = play(protectedBefore, "damage");
    const translate = createTranslator({
      locale,
      messages: messages[locale],
      namespace: "Chronicle",
      onError: (e) => {
        throw e;
      },
    }) as unknown as ChronicleTranslate;
    for (const [kind, start, state] of [
      ["income", before, play(before, "gain_credits")],
      ["damage", before, play(before, "damage")],
      ["pending", protectedBefore, pending],
      ["partial", protectedBefore, prevent(pending, 1)],
      ["prevented", protectedBefore, prevent(pending, 3)],
    ] as const) {
      for (const side of ["corp", "runner"] as const) {
        const events = getPlayerView(state, side).publicEvents.slice(
          start.eventLog.length,
        );
        const items = events.map((e) =>
          formatChronicleEvent(e, side, {
            translate,
            cardPresentationsById: presentations,
          }),
        );
        const html = renderToStaticMarkup(
          <IntlProvider
            locale={locale}
            messages={messages[locale]}
            timeZone="UTC"
          >
            <ChroniclePanel
              events={events}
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
        expect(html).not.toMatch(
          /Aktion ausgeführt|Auswahl aufgelöst|missing|undefined/,
        );
        if (kind === "income")
          expect(items[0]!.title).toMatch(/5.*(?:Credits|credits|crédits)/);
        if (kind === "damage")
          expect(html).toContain(`3 ${translate("damageType.meat")}`);
        if (kind === "partial")
          expect(html).toContain(`2 ${translate("damageType.meat")}`);
        if (kind === "pending")
          expect(html).toContain(`3 ${translate("damageType.meat")}`);
        if (kind === "prevented")
          expect(html).toMatch(/verhindert|prevented|évités/);
        for (const id of state.runner.grip)
          expect(JSON.stringify(events)).not.toContain('"' + id + '"');
      }
    }
  },
);
