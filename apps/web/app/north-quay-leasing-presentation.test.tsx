import { withChroniclePresentationForTest } from "../../../tests/fixtures/chronicle-presentation";
import { accessibleCreditText } from "../test-utils/markup";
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
    expect(f.state.cardInstances[f.source]!.counters?.bit).toBe(9);
    expect(f.state.corp.credits).toBe(f.before.corp.credits - 3);
    expect(first.corp.credits).toBe(f.state.corp.credits + 3);
    expect(first.cardInstances[f.source]!.counters?.bit).toBe(6);
    expect(first.cardInstances[f.source]!.zone.zone).toBe("serverRoot");
    expect(final.corp.credits).toBe(last.state.corp.credits + 2);
    expect(final.cardInstances[last.source]!.zone.zone).toBe("archives");
    expect(final.cardInstances[last.source]!.counters?.bit ?? 0).toBe(0);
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
    expect(checkpoint.cardInstances[emptied.source]!.zone.zone).toBe("archives");
    expect(checkpoint.corp.credits).toBe(emptied.state.corp.credits + 1);
    for (const side of ["corp", "runner"] as const) {
      for (const state of [f.state, first, final, checkpoint]) {
        const event = getPlayerView(state, side).publicEvents.at(-1)!;
        expect(event.publicPayload.hostedCreditWithdrawal).toBeUndefined();
        const amount = state === first ? 3 : state === final ? 2 : undefined;
        if (amount !== undefined) {
          expect(event.publicPayload.resolvedEffects?.filter(effect =>
            effect.kind === "take_hosted_credits" && effect.sourceDefinitionId === LEASING,
          )).toMatchObject([{side: "corp", amount, remainingCounters: state === first ? 6 : 0}]);
          const income = withChroniclePresentationForTest(event, presentation => formatChronicleEffectItems(presentation.event, presentation.side, presentation.cards, presentation.translate, presentation.context), side, cards, translate, { turnSide: "corp", omitTurnActorPrefix: true }).filter(
            (item) =>
              item.cardDefinitionId === LEASING && item.category === "economy",
          );
          expect(income).toHaveLength(state === final ? 2 : 1);
          // The last payout empties the reserve before the mandatory trash.
          const [payout, trash] = income;
          expect(payout!.title).toContain(title);
          expect(payout!.title).toContain(String(amount));
          if (state === final)
            expect(trash!.title).toContain(
              translate("details.hostedWithdrawalEmpty", { source: title }),
            );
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
          const rendered = accessibleCreditText(html);
          expect(rendered).toContain(title);
          expect(rendered).not.toMatch(
            /Auswahl aufgelöst|choice resolved|choix résolu|keine Entnahme|no withdrawal|aucun retrait|missing/i,
          );
          if (state === f.state)
            expect(html).toContain('data-credit-amount="9"');
          if (amount !== undefined)
            expect(html).toContain('data-credit-amount="' + amount + '"');
          if (state === final || state === checkpoint)
            expect(
              rendered.split(translate("details.hostedWithdrawalEmpty", { source: title })),
            ).toHaveLength(2);
        }
      }
    }
  },
);
