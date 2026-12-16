import { formatCardTypeLine } from "../cards/card-text-lines";
import { accessibleCreditMarkup } from "../../test-utils/credit-markup";
import { listPublicCardViews } from "@netgrid/cards/server";
import { getPlayerView, hashState } from "@netgrid/engine";
import { renderToStaticMarkup } from "react-dom/server";
import { createTranslator } from "use-intl/core";
import { IntlProvider } from "use-intl/react";
import { expect, it } from "vitest";
import {
  raldoFixture,
  raldoRequestId,
  reachRaldoOutcome,
  tychoAgenda,
} from "../../../../tests/cards/hq-operation-review/fixture";
import { applyChoices } from "../../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import { choicePromptPresentationLabel } from "../../app/action-board/choice-prompt";
import {
  shouldUseCardChoicePanel,
  cardChoiceUsesReadableCards,
} from "../../app/action-board/card-choice";
import { actionPresentationText } from "../../i18n/action-presentation";
import de from "../../messages/de.json";
import en from "../../messages/en.json";
import fr from "../../messages/fr.json";
import { ChroniclePanel } from "./ChroniclePanel";

const messages = { de, en, fr };

it.each(["de", "en", "fr"] as const)(
  "keeps the HQ card list in the Runner choice and renders only public reveal and payment counts in %s",
  (locale) => {
    const t = createTranslator({
      locale,
      messages: messages[locale],
      namespace: "Chronicle.details",
      onError: (e) => {
        throw e;
      },
    });
    const f = raldoFixture({
      credits: 1,
      root: true,
      seed: `raldo-web-${locale}`,
    });
    const review = reachRaldoOutcome(f);
    const one = applyChoices(review, "runner", ["hq_review_3"]);
    const none = applyChoices(review, "runner", []);
    const cards = Object.fromEntries(
      listPublicCardViews().map((c) => [
        c.cardDefinitionId,
        { ...c, title: c.localizations?.[locale]?.title ?? c.title },
      ]),
    );
    const source = cards[raldoRequestId]!.title;
    const classification = createTranslator({
      locale,
      messages: messages[locale],
      namespace: "Cards.classification",
      onError: (e) => {
        throw e;
      },
    });
    expect(
      formatCardTypeLine(
        {
          type: cards[raldoRequestId]!.cardType,
          subtypes: cards[raldoRequestId]!.subtypes,
          setId: "repeat-intrusion-patterns",
        },
        classification as unknown as Parameters<typeof formatCardTypeLine>[1],
        locale,
      ),
    ).toContain("Sabotage");

    const forbidden = cards[tychoAgenda]!.title;
    const choice = getPlayerView(review, "runner").pendingChoice!;
    expect(shouldUseCardChoicePanel(choice)).toBe(true);
    expect(cardChoiceUsesReadableCards(choice)).toBe(true);
    expect(
      choice.options.find((option) => option.card?.definitionId === tychoAgenda)
        ?.selectable,
    ).toBe(false);
    expect(choicePromptPresentationLabel(choice, locale, cards)).toBe(
      actionPresentationText(locale, "choicePromptHqOperationReview", {
        count: 1,
      }),
    );
    expect(getPlayerView(review, "corp").pendingChoice).toBeUndefined();
    for (const side of ["corp", "runner"] as const) {
      for (const [state, cost] of [
        [one, 1],
        [none, 0],
      ] as const) {
        const initial = hashState(state);
        const events = getPlayerView(state, side).publicEvents.filter(
          (e) => e.publicPayload.hqOperationReviewSource === raldoRequestId,
        );
        expect(events).toHaveLength(2);
        const html = renderToStaticMarkup(
          <IntlProvider
            locale={locale}
            messages={messages[locale]}
            timeZone="Europe/Berlin"
            onError={(err) => {
              throw err;
            }}
          >
            <ChroniclePanel
              events={events}
              side={side}
              displayMode="text-card"
              detailMode="full"
              cardLanguage={locale}
              cardDetailsById={{}}
              cardPresentationsById={cards}
              onFocusCard={() => {}}
            />
          </IntlProvider>,
        );
        const visible = accessibleCreditMarkup(html)
          .replace(/<[^>]*>/g, "")
          .replace(/&#x27;/g, "'")
          .replace(/&amp;/g, "&");
        expect(visible).toContain(
          t("hqOperationReviewOpened", { source, count: 4 }),
        );
        expect(visible).toContain(
          t("hqOperationReviewResolved", { source, trashed: cost, cost }),
        );
        expect(visible).not.toContain(forbidden);
        expect(html).not.toContain(f.targetIds[1]);
        expect(hashState(state)).toBe(initial);
      }
    }
  },
);
