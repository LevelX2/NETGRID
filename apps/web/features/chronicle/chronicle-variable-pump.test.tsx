import {
  createGameAfterSetup,
  getPlayerView,
  getLegalActions,
  hashState,
  replayEvents,
} from "@netgrid/engine";
import {
  apply,
  encounterIce,
  MECHANIC_SMOKE_DECKS,
  moveRunnerCardToGrip,
  putCorpIceOnServer,
  toRunnerTurn,
} from "../../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import { listPublicCardViews } from "@netgrid/cards/server";
import { renderToStaticMarkup } from "react-dom/server";
import { createTranslator } from "use-intl/core";
import { IntlProvider } from "use-intl/react";
import { expect, it } from "vitest";
import { accessibleCreditText } from "../../test-utils/markup";
import de from "../../messages/de.json";
import en from "../../messages/en.json";
import fr from "../../messages/fr.json";
import { ChroniclePanel } from "./ChroniclePanel";
import { formatChronicleEvent, type ChronicleTranslate } from "./chronicle";
import { publicChronicleCardDefinitionIds } from "./chronicle-public-card-ids";
import { coalesceAiPumpPresentationEvents } from "./model/ai-pump-presentation";
import { deriveOpponentActionCues } from "../../app/action-cues";

const messages = { de, en, fr };
const normalize = (s: string) =>
  s
    .replace(/\s+/gu, " ")
    .replace(/\s+([:.;])/gu, "$1")
    .trim();
const card = listPublicCardViews().find((c) => c.cardDefinitionId === 249)!;
function encounter(penalty: number) {
  const decks = MECHANIC_SMOKE_DECKS.globalModifiers;
  let s = toRunnerTurn(
    createGameAfterSetup({
      seed: "v1922-japanese-water-torture-wall-debt",
      runnerDeck: {
        ...decks.runner,
        cards: [{ id: 249, quantity: 1 }, ...decks.runner.cards],
      },
      corpDeck: decks.corp,
    }),
  );
  s.runner.credits = 20;
  s.corp.credits = 20;
  s.runner.clicks = 4;
  const id = moveRunnerCardToGrip(s, 249);
  putCorpIceOnServer(s, "archives", 444);
  s = apply(s, "runner", (a) => a.type === "install_card" && a.source === id);
  if (penalty)
    s.cardInstances[id]!.counters = { breaker_strength_penalty: penalty };
  return { before: encounterIce(s, "archives", 444), id };
}

it.each([
  { amounts: [3], penalty: 0, after: 5, canBreak: true },
  { amounts: [1, 1, 1], penalty: 0, after: 5, canBreak: true },
  { amounts: [3], penalty: 2, after: 3, canBreak: true },
  { amounts: [3], penalty: 3, after: 2, canBreak: false },
])(
  "keeps the actual boosts $amounts and debt with penalty $penalty",
  ({ amounts, penalty, after, canBreak }) => {
    const { before, id } = encounter(penalty);
    let state = before;
    for (const amount of amounts)
      state = apply(
        state,
        "runner",
        (a) =>
          a.type === "pump_breaker" &&
          a.source === id &&
          a.payload?.pumpAmount === amount,
      );
    expect(state.runner.credits).toBe(before.runner.credits - 3);
    expect(state.runner.clicks).toBe(before.runner.clicks);
    expect(state.runnerTurnFlags?.forgoNextActionsPending).toBe(3);
    expect(
      getLegalActions(state, "runner").some(
        (a) => a.type === "break_subroutine" && a.source === id,
      ),
    ).toBe(canBreak);
    const replay = replayEvents(
      before,
      state.eventLog.slice(before.eventLog.length),
    );
    expect(replay.ok).toBe(true);
    expect(replay.actualFinalStateHash).toBe(hashState(state));
    for (const side of ["runner", "corp"] as const) {
      const view = getPlayerView(state, side);
      const events = view.publicEvents.slice(-amounts.length);
      expect(
        getPlayerView(replay.state, side).publicEvents.slice(-amounts.length),
      ).toEqual(events);
      expect(events.at(-1)!.publicPayload.breakerStrengthAfter).toBe(after);
      const aiEvents = events.map((e) => ({
        ...e,
        publicPayload: {
          ...e.publicPayload,
          aiReasonCode: "runner.encounter.pump_breaker",
        },
      }));
      expect(coalesceAiPumpPresentationEvents(aiEvents)).toEqual(aiEvents);
      for (const [i, event] of events.entries()) {
        const added = amounts[i]!;
        const pending = added * (i + 1);
        expect(event.publicPayload).toMatchObject({
          pumpStrengthAmount: added,
          breakerCreditsPaid: added,
          futureActionDebtAdded: added,
          futureActionDebtPending: pending,
          breakerStrengthAfter: 2 - penalty + pending,
        });
        expect(publicChronicleCardDefinitionIds(event)).toContain(249);
        for (const locale of ["de", "en", "fr"] as const) {
          const translate = createTranslator({
            locale,
            messages: messages[locale],
            namespace: "Chronicle",
            onError(e) {
              throw e;
            },
          }) as unknown as ChronicleTranslate;
          const name = card.localizations?.[locale]?.title ?? card.title;
          const cardPresentationsById = { 249: { title: name } };
          const context = { translate, cardPresentationsById };
          const item = formatChronicleEvent(event, side, context);
          const title = normalize(item.title);
          expect(title).toContain(name);
          const debt = normalize(
            translate("details.futureRunnerActions", {
              added,
              pending,
              cumulative: i ? "yes" : "no",
            }),
          );
          const payment = normalize(
            translate("event.breakerPaymentPoolOnly", { amount: added }),
          );
          expect(title.split(debt)).toHaveLength(2);
          expect(title.split(payment)).toHaveLength(2);
          // Independent of the catalog, one new action is spelled out.
          // A separate total is needed only when earlier debt is outstanding.
          expect(payment.match(/\d+/gu)).toEqual([String(added)]);
          expect(debt.match(/\d+/gu) ?? []).toEqual([
            ...(added > 1 ? [String(added)] : []),
            ...(pending > added ? [String(pending)] : []),
          ]);
          if (added === 1)
            expect(debt).toContain(
              { de: "eine Aktion", en: "one action", fr: "une action" }[locale],
            );
          if (locale === "de") {
            expect(
              formatChronicleEvent(event, side, { cardPresentationsById }),
            ).toEqual(item);
            expect(title).toContain("um " + added + " erhöht");
            expect(() =>
              formatChronicleEvent(
                {
                  ...event,
                  publicPayload: {
                    ...event.publicPayload,
                    futureActionDebtPending: undefined,
                  },
                },
                side,
                context,
              ),
            ).toThrow(/chronicle_pump_debt/);
          }
          if (side === "corp")
            expect(
              deriveOpponentActionCues({
                viewerSide: side,
                playerView: view,
                events: [event],
                translate,
                contextByEventId: {
                  [event.eventId]: { cardPresentationsById },
                },
              })[0]?.title,
            ).toBe(item.title);
          for (const detailMode of ["simple", "medium", "full"] as const) {
            const text = normalize(
              accessibleCreditText(
                renderToStaticMarkup(
                  <IntlProvider
                    locale={locale}
                    messages={messages[locale]}
                    timeZone="UTC"
                  >
                    <ChroniclePanel
                      events={[event]}
                      cardPresentationsById={cardPresentationsById}
                      side={side}
                      cardDetailsById={{}}
                      displayMode="text-card"
                      detailMode={detailMode}
                      cardLanguage={locale}
                      onFocusCard={() => {}}
                    />
                  </IntlProvider>,
                ),
              ),
            );
            expect(text.split(debt)).toHaveLength(2);
            expect(text.split(payment)).toHaveLength(2);
          }
        }
      }
    }
  },
);
