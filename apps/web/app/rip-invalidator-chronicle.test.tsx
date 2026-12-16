import { listPublicCardViews } from "@netgrid/cards/server";
import { buildMatchPlayerOffer, getPlayerView } from "@netgrid/engine";
import { renderToStaticMarkup } from "react-dom/server";
import { IntlProvider } from "use-intl/react";
import { expect, it } from "vitest";
import { apply } from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import {
  invalidator,
  invalidatorFixture,
  openInvalidatorAccess,
} from "../../../tests/cards/invalidator/fixture";
import { ChroniclePanel } from "../features/chronicle/ChroniclePanel";
import { actionButtonLabel } from "./action-board/action-label";
import en from "../messages/en.json";
import de from "../messages/de.json";
import fr from "../messages/fr.json";

it.each([
  [
    "de",
    de,
    "Nicht stehlbare Agenda trashen",
    "Entwerter",
    "Nicht stehlbare Agenda kostenlos getrasht",
  ],
  [
    "en",
    en,
    "Trash the unscorable agenda",
    "Invalidator",
    "Trashed the unscorable agenda for free",
  ],
  [
    "fr",
    fr,
    "Détruire le projet qui ne peut pas être marqué",
    "Invalidator", // The French UI displays the selected English card face.
    "Projet qui ne pouvait pas être marqué détruit gratuitement",
  ],
] as const)(
  "shows the current offer and actual trash, not a voluntary decline, in %s",
  (locale, messages, label, title, outcome) => {
    const f = invalidatorFixture();
    const at = openInvalidatorAccess(f);
    const view = getPlayerView(at, "runner");
    const cards = Object.fromEntries(
      listPublicCardViews().map((c) => [
        c.cardDefinitionId,
        { ...c, title: c.localizations?.[locale]?.title ?? c.title },
      ]),
    );
    for (const legalActions of [
      view.legalActions,
      buildMatchPlayerOffer(view).legalActions,
    ]) {
      const offer = legalActions.find(
        (a) => a.payload?.agendaTrashProgramDefinitionId === invalidator,
      )!;
      expect(actionButtonLabel(offer, cards, locale)).toBe(label);
      expect(
        actionButtonLabel(
          legalActions.find((a) => a.type === "decline_trash")!,
          cards,
          locale,
        ),
      ).not.toBe(label);
    }
    expect(
      getPlayerView(at, "corp").legalActions.some(
        (a) => a.payload?.agendaTrashProgramDefinitionId === invalidator,
      ),
    ).toBe(false);
    const trashed = apply(
      at,
      "runner",
      (a) => a.payload?.agendaTrashProgramDefinitionId === invalidator,
    );
    const declined = apply(at, "runner", (a) => a.type === "decline_trash");
    for (const side of ["runner", "corp"] as const) {
      const markup = (state: typeof at) => {
        const events = getPlayerView(state, side).publicEvents.filter(
          (e) => e.stateVersionAfter > at.stateVersion,
        );
        return renderToStaticMarkup(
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
        )
          .replace(/<[^>]+>/gu, " ")
          .replace(/\s+/gu, " ");
      };
      expect(markup(trashed)).toContain(title);
      expect(markup(trashed)).toContain(outcome);
      expect(markup(declined)).not.toContain(outcome);
    }
  },
);
