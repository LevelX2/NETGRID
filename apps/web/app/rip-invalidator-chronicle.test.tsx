import { listPublicCardViews } from "@netgrid/cards/server";
import { buildMatchPlayerOffer, getPlayerView } from "@netgrid/engine";
import { renderToStaticMarkup } from "react-dom/server";
import { IntlProvider } from "use-intl/react";
import { expect, it } from "vitest";
import { publicInstallationOf } from "../../../packages/engine/src/game/state/public-installation";
import { apply } from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import {
  invalidator,
  invalidatorFixture,
  openInvalidatorAccess,
} from "../../../tests/cards/invalidator/fixture";
import { ChroniclePanel } from "../features/chronicle/ChroniclePanel";
import { spacedMarkupText } from "../test-utils/markup";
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
    "Effacer l’Agenda impossible à voler",
    "Invalidator", // The French UI displays the selected English card face.
    "Agenda impossible à voler effacé gratuitement",
  ],
] as const)(
  "shows the current offer and actual trash, not a voluntary decline, in %s",
  (locale, messages, label, title, outcome) => {
    const f = invalidatorFixture();
    const at = openInvalidatorAccess(f);
    const view = getPlayerView(at, "runner");
    expect(at.run?.accessedCardId).toBe(f.agenda);
    const agendaRef = publicInstallationOf(at, f.agenda);
    expect(view.run?.accessedCard?.instanceId).toBe(agendaRef);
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
      expect(actionButtonLabel(offer, cards, locale)).toContain(label);
      expect(offer.source).toBe(agendaRef);
      expect(
        offer.costs.reduce((sum, cost) => sum + (cost.credits ?? 0), 0),
      ).toBe(0);
      expect(
        actionButtonLabel(
          legalActions.find((a) => a.type === "decline_trash")!,
          cards,
          locale,
        ),
      ).not.toContain(label);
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
    expect(trashed.corp.archives).toContain(f.agenda);
    expect(trashed.runner.scoreArea).not.toContain(f.agenda);
    expect(
      declined.corp.servers.find((s) => s.id === f.serverId)?.root,
    ).toContain(f.agenda);
    for (const side of ["runner", "corp"] as const) {
      const markup = (state: typeof at) => {
        const events = getPlayerView(state, side).publicEvents.filter(
          (e) => e.stateVersionAfter > at.stateVersion,
        );
        return spacedMarkupText(
          renderToStaticMarkup(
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
          ),
        );
      };
      expect(markup(trashed)).toContain(title);
      expect(markup(trashed)).toContain(outcome);
      expect(markup(declined)).not.toContain(outcome);
    }
  },
);
