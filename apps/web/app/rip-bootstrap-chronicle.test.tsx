import { listPublicCardViews } from "@netgrid/cards/server";
import { getPlayerView } from "@netgrid/engine";
import { expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { IntlProvider } from "use-intl/react";
import { apply } from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import {
  bootstrapFixture,
  equivalentChuckLie,
  fatalAttractor,
} from "../../../tests/cards/bootstrap/fixture";
import { ChroniclePanel } from "../features/chronicle/ChroniclePanel";
import { boardCardActionLabel } from "./action-board/card-menu";
import de from "../messages/de.json";
import en from "../messages/en.json";
import fr from "../messages/fr.json";

it.each([
  ["de", de, "Rezkosten", "gedruckte Kosten"],
  ["en", en, "rez cost", "printed cost"],
  ["fr", fr, "coût d’activation", "coût imprimé"],
] as const)(
  "presents exact Black ICE and cost, without face-down instance IDs (%s)",
  (locale, messages, rez, printed) => {
    const f = bootstrapFixture(`bootstrap-chronicle-${locale}`);
    const cards = Object.fromEntries(
      listPublicCardViews().map((c) => [
        c.cardDefinitionId,
        { ...c, title: c.localizations?.[locale]?.title ?? c.title },
      ]),
    );
    const view = getPlayerView(f.state, "runner");
    const offer = view.legalActions.find(
      (a) =>
        a.payload?.targetCardId === f.ice.rezzed &&
        a.payload?.runnerRootTrashDiscardId === f.hand.equal,
    )!;
    const discard = cards[equivalentChuckLie]!.title;
    const target = cards[fatalAttractor]!.title;
    const menu = boardCardActionLabel(view, offer, cards, locale);
    for (const phrase of [discard, target, rez, "1"])
      expect(menu).toContain(phrase);
    const after = apply(
      f.state,
      "runner",
      (a) => a.actionId === offer.actionId,
    );
    for (const side of ["runner", "corp"] as const) {
      const event = getPlayerView(after, side).publicEvents.at(-1)!;
      const html = renderToStaticMarkup(
        <IntlProvider locale={locale} messages={messages} timeZone="UTC">
          <ChroniclePanel
            events={[event]}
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
      for (const phrase of [discard, target, rez, printed, "1"])
        expect(plain).toContain(phrase);
      expect(html).not.toContain(f.ice.hidden);
    }
  },
);
