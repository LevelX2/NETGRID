import { withChroniclePresentationForTest } from "../../../../tests/fixtures/chronicle-presentation";
import { accessibleCreditText } from "../../test-utils/markup";
import { listPublicCardViews } from "@netgrid/cards/server";
import {
  createGameAfterSetup,
  getPlayerView,
  hashState,
  validateGameState,
} from "@netgrid/engine";
import { DEMO_DECKS } from "@netgrid/shared";
import { renderToStaticMarkup } from "react-dom/server";
import { createTranslator } from "use-intl/core";
import { IntlProvider } from "use-intl/react";
import { describe, expect, it } from "vitest";
import {
  apply,
  moveRunnerCardToGrip,
  toRunnerTurnFromCorpMain,
} from "../../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import de from "../../messages/de.json";
import en from "../../messages/en.json";
import fr from "../../messages/fr.json";
import { ChroniclePanel } from "./ChroniclePanel";
import {
  formatChronicleEffectItems,
  formatChronicleEvent,
  type ChronicleTranslate,
} from "./chronicle";

const messages = { de, en, fr };
const publicCards = listPublicCardViews();
function freeze(value: unknown): void {
  if (value && typeof value === "object") {
    for (const child of Object.values(value)) freeze(child);
    Object.freeze(value);
  }
}

function nativeIncome(cardId: number, before: number, bonus: boolean) {
  let state = createGameAfterSetup({
    seed: `chronicle-rip-income-${cardId}-${before}-${bonus}`,
    corpDeck: DEMO_DECKS.demo_corp_001,
    runnerDeck: {
      ...DEMO_DECKS.demo_runner_001,
      cards: [
        ...DEMO_DECKS.demo_runner_001.cards,
        { id: cardId, quantity: 1 },
        ...(bonus ? [{ id: 49, quantity: 1 }] : []),
      ],
    },
  });
  state = apply(state, "corp", (action) => action.type === "mandatory_draw");
  state = toRunnerTurnFromCorpMain(state);
  if (bonus) {
    state.runner.credits = 10;
    const elena = moveRunnerCardToGrip(state, 49);
    state = apply(
      state,
      "runner",
      (action) => action.type === "install_card" && action.source === elena,
    );
  }
  state.runner.credits = before;
  const source = moveRunnerCardToGrip(state, cardId);
  expect(validateGameState(state).ok).toBe(true);
  state = apply(
    state,
    "runner",
    (action) => action.type === "play_event" && action.source === source,
  );
  expect(validateGameState(state).ok).toBe(true);
  return { state, eventId: state.eventLog.at(-1)!.eventId };
}

describe("RIP runner income chronicle", () => {
  it.each([
    { cardId: 1198, before: 0, amount: 6, bonus: false },
    { cardId: 1198, before: 2, amount: 6, bonus: false },
    { cardId: 1198, before: 3, amount: 2, bonus: false },
    { cardId: 1198, before: 2, amount: 7, bonus: true },
  ])(
    "shows the actual $amount-credit result of $cardId (before $before, bonus $bonus) once in DE/EN/FR",
    ({ cardId, before, amount, bonus }) => {
      const { state, eventId } = nativeIncome(cardId, before, bonus);
      expect(state.runner.credits).toBe(before + amount);
      const stateHash = hashState(state);
      for (const side of ["corp", "runner"] as const) {
        const event = getPlayerView(state, side).publicEvents.find(
          (entry) => entry.eventId === eventId,
        )!;
        freeze(event);
        expect(event.publicPayload).toMatchObject({
          gainedCredits: amount,
          runnerCreditsAfter: before + amount,
        });
        expect(
          event.publicPayload.resolvedEffects?.filter(
            (effect) => effect.kind === "gain_credits",
          ),
        ).toEqual([
          expect.objectContaining({
            kind: "gain_credits",
            side: "runner",
            sourceDefinitionId: cardId,
            amount,
          }),
        ]);
        for (const locale of ["de", "en", "fr"] as const) {
          const cards = Object.fromEntries(
            publicCards.map((card) => [
              card.cardDefinitionId,
              {
                ...card,
                title: card.localizations?.[locale]?.title ?? card.title,
              },
            ]),
          );
          const translate = createTranslator({
            locale,
            messages: messages[locale],
            namespace: "Chronicle",
            onError: (error) => {
              throw error;
            },
          }) as unknown as ChronicleTranslate;
          const effects = withChroniclePresentationForTest(event, presentation => formatChronicleEffectItems(presentation.event, presentation.side, presentation.cards, presentation.translate, presentation.context), side, cards, translate);
          const result = translate("details.compactGain", { amount });
          const item = formatChronicleEvent(event, side, {
            cardPresentationsById: cards,
            translate,
            turnSide: "runner",
            omitTurnActorPrefix: true,
          });
          expect(item.title).toContain(cards[cardId]!.title);
          expect(item.title).toContain(result);
          expect(effects.some((effect) => effect.title.includes(result))).toBe(
            false,
          );
          for (const detailMode of ["simple", "full"] as const) {
            const html = renderToStaticMarkup(
              <IntlProvider
                locale={locale}
                messages={messages[locale]}
                timeZone="Europe/Berlin"
                onError={(error) => {
                  throw error;
                }}
              >
                <ChroniclePanel
                  events={[event]}
                  side={side}
                  cardDetailsById={{}}
                  cardPresentationsById={cards}
                  displayMode="text-card"
                  detailMode={detailMode}
                  cardLanguage={locale}
                  onFocusCard={() => {}}
                />
              </IntlProvider>,
            );
            const visible = accessibleCreditText(html);
            expect(visible.split(result)).toHaveLength(2);
            // Exact once-visible result, independent of CSS and icon metadata.
            expect(html).not.toContain("MISSING_MESSAGE");
            expect(html).not.toContain("UNKNOWN_FUNCTION");
          }
        }
      }
      expect(hashState(state)).toBe(stateHash);
    },
  );
});
