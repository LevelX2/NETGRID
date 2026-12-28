import { withChroniclePresentationForTest } from "../../../tests/fixtures/chronicle-presentation";
import { expectDirectDecision } from "../test-utils/chronicle-direct";
import { expect, it } from "vitest";
import {
  applyMatchActionOffer,
  buildMatchPlayerOffer,
  getPlayerView,
  hashState,
} from "@netgrid/engine";
import { listPublicCardViews } from "@netgrid/cards/server";
import { createTranslator } from "use-intl/core";
import { IntlProvider } from "use-intl/react";
import { renderToStaticMarkup } from "react-dom/server";
import { markupText, markupAttributes } from "../test-utils/markup";
import { ChroniclePanel } from "../features/chronicle/ChroniclePanel";
import { CardActionsPopover } from "../features/cards/CardActionsPopover";
import { CatalogCardPresentationsProvider } from "../features/catalog/catalog-card-presentations";
import { CardImagePreferenceContext } from "../features/cards/card-display-settings";
import {
  boardCardActionLabel,
  actionButtonLabel,
  choiceOptionPresentationLabel,
  choicePromptPresentationLabel,
} from "./action-board-ui";
import {
  formatChronicleEvent,
  shouldSuppressChronicleEventItem,
  type ChronicleTranslate,
} from "./chronicle";
import {
  fixture,
  operation,
  apply,
  choose,
} from "../../../tests/maintenance-window/replacement-by-parts-list/fixture";
import de from "../messages/de.json";
import en from "../messages/en.json";
import fr from "../messages/fr.json";
const messages = { de, en, fr };

it.each(["de", "en", "fr"] as const)(
  "presents native and numbered exchange, decline and mandatory rez in %s, from both sides",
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
    for (const [old, replacement, credits] of [
      [624, 672, 0],
      [652, 130, 4],
    ] as const) {
      const f = fixture(old, [replacement]);
      const native = getPlayerView(f.state, "corp"),
        numbered = buildMatchPlayerOffer(native);
      const action = operation(f.state, f.source, f.predecessor);
      for (const view of [native, numbered]) {
        const offer = view.legalActions.find(
          (a) =>
            a.type === "play_operation" &&
            a.source === f.source &&
            a.payload?.targetCardId === f.predecessor,
        )!;
        const label = boardCardActionLabel(view, offer, cards, locale);
        expect(label).toContain(cards[old]!.title);
        expect(label).not.toContain(cards[1230]!.title);
        expect(actionButtonLabel(offer, cards, locale)).toBe(label);
        expect(label).toMatch(/austauschen|Exchange|Remplacer/);
        const menu = renderToStaticMarkup(
          <IntlProvider
            locale={locale}
            messages={messages[locale]}
            timeZone="UTC"
          >
            <CatalogCardPresentationsProvider value={cards}>
              <CardImagePreferenceContext.Provider
                value={{
                  cardLanguage: locale,
                  cardImageSourcePreference: "netgrid",
                  showSetBadges: false,
                }}
              >
                <CardActionsPopover
                  actions={[offer]}
                  anchorRef={{ current: null }}
                  disabled={false}
                  actionLabelForAction={(a) =>
                    boardCardActionLabel(view, a, cards, locale)
                  }
                  onAction={() => {}}
                />
              </CardImagePreferenceContext.Provider>
            </CatalogCardPresentationsProvider>
          </IntlProvider>,
        );
        expect(markupText(menu)).toContain(cards[old]!.title);
        expect(menu).not.toContain(cards[1230]!.title);
      }
      const selected = numbered.legalActions.find(
        (a) => a.type === "play_operation" && a.source === f.source,
      )!;
      const numberedStart = applyMatchActionOffer(f.state, {
        matchId: f.state.matchId,
        side: "corp",
        actionId: selected.actionId,
        clientKnownStateVersion: f.state.stateVersion,
        clientKnownMatchVersion: 1,
        idempotencyKey: "exchange-start",
      });
      if (!numberedStart.ok) throw Error(JSON.stringify(numberedStart));
      const opened = apply(f.state, action);
      expect(hashState(numberedStart.state)).toBe(hashState(opened));
      for (const view of [
        getPlayerView(opened, "corp"),
        buildMatchPlayerOffer(getPlayerView(opened, "corp")),
      ]) {
        const c = view.pendingChoice!,
          o = c.options.find((o) => o.card?.instanceId === f.targets[0])!;
        expect(choicePromptPresentationLabel(c, locale)).not.toMatch(
          /missing|undefined/,
        );
        const label = choiceOptionPresentationLabel(c, o, locale, cards, view);
        expect(label).toContain(cards[replacement]!.title);
        expect(label).toContain(String(credits));
        expect(label).not.toMatch(/position|Position/);
      }
      const completed = choose(opened, f.targets[0]),
        declined = choose(opened);
      expect(opened.activeSide).toBe("corp");
      expect(completed.corp.servers.find((s) => s.id === f.server)?.root).toContain(f.targets[0]);
      expect(completed.corp.archives).toContain(f.predecessor);
      expect(completed.corp.servers.find((s) => s.id === f.server)?.root).not.toContain(f.predecessor);
      expect(completed.cardInstances[f.targets[0]!]!.rezzed).toBe(credits > 0);
      expect(completed.corp.credits).toBe(opened.corp.credits - credits);
      expect(declined.corp.servers.find((s) => s.id === f.server)?.root).toContain(f.predecessor);
      expect(declined.corp.credits).toBe(opened.corp.credits);
      expect(completed.pendingChoice).toBeUndefined();
      const choiceOffer = buildMatchPlayerOffer(getPlayerView(opened, "corp"));
      const resolve = choiceOffer.legalActions.find(
        (a) => a.type === "resolve_choice",
      )!;
      const option = choiceOffer.pendingChoice!.options.find(
        (o) => o.card?.instanceId === f.targets[0],
      )!;
      const numberedComplete = applyMatchActionOffer(opened, {
        matchId: opened.matchId,
        side: "corp",
        actionId: resolve.actionId,
        clientKnownStateVersion: opened.stateVersion,
        clientKnownMatchVersion: 2,
        idempotencyKey: "exchange-choice",
        selectedChoices: {
          choiceId: choiceOffer.pendingChoice!.choiceId,
          selectedOptionIds: [option.id],
        },
      });
      if (!numberedComplete.ok) throw Error(JSON.stringify(numberedComplete));
      expect(hashState(numberedComplete.state)).toBe(hashState(completed));
      for (const state of [opened, declined, completed])
        for (const side of ["corp", "runner"] as const) {
          const event = getPlayerView(state, side).publicEvents.at(-1)!;
          expect(withChroniclePresentationForTest(event, presentation => shouldSuppressChronicleEventItem(presentation.event, undefined, presentation.item.hasProjectedOutcome))).toBe(false);
          if (locale === "de") expectDirectDecision(event, side, cards);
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
                events={getPlayerView(state, side).publicEvents.slice(
                  f.state.eventLog.length,
                )}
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
          expect(item.title).toContain(cards[1230]!.title);
          expect(item.title).toContain(cards[old]!.title);
          expect(html).toContain(cards[1230]!.title);
          expect(markupAttributes(html, "div", "data-read-key")).toHaveLength(1);
          expect(item.title).not.toMatch(
            /Aktion ausgeführt|Auswahl aufgelöst|missing|undefined/,
          );
          if (state === completed) {
            expect(item.title).toContain(cards[replacement]!.title);
            expect(event.publicPayload.upgradeExchangeServerId).toBe(f.server);
            expect(event.publicPayload.upgradeExchangeCreditsPaid).toBe(credits);
            expect(event.publicPayload.upgradeExchangeReplacementDefinitionId).toBe(replacement);
            if (credits) expect(item.title).toContain(String(credits));
            else expect(html).not.toContain('data-credit-amount="0"');
            expect(item.title).toMatch(/gemischt|shuffled|mélangé/);
            if (credits) expect(item.title).toMatch(/rezzt|rezzes|active/);
          } else {
            expect(item.title).not.toContain(cards[replacement]!.title);
            expect(JSON.stringify(event)).not.toContain(f.targets[0]!);
          }
          for (const id of state.corp.rd)
            expect(JSON.stringify(event)).not.toContain('"' + id + '"');
        }
    }
  },
);
