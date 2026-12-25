import { accessibleCreditText } from "../../test-utils/markup";
import { formatCardTypeLine } from "../cards/card-text-lines";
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
    const requested = f.targetIds[2]!;
    const choice = getPlayerView(review, "runner").pendingChoice!;
    const nativeOptions = review.pendingChoice!.options;
    const requestedIndex = review.corp.hq.indexOf(requested);
    expect(requestedIndex).toBeGreaterThanOrEqual(0);
    expect(nativeOptions[requestedIndex]?.value).toBe(requested);
    expect(nativeOptions[requestedIndex]?.selectable).toBe(true);
    expect(
      choice.options.map((option) => ({
        ref: option.card?.instanceId,
        definition: option.card?.definitionId,
      })),
    ).toEqual(
      review.corp.hq.map((id, index) => ({
        ref: `inspection-${index + 1}`,
        definition: review.cardInstances[id]!.definitionId,
      })),
    );
    const selected = choice.options[requestedIndex]!;
    expect(selected.id).toBe(nativeOptions[requestedIndex]!.id);
    expect(selected.selectable).not.toBe(false);
    for (const id of review.corp.hq)
      expect(JSON.stringify(choice)).not.toContain(id);
    const one = applyChoices(review, "runner", [selected.id]);
    const none = applyChoices(review, "runner", []);
    expect(one.runner.credits).toBe(review.runner.credits - 1);
    expect(none.runner.credits).toBe(review.runner.credits);
    expect(one.corp.archives).toContain(requested);
    expect(one.cardInstances[requested]?.faceup).toBe(true);
    for (const id of f.targetIds.filter((id) => id !== requested))
      expect(one.corp.hq).toContain(id);
    for (const id of f.targetIds) expect(none.corp.hq).toContain(id);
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
        expect(
          events.filter((e) => e.publicPayload.hqOperationReviewCount === 4),
        ).toHaveLength(1);
        expect(
          events.filter(
            (e) =>
              e.publicPayload.hqOperationReviewPaid === cost &&
              e.publicPayload.hqOperationReviewTrashed === cost,
          ),
        ).toHaveLength(1);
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
        const visible = accessibleCreditText(html);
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
