import { getPlayerView, hashState, replayEvents } from "@netgrid/engine";
import { listPublicCardViews } from "@netgrid/cards/server";
import type { PublicGameEvent } from "@netgrid/shared";
import { renderToStaticMarkup } from "react-dom/server";
import { IntlProvider } from "use-intl/react";
import { expect, it } from "vitest";
import {
  angelGibsonFixture,
  angelGibsonId,
} from "../../../tests/cards/discard-price-hq-inspection/fixture";
import {
  apply,
  applyChoices,
} from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import { addRunnerHandCard } from "../../../tests/cards/electronic-interference/fixture";
import { ChroniclePanel } from "../features/chronicle/ChroniclePanel";
import { chronicleEventProjectionPlan } from "../features/chronicle/model/projection";
import { cardChoiceIsReadonlyPrivateLook } from "./action-board/card-choice";
import { boardCardActionLabel } from "./action-board/card-menu";
import { choicePromptPresentationLabel } from "./action-board/choice-prompt";
import de from "../messages/de.json";
import en from "../messages/en.json";
import fr from "../messages/fr.json";

it.each([
  [
    "de",
    de,
    "Wähle genau",
    "gezeigten HQ-Karten",
    "nur dem Runner",
    "eine HQ-Karte",
    "2 HQ-Karten",
    "keine HQ-Karten",
    "gedruckte Kosten: 5",
    "abwerfen",
  ],
  [
    "en",
    en,
    "Choose exactly",
    "Review the shown",
    "Runner only",
    "one HQ card",
    "2 HQ cards",
    "No HQ cards",
    "printed cost: 5",
    "Discard",
  ],
  [
    "fr",
    fr,
    "exactement",
    "cartes du QG montrées",
    "au Runner uniquement",
    "une carte du QG",
    "2 cartes du QG",
    "Aucune carte du QG",
    "coût imprimé : 5",
    "Défausser",
  ],
] as const)(
  "renders a single completed receipt without revealing selected HQ cards (%s)",
  (
    locale,
    messages,
    select,
    view,
    shown,
    singular,
    plural,
    empty,
    price,
    discardVerb,
  ) => {
    const cards = Object.fromEntries(
      listPublicCardViews().map((c) => [
        c.cardDefinitionId,
        { ...c, title: c.localizations?.[locale]?.title ?? c.title },
      ]),
    );
    function chronicle(events: PublicGameEvent[], side: "corp" | "runner") {
      return renderToStaticMarkup(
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
      )
        .replace(/<[^>]+>/gu, " ")
        .replace(/\s+/gu, " ");
    }
    for (const targetCards of [[493], [493, 432], []]) {
      const f = angelGibsonFixture({ targetCards });
      const thaneKent = { id: "thane-kent-in-grip", definitionId: 1270 };
      addRunnerHandCard(f.before, thaneKent.id, thaneKent.definitionId);
      const initial = getPlayerView(f.before, "runner");
      const offer = initial.legalActions.find(
        (a) => a.payload?.runnerDiscardPriceInspectionTarget === thaneKent.id,
      )!;
      const menu = boardCardActionLabel(initial, offer, cards, locale);
      expect(menu).toContain(cards[thaneKent.definitionId]!.title);
      expect(menu).toContain("5");
      expect(menu).toContain(discardVerb);

      const choosing = apply(
        f.before,
        "runner",
        (a) => a.payload?.runnerDiscardPriceInspectionTarget === thaneKent.id,
      );
      const count = targetCards.length;
      const amount = count === 0 ? empty : count === 1 ? singular : plural;
      const opening = getPlayerView(choosing, "runner").publicEvents.at(-1)!;
      expect(opening.publicPayload).toMatchObject({
        discardPriceHqValue: 5,
        discardPriceHqCount: count,
      });
      expect(choosing.runner.clicks).toBe(f.before.runner.clicks - 1);
      expect(choosing.runner.grip).not.toContain(thaneKent.id);
      for (const side of ["corp", "runner"] as const) {
        const receipt = getPlayerView(choosing, side).publicEvents.at(-1)!;
        const text = chronicle([receipt], side);
        expect(text).toContain(amount);
        for (const id of targetCards)
          expect(text).not.toContain(cards[id]!.title);
      }
      expect(getPlayerView(choosing, "runner").pendingChoice).toBeUndefined();

      let finished = choosing;
      if (count) {
        const corp = getPlayerView(choosing, "corp").pendingChoice!;
        expect(choicePromptPresentationLabel(corp, locale)).toContain(select);
        expect(corp.minSelections).toBe(count);
        expect(corp.maxSelections).toBe(count);
        const showing = applyChoices(
          choosing,
          "corp",
          corp.options.map((o) => o.id),
        );
        const runner = getPlayerView(showing, "runner").pendingChoice!;
        expect(getPlayerView(showing, "corp").pendingChoice).toBeUndefined();
        expect(choicePromptPresentationLabel(runner, locale)).toContain(view);
        expect(cardChoiceIsReadonlyPrivateLook(runner)).toBe(true);
        expect(
          runner.options.map((o) => o.card?.definitionId).filter(Boolean),
        ).toEqual(targetCards);
        const progress = getPlayerView(showing, "runner").publicEvents.slice(
          -2,
        );
        for (const side of ["corp", "runner"] as const) {
          const receipt = getPlayerView(showing, side).publicEvents.slice(-2);
          const text = chronicle(receipt, side);
          expect(text).toContain(shown);
          for (const id of targetCards)
            expect(text).not.toContain(cards[id]!.title);
        }
        expect(
          chronicleEventProjectionPlan(progress).suppressedEventIds.size,
        ).toBe(0);
        finished = applyChoices(showing, "runner", ["done"]);
      }
      expect(finished.pendingChoice).toBeUndefined();
      expect(finished.corp.hq).toEqual(f.before.corp.hq);
      expect(
        replayEvents(
          f.before,
          finished.eventLog.slice(f.before.eventLog.length),
        ).actualFinalStateHash,
      ).toBe(hashState(finished));
      for (const side of ["corp", "runner"] as const) {
        const last = getPlayerView(finished, side).publicEvents.slice(
          count ? -3 : -1,
        );
        const html = chronicle(last, side);
        expect(html).toContain(cards[angelGibsonId]!.title);
        expect(html).toContain(cards[thaneKent.definitionId]!.title);
        expect(html).toContain(price);
        expect(html.split(amount)).toHaveLength(2);
        expect(html).not.toContain(shown);
        for (const id of targetCards)
          expect(html).not.toContain(cards[id]!.title);
        if (count) {
          expect(
            last.map((event) => event.publicPayload.discardPriceHqStage),
          ).toEqual(["choose", "shown", "done"]);
          const plan = chronicleEventProjectionPlan(last);
          expect(plan.suppressedEventIds).toEqual(
            new Set(last.slice(0, 2).map((e) => e.eventId)),
          );
          expect(plan.actionUseByEventId[last[0]!.eventId]).toBeDefined();
          expect(plan.actionUseByEventId[last[2]!.eventId]).toEqual(
            plan.actionUseByEventId[last[0]!.eventId],
          );
          // Do not infer identity or fold across an unobserved event.
          expect(
            chronicleEventProjectionPlan([last[0]!, last[2]!])
              .suppressedEventIds.size,
          ).toBe(0);
          const wrongPrice = {
            ...last[2]!,
            publicPayload: {
              ...last[2]!.publicPayload,
              discardPriceHqValue: 7,
            },
          };
          expect(
            chronicleEventProjectionPlan([last[0]!, last[1]!, wrongPrice])
              .suppressedEventIds.size,
          ).toBe(0);
        }
      }
    }
  },
);
