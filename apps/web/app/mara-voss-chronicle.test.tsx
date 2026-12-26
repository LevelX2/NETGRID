import { markupText } from "../test-utils/markup";
import { buildMatchPlayerOffer, getPlayerView } from "@netgrid/engine";
import { listPublicCardViews } from "@netgrid/cards/server";
import { renderToStaticMarkup } from "react-dom/server";
import { createTranslator } from "use-intl/core";
import { IntlProvider } from "use-intl/react";
import { expect, it } from "vitest";
import {
  fixture,
  repairs,
  selection,
  apply,
} from "../../../tests/maintenance-window/mara-voss/fixture";
import { ChroniclePanel } from "../features/chronicle/ChroniclePanel";
import { CardActionsPopover } from "../features/cards/CardActionsPopover";
import {
  IceCounterRepairSelectionContext,
  iceCounterRepairSelectionController,
} from "../features/actions/IceCounterRepairSelection";
import { CatalogCardPresentationsProvider } from "../features/catalog/catalog-card-presentations";
import { CardImagePreferenceContext } from "../features/cards/card-display-settings";
import {
  boardCardActionLabel,
  runAwareActionButtonLabel,
} from "./action-board-ui";
import { formatChronicleEvent, type ChronicleTranslate } from "./chronicle";
import { publicChronicleCardDefinitionIds } from "../features/chronicle/chronicle-public-card-ids";
import de from "../messages/de.json";
import en from "../messages/en.json";
import fr from "../messages/fr.json";

const messages = { de, en, fr };
it.each(["de", "en", "fr"] as const)(
  "renders one repair entry and public single/pair outcomes in %s",
  (locale) => {
    const presentations = Object.fromEntries(
      listPublicCardViews().map((c) => [
        c.cardDefinitionId,
        { ...c, title: c.localizations?.[locale]?.title ?? c.title },
      ]),
    );
    const title = presentations[708]!.title;
    const translate = createTranslator({
      locale,
      messages: messages[locale],
      namespace: "Chronicle",
      onError: (e) => {
        throw e;
      },
    }) as unknown as ChronicleTranslate;
    const f = fixture();
    f.state.cardInstances[f.other]!.rezzed = false;
    f.state.cardInstances[f.other]!.faceup = false;
    const hiddenTitle = presentations[491]!.title;
    for (const ids of [[f.ice], [f.ice, f.other]]) {
      const after = apply(f.state, selection(f.state, f.source, ids));
      for (const id of [f.ice, f.other, f.untouched]) {
        expect(after.cardInstances[id]?.counters?.strain ?? 0).toBe(
          ids.includes(id) ? 0 : f.state.cardInstances[id]?.counters?.strain,
        );
      }
      expect(after.cardInstances[f.ice]?.counters?.power).toBe(2);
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
        expect(markupText(html)).toContain(title);
        expect(markupText(html)).toContain("3");
        expect(markupText(html)).toContain(locale === "fr" ? "QG" : "HQ");
        expect(item.title).toContain(title);
        expect(html).not.toContain(hiddenTitle);
        expect(html).not.toMatch(
          /Aktion ausgeführt|Auswahl aufgelöst|missing|iceCounter|corpIceCounter/,
        );
        expect(publicChronicleCardDefinitionIds(event)).toContain(708);
        expect(publicChronicleCardDefinitionIds(event)).not.toContain(491);
        if (ids.length === 2) {
          expect(markupText(html)).toContain("1");
          expect(markupText(html)).toMatch(/F&E|R&D/);
          expect(
            event.publicPayload.resolvedEffects?.filter(
              (e) => e.kind === "counter_change",
            ),
          ).toHaveLength(2);
        }
      }
    }
    expect(repairs(f.state, f.source)).toHaveLength(6);
    for (const numbered of [false, true]) {
      const native = getPlayerView(f.state, "corp");
      const view = numbered ? buildMatchPlayerOffer(native) : native;
      const actions = view.legalActions.filter((a) => a.source === f.source);
      const binding = (a: (typeof actions)[number]) => [
        a.actionId, a.source, a.payload?.targetCardId, a.payload?.iceCounterSecondTargetId,
      ];
      const original = actions.map(binding);
      const labels = actions.map((a) =>
        boardCardActionLabel(view, a, presentations, locale),
      );
      expect(new Set(labels).size).toBe(6);
      expect(labels.every((label) => !label.includes(title))).toBe(true);
      const pair = actions.find(
        (a) =>
          a.payload?.targetCardId === f.ice &&
          a.payload?.iceCounterSecondTargetId === f.other,
      )!;
      expect(boardCardActionLabel(view, pair, presentations, locale)).toContain(
        locale === "fr" ? "QG" : "HQ",
      );
      expect(boardCardActionLabel(view, pair, presentations, locale)).toContain(
        hiddenTitle,
      );
      actions.forEach((action, i) =>
        expect(
          runAwareActionButtonLabel(view, action, presentations, locale),
        ).toBe(labels[i]),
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
              <IceCounterRepairSelectionContext.Provider
                value={iceCounterRepairSelectionController({
                  view,
                  offerKey: f.state.matchId,
                  locale,
                  disabled: false,
                  selection: null,
                  setSelection: () => {},
                  onBegin: () => {},
                  onAction: () => true,
                })}
              >
                <CardActionsPopover
                  actions={actions}
                  anchorRef={{ current: null }}
                  disabled={false}
                  actionLabelForAction={(a) =>
                    boardCardActionLabel(view, a, presentations, locale)
                  }
                  onAction={() => {}}
                />
              </IceCounterRepairSelectionContext.Provider>
            </CardImagePreferenceContext.Provider>
          </CatalogCardPresentationsProvider>
        </IntlProvider>,
      );
      expect(html.match(/role="menuitem"/g)).toHaveLength(1);
      expect(html).not.toContain(hiddenTitle);
      expect(actions.map(binding)).toEqual(original);
    }
  },
);
