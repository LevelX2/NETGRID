import { accessibleCreditText } from "../test-utils/markup";
import { createTranslator } from "use-intl/core";
import {
  actionPresentationText,
  actionPresentationNoun,
} from "../i18n/action-presentation";
import { getLegalActions, getPlayerView } from "@netgrid/engine";
import { listPublicCardViews } from "@netgrid/cards/server";
import { renderToStaticMarkup } from "react-dom/server";
import { IntlProvider } from "use-intl/react";
import { expect, it } from "vitest";
import {
  sellOffFixture,
  technologySellOff,
} from "../../../tests/cards/technology-sell-off/fixture";
import { apply } from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import { ChroniclePanel } from "../features/chronicle/ChroniclePanel";
import { boardCardActionLabel } from "./action-board/card-menu";
import de from "../messages/de.json";
import en from "../messages/en.json";
import fr from "../messages/fr.json";
it.each([
  ["de", de],
  ["en", en],
  ["fr", fr],
] as const)(
  "localizes count and credit offer and hides discarded cards for both viewers in %s",
  (locale, messages) => {
    const f = sellOffFixture(5);
    const offer = getLegalActions(f.state, "corp").find(
      (a) => a.source === f.sellOff && a.payload?.operationRdTrashAmount === 3,
    )!;
    expect(
      boardCardActionLabel(
        getPlayerView(f.state, "corp"),
        offer,
        undefined,
        locale,
      ),
    ).toContain(
      actionPresentationText(locale, "actionTrashRdForIncome", {
        count: 3,
        cards: actionPresentationNoun(locale, "card", 3),
        credits: 6,
      }),
    );
    const s = apply(f.state, "corp", (a) => a.actionId === offer.actionId);
    expect(offer.payload?.operationRdTrashCredits).toBe(6);
    expect(s.corp.credits).toBe(f.state.corp.credits - 1 + 6);
    expect(s.corp.rd).toEqual(f.before.slice(3));
    for (const id of f.before.slice(0, 3)) {
      expect(s.corp.archives).toContain(id);
      expect(s.cardInstances[id]?.faceup).toBe(false);
    }
    const cards = Object.fromEntries(
      listPublicCardViews().map((c) => [
        c.cardDefinitionId,
        { ...c, title: c.localizations?.[locale]?.title ?? c.title },
      ]),
    );
    const details = createTranslator({
      locale,
      messages,
      namespace: "Chronicle.details",
    });
    const normalize = (text: string) =>
      text.replace(/\s+/gu, " ").replace(/\s+([:.;])/gu, "$1");
    for (const side of ["corp", "runner"] as const) {
      const events = getPlayerView(s, side).publicEvents.slice(-1);
      expect(events[0]?.publicPayload).toMatchObject({
        sourceDefinitionId: technologySellOff,
        trashedCardsCount: 3,
        operationRdTrashCredits: 6,
      });
      const html = renderToStaticMarkup(
        <IntlProvider locale={locale} messages={messages} timeZone="UTC">
          <ChroniclePanel
            events={events}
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
      const plain = normalize(accessibleCreditText(html));
      expect(plain).toContain(cards[technologySellOff]!.title);
      expect(plain).toContain(
        normalize(
          details("operationRdTrashIncome", {
            source: cards[technologySellOff]!.title,
            count: 3,
            credits: 6,
          }),
        ),
      );
      for (const id of f.before.slice(0, 3)) {
        const hiddenTitle =
          cards[f.state.cardInstances[id]!.definitionId]!.title;
        expect(plain).not.toContain(hiddenTitle);
      }
      for (const id of f.before.slice(0, 3)) expect(html).not.toContain(id);
    }
  },
);
