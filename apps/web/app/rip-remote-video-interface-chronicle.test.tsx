import { listPublicCardViews } from "@netgrid/cards/server";
import { buildMatchPlayerOffer, getPlayerView } from "@netgrid/engine";
import { renderToStaticMarkup } from "react-dom/server";
import { IntlProvider } from "use-intl/react";
import { expect, it } from "vitest";
import { apply } from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import {
  remoteVideo,
  remoteVideoAccess,
  remoteVideoFixture,
} from "../../../tests/cards/remote-video-interface/fixture";
import { ChroniclePanel } from "../features/chronicle/ChroniclePanel";
import { actionButtonLabel } from "./action-board/action-label";
import de from "../messages/de.json";
import en from "../messages/en.json";
import fr from "../messages/fr.json";

it.each([
  [
    "de",
    de,
    "Video-Fernschnittstelle",
    "Agenda freiwillig nicht stehlen",
    "Erhalte 5 Credits",
    "verzichtet freiwillig",
  ],
  [
    "en",
    en,
    "Remote Video Interface",
    "Voluntarily leave the agenda unscored",
    "Gain 5 credits",
    "voluntarily leaves the agenda unscored",
  ],
  [
    "fr",
    fr,
    "Remote Video Interface",
    "Renoncer volontairement à marquer le projet",
    "Gagner 5 crédits",
    "renonce volontairement",
  ],
] as const)(
  "shows the source, optional access decision and paid action from both sides in %s",
  (locale, messages, title, decline, income, outcome) => {
    const f = remoteVideoFixture({ installed: true });
    const accessed = remoteVideoAccess(f.state);
    const view = getPlayerView(accessed, "runner");
    const catalog = Object.fromEntries(
      listPublicCardViews().map((card) => [
        card.cardDefinitionId,
        { ...card, title: card.localizations?.[locale]?.title ?? card.title },
      ]),
    );
    for (const list of [
      view.legalActions,
      buildMatchPlayerOffer(view).legalActions,
    ]) {
      const option = list.find(
        (a) =>
          a.payload?.agendaVoluntaryDeclineSourceDefinitionId === remoteVideo,
      )!;
      expect(actionButtonLabel(option, catalog, locale)).toContain(decline);
    }
    const declined = apply(
      accessed,
      "runner",
      (a) => a.type === "decline_trash",
    );
    const current = getPlayerView(declined, "runner");
    for (const list of [
      current.legalActions,
      buildMatchPlayerOffer(current).legalActions,
    ]) {
      const option = list.find(
        (a) => a.type === "activated_card_ability" && a.source === f.sources[0],
      )!;
      expect(actionButtonLabel(option, catalog, locale)).toContain(income);
    }
    const paid = apply(
      declined,
      "runner",
      (a) => a.type === "activated_card_ability" && a.source === f.sources[0],
    );
    for (const side of ["runner", "corp"] as const) {
      const events = getPlayerView(paid, side).publicEvents.slice(-2);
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
      expect(text).toContain(outcome);
      expect(text).toMatch(/\b5\b/u);
      expect(markup).not.toContain(f.agenda);
    }
  },
);
