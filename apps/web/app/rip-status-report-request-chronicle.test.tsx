import { listPublicCardViews } from "@netgrid/cards/server";
import { buildMatchPlayerOffer, getPlayerView } from "@netgrid/engine";
import { renderToStaticMarkup } from "react-dom/server";
import { IntlProvider } from "use-intl/react";
import { expect, it } from "vitest";
import {
  playStatusReport,
  statusReportFixture,
} from "../../../tests/cards/status-report-request/fixture";
import { ChroniclePanel } from "../features/chronicle/ChroniclePanel";
import { actionButtonLabel } from "./action-board/action-label";
import { serverStatusChips } from "./action-board/server-status";
import de from "../messages/de.json";
import en from "../messages/en.json";
import fr from "../messages/fr.json";

it.each([
  [
    "de",
    de,
    "Statusbericht anfordern",
    "Kein Zugriff",
    "Stärke",
    "bis zum Zugende",
  ],
  [
    "en",
    en,
    "Status Report Request",
    "No access",
    "strength",
    "until end of turn",
  ],
  [
    "fr",
    fr,
    "Status Report Request",
    "Aucun accès",
    "force",
    "jusqu’à la fin du tour",
  ],
] as const)(
  "shows the no-access replacement and shelf-life of the public R&D status in %s",
  (locale, messages, title, noAccess, strength, duration) => {
    const f = statusReportFixture();
    const view = getPlayerView(f.state, "runner");
    const cards = Object.fromEntries(
      listPublicCardViews().map((card) => [
        card.cardDefinitionId,
        { ...card, title: card.localizations?.[locale]?.title ?? card.title },
      ]),
    );
    for (const offers of [
      view.legalActions,
      buildMatchPlayerOffer(view).legalActions,
    ]) {
      const prep = offers.find((a) => a.source === f.events[0])!;
      expect(actionButtonLabel(prep, cards, locale)).toMatch(/HQ|QG/u);
    }
    const state = playStatusReport(f.state, f.events[0]!);
    for (const side of ["runner", "corp"] as const) {
      const own = getPlayerView(state, side);
      const rd = own.servers.find((server) => server.id === "rd")!;
      const chips = serverStatusChips(rd.statuses, locale);
      expect(chips).toHaveLength(1);
      expect(chips[0]?.label).toContain("−2");
      expect(chips[0]?.label.toLowerCase()).toContain(strength.toLowerCase());
      expect(chips[0]?.tooltip).toContain(duration);
      const events = own.publicEvents.filter(
        (e) => e.publicPayload.fortIceStrengthTurnAmount === 2,
      );
      expect(events).toHaveLength(1);
      const markup = renderToStaticMarkup(
        <IntlProvider locale={locale} messages={messages} timeZone="UTC">
          <ChroniclePanel
            events={events}
            side={side}
            cardDetailsById={{}}
            cardPresentationsById={cards}
            displayMode="text-card"
            detailMode="full"
            cardLanguage={locale === "de" ? "de" : "en"}
            onFocusCard={() => {}}
          />
        </IntlProvider>,
      );
      const text = markup.replace(/<[^>]+>/gu, " ").replace(/\s+/gu, " ");
      expect(text).toContain(title);
      expect(text).toContain(noAccess);
      expect(text).toContain(duration);
      expect(markup).not.toContain(f.concealed);
    }
  },
);
