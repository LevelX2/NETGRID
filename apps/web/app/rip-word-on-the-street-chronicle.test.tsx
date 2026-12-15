import { applyAction, getLegalActions, getPlayerView } from "@netgrid/engine";
import { listPublicCardViews } from "@netgrid/cards/server";
import { renderToStaticMarkup } from "react-dom/server";
import { IntlProvider } from "use-intl/react";
import { expect, it } from "vitest";
import {
  derek,
  wordFixture,
  wordOnTheStreet,
} from "../../../tests/cards/word-on-the-street/fixture";
import { apply } from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import { ChroniclePanel } from "../features/chronicle/ChroniclePanel";
import de from "../messages/de.json";
import en from "../messages/en.json";
import fr from "../messages/fr.json";
it.each([
  ["de", de, "gemischt"],
  ["en", en, "Shuffled"],
  ["fr", fr, "mélangée"],
] as const)(
  "shows each revealed result and public shuffle in %s",
  (locale, messages, shuffle) => {
    const f = wordFixture();
    const state = apply(f.state, "runner", (a) => a.source === f.source);
    const resolve = getLegalActions(state, "runner").find(
      (a) => a.type === "resolve_choice",
    )!;
    const r = applyAction(state, {
      matchId: state.matchId,
      side: "runner",
      actionId: resolve.actionId,
      clientKnownStateVersion: state.stateVersion,
      idempotencyKey: "word-chronicle",
      selectedChoices: {
        choiceId: state.pendingChoice!.choiceId,
        selectedOptionIds: state
          .pendingChoice!.options.filter((o) => o.selectable !== false)
          .slice(0, 3)
          .map((o) => o.id),
      },
    });
    if (!r.ok) throw Error(r.error.message);
    const cards = Object.fromEntries(
      listPublicCardViews().map((c) => [
        c.cardDefinitionId,
        { ...c, title: c.localizations?.[locale]?.title ?? c.title },
      ]),
    );
    for (const side of ["corp", "runner"] as const) {
      const events = getPlayerView(r.state, side).publicEvents.slice(-2);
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
      );
      const plain = html.replace(/<[^>]+>/gu, " ").replace(/\s+/gu, " ");
      expect(plain).toContain(cards[wordOnTheStreet]!.title);
      expect(
        plain.split(cards[derek]!.title).length - 1,
      ).toBeGreaterThanOrEqual(3);
      expect(plain).toContain(shuffle);
      expect(plain).not.toContain(cards[346]!.title);
    }
  },
);
