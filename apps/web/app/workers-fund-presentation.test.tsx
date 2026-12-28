import { withChroniclePresentationForTest } from "../../../tests/fixtures/chronicle-presentation";
import { accessibleCreditText } from "../test-utils/markup";
import { expect, it } from "vitest";
import { getPlayerView, buildMatchPlayerOffer } from "@netgrid/engine";
import { createTranslator } from "use-intl/core";
import { IntlProvider } from "use-intl/react";
import { renderToStaticMarkup } from "react-dom/server";
import {
  workersFundFixture,
  amounts,
  payments,
  reserve,
  withdraw,
  withdrawals,
} from "../../../packages/engine/src/test-fixtures/workers-fund-fixture";
import { boardCardActionLabel } from "./action-board-ui";
import {
  actionPresentationText,
  actionPresentationNoun,
} from "../i18n/action-presentation";
import {
  formatChronicleEvent,
  shouldSuppressChronicleEventItem,
  type ChronicleTranslate,
} from "./chronicle";
import { ChroniclePanel } from "../features/chronicle/ChroniclePanel";
import de from "../messages/de.json";
import en from "../messages/en.json";
import fr from "../messages/fr.json";
const messages = { de, en, fr };
const cards = {
  1222: {
    title: "Workers' Fund",
    localizations: { de: { title: "Belegschaftskasse", rulesText: "" } },
  },
};
it.each(["de", "en", "fr"] as const)(
  "presents every native/numbered amount and actual Chronicle in %s, both views",
  (locale) => {
    const f = workersFundFixture();
    const view = getPlayerView(f.state, "runner");
    const translate = createTranslator({
      locale,
      messages: messages[locale],
      namespace: "Chronicle",
      onError: (e) => {
        throw e;
      },
    }) as unknown as ChronicleTranslate;
    const native = withdrawals(f.state, f.source);
    const numbered = buildMatchPlayerOffer(view).legalActions.filter(
      (a) => a.type === "activated_card_ability" && a.source === f.source,
    );
    expect(f.state.cardInstances[f.source]!.counters?.bit).toBe(reserve);
    expect(withdrawals(f.before, f.source)).toHaveLength(0);
    const noClick = structuredClone(f.state);
    noClick.runner.clicks = 0;
    expect(withdrawals(noClick, f.source)).toHaveLength(0);
    for (const actions of [native, numbered]) {
      expect(actions.map((a) => Number(a.payload?.hostedCreditTakeAmount)).sort((a,b) => a-b)).toEqual(
        amounts.slice().sort((a,b) => a-b),
      );
      expect(new Set(actions.map((a) => a.actionId)).size).toBe(amounts.length);
      for (const action of actions) {
        const count = Number(action.payload?.hostedCreditTakeAmount);
        const label = boardCardActionLabel(view, action, cards, locale);
        expect(label).toContain(
          actionPresentationText(locale, "actionTakeCredits", {
            count,
            credits: actionPresentationNoun(locale, "credit", count),
          }),
        );
        expect(label).not.toContain("Workers");
      }
    }
    let emptied = f.state;
    for (const amount of payments) {
      const previous = emptied;
      const available = previous.cardInstances[f.source]!.counters?.bit!;
      emptied = withdraw(previous, f.source, amount);
      expect(emptied.runner.credits).toBe(previous.runner.credits + amount);
      expect(emptied.runner.clicks).toBe(previous.runner.clicks - 1);
      expect(emptied.cardInstances[f.source]!.counters?.bit ?? 0).toBe(available - amount);
      expect(emptied.runner.rig.resources.includes(f.source)).toBe(available > amount);
      expect(emptied.runner.heap.includes(f.source)).toBe(available === amount);
    }
    expect(emptied.runner.credits).toBe(f.state.runner.credits + reserve);
    expect(emptied.runner.heap).toContain(f.source);
    expect(withdrawals(emptied, f.source)).toHaveLength(0);
    const states = [
      f.state,
      ...amounts.map((n) => {
        const after = withdraw(f.state, f.source, n);
        expect(after.runner.credits).toBe(f.state.runner.credits + n);
        expect(after.cardInstances[f.source]!.counters?.bit).toBe(reserve - n);
        expect(after.runner.rig.resources).toContain(f.source);
        expect(after.runner.clicks).toBe(f.state.runner.clicks - 1);
        return after;
      }),
      emptied,
    ];
    for (const side of ["corp", "runner"] as const) {
      for (const s of states) {
        const event = getPlayerView(s, side).publicEvents.at(-1)!;
        expect(withChroniclePresentationForTest(event, presentation => shouldSuppressChronicleEventItem(presentation.event, undefined, presentation.item.hasProjectedOutcome))).toBe(false);
        const item = formatChronicleEvent(event, side, {
          translate,
          cardPresentationsById: cards,
        });
        expect(item.title).not.toMatch(
          /Aktion ausgeführt|Auswahl aufgelöst|choice resolved|missing/i,
        );
        const effect = event.publicPayload.resolvedEffects?.find(
          (e) => e.kind === "take_hosted_credits",
        );
        if (effect?.amount === 0)
          expect(item.title).toContain(
            { de: "keine Entnahme", en: "no withdrawal", fr: "aucun retrait" }[locale],
          );
        else if (effect) expect(item.title).toContain(String(effect.amount));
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
          expect(accessibleCreditText(html)).toMatch(/Workers|Belegschaftskasse/);
          const creditEffect = event.publicPayload.resolvedEffects?.find(
            (e) =>
              e.kind === "take_hosted_credits" ||
              e.kind === "add_hosted_credits",
          );
          if (creditEffect?.kind === "take_hosted_credits" && creditEffect.amount === 0)
            expect(html).not.toContain('data-credit-amount="0"');
          else if (creditEffect)
            expect(html).toContain(
              `data-credit-amount="${creditEffect.amount}"`,
            );
          if (s === emptied)
            expect(html).toMatch(/trash|zerstört|détrui|défauss|effacée/i);
        }
      }
    }
  },
);
