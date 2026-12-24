import { accessibleCreditText } from "../../test-utils/markup";
import { listPublicCardViews } from "@netgrid/cards/server";
import {
  createGameAfterSetup,
  getLegalActions,
  getPlayerView,
  hashState,
} from "@netgrid/engine";
import { DEMO_DECKS } from "@netgrid/shared";
import { renderToStaticMarkup } from "react-dom/server";
import { createTranslator } from "use-intl/core";
import { IntlProvider } from "use-intl/react";
import { describe, expect, it } from "vitest";
import {
  apply,
  keepOnlyCorpHqCard,
  moveCorpCardToHq,
  moveRunnerCardToGrip,
  toRunnerTurnFromCorpMain,
} from "../../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import de from "../../messages/de.json";
import en from "../../messages/en.json";
import fr from "../../messages/fr.json";
import { ChroniclePanel } from "./ChroniclePanel";
import { formatChronicleEvent, type ChronicleTranslate } from "./chronicle";

const messages = { de, en, fr };
function freeze(value: unknown): void {
  if (value && typeof value === "object") {
    for (const child of Object.values(value)) freeze(child);
    Object.freeze(value);
  }
}

function nativeDiscountedAccess(targetId: number, total: number) {
  let state = createGameAfterSetup({
    seed: `chronicle-rip-discount-${targetId}`,
    corpDeck: {
      ...DEMO_DECKS.demo_corp_001,
      cards: [...DEMO_DECKS.demo_corp_001.cards, { id: targetId, quantity: 1 }],
    },
    runnerDeck: {
      ...DEMO_DECKS.demo_runner_001,
      cards: [...DEMO_DECKS.demo_runner_001.cards, { id: 1258, quantity: 1 }],
    },
  });
  state = apply(state, "corp", (action) => action.type === "mandatory_draw");
  const target = moveCorpCardToHq(state, targetId);
  keepOnlyCorpHqCard(state, target);
  state = toRunnerTurnFromCorpMain(state);
  state.runner.credits = 20;
  const source = moveRunnerCardToGrip(state, 1258);
  state = apply(
    state,
    "runner",
    (action) => action.type === "install_card" && action.source === source,
  );
  state = apply(
    state,
    "runner",
    (action) =>
      action.type === "start_run" && action.payload?.serverId === "hq",
  );
  for (
    let step = 0;
    step < 12 && state.timingPoint !== "access.resolve_card";
    step++
  ) {
    if (
      getLegalActions(state, "corp").some(
        (action) => action.type === "decline_rez",
      )
    )
      state = apply(state, "corp", (action) => action.type === "decline_rez");
    else
      state = apply(
        state,
        "runner",
        (action) => action.type === "continue_run",
      );
  }
  state = apply(state, "runner", (action) => action.type === "access_card");
  const offer = getLegalActions(state, "runner").find(
    (action) => action.type === "trash_accessed_card",
  )!;
  expect(offer.costs.reduce((sum, cost) => sum + (cost.credits ?? 0), 0)).toBe(
    total,
  );
  const before = state.runner.credits;
  state = apply(
    state,
    "runner",
    (action) => action.actionId === offer.actionId,
  );
  expect(before - state.runner.credits).toBe(total);
  expect(state.corp.archives).toContain(target);
  return { state, eventId: state.eventLog.at(-1)!.eventId };
}

describe("RIP access trash discount chronicle", () => {
  it.each([
    { targetId: 538, base: 7, total: 6 },
    { targetId: 573, base: 1, total: 0 },
  ])(
    "shows the actual $base-to-$total payment for $targetId as a discount in DE/EN/FR",
    ({ targetId, base, total }) => {
      const { state, eventId } = nativeDiscountedAccess(targetId, total);
      const before = hashState(state);
      for (const side of ["corp", "runner"] as const) {
        const event = getPlayerView(state, side).publicEvents.find(
          (entry) => entry.eventId === eventId,
        )!;
        expect(event.publicPayload).toMatchObject({
          accessTrashBaseCost: base,
          accessTrashCostModifier: -1,
          accessTrashTotalCost: total,
          accessTrashCostSourceDefinitionIds: "1258",
          cardDefinitionId: targetId,
        });
        freeze(event);
        for (const locale of ["de", "en", "fr"] as const) {
          const cards = Object.fromEntries(
            listPublicCardViews().map((card) => [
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
          const outcome = translate("details.accessTrashDiscountPrice", {
            amount: total,
            modifier: 1,
          });
          const item = formatChronicleEvent(event, side, {
            cardPresentationsById: cards,
            translate,
          });
          expect(item.title).toContain(cards[targetId]!.title);
          expect(item.title).toContain(outcome);
          expect(item.title).not.toMatch(/Zuschlag|surcharge|supplémentaires/u);
          for (const detailMode of ["simple", "full"] as const) {
            const html = renderToStaticMarkup(
              <IntlProvider
                locale={locale}
                messages={messages[locale]}
                timeZone="Europe/Berlin"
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
            expect(visible.split(outcome)).toHaveLength(2);
            // The single complete visible outcome already asserts both the paid
            // price and discount; no dependency on the credit icon's HTML.
          }
        }
      }
      expect(hashState(state)).toBe(before);
    },
  );
});
