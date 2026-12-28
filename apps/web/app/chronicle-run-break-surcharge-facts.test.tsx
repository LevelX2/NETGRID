import { getPlayerView, hashState, replayEvents } from "@netgrid/engine";
import { listPublicCardViews } from "@netgrid/cards/server";
import { type PublicGameEvent } from "@netgrid/shared";
import { nativeVirizzMultiBreak } from "../../../tests/cards/virizz/fixture";
import {
  apply,
  applyChoice,
} from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import { toPublicEvent } from "../../../packages/engine/src/game/view/public-event-view";
import { renderToStaticMarkup } from "react-dom/server";
import { IntlProvider } from "use-intl/react";
import { createTranslator } from "use-intl/core";
import { describe, expect, it } from "vitest";
import {
  ChroniclePanel,
  chronicleContextByEventId,
} from "../features/chronicle/ChroniclePanel";
import { type ChronicleTranslate } from "../features/chronicle/model/types";
import { breakCostReceipt } from "../features/chronicle/model/breaker-payment";
import {
  deriveOpponentActionCues,
  deriveEventPresentation,
} from "./action-cues";
import { formatChronicleEvent } from "../features/chronicle/model/event";
import { publicChronicleCardDefinitionIds } from "../features/chronicle/chronicle-public-card-ids";
import { accessibleCreditText } from "../test-utils/markup";
import de from "../messages/de.json";
import en from "../messages/en.json";
import fr from "../messages/fr.json";

const messages = { de, en, fr };
const catalog = listPublicCardViews();
function cardsFor(locale: keyof typeof messages) {
  return Object.fromEntries(
    catalog.map((card) => [
      card.cardDefinitionId,
      { ...card, title: card.localizations?.[locale]?.title ?? card.title },
    ]),
  );
}
function nativePaid(marks: number) {
  const f = nativeVirizzMultiBreak(marks);
  const paid = apply(
    f.state,
    "runner",
    (a) => a.actionId === f.chosen.actionId,
  );
  const ended = applyChoice(paid, "corp", "decline");
  return { ...f, paid, ended };
}

describe("native shared paid run break surcharge", () => {
  it.each([0, 1])(
    "keeps every actual source, cost, target, payment and completion in every view/language/mode (RIP %i)",
    (marks) => {
      const f = nativePaid(marks);
      const total = 8 + 3 * marks;
      expect(f.paid.runner.credits).toBe(f.state.runner.credits - total);
      expect(f.ended.runner.credits).toBe(f.paid.runner.credits);
      const replay = replayEvents(
        f.initial,
        f.ended.eventLog.slice(f.replayStart),
      );
      expect(replay.ok).toBe(true);
      expect(hashState(replay.state)).toBe(hashState(f.ended));
      for (const side of ["runner", "corp", "observer"] as const) {
        const events: PublicGameEvent[] = JSON.parse(
          JSON.stringify(
            side === "observer"
              ? f.ended.eventLog.slice(-2).map(toPublicEvent)
              : getPlayerView(f.ended, side).publicEvents.slice(-2),
          ),
        );
        const [paid, continued] = events;
        expect(paid!.publicPayload.breakerCreditsPaid).toBe(total);
        expect(continued!.publicPayload.breakCostReceipt).toBeUndefined();
        expect(continued!.publicPayload.breakerCreditsPaid).toBeUndefined();
        expect(publicChronicleCardDefinitionIds(paid!)).toEqual(
          expect.arrayContaining([489, 442, 665, ...(marks ? [1128] : [])]),
        );
        expect(publicChronicleCardDefinitionIds(paid!).includes(1128)).toBe(
          Boolean(marks),
        );
        expect(
          JSON.stringify(paid!.publicPayload.breakCostReceipt),
        ).not.toContain(f.first);
        expect(
          JSON.stringify(paid!.publicPayload.breakCostReceipt),
        ).not.toContain(f.second);
        for (const locale of ["de", "en", "fr"] as const) {
          const cards = cardsFor(locale);
          const t = createTranslator({
            locale,
            messages: messages[locale],
            namespace: "Chronicle",
          }) as unknown as ChronicleTranslate;
          const context = { cardPresentationsById: cards, translate: t };
          const item = formatChronicleEvent(paid!, side, context);
          const rest = formatChronicleEvent(continued!, side, context);
          expect(
            item.resultLines?.map((line) => line.cardDefinitionIds),
          ).toEqual([[442], ...(marks ? [[1128]] : []), [489], [489]]);
          expect(
            rest.resultLines?.some((line) => line.key.startsWith("break-cost")),
          ).not.toBe(true);
          const actualSource = t("details.breakSurchargePerSubroutine", {
            source: cards[489]!.title,
            amount: 3,
            unit: 1,
          });
          const extra = t("details.breakSurcharge", { amount: total - 2 });
          expect(item.resultLines?.[0]?.text).toContain(extra);
          expect(item.resultLines?.[0]?.text).toContain(cards[442]!.title);
          expect(item.resultLines?.[0]?.text).toContain(t("server.rd"));
          expect(
            item.resultLines?.filter((line) => line.text === actualSource),
          ).toHaveLength(2);
          for (const detailMode of ["simple", "full"] as const) {
            const markup = renderToStaticMarkup(
              <IntlProvider
                locale={locale}
                messages={messages[locale]}
                timeZone="UTC"
              >
                <ChroniclePanel
                  events={events}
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
            const text = accessibleCreditText(markup);
            expect(text).toContain(extra);
            expect(text.split(actualSource)).toHaveLength(3);
            expect(text).toContain(cards[442]!.title);
            expect(markup).toContain("chronicleResultList");
            expect(text).toContain(t("details.breakCost", { amount: total }));
          }
        }
      }
    },
  );

  it("diagnoses malformed/missing cause, price, location and unpaid claimed receipt without exposing source refs (synthetic mutations of actual event)", () => {
    const f = nativePaid(1);
    const actual = toPublicEvent(f.paid.eventLog.at(-1)!);
    const before = toPublicEvent(f.state.eventLog.at(-1)!);
    const after = toPublicEvent(f.ended.eventLog.at(-1)!);
    const cases: Array<(p: PublicGameEvent["publicPayload"]) => void> = [
      (p) => {
        delete p.breakCostReceipt;
      },
      (p) => {
        delete p.breakCostReceipt;
        delete p.breakSubroutineAdditionalCost;
        delete p.breakSubroutineCostSourceDefinitionIds;
        delete p.breakSubroutineCostPerSubroutine;
      },
      (p) => {
        p.breakCostReceipt!.sources = [];
      },
      (p) => {
        p.breakCostReceipt!.iceDefinitionId = 489;
      },
      (p) => {
        p.serverId = "hq";
      },
      (p) => {
        p.runId = 9999;
      },
      (p) => {
        p.breakSubroutineBaseCost = 9;
      },
      (p) => {
        p.breakSubroutineAdditionalCost = 1;
      },
      (p) => {
        p.breakSubroutineCostSourceDefinitionIds = "489";
      },
      (p) => {
        p.breakCostReceipt!.sources[0]!.credits = 1;
      },
      (p) => {
        delete p.breakerCreditsPaid;
      },
      (p) => {
        p.runnerCostPenaltySupportWindowOpened = true;
      },
    ];
    cases.push(
      (p) => {
        p.breakSubroutineTotalCost = 8;
      },
      (p) => {
        p.breakCostReceipt!.sources.pop();
      },
      (p) => {
        Object.assign(p.breakCostReceipt!.sources[0]!, {
          hiddenDefinitionId: 596,
        });
      },
      (p) => {
        Object.assign(p.breakCostReceipt!, {
          sourceCardInstanceId: "private-copy",
        });
      },
    );
    for (const mutate of cases) {
      const corrupt = structuredClone(actual);
      mutate(corrupt.publicPayload);
      // Intentionally corrupted independent-looking followup on the same malformed event.
      // No source from that rejected event may re-enter through live notice projection.
      corrupt.publicPayload.runEndCoreDamage = {
        runId: actual.publicPayload.breakCostReceipt!.runId,
        serverId: "rd",
        sourceDefinitionId: 596,
        amount: 1,
        cardsTrashed: 1,
        flatline: false,
      };
      expect(() => breakCostReceipt(corrupt)).toThrow(
        /chronicle_break(?:_cost|er_payment)/,
      );
      expect(publicChronicleCardDefinitionIds(corrupt)).toEqual([]);
      for (const side of ["runner", "corp", "observer"] as const) {
        for (const locale of ["de", "en", "fr"] as const) {
          const cards = cardsFor(locale);
          const t = createTranslator({
            locale,
            messages: messages[locale],
            namespace: "Chronicle",
          }) as unknown as ChronicleTranslate;
          const item = formatChronicleEvent(corrupt, side, {
            cardPresentationsById: cards,
            translate: t,
          });
          expect(item).toMatchObject({
            diagnostic: "break-cost-invalid",
            visibility: "redacted",
            title: t("panel.sequenceInvalid", { eventId: corrupt.eventId }),
          });
          expect(item.cardDefinitionId).toBeUndefined();
          expect(item.resultLines).toBeUndefined();
          const events = [before, corrupt, after];
          const contexts = chronicleContextByEventId(
            events,
            {},
            {
              cardLanguage: locale,
              cardPresentationsById: cards,
              translate: t,
            },
          );
          expect(contexts[corrupt.eventId]?.cardTitle).toBeNull();
          const markup = renderToStaticMarkup(
            <IntlProvider
              locale={locale}
              messages={messages[locale]}
              timeZone="UTC"
            >
              <ChroniclePanel
                events={events}
                side={side}
                cardDetailsById={{}}
                cardPresentationsById={cards}
                displayMode="text-card"
                detailMode="simple"
                cardLanguage={locale}
                onFocusCard={() => {}}
              />
            </IntlProvider>,
          );
          const text = accessibleCreditText(markup);
          expect(text).toContain(item.title);
          expect(markup).toContain(
            'data-chronicle-diagnostic="break-cost-invalid"',
          );
          expect(markup).toContain('role="alert"');
          expect(markup).toContain('data-read-key="' + before.eventId + '"');
          expect(markup).toContain('data-read-key="' + after.eventId + '"');
          expect(text).not.toContain(cards[596]!.title);
          if (side !== "observer") {
            const cues = deriveOpponentActionCues({
              viewerSide: side,
              playerView: getPlayerView(f.ended, side),
              events: [corrupt],
              translate: t,
              contextByEventId: contexts,
            });
            expect(cues).toEqual([]);
            const presentation = deriveEventPresentation(
              {
                viewerSide: side,
                playerView: getPlayerView(f.ended, side),
                events: [before, corrupt, after],
                translate: t,
                contextByEventId: contexts,
              },
              { matchEnded: false, actionCuesEnabled: true },
            );
            expect(
              presentation.cues.some((cue) => cue.eventId === corrupt.eventId),
            ).toBe(false);
            expect(
              presentation.damageImpacts.some(
                (cue) => cue.eventId === corrupt.eventId,
              ),
            ).toBe(false);
            expect(presentation.actionSound(corrupt)).toBeUndefined();
            expect(presentation.acceptsEvent(corrupt)).toBe(false);
            expect(presentation.acceptsEvent(before)).toBe(true);
            expect(presentation.acceptsEvent(after)).toBe(true);
          }
        }
      }
    }
    const missingCatalog = structuredClone(actual);
    missingCatalog.publicPayload.runEndCoreDamage = {
      runId: actual.publicPayload.breakCostReceipt!.runId,
      serverId: "rd",
      sourceDefinitionId: 596,
      amount: 1,
      cardsTrashed: 1,
      flatline: false,
    };
    const incompleteCards = cardsFor("de");
    delete incompleteCards[489];
    const t = createTranslator({
      locale: "de",
      messages: de,
      namespace: "Chronicle",
    }) as unknown as ChronicleTranslate;
    const context = { cardPresentationsById: incompleteCards, translate: t };
    expect(
      formatChronicleEvent(missingCatalog, "corp", context).diagnostic,
    ).toBe("break-cost-invalid");
    expect(
      deriveOpponentActionCues({
        viewerSide: "corp",
        playerView: getPlayerView(f.ended, "corp"),
        events: [missingCatalog],
        translate: t,
        contextByEventId: { [missingCatalog.eventId]: context },
      }),
    ).toEqual([]);
    const missingPresentation = deriveEventPresentation(
      {
        viewerSide: "corp",
        playerView: getPlayerView(f.ended, "corp"),
        events: [missingCatalog],
        translate: t,
        contextByEventId: { [missingCatalog.eventId]: context },
      },
      { matchEnded: false, actionCuesEnabled: true },
    );
    expect(missingPresentation.cues).toEqual([]);
    expect(missingPresentation.damageImpacts).toEqual([]);
    expect(missingPresentation.actionSound(missingCatalog)).toBeUndefined();
    expect(missingPresentation.acceptsEvent(missingCatalog)).toBe(false);
  });
});
