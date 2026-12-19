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
  LEASING,
} from "../../../packages/engine/src/test-fixtures/north-quay-leasing-fixture";
import { ChroniclePanel } from "../features/chronicle/ChroniclePanel";
import {
  formatChronicleEffectItems,
  type ChronicleTranslate,
} from "./chronicle";
import { accessibleCreditMarkup } from "../test-utils/credit-markup";
import de from "../messages/de.json";
import en from "../messages/en.json";
import fr from "../messages/fr.json";
const messages = { de, en, fr };

it.each(["de", "en", "fr"] as const)(
  "renders the rez load, automatic start income and mandatory empty trash in %s",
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
    const f = fixture();
    const first = nextCorpTurn(f.state);
    const last = fixture();
    last.state.cardInstances[last.source]!.counters = { bit: 2 };
    const final = nextCorpTurn(last.state);
    for (const state of [first, final]) {
      const view = getPlayerView(state, "corp");
      expect(view.pendingChoice).toBeUndefined();
      expect(buildMatchPlayerOffer(view).pendingChoice).toBeUndefined();
    }
    const emptied = fixture();
    emptied.state.cardInstances[emptied.source]!.counters = { bit: 0 };
    const checkpoint = apply(
      emptied.state,
      offer(emptied.state, "corp", (a) => a.type === "gain_credit"),
    );
    for (const side of ["corp", "runner"] as const) {
      for (const state of [f.state, first, final, checkpoint]) {
        const event = getPlayerView(state, side).publicEvents.at(-1)!;
        expect(event.publicPayload.hostedCreditWithdrawal).toBeUndefined();
        const amount = state === first ? 3 : state === final ? 2 : undefined;
        if (amount !== undefined) {
          const income = formatChronicleEffectItems(
            event,
            side,
            cards,
            translate,
            { turnSide: "corp", omitTurnActorPrefix: true },
          ).filter(
            (item) =>
              item.cardDefinitionId === LEASING && item.category === "economy",
          );
          expect(income).toHaveLength(1);
          expect(income[0]!.title).toContain(title);
          expect(income[0]!.title).toContain(String(amount));
        }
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
          const rendered = accessibleCreditMarkup(html).replace(/<[^>]*>/g, "");
          expect(rendered).toContain(title);
          expect(rendered).not.toMatch(
            /Auswahl aufgelöst|choice resolved|choix résolu|keine Entnahme|no withdrawal|aucun retrait|missing/i,
          );
          if (state === f.state)
            expect(html).toContain('data-credit-amount="9"');
          if (amount !== undefined)
            expect(html).toContain('data-credit-amount="' + amount + '"');
          if (state === final || state === checkpoint)
            expect(rendered).toContain(
              translate("details.hostedWithdrawalEmpty", { source: title }),
            );
        }
      }
    }
  },
);
