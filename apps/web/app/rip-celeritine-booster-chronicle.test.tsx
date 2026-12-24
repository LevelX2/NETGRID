import { listPublicCardViews } from "@netgrid/cards/server";
import { buildMatchPlayerOffer, getPlayerView } from "@netgrid/engine";
import { renderToStaticMarkup } from "react-dom/server";
import { IntlProvider } from "use-intl/react";
import { expect, it } from "vitest";
import { applyChoice } from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import {
  boostRun,
  celeritineBoosterFixture,
} from "../../../tests/cards/celeritine-booster/fixture";
import { ChroniclePanel } from "../features/chronicle/ChroniclePanel";
import { actionButtonLabel } from "./action-board/action-label";
import de from "../messages/de.json";
import en from "../messages/en.json";
import fr from "../messages/fr.json";

it.each([
  [
    "de",
    de,
    "Celeritine™-Booster",
    "4 von 6 fälligen Credits zurückgezahlt",
    "2 waren nicht verfügbar",
    "1 nicht verhinderbarer Fleischschaden",
  ],
  [
    "en",
    en,
    "Celeritine™ Booster",
    "repaid 4 of 6 due",
    "2 were unavailable",
    "1 unpreventable meat damage",
  ],
  [
    "fr",
    fr,
    "Celeritine™ Booster",
    "4 remboursés sur les 6 dus",
    "2 n’étaient pas disponibles",
    "1 dégât(s) physique(s) impossible(s) à prévenir",
  ],
] as const)(
  "shows the selected run and the actual shortfall and mandatory damage in %s",
  (locale, messages, title, repayment, shortfall, damage) => {
    const f = celeritineBoosterFixture({ tags: 2, copies: 2, credits: 0 });
    const catalog = Object.fromEntries(
      listPublicCardViews().map((card) => [
        card.cardDefinitionId,
        { ...card, title: card.localizations?.[locale]?.title ?? card.title },
      ]),
    );
    const own = getPlayerView(f.state, "runner");
    for (const list of [
      own.legalActions,
      buildMatchPlayerOffer(own).legalActions,
    ]) {
      const action = list.find(
        (a) => a.source === f.boosterId && a.payload?.serverId === "rd",
      )!;
      expect(actionButtonLabel(action, catalog, locale)).toMatch(/F&E|R&D/u);
    }
    const first = boostRun(f.state, f.boosterId);
    expect(first.run?.attackedServerId).toBe("rd");
    expect(first.runner.credits).toBe(6);
    const second = applyChoice(first, "runner", "pay");
    expect(second.run?.runId).toBe(first.run?.runId);
    expect(second.runner.credits).toBe(4);
    const ended = applyChoice(second, "runner", "end");
    expect(ended.run).toBeUndefined();
    expect(ended.runner.credits).toBe(0);
    expect(ended.runner.grip).toHaveLength(first.runner.grip.length - 1);
    for (const side of ["runner", "corp"] as const) {
      const events = getPlayerView(ended, side).publicEvents.slice(-3);
      expect(events.at(-1)?.publicPayload).toMatchObject({
        runRepaymentSourceDefinitionIds: "1197",
        runRepaymentCreditsDue: 6,
        runRepaymentCreditsPaid: 4,
        runRepaymentCreditsShortfall: 2,
        runRepaymentMeatDamage: 1,
        damageCannotBePrevented: true,
      });
      const markup = renderToStaticMarkup(
        <IntlProvider locale={locale} messages={messages} timeZone="UTC">
          <ChroniclePanel
            events={events}
            side={side}
            cardDetailsById={{}}
            cardPresentationsById={catalog}
            displayMode="text-card"
            detailMode="full"
            cardLanguage={locale === "de" ? "de" : "en"}
            onFocusCard={() => {}}
          />
        </IntlProvider>,
      );
      const text = markup.replace(/<[^>]+>/gu, " ").replace(/\s+/gu, " ");
      expect(text).toContain(title);
      expect(text).toContain(repayment);
      expect(text).toContain(shortfall);
      expect(text).toContain(damage);
    }
  },
);
