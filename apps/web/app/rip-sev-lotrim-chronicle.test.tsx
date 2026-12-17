import { listPublicCardViews } from "@netgrid/cards/server";
import { getLegalActions, getPlayerView } from "@netgrid/engine";
import { renderToStaticMarkup } from "react-dom/server";
import { IntlProvider } from "use-intl/react";
import { expect, it } from "vitest";
import { sevFixture } from "../../../tests/cards/sev-lotrim/fixture";
import { reachSampleOffer } from "../../../packages/engine/src/test-fixtures/material-sample-fixture";
import { actionMatchesContext } from "./action-board/action-context";
import { ChroniclePanel } from "../features/chronicle/ChroniclePanel";
import en from "../messages/en.json";
import de from "../messages/de.json";
import fr from "../messages/fr.json";

it.each([
  ["de", de, "aus dem Spiel entfernt"],
  ["en", en, "removed it from the game"],
  ["fr", fr, "retirée du jeu"],
] as const)(
  "offers the top card in Heap context and displays the actual Sev removal on both %s views",
  (locale, messages, removed) => {
    const f = sevFixture();
    const actual = getLegalActions(f.state, "runner");
    expect(
      actual.some((a) =>
        actionMatchesContext(a, {
          kind: "card",
          id: f.event,
          label: "Material Sample",
        }),
      ),
    ).toBe(true);
    expect(
      actual.some((a) =>
        actionMatchesContext(a, {
          kind: "card",
          id: f.contacts,
          label: "Livewire",
        }),
      ),
    ).toBe(false);
    const played = reachSampleOffer(f);
    const cards = Object.fromEntries(
      listPublicCardViews().map((card) => [card.cardDefinitionId, card]),
    );
    for (const side of ["corp", "runner"] as const) {
      const events = getPlayerView(played, side).publicEvents.filter(
        (e) => e.publicPayload.runnerHeapTopPrepRemoved === true,
      );
      expect(events).toHaveLength(1);
      const html = renderToStaticMarkup(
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
      expect(html).toContain("Sev Lotrim");
      expect(html).toContain(removed);
    }
  },
);
