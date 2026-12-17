import { getPlayerView } from "@netgrid/engine";
import { listPublicCardViews } from "@netgrid/cards/server";
import { renderToStaticMarkup } from "react-dom/server";
import { IntlProvider } from "use-intl/react";
import { expect, it } from "vitest";
import { apply } from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import {
  bypassCode,
  bypassCodeFixture,
} from "../../../tests/cards/bypass-code/fixture";
import { actionButtonLabel } from "./action-board/action-label";
import { ChroniclePanel } from "../features/chronicle/ChroniclePanel";
import de from "../messages/de.json";
import en from "../messages/en.json";
import fr from "../messages/fr.json";

it.each([
  ["de", de, "ICE 2", "nicht gerezzt"],
  ["en", en, "ICE 2", "cannot be rezzed"],
  ["fr", fr, "glace 2", "ne peut pas être activée"],
] as const)(
  "prints the actual target position, cost and scope without revealing the ICE in %s",
  (locale, messages, position, phrase) => {
    const f = bypassCodeFixture({ duplicate: true });
    const cards = Object.fromEntries(
      listPublicCardViews().map((c) => [
        c.cardDefinitionId,
        { ...c, title: c.localizations?.[locale]?.title ?? c.title },
      ]),
    );
    const offers = getPlayerView(f.state, "runner").legalActions.filter(
      (a) => a.source === f.source,
    );
    expect(offers).toHaveLength(2);
    expect(actionButtonLabel(offers[0]!, cards, locale)).not.toEqual(
      actionButtonLabel(offers[1]!, cards, locale),
    );
    expect(actionButtonLabel(offers[1]!, cards, locale)).toContain(position);
    expect(offers[1]!.costs).toEqual([{ clicks: 1, credits: 6 }]);
    const s = apply(
      f.state,
      "runner",
      (a) => a.actionId === offers[1]!.actionId,
    );
    for (const side of ["corp", "runner"] as const) {
      const html = renderToStaticMarkup(
        <IntlProvider locale={locale} messages={messages} timeZone="UTC">
          <ChroniclePanel
            events={getPlayerView(s, side).publicEvents.slice(-1)}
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
      expect(html).toContain(cards[bypassCode]!.title);
      expect(html).toContain(position);
      expect(html).toContain(phrase);
      expect(html).toContain('data-credit-amount="6"');
      expect(html).not.toContain("Wall of Static");
      expect(html).not.toContain(f.hqCopy);
    }
  },
);
