import { accessibleCreditText, spacedMarkupText } from "../test-utils/markup";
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
    const first = offers.find(
      (a) => a.payload?.runRezLockTargetPosition === 1,
    )!;
    const second = offers.find(
      (a) => a.payload?.runRezLockTargetPosition === 2,
    )!;
    expect(actionButtonLabel(first, cards, locale)).not.toEqual(
      actionButtonLabel(second, cards, locale),
    );
    expect(actionButtonLabel(second, cards, locale)).toContain(position);
    expect(second.costs).toMatchObject([{ clicks: 1, credits: 6 }]);
    const s = apply(f.state, "runner", (a) => a.actionId === second.actionId);
    expect(s.runner.credits).toBe(f.state.runner.credits - 6);
    expect(s.runner.heap).toContain(f.source);
    expect(s.run?.rezLockedIceId).toBe(f.outer);
    expect(s.run?.rezLockedIceId).not.toBe(f.first);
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
            cardLanguage={locale}
            onFocusCard={() => {}}
          />
        </IntlProvider>,
      );
      const text = spacedMarkupText(html);
      expect(text).toContain(cards[bypassCode]!.title);
      expect(text).toContain(position);
      expect(text).toContain(phrase);
      expect(accessibleCreditText(html)).toContain(
        "6 " + { de: "Credits", en: "credits", fr: "crédits" }[locale],
      );
      expect(text).not.toContain(cards[491]!.title);
      expect(html).not.toContain(f.hqCopy);
    }
  },
);
