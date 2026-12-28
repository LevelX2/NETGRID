import { expect, it } from "vitest";
import { getPlayerView, hashState, replayEvents } from "@netgrid/engine";
import { listPublicCardViews } from "@netgrid/cards/server";
import type { GameState } from "@netgrid/shared";
import { firstDamageRewardFixture } from "../../../packages/engine/src/test-fixtures/first-damage-reward-fixture";
import { addRezzedCorpRootForTest } from "../../../packages/engine/src/test-fixtures/index-test-helpers";
import { chronicleSequencePresentation } from "../features/chronicle/model/sequence-presentation";
import { paidStressTestFixture } from "../../../packages/engine/src/test-fixtures/paid-stress-test";
import { apply, applyChoice, moveRunnerCardCopyToGrip } from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import { projectEngineEventToPublicEvent } from "../../server/src/event-projection";
import { spectatorEvent } from "../../server/src/spectator-view";
import { presentation } from "../test-utils/chronicle-run-start";
import { markupAttributes } from "../test-utils/markup";
import { testCardTitle } from "../../../tests/fixtures/card-title";

it.each(([1, 2] as const).flatMap(copies =>
  (["redirect_0", "redirect_1"] as const).map(allocation => [copies, allocation] as const),
))("settles %s pharmacy rewards after %s before paying the parent once", (copies, allocation) => {
  const f = paidStressTestFixture(copies, true), { initial } = f;
  let state = apply(initial, "runner", a => a.type === "play_event" && a.source === f.event);
  const states: GameState[] = [state];
  expect(state.runner.credits).toBe(0);
  expect(state.executionStack?.map(frame => frame.kind)).toEqual(["on_play_damage"]);
  const source = state.pendingChoice!.sourceCardInstanceId;
  state = applyChoice(state, "runner", "draw");
  states.push(state);
  expect(state.runner.credits).toBe(0);
  expect(state.pendingChoice?.side).toBe("corp");
  expect(state.executionStack?.map(frame => frame.kind)).toEqual(["on_play_damage", "first_damage_draw"]);
  state = applyChoice(state, "corp", allocation);
  states.push(state);
  const firstCompleted = state;
  if (copies === 2) {
    expect(state.runner.credits).toBe(0);
    expect(state.pendingChoice?.sourceCardInstanceId).not.toBe(source);
    expect(state.eventLog.at(-1)!.publicPayload).toMatchObject({
      firstDamageDrawStatus: "completed", firstDamageDrawnCount: 1,
      firstDamageDrawOpenedSourceDefinitionId: 732,
    });
    state = applyChoice(state, "runner", "decline");
    states.push(state);
  }
  expect(state.runner.credits).toBe(5);
  expect(state.runner.clicks).toBe(initial.runner.clicks - 1);
  expect(state.runner.grip).toHaveLength(initial.runner.grip.length - 2);
  expect(state.pendingChoice).toBeUndefined();
  expect(state.pendingFirstDamageRewards).toBeUndefined();
  expect(state.runnerDrawSequence).toBeUndefined();
  expect(state.executionStack).toBeUndefined();
  expect(state.cardInstances[f.firm]!.counters?.recurring_credit ?? 0).toBe(allocation === "redirect_1" ? 2 : 0);
  const completed = state;
  const next = apply(state, "runner", a => a.type === "gain_credit");
  expect(next.runner.credits).toBe(6);
  states.push(next);
  const cards = listPublicCardViews();
  for (const step of states) {
    const replay = replayEvents(initial, step.eventLog.slice(initial.eventLog.length));
    expect(replay.ok).toBe(true);
    expect(replay.actualFinalStateHash).toBe(hashState(step));
    const loaded: GameState = JSON.parse(JSON.stringify(step));
    expect(hashState(loaded)).toBe(hashState(step));
    for (const side of ["corp", "runner", "observer"] as const) {
      const read = (actual: GameState) => side === "observer"
        ? actual.eventLog.filter(e => e.stateVersionAfter > initial.stateVersion).map(e => spectatorEvent(projectEngineEventToPublicEvent(e)))
        : getPlayerView(actual, side).publicEvents.filter(e => e.stateVersionAfter > initial.stateVersion);
      const events = read(step);
      expect(read(replay.state)).toEqual(events);
      expect(read(loaded)).toEqual(events);
      const effects = events.flatMap(e => e.publicPayload.resolvedEffects ?? []);
      expect(effects.filter(e => e.sourceDefinitionId === 730).map(e => [e.kind, e.amount])).toEqual(
        step === completed || step === next ? [["damage", 2], ["gain_credits", 5]] : [["damage", 2]],
      );
      for (const locale of ["de", "en", "fr"] as const) {
        const view = presentation(cards, locale, side), t = view.translate;
        const opened = t("details.firstDamageDraw_opened", { source: testCardTitle(732, locale), amount: 1 });
        for (const mode of ["simple", "medium", "full"] as const) {
          const html = view.renderMarkup(events, mode), visible = view.render(events, mode);
          expect(markupAttributes(html, "span", "data-credit-amount").filter(n => n === "5")).toHaveLength(step.runner.credits >= 5 ? 1 : 0);
          if (step === firstCompleted || step === completed || step === next) {
            expect(visible.split(t("details.firstDamageDraw_completed", { source: testCardTitle(732, locale), amount: 1 }))).toHaveLength(2);
            expect(visible).not.toContain(t("details.firstDamageDraw_pending", { source: testCardTitle(732, locale), amount: 1 }));
            expect(visible.split(opened)).toHaveLength(copies === 2 && step === firstCompleted ? 2 : 1);
          }
          if (step === completed || step === next) {
            expect(visible).not.toContain(t("event.choiceResolved", { subject: "" }).replace(/^[\s:]+/u, ""));
            if (copies === 2) expect(visible.split(t("details.firstDamageDraw_declined", { source: testCardTitle(732, locale), amount: 0 }))).toHaveLength(2);
          }
        }
      }
    }
  }
});


it.each(["draw", "decline"] as const)("keeps the explicit zero result for an empty-stack %s", answer => {
  const { initial, event } = paidStressTestFixture(1, false);
  for (const id of initial.runner.stack.splice(0)) {
    initial.runner.heap.push(id);
    initial.cardInstances[id]!.zone = { side: "runner", zone: "heap" };
    initial.cardInstances[id]!.faceup = true;
  }
  const offered = apply(initial, "runner", a => a.type === "play_event" && a.source === event);
  const completed = applyChoice(offered, "runner", answer);
  expect(completed.runner.grip).toHaveLength(offered.runner.grip.length);
  expect(completed.runner.credits).toBe(5);
  expect(completed.eventLog.at(-1)!.publicPayload).toMatchObject({
    firstDamageDrawStatus: answer === "draw" ? "completed" : "declined", firstDamageDrawnCount: 0,
  });
  const replay = replayEvents(initial, completed.eventLog.slice(initial.eventLog.length));
  expect(replay.ok).toBe(true);
  expect(replay.actualFinalStateHash).toBe(hashState(completed));
  const cards = listPublicCardViews();
  for (const side of ["corp", "runner", "observer"] as const) {
    const events = side === "observer"
      ? completed.eventLog.slice(initial.eventLog.length).map(e => spectatorEvent(projectEngineEventToPublicEvent(e)))
      : getPlayerView(completed, side).publicEvents.filter(e => e.stateVersionAfter > initial.stateVersion);
    expect(chronicleSequencePresentation(events).diagnostics).toEqual([]);
    for (const locale of ["de", "en", "fr"] as const) {
      const view = presentation(cards, locale, side), t = view.translate, source = testCardTitle(732, locale);
      for (const mode of ["simple", "medium", "full"] as const) {
        const text = view.render(events, mode);
        expect(text).not.toContain(t("details.firstDamageDraw_opened", { source, amount: 1 }));
        expect(text.split(t("details.firstDamageDraw_" + (answer === "draw" ? "completed" : "declined"), { source, amount: 0 }))).toHaveLength(2);
      }
    }
  }
});

it.each(["top", "trash"] as const)("settles the damage reward after native taxes and %s replacement", disposition => {
  const f = firstDamageRewardFixture(2, { crash: true, seed: "pharmacy-mixed-0" }), initial = f.state;
  const event = moveRunnerCardCopyToGrip(initial, 730);
  addRezzedCorpRootForTest(initial, 525, "r4", "first-damage-city");
  addRezzedCorpRootForTest(initial, 1304, "r5", "first-damage-control");
  const firm = addRezzedCorpRootForTest(initial, 541, "r6", "first-damage-firm");
  let state = apply(initial, "runner", a => a.type === "play_event" && a.source === event);
  const states: GameState[] = [state];
  const credits = state.runner.credits;
  state = applyChoice(state, "runner", "draw");
  states.push(state);
  let taxes = 0, allocations = 0;
  for (let budget = 0; budget < 8 && state.pendingChoice?.presentationKey !== "crash_draw"; budget++) {
    if (state.pendingChoice?.options.some(o => o.id === "pay_credit")) {
      state = applyChoice(state, "runner", "pay_credit");
      taxes++;
    } else if (state.pendingChoice?.side === "corp") {
      state = applyChoice(state, "corp", "redirect_1");
      allocations++;
    } else throw Error("first_damage_mixed_choice_unexpected");
    states.push(state);
  }
  expect(taxes).toBe(2);
  expect(allocations).toBeGreaterThan(0);
  expect(state.cardInstances[firm]!.counters?.recurring_credit).toBe(allocations * 2);
  expect(state.pendingChoice?.presentationKey).toBe("crash_draw");
  const option = state.pendingChoice!.options.find(o => o.id.startsWith(disposition + "_"))!;
  const replacement = String(option.value).split(":")[0]!;
  state = applyChoice(state, "runner", option.id);
  states.push(state);
  expect(state.eventLog.at(-1)!.publicPayload).toMatchObject({ firstDamageDrawStatus: "completed", firstDamageDrawnCount: 2, firstDamageDrawOfferedAmount: 1 });
  const firstCompleted = state;
  expect(state.runner.credits).toBe(credits - 2);
  state = applyChoice(state, "runner", "decline");
  states.push(state);
  expect(state.runner.credits).toBe(credits - 2 + 5);
  expect(state.executionStack).toBeUndefined();
  expect(state.runner.stack.includes(replacement)).toBe(disposition === "top");
  expect(state.runner.heap.includes(replacement)).toBe(disposition === "trash");
  const cards = listPublicCardViews();
  for (const step of states) {
    const replay = replayEvents(initial, step.eventLog.slice(initial.eventLog.length));
    expect(replay.ok).toBe(true);
    expect(replay.actualFinalStateHash).toBe(hashState(step));
    for (const side of ["corp", "runner", "observer"] as const) {
      const events = side === "observer"
        ? step.eventLog.slice(initial.eventLog.length).map(e => spectatorEvent(projectEngineEventToPublicEvent(e)))
        : getPlayerView(step, side).publicEvents.filter(e => e.stateVersionAfter > initial.stateVersion);
      const plan = chronicleSequencePresentation(events);
      expect(plan.diagnostics).toEqual([]);
      if (step === state) {
        const original = structuredClone(events);
        const cut = chronicleSequencePresentation(events.slice(1));
        expect(cut.diagnostics.map(d => d.code)).toContain("missing_start");
        expect(events).toEqual(original);
      }
      if (step !== firstCompleted && step !== state) continue;
      for (const locale of ["de", "en", "fr"] as const) {
        const view = presentation(cards, locale, side), t = view.translate, source = testCardTitle(732, locale);
        for (const mode of ["simple", "medium", "full"] as const) {
          const text = view.render(events, mode);
          expect(text).not.toContain(t("details.firstDamageDraw_pending", { source, amount: 0 }));
          expect(text).not.toContain(t("details.firstDamageDraw_pending", { source, amount: 2 }));
          expect(text.split(t("details.firstDamageDraw_completed", { source, amount: 2 }))).toHaveLength(2);
          expect(text.split(t("details.firstDamageDraw_opened", { source, amount: 1 }))).toHaveLength(step === firstCompleted ? 2 : 1);
          const tax = t("details.drawTaxChoice", { source: testCardTitle(525, locale), subject: t(side === "runner" ? "actor.you" : "actor.runner"), credits: 1, tags: 0 });
          expect(text.split(tax)).toHaveLength(3);
        }
      }
    }
  }
});
