import { getPlayerView, hashState, replayEvents } from "@netgrid/engine";
import { listPublicCardViews } from "@netgrid/cards/server";
import type { PublicGameEvent } from "@netgrid/shared";
import { toPublicEvent } from "../../../packages/engine/src/game/view/public-event-view";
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
import { formatChronicleEffectItems } from "../features/chronicle/model/effects";
import { chronicleSequencePresentation } from "../features/chronicle/model/sequence-presentation";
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
    type Viewer = "corp" | "runner" | "observer";
    type Mode = "simple" | "medium" | "full";
    const viewers: readonly Viewer[] = ["corp", "runner", "observer"];
    const modes: readonly Mode[] = ["simple", "medium", "full"];
    function receiptEvents(state: ReturnType<typeof angelGibsonFixture>["before"], side: Viewer, count: number) {
      return side === "observer" ? state.eventLog.slice(-count).map(toPublicEvent) : getPlayerView(state, side).publicEvents.slice(-count);
    }
    function render(events: PublicGameEvent[], side: Viewer, detailMode: Mode = "full") {
      return renderToStaticMarkup(
        <IntlProvider locale={locale} messages={messages} timeZone="UTC">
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
    }
    function chronicle(events: PublicGameEvent[], side: Viewer, mode: Mode = "full") {
      return render(events, side, mode).replace(/<[^>]+>/gu, " ")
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
      for (const side of viewers) {
        const receipt = receiptEvents(choosing, side, 1)[0]!;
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
        for (const side of viewers) {
          const receipt = receiptEvents(showing, side, 2);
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
      for (const side of viewers) {
        const last = receiptEvents(finished, side, count ? 3 : 1);
        const html = chronicle(last, side);
        expect(html).toContain(cards[angelGibsonId]!.title);
        expect(html).toContain(cards[thaneKent.definitionId]!.title);
        expect(html).toContain(price);
        expect(html.split(amount)).toHaveLength(2);
        expect(html).not.toContain(shown);
        for (const id of targetCards)
          expect(html).not.toContain(cards[id]!.title);
        for (const mode of modes) {
          const markup = render(last, side, mode);
          const text = chronicle(last, side, mode);
          expect(text.split(amount)).toHaveLength(2);
          expect(text).not.toContain(shown);
          expect((markup.match(/class="turnActionBadge /g) ?? []).length).toBe(1);
          for (const id of targetCards) {
            expect(text).not.toContain(cards[id]!.title);
            expect(JSON.stringify(last)).not.toContain(f.targetIds[targetCards.indexOf(id)]!);
          }
        }
        if (count) {
          expect(
            last.map((event) => event.publicPayload.discardPriceHqStage),
          ).toEqual(["choose", "shown", "done"]);
          const plan = chronicleEventProjectionPlan(last);
          expect(plan.suppressedEventIds).toEqual(
            new Set(last.slice(0, 2).map((e) => e.eventId)),
          );
          expect(plan.actionUseByEventId[last[0]!.eventId]).toBeUndefined();
          expect(plan.actionUseByEventId[last[2]!.eventId]).toMatchObject({ clicks: 1 });
          // Controlled accepted replacement suffix built from the actual native events, not a browser Undo.
          const mixed = last.map((event, index) => ({ ...event, historyRevision: index }));
          expect(chronicleSequencePresentation(mixed).diagnostics).toEqual([]);
          expect(chronicle(mixed, side).split(amount)).toHaveLength(2);
          expect((render(mixed, side).match(/class="turnActionBadge /g) ?? []).length).toBe(1);
          const duplicate = [mixed[0]!, mixed[0]!, ...mixed.slice(1)];
          expect(chronicle(duplicate, side).split(amount)).toHaveLength(2);
          const cropped = [last[2]!];
          expect(chronicleSequencePresentation(cropped).diagnostics.some(d => d.code === "missing_start")).toBe(true);
          expect(chronicle(cropped, side).split(amount)).toHaveLength(2);
          expect((render(cropped, side).match(/class="turnActionBadge /g) ?? []).length).toBe(0);
          const lacking = { ...last[2]!, publicPayload: { ...last[2]!.publicPayload, chronicleParts: [] } };
          expect(chronicleSequencePresentation([lacking]).diagnostics.some(d => d.code === "invalid_part")).toBe(true);
          expect(render([lacking], side)).toContain(`data-chronicle-diagnostic="invalid_part"`);
          expect(chronicle([lacking], side)).not.toContain(amount);
          // Controlled independent public effect on an actual opening: not a second HQ payment.
          const unrelated = { ...last[0]!, publicPayload: { ...last[0]!.publicPayload,
            resolvedEffects: [...(last[0]!.publicPayload.resolvedEffects ?? []), {
              effectId: 99, kind: "gain_credits", side: "runner", visibility: "public", amount: 2,
              sourceDefinitionId: 1270, reason: "card_resolver",
            }] } } as PublicGameEvent;
          const combined = [unrelated, ...last.slice(1)];
          expect(chronicleSequencePresentation(combined).diagnostics).toEqual([]);
          const projected = chronicleSequencePresentation(combined).present(unrelated);
          const independent = formatChronicleEffectItems(projected, side, cards, undefined, { eventItemSuppressed: true });
          expect(independent).toHaveLength(1);
          expect(independent[0]).toMatchObject({ id: `${unrelated.eventId}:effect:99`, visibility: "public" });
          expect(independent[0]!.title).toContain("2 Credits");
          // Credit icons replace the unit word in rendered markup; count the actual rendered effect row.
          expect(render(combined, side).split(`data-read-key="${unrelated.eventId}:effect:99"`)).toHaveLength(2);
          expect(chronicle(combined, side)).toContain("+2");
          expect(chronicle(combined, side).split(amount)).toHaveLength(2);
          expect((render(combined, side).match(/class="turnActionBadge /g) ?? []).length).toBe(1);
          // Structurally valid but unknown public paid-card definition cannot justify suppression.
          const unknownPaid = combined.map(event => ({ ...event, publicPayload: {
            ...event.publicPayload, discardPriceHqPaidDefinitionId: 99999999,
          } }));
          expect(chronicleSequencePresentation(unknownPaid).completedHqReviews).toHaveLength(1);
          const presentation = chronicleSequencePresentation(unknownPaid, cards, locale);
          expect(presentation.completedHqReviews).toHaveLength(0);
          expect(presentation.diagnostics.some(d => d.code === "invalid_receipt")).toBe(true);
          const unknownMarkup = render(unknownPaid, side);
          expect(unknownMarkup).toContain(`data-chronicle-diagnostic="invalid_receipt"`);
          expect(unknownMarkup.split(`data-read-key="${unrelated.eventId}:effect:99"`)).toHaveLength(2);
          expect((unknownMarkup.match(/class="turnActionBadge /g) ?? []).length).toBe(1);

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
          const duplicateClaim = { ...last[1]!, publicPayload: { ...last[1]!.publicPayload,
            chronicleParts: [...last[1]!.publicPayload.chronicleParts!, ...last[1]!.publicPayload.chronicleParts!] } };
          expect(chronicleEventProjectionPlan([last[0]!, duplicateClaim, last[2]!]).suppressedEventIds.size).toBe(0);
          expect(render([last[0]!, duplicateClaim, last[2]!], side)).toContain(`data-chronicle-diagnostic="duplicate_receipt"`);
          expect(render([last[0]!, last[2]!], side)).toContain(`data-chronicle-diagnostic="step_gap"`);

        }
      }
      if (count === 2) {
        // A second real activation of the same installed source, with the remaining native action.
        let twice = apply(finished, "runner", a => a.payload?.runnerDiscardPriceInspectionTarget === f.hand[1]!.id);
        twice = applyChoices(twice, "corp", twice.pendingChoice!.options.map(o => o.id));
        twice = applyChoices(twice, "runner", ["done"]);
        expect(replayEvents(f.before, twice.eventLog.slice(f.before.eventLog.length)).actualFinalStateHash).toBe(hashState(twice));
        for (const side of viewers) {
          const both = receiptEvents(twice, side, 6);
          const plan = chronicleSequencePresentation(both);
          expect(plan.diagnostics).toEqual([]);
          expect(plan.completedHqReviews).toHaveLength(2);
          expect(chronicle(both, side).split(amount)).toHaveLength(3);
          expect((render(both, side).match(/class="turnActionBadge /g) ?? []).length).toBe(2);
        }
      }
    }
    // Native public twins differ only in which eligible HQ definition the Corp reveals privately.
    const twinEvents = [493, 432].map(id => {
      const fixture = angelGibsonFixture({ targetCards: [id] });
      let state = apply(fixture.before, "runner", a => a.payload?.runnerDiscardPriceInspectionTarget === fixture.hand[1]!.id);
      state = applyChoices(state, "corp", state.pendingChoice!.options.map(o => o.id));
      const privateView = getPlayerView(state, "runner").pendingChoice!;
      expect(privateView.options.flatMap(o => o.card ? [o.card.definitionId] : [])).toEqual([id]);
      state = applyChoices(state, "runner", ["done"]);
      const projected = viewers.map(side => receiptEvents(state, side, 3));
      for (const events of projected) {
        const values = (value: unknown): unknown[] => value !== null && typeof value === "object" ? Object.values(value).flatMap(values) : [value];
        expect(values(events.map(e => e.publicPayload))).not.toContain(id);
        for (const target of fixture.targetIds) expect(JSON.stringify(events)).not.toContain(target);
      }
      return projected;
    });
    for (const [index, side] of viewers.entries()) {
      expect(twinEvents[0]![index]!.map(e => e.publicPayload)).toEqual(twinEvents[1]![index]!.map(e => e.publicPayload));
      expect(chronicle(twinEvents[0]![index]!, side)).toEqual(chronicle(twinEvents[1]![index]!, side));
    }
  },
);
