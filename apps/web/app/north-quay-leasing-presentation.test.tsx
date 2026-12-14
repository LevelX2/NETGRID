import { getPlayerView, buildMatchPlayerOffer } from "@netgrid/engine";
import { createTranslator } from "use-intl/core";
import { IntlProvider } from "use-intl/react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it } from "vitest";
import {
  fixture,
  offer,
  apply,
  nextCorpTurn,
  withdraw,
  LEASING,
} from "../../../packages/engine/src/test-fixtures/north-quay-leasing-fixture";
import { ChroniclePanel } from "../features/chronicle/ChroniclePanel";
import {
  choicePromptPresentationLabel,
  choiceOptionPresentationLabel,
} from "./action-board-ui";
import {
  formatChronicleEvent,
  shouldSuppressChronicleEventItem,
  type ChronicleTranslate,
} from "./chronicle";
import { actionPresentationText } from "../i18n/action-presentation";
import de from "../messages/de.json";
import en from "../messages/en.json";
import fr from "../messages/fr.json";
const messages = { de, en, fr };

it.each(["de", "en", "fr"] as const)(
  "renders real reserve loading, every amount and mandatory empty trash in %s",
  (locale) => {
    const title = locale === "de" ? "Nordkai Leasing" : "North Quay Leasing";
    const cards = { [LEASING]: { title } };
    const translate = createTranslator({
      locale,
      messages: messages[locale],
      namespace: "Chronicle",
      onError: (e) => {
        throw e;
      },
    }) as unknown as ChronicleTranslate;
    const f = fixture(),
      pending = nextCorpTurn(f.state);
    for (const shown of [
      getPlayerView(pending, "corp").pendingChoice!,
      buildMatchPlayerOffer(getPlayerView(pending, "corp")).pendingChoice!,
    ]) {
      expect(choicePromptPresentationLabel(shown, locale)).toBe(
        actionPresentationText(locale, "choicePromptHostedWithdrawal"),
      );
      expect(shown.options).toHaveLength(4);
      shown.options.forEach((option, amount) =>
        expect(choiceOptionPresentationLabel(shown, option, locale)).toBe(
          actionPresentationText(locale, "choiceHostedWithdrawal", { amount }),
        ),
      );
    }
    const last = fixture();
    last.state.cardInstances[last.source]!.counters = { bit: 2 };
    const final = withdraw(nextCorpTurn(last.state), 2);
    const emptied = fixture();
    emptied.state.cardInstances[emptied.source]!.counters = { bit: 0 };
    const checkpoint = apply(
      emptied.state,
      offer(emptied.state, "corp", (a) => a.type === "gain_credit"),
    );
    for (const side of ["corp", "runner"] as const) {
      for (const state of [
        f.state,
        pending,
        ...[0, 1, 2, 3].map((n) => withdraw(pending, n)),
        final,
        checkpoint,
      ]) {
        const event = getPlayerView(state, side).publicEvents.at(-1)!;
        expect(shouldSuppressChronicleEventItem(event)).toBe(false);
        const item = formatChronicleEvent(event, side, {
          translate,
          cardPresentationsById: cards,
        });
        expect(item.title).toContain(title);
        expect(item.title).not.toMatch(
          /Aktion ausgeführt|Auswahl aufgelöst|choice resolved|missing/i,
        );
        const p = event.publicPayload.hostedCreditWithdrawal;
        if (p?.opened)
          expect(item.title).toContain(
            translate("details.hostedWithdrawalOpened", {
              source: title,
              maximum: 3,
              stored: 9,
            }),
          );
        if (p?.resolved)
          expect(item.title).toContain(
            translate("details.hostedWithdrawalResolved", {
              source: title,
              amount: p.resolved.amount,
              stored: p.resolved.storedCredits,
              pool: p.resolved.poolCredits,
            }),
          );
        if (state === final || state === checkpoint)
          expect(item.title).toContain(
            translate("details.hostedWithdrawalEmpty", { source: title }),
          );
        for (const detailMode of ["simple", "full"] as const) {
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
                detailMode={detailMode}
                cardLanguage="en"
                onFocusCard={() => {}}
              />
            </IntlProvider>,
          );
          const rendered = html.replace(/<[^>]*>/g, "");
          expect(rendered).toContain(title);
          const amount =
            p?.resolved?.amount ??
            p?.opened?.maximum ??
            (state === checkpoint ? 1 : 9);
          if (amount === 0) {
            expect(rendered).toMatch(
              /keine Entnahme|no withdrawal|aucun retrait/,
            );
            expect(html).not.toContain('data-credit-amount="0"');
          } else expect(html).toContain(`data-credit-amount="${amount}"`);
          if (p?.resolved)
            expect(html.match(/class="chronicleEntry /g)).toHaveLength(1);
          if (state === final || state === checkpoint)
            expect(rendered).toContain(
              translate("details.hostedWithdrawalEmpty", { source: title }),
            );
        }
      }
    }
  },
);
