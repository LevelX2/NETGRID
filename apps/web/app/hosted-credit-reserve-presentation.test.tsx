import { withChroniclePresentationForTest } from "../../../tests/fixtures/chronicle-presentation";
import { markupText } from "../test-utils/markup";
import { getPlayerView, buildMatchPlayerOffer } from "@netgrid/engine";
import { createTranslator } from "use-intl/core";
import { IntlProvider } from "use-intl/react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it } from "vitest";
import {
  fixture,
  load,
  apply,
  startNextCorpTurn,
  withdraw,
  priorityWreck,
} from "../../../tests/chrysalid-matrix/lady-butterfield/fixture";
import { ChroniclePanel } from "../features/chronicle/ChroniclePanel";
import {
  choicePromptPresentationLabel,
  choiceOptionPresentationLabel,
  boardCardActionLabel,
} from "./action-board-ui";
import {
  formatChronicleEffectItems,
  formatChronicleEvent,
  shouldSuppressChronicleEventItem,
  type ChronicleTranslate,
} from "./chronicle";
import { actionPresentationText } from "../i18n/action-presentation";
import de from "../messages/de.json";
import en from "../messages/en.json";
import fr from "../messages/fr.json";
const messages = { de, en, fr };
const cards = {
  1016: { title: "lady@butterfield.bm" },
  317: { title: "Priority Wreck" },
};

it.each(["de", "en", "fr"] as const)(
  "renders native and numbered amounts and real Chronicle in %s for both sides",
  (locale) => {
    const translate = createTranslator({
      locale,
      messages: messages[locale],
      namespace: "Chronicle",
      onError: (e) => {
        throw e;
      },
    }) as unknown as ChronicleTranslate;
    const f = fixture(10);
    const loaded = apply(f.state, load(f.state, f.source));
    const pending = startNextCorpTurn(loaded);
    for (const shown of [
      getPlayerView(pending, "corp").pendingChoice!,
      buildMatchPlayerOffer(getPlayerView(pending, "corp")).pendingChoice!,
    ]) {
      expect(choicePromptPresentationLabel(shown, locale)).toBe(
        actionPresentationText(locale, "choicePromptHostedWithdrawal"),
      );
      expect(shown.options).toHaveLength(3);
      shown.options.forEach((option, amount) =>
        expect(choiceOptionPresentationLabel(shown, option, locale)).toBe(
          actionPresentationText(locale, "choiceHostedWithdrawal", { amount }),
        ),
      );
    }
    for (const pool of [4, 10, 20]) {
      const x = fixture(pool),
        action = load(x.state, x.source);
      const label = boardCardActionLabel(
        getPlayerView(x.state, "corp"),
        action,
        cards,
        locale,
      );
      expect(label).toContain(
        actionPresentationText(locale, "actionLoadHostedReserve", {
          amount: Math.floor(pool / 5),
        }),
      );
      expect(label).not.toContain(cards[1016].title);
    }
    for (const side of ["corp", "runner"] as const) {
      for (const state of [
        loaded,
        pending,
        ...[0, 1, 2].map((n) => withdraw(pending, n)),
      ]) {
        const event = getPlayerView(state, side).publicEvents.at(-1)!;
        expect(withChroniclePresentationForTest(event, presentation => shouldSuppressChronicleEventItem(presentation.event, undefined, presentation.item.hasProjectedOutcome))).toBe(false);
        const primary = formatChronicleEvent(event, side, {
          translate,
          cardPresentationsById: cards,
        });
        let item = primary;
        if (state === pending) {
          expect(event.type).toBe("end_turn");
          expect(event.publicPayload.hostedCreditWithdrawal?.opened).toBeDefined();
          expect(primary.title).toBe(
            translate("event.turnEnded", {
              subject: translate(side === "runner" ? "actor.you" : "actor.runner"),
            }),
          );
          const openings = withChroniclePresentationForTest(event, presentation => formatChronicleEffectItems(presentation.event, presentation.side, presentation.cards, presentation.translate, presentation.context), side, cards, translate)
            .filter((entry) => entry.turnStartSide === "corp" && entry.cardDefinitionId === 1016);
          expect(openings).toHaveLength(1);
          item = openings[0]!;
        }
        expect(item.title).toContain(cards[1016].title);
        expect(item.title).not.toMatch(
          /Aktion ausgeführt|Auswahl aufgelöst|choice resolved|missing/i,
        );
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
              cardLanguage="en"
              onFocusCard={() => {}}
            />
          </IntlProvider>,
        );
        // Credit words are rendered as symbols, so stripping tags loses them.
        expect(html).toContain(cards[1016].title);
        const shownAmount =
          event.publicPayload.hostedCreditWithdrawal?.resolved?.amount ??
          event.publicPayload.hostedCreditWithdrawal?.opened?.maximum ??
          event.publicPayload.resolvedEffects?.find(
            (effect) => effect.kind === "add_hosted_credits",
          )?.amount;
        expect(shownAmount).toBeDefined();
        const p = event.publicPayload.hostedCreditWithdrawal;
        if (p?.resolved?.amount === 0) {
          const noWithdrawal = {
            de: "keine Entnahme",
            en: "no withdrawal",
            fr: "aucun retrait",
          }[locale];
          expect(markupText(html)).toContain(noWithdrawal);
          expect(html).not.toContain('data-credit-amount="0"');
        } else {
          expect(html).toContain(`data-credit-amount="${shownAmount}"`);
        }
        if (p?.opened)
          expect(item.title).toBe(
            translate("details.hostedWithdrawalOpened", {
              source: cards[1016].title,
              maximum: 2,
              stored: 2,
            }),
          );
        if (p?.resolved)
          expect(item.title).toBe(
            translate("details.hostedWithdrawalResolved", {
              source: cards[1016].title,
              amount: p.resolved.amount,
              stored: 2 - p.resolved.amount,
              pool: 10 + p.resolved.amount,
            }),
          );
      }
      const loss = priorityWreck(fixture(2).state, 7).state;
      const event = getPlayerView(loss, side).publicEvents.at(-1)!;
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
            detailMode="full"
            cardLanguage="en"
            onFocusCard={() => {}}
          />
        </IntlProvider>,
      );
      expect(html).toContain(cards[1016].title);
      expect(html).toContain('data-credit-amount="2"');
      expect(event.publicPayload.resolvedEffects).toContainEqual(
        expect.objectContaining({ kind: "add_hosted_credits", amount: 2 }),
      );
    }
  },
);
