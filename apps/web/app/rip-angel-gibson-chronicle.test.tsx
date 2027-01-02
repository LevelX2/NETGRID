import { buildMatchPlayerOffer, getPlayerView, hashState, isHiddenInfoBarrierEvent, replayEvents } from "@netgrid/engine";
import { listPublicCardViews } from "@netgrid/cards/server";
import { applyMatchChronicleDelta, applyMatchViewDeltaV1, buildMatchChronicleDelta, buildMatchViewDeltaV1, DISCARD_PRICE_HQ_SELECT, DISCARD_PRICE_HQ_VIEW, matchChronicleCursor, type GameState, type PublicGameEvent, type Side } from "@netgrid/shared";
import { buildSidePayload, visibleEventTail } from "../../server/src/multiplayer-payload";
import { projectEngineEventToServerRecord, projectReplayEventsForPerspective } from "../../server/src/event-projection";
import { advancePublicEventHistory, initialPublicEventHistory } from "../../server/src/public-event-history";
import { spectatorEvent } from "../../server/src/spectator-view";
import type { StoredMatch } from "../../server/src/multiplayer";
import { createTranslator } from "use-intl/core";
import { accessibleCreditText, markupAttributes } from "../test-utils/markup";
import type { ChronicleTranslate } from "./chronicle";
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

it.each(["de", "en", "fr"] as const)("keeps private HQ subsets isolated across deltas and rejoin in %s", locale => {
  const targetCards = [493, 432, 102, 493, 493, 493];
  const f = angelGibsonFixture({ seed: "angel-hq-delta-twins", targetCards });
  const price = f.hand[1]!;
  const base = f.before;
  const install = base.eventLog.at(-1)!;
  expect(install.publicPayload.actionType ?? install.type).toBe("install_card");
  expect(install.publicPayload.actionCostClicks).toBe(1);
  const choosing = apply(base, "runner", a => a.payload?.runnerDiscardPriceInspectionTarget === price.id);
  expect(choosing.eventLog.at(-1)!.publicPayload.actionCostClicks).toBe(1);
  const installOrdinal = install.publicPayload.turnActionOrdinalStart;
  if (typeof installOrdinal !== "number") throw Error("Missing installation ordinal");
  expect(choosing.eventLog.at(-1)!.publicPayload.turnActionOrdinalStart).toBe(installOrdinal + 1);
  expect(choosing.pendingChoice?.source).toBe(DISCARD_PRICE_HQ_SELECT);
  const expectedOptions = choosing.pendingChoice!.options;
  expect(expectedOptions.map(o => o.value)).toEqual(f.targetIds);
  const variants = [1, 2].map(omittedIndex => {
    const selected = expectedOptions.filter((_, index) => index !== omittedIndex);
    const shown = applyChoices(choosing, "corp", selected.map(o => o.id));
    const done = applyChoices(shown, "runner", ["done"]);
    return { states: [base, choosing, shown, done], definitions: targetCards.filter((_, index) => index !== omittedIndex), done };
  });
  const project = (event: GameState["eventLog"][number]) => projectEngineEventToServerRecord(base.matchId, event, isHiddenInfoBarrierEvent(event), 0);
  const storedEvents = (state: GameState) => {
    let history = initialPublicEventHistory();
    return state.eventLog.map(event => {
      const record = project(event);
      const next = advancePublicEventHistory(history, record.publicPayload);
      history = next.after;
      return { ...record, history: next.stored };
    });
  };
  const now = "2027-01-02T00:00:00Z";
  const metadata = (side: Side) => ({ side, identityCardId: side === "runner" ? 587 : 3, deckName: `${side} fixture`, cardPoolSnapshotId: "test", formatProfileId: "test", deckHash: `${side}-fixture` });
  const record = (gameState: GameState, eventLog: StoredMatch["eventLog"]): StoredMatch => ({
    match: { matchId: base.matchId, status: "active", mode: "human_vs_human", matchVersion: gameState.stateVersion, isPublic: true, baseline: base.baseline,
      settings: { rulesFormatId: "unlimited", agendaPointsToWin: 7, matchFormat: "single_game" },
      deckSetup: { runnerSnapshotId: "runner-fixture", corpSnapshotId: "corp-fixture", runner: metadata("runner"), corp: metadata("corp") }, createdAt: now, updatedAt: now },
    gameState, eventLog, sessions: [], tokens: [], actionReceipts: [], undoSnapshots: [], stateSnapshots: [],
  });
  const deps = { isAiSide: () => false, safeDisplayNameFor: () => undefined, aiTurnPresentationFor: () => undefined, resultSummaryFor: () => undefined, retentionProtectionPayload: { retentionProtected: false } };
  const wire = <T,>(value: T): T => JSON.parse(JSON.stringify(value)) as T;
  const full = (r: StoredMatch, side: Side) => {
    const payload = buildSidePayload(r, side, deps);
    return wire({ ...payload, playerView: buildMatchPlayerOffer(payload.playerView) });
  };
  const assertNoPhysicalHq = (value: unknown) => {
    const json = JSON.stringify(value);
    for (const id of f.targetIds) expect(json).not.toContain(id);
  };
  const eventValues = (value: unknown): unknown[] => value !== null && typeof value === "object" ? Object.values(value).flatMap(eventValues) : [value];
  const viewers = ["corp", "runner", "observer"] as const;
  const projected = variants.map(({ states, definitions, done }) => {
    const records = states.map(s => record(s, storedEvents(s)));
    const receipts = states.map((state, index) => {
      expect(state.corp.hq).toEqual(f.targetIds);
      expect(state.runner.clicks).toBe(base.runner.clicks - (index ? 1 : 0));
      expect(state.runner.credits).toBe(base.runner.credits);
      expect(state.runner.grip).toEqual(index ? base.runner.grip.filter(id => id !== price.id) : base.runner.grip);
      expect(state.runner.heap.filter(id => id === price.id)).toHaveLength(index ? 1 : 0);
      expect(state.eventLog).toHaveLength(base.eventLog.length + index);
      const r = records[index]!;
      const observer = visibleEventTail(r, spectatorEvent);
      assertNoPhysicalHq(observer);
      return { observer, corp: full(r, "corp"), runner: full(r, "runner") };
    });
    for (const side of ["corp", "runner"] as const) {
      for (let index = 0; index < states.length; index++) {
        const next = receipts[index]![side];
        const choice = next.playerView.pendingChoice;
        if (side === "corp") {
          expect(next.playerView.own.gripOrHq.map(c => c.definitionId)).toEqual(targetCards);
          expect(next.playerView.own.gripOrHq.map(c => c.instanceId)).toEqual(f.targetIds);
        }
        if (side === "corp" && index === 1) {
          expect(choice).toMatchObject({ source: DISCARD_PRICE_HQ_SELECT, minSelections: 5, maxSelections: 5 });
          expect(choice!.options).toHaveLength(6);
          expect(choice!.options.map(o => o.card?.definitionId)).toEqual(targetCards);
        } else if (side === "runner" && index === 2) {
          expect(choice?.source).toBe(DISCARD_PRICE_HQ_VIEW);
          expect(choice!.options.flatMap(o => o.card ? [o.card.definitionId] : [])).toEqual(definitions);
          expect(choice!.options.filter(o => o.card).every(o => o.selectable === false)).toBe(true);
          expect(choice!.options.filter(o => o.selectable !== false)).toHaveLength(1);
        } else expect(choice).toBeUndefined();
        if (side === "runner") assertNoPhysicalHq(next);
        if (index === 0) {
          const cursor = matchChronicleCursor(next);
          expect(cursor?.eventId).toBe(base.eventLog.at(-1)!.eventId);
          continue;
        }
        const before = receipts[index - 1]![side];
        const cursor = matchChronicleCursor(before);
        expect(cursor).toBeDefined();
        const delta = buildMatchChronicleDelta(cursor!, next);
        expect(delta).toBeDefined();
        expect(delta!.chronicle.event.eventId).toBe(states[index]!.eventLog.at(-1)!.eventId);
        expect(applyMatchChronicleDelta(wire(before), wire(delta!))).toEqual(next);
        const v1 = buildMatchViewDeltaV1(before, delta!);
        expect(v1).toBeDefined();
        const sentV1 = wire(v1!);
        expect(applyMatchViewDeltaV1(wire(before), sentV1)).toEqual(next);
        const sets = sentV1.payload.viewFields.set?.filter(([key]) => key === "pendingChoice") ?? [];
        const removes = sentV1.payload.viewFields.remove?.filter(key => key === "pendingChoice") ?? [];
        expect(sets).toEqual(choice ? [["pendingChoice", choice]] : []);
        expect(removes).toEqual(!choice && before.playerView.pendingChoice ? ["pendingChoice"] : []);
        if (side === "runner") { assertNoPhysicalHq(delta); assertNoPhysicalHq(sentV1); }
        const saved = wire(records[index]!);
        expect(full(saved, side)).toEqual(next);
        expect(visibleEventTail(saved, spectatorEvent)).toEqual(receipts[index]!.observer);
      }
    }
    const replay = replayEvents(base, done.eventLog.slice(base.eventLog.length));
    expect(replay.ok).toBe(true);
    expect(replay.actualFinalStateHash).toBe(hashState(done));
    const replayState = { ...replay.state, eventLog: [...base.eventLog.slice(0, -1), ...replay.state.eventLog] };
    const replayRecord = record(replayState, storedEvents(replayState));
    return receipts.map((receipt, index) => viewers.map(side => {
      const publicEvents = side === "observer" ? receipt.observer : receipt[side].playerView.publicEvents;
      const replayEventsForSide = visibleEventTail({ eventLog: replayRecord.eventLog.slice(0, states[index]!.eventLog.length) }, (event, stored) => side === "observer" ? spectatorEvent(event) : projectReplayEventsForPerspective([stored], side, replayState)[0]!);
      expect(replayEventsForSide).toEqual(publicEvents);
      const publicReceipts = index ? publicEvents.slice(-index) : [];
      assertNoPhysicalHq(publicReceipts);
      for (const id of new Set(targetCards)) expect(eventValues(publicReceipts.map(e => e.publicPayload))).not.toContain(id);
      expect(publicReceipts.map(e => e.publicPayload.discardPriceHqStage)).toEqual(["choose", "shown", "done"].slice(0, index));
      for (const event of publicReceipts) expect(event.publicPayload).toMatchObject({ discardPriceHqSource: angelGibsonId, discardPriceHqPaidDefinitionId: price.definitionId, discardPriceHqValue: 5, discardPriceHqCount: 5 });
      return { publicEvents, publicReceipts };
    }));
  });
  expect(variants[0]!.definitions).not.toEqual(variants[1]!.definitions);
  expect(projected[0]).toEqual(projected[1]);
  const cards = Object.fromEntries(listPublicCardViews().map(c => [c.cardDefinitionId, { ...c, title: c.localizations?.[locale]?.title ?? c.title }]));
  const messages = { de, en, fr }[locale];
  const t = createTranslator({ locale, messages, namespace: "Chronicle", onError: e => { throw e; } }) as unknown as ChronicleTranslate;
  const source = cards[angelGibsonId]!.title, discard = cards[price.definitionId]!.title;
  const ordinal = choosing.eventLog.at(-1)!.publicPayload.turnActionOrdinalStart;
  if (typeof ordinal !== "number") throw Error("Missing activation ordinal");
  const badge = t("actionUse.single", { start: ordinal });
  const render = (events: PublicGameEvent[], side: typeof viewers[number], mode: "simple" | "full") => renderToStaticMarkup(
    <IntlProvider locale={locale} messages={messages} timeZone="UTC"><ChroniclePanel events={events} side={side} cardDetailsById={{}} cardPresentationsById={cards} displayMode="text-card" detailMode={mode} cardLanguage={locale} onFocusCard={() => {}} /></IntlProvider>,
  );
  for (const [index, bySide] of projected[0]!.entries()) {
    if (!index) continue;
    for (const [viewer, side] of viewers.entries()) for (const mode of ["simple", "full"] as const) {
      // The public inputs for both native variants were compared in full above.
      const events = bySide[viewer]!.publicReceipts;
      const html = render(events, side, mode);
      const text = accessibleCreditText(html);
      const args = { source, discard, price: 5, count: 5 };
      const opening = t("details.paidHqReviewChoose", args);
      const shown = t("details.paidHqReviewShown", { source, count: 5 });
      const done = t("details.paidHqReviewDone", args);
      expect(text.split(index === 3 ? done : opening)).toHaveLength(2);
      expect(text.split(shown)).toHaveLength(index === 2 ? 2 : 1);
      if (index < 3) expect(text).not.toContain(done); else expect(text).not.toContain(opening);
      const uses = chronicleEventProjectionPlan(events).actionUseByEventId;
      expect(Object.keys(uses).map(Number)).toEqual([events[index === 3 ? 2 : 0]!.eventId]);
      expect(Object.values(uses)[0]).toMatchObject({ clicks: 1 });
      expect(markupAttributes(html, "span", "aria-label").filter(label => label === badge)).toHaveLength(1);
      assertNoPhysicalHq(html);
      for (const id of new Set(targetCards)) expect(text).not.toContain(cards[id]!.title);
    }
  }
});

it.each(["de", "en", "fr"] as const)("respects the visible HQ plan with wider turn context in %s", locale => {
  const f = angelGibsonFixture({ targetCards: [493, 432] });
  const paid = f.hand[1]!;
  const opening = apply(f.before, "runner", a => a.payload?.runnerDiscardPriceInspectionTarget === paid.id);
  const shown = applyChoices(opening, "corp", opening.pendingChoice!.options.map(o => o.id));
  const done = applyChoices(shown, "runner", ["done"]);
  const cards = Object.fromEntries(listPublicCardViews().map(c => [c.cardDefinitionId, { ...c, title: c.localizations?.[locale]?.title ?? c.title }]));
  const messages = { de, en, fr }[locale];
  const t = createTranslator({ locale, messages, namespace: "Chronicle", onError: e => { throw e; } }) as unknown as ChronicleTranslate;
  const ordinal = opening.eventLog.at(-1)!.publicPayload.turnActionOrdinalStart;
  if (typeof ordinal !== "number") throw Error("Missing HQ action ordinal");
  const badge = t("actionUse.single", { start: ordinal });
  const source = cards[angelGibsonId]!.title, discard = cards[paid.definitionId]!.title;
  const args = { source, discard, price: 5, count: 2 };
  const startText = t("details.paidHqReviewChoose", args);
  const shownText = t("details.paidHqReviewShown", { source, count: 2 });
  const doneText = t("details.paidHqReviewDone", args);
  for (const side of ["corp", "runner", "observer"] as const) {
    const context = (side === "observer" ? done.eventLog.map(toPublicEvent) : getPlayerView(done, side).publicEvents).slice(-3);
    expect(context.map(event => event.publicPayload.discardPriceHqStage)).toEqual(["choose", "shown", "done"]);
    const [start, middle, end] = context;
    // Controlled visible slice of real receipts; no synthetic server/Undo event.
    const visible = [end!];
    const cutPlan = chronicleSequencePresentation(visible, cards, locale);
    expect(cutPlan.completedHqReviews).toEqual([]);
    expect(cutPlan.diagnostics).toContainEqual(expect.objectContaining({ code: "missing_start" }));
    const emptyPlan = chronicleEventProjectionPlan(context, t, undefined, cutPlan.completedHqReviews);
    expect(emptyPlan.suppressedEventIds.has(start!.eventId)).toBe(false);
    expect(emptyPlan.suppressedEventIds.has(middle!.eventId)).toBe(false);
    expect(Object.keys(emptyPlan.actionUseByEventId).map(Number)).toEqual([start!.eventId]);
    expect(emptyPlan.actionUseByEventId[end!.eventId]).toBeUndefined();
    const standalone = chronicleEventProjectionPlan(context, t);
    expect(standalone.suppressedEventIds).toEqual(new Set([start!.eventId, middle!.eventId]));
    expect(Object.keys(standalone.actionUseByEventId).map(Number)).toEqual([end!.eventId]);
    expect(standalone.actionUseByEventId[end!.eventId]).toMatchObject({ clicks: 1, title: badge });
    const fullPlan = chronicleSequencePresentation(context, cards, locale);
    expect(fullPlan.completedHqReviews).toHaveLength(1);
    expect(chronicleEventProjectionPlan(context, t, undefined, fullPlan.completedHqReviews)).toEqual(standalone);
    const gap = chronicleEventProjectionPlan([start!, end!], t);
    expect(gap.suppressedEventIds.size).toBe(0);
    expect(gap.actionUseByEventId[end!.eventId]).toBeUndefined();
    for (const mode of ["simple", "full"] as const) {
      const render = (events: PublicGameEvent[]) => renderToStaticMarkup(
        <IntlProvider locale={locale} messages={messages} timeZone="UTC"><ChroniclePanel events={events} turnContextEvents={context} side={side} cardDetailsById={{}} cardPresentationsById={cards} displayMode="text-card" detailMode={mode} cardLanguage={locale} onFocusCard={() => {}} /></IntlProvider>,
      );
      const clipped = render(visible);
      const complete = render(context);
      for (const [html, count] of [[clipped, 0], [complete, 1]] as const) {
        const text = accessibleCreditText(html);
        expect(text.split(doneText)).toHaveLength(2);
        expect(text).not.toContain(startText);
        expect(text).not.toContain(shownText);
        expect(markupAttributes(html, "span", "aria-label").filter(label => label === badge)).toHaveLength(count);
        for (const id of [493, 432]) expect(text).not.toContain(cards[id]!.title);
        for (const id of f.targetIds) expect(html).not.toContain(id);
      }
    }
  }
});
