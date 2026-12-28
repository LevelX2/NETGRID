import { listPublicCardViews } from "@netgrid/cards/server";
import { getPlayerView, hashState, replayEvents } from "@netgrid/engine";
import { projectChronicleSequences, type GameState } from "@netgrid/shared";
import { expect, it } from "vitest";
import { resourceControlFixture, previewResourceControlDice, runResourceControlDraw } from "../../../tests/cards/resource-control/fixture";
import { addRunnerHandCard } from "../../../tests/cards/electronic-interference/fixture";
import { addRezzedCorpRootForTest } from "../../../packages/engine/src/test-fixtures/index-test-helpers";
import { apply, applyChoice } from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import { testCardTitle } from "../../../tests/fixtures/card-title";
import { projectEngineEventToPublicEvent } from "../../server/src/event-projection";
import { spectatorEvent } from "../../server/src/spectator-view";
import { presentation } from "../test-utils/chronicle-run-start";

function mixedDraw(firm: boolean) {
  for (let seed = 0; seed < 50; seed++) {
    const f = resourceControlFixture({ tagged: true, seed: "chronicle-mixed-" + seed });
    addRunnerHandCard(f.state, "mixed-crash", 369);
    f.state.runner.credits = 12;
    f.state = apply(f.state, "runner", a => a.type === "install_card" && a.source === "mixed-crash");
    const bank = firm ? addRezzedCorpRootForTest(f.state, 541, "r2", "mixed-investment") : undefined;
    const planned = previewResourceControlDice(f, 4);
    if (planned[0] === 2 && planned.slice(1).every(d => d !== 2) && (!firm || planned.includes(1)))
      return { ...f, planned, bank };
  }
  throw Error("No bound mixed draw fixture");
}

it.each(([false, true] as const).flatMap(firm =>
  (["old", "fresh"] as const).flatMap(discard =>
    (["trash", "top"] as const).map(disposition => [firm, discard, disposition] as const)),
))("keeps all outcomes with investment %s, %s discard and %s replacement", (firm, discard, disposition) => {
  const f = mixedDraw(firm), cards = listPublicCardViews();
  const catalog = Object.fromEntries(cards.map(c => [c.cardDefinitionId, c]));
  const states: GameState[] = [runResourceControlDraw(f)];
  let state = states[0]!;
  expect(state.pendingChoice!.presentationKey).toBe("resource_control_discard");
  const discarded = discard === "old"
    ? f.state.runner.grip.find(id => id !== f.event)!
    : state.runnerDrawSequence!.drawnCardIds[0]!;
  state = applyChoice(state, "runner", state.pendingChoice!.options.find(o => o.value === discarded)!.id);
  states.push(state);
  let allocations = 0;
  while (state.pendingChoice?.side === "corp") {
    expect(++allocations).toBeLessThanOrEqual(4);
    expect(state.pendingChoice.source).toContain("investment_firm.credit_gain");
    state = applyChoice(state, "corp", "redirect_1");
    states.push(state);
  }
  expect(allocations).toBe(firm ? f.planned.filter(d => d === 1).length : 0);
  expect(state.pendingChoice!.presentationKey).toBe("crash_draw");
  expect(state.pendingChoice!.options).toHaveLength(discard === "old" ? 8 : 6);
  const chosen = state.pendingChoice!.options.find(o => o.id.startsWith(disposition + "_"))!;
  const replacementTarget = String(chosen.value).split(":")[0]!;
  state = applyChoice(state, "runner", chosen.id);
  states.push(state);
  expect(state.pendingChoice).toBeUndefined();
  expect(state.runnerDrawSequence).toBeUndefined();
  expect(state.runner.heap).toContain(discarded);
  expect(state.runner.grip).not.toContain(discarded);
  expect(replacementTarget).not.toBe(discarded);
  expect(state.runner.grip).not.toContain(replacementTarget);
  expect(state.cardInstances[replacementTarget]).toMatchObject({
    faceup: disposition === "trash", rezzed: false,
    zone: { side: "runner", zone: disposition === "trash" ? "heap" : "stack" },
  });
  if (disposition === "top") expect(state.runner.stack[0]).toBe(replacementTarget);
  else expect(state.runner.heap).toContain(replacementTarget);
  expect(state.corp.credits).toBe(f.state.corp.credits + (firm ? 0 : f.planned.filter(d => d === 1).length));
  if (firm) expect(state.cardInstances[f.bank!]!.counters?.recurring_credit).toBe(allocations * 2);
  const read = (actual: GameState, side: "corp" | "runner" | "observer") => side === "observer"
    ? actual.eventLog.filter(e => e.stateVersionAfter > f.state.stateVersion).map(e => spectatorEvent(projectEngineEventToPublicEvent(e)))
    : getPlayerView(actual, side).publicEvents.filter(e => e.stateVersionAfter > f.state.stateVersion);
  for (const step of states) {
    const reached = states.slice(0, states.indexOf(step) + 1);
    const opened = new Set(reached.flatMap(s => s.pendingChoice?.side === "corp" ? [s.pendingChoice.choiceId] : [])).size;
    const pending = step.pendingChoice?.side === "corp" ? 1 : 0;
    const returned = step === state && disposition === "top" ? 1 : 0;
    const drawn = f.state.runner.stack.length - step.runner.stack.length + returned;
    expect(opened).toBe(firm ? f.planned.slice(0, drawn).filter(d => d === 1).length : 0);
    const replay = replayEvents(f.state, step.eventLog.slice(f.state.eventLog.length));
    expect(replay.ok).toBe(true);
    expect(replay.actualFinalStateHash).toBe(hashState(step));
    for (const side of ["corp", "runner", "observer"] as const) {
      const events = read(step, side);
      expect(read(replay.state, side)).toEqual(events);
      const sequences = projectChronicleSequences(events);
      expect(sequences.diagnostics).toEqual([]);
      if (step === state) {
        expect(sequences.sequences).toHaveLength(allocations + 1);
        expect(sequences.sequences.map(s => s.steps.at(-1)!.part.status))
          .toEqual(Array(allocations + 1).fill("completed"));
      }
      const effects = events.flatMap(e => e.publicPayload.resolvedEffects ?? []);
      const dice = effects.filter(e => e.reason === "resource_control_runner_draw_die");
      expect(dice.map(e => e.dieRoll)).toEqual(f.planned.slice(0, drawn));
      expect(dice.filter(e => e.randomEffectOutcome === "credit_choice")).toHaveLength(opened);
      const gains = events.flatMap(e => e.publicPayload.creditGainReplacement?.resolved ? [e.publicPayload.creditGainReplacement.resolved] : []);
      expect(gains).toHaveLength(opened - pending);
      for (const gain of gains) expect(gain).toMatchObject({
        sourceDefinitionId: 1304, requestedCredits: 1, poolCredits: 0,
        redirectedCredits: 1, hostedCredits: 2, targetDefinitionId: 541,
      });
      const draws = effects.filter(e => e.kind === "draw_cards" && e.side === "runner");
      expect(draws.every(e => e.sourceDefinitionId === 307)).toBe(true);
      expect(draws.reduce((sum, e) => sum + e.amount!, 0)).toBe(drawn);
      const discards = effects.filter(e => e.kind === "discard_cards");
      expect(discards).toMatchObject(step === states[0] ? [] : [{
        sourceDefinitionId: 1304, cardDefinitionId: step.cardInstances[discarded]!.definitionId, amount: 1,
      }]);
      for (const id of f.state.runner.stack) expect(JSON.stringify(events)).not.toContain(id);
      for (const e of events) expect(e.publicPayload).not.toHaveProperty("crashEverettDrawnCardCount");
      for (const locale of ["de", "en", "fr"] as const) {
        const view = presentation(cards, locale, side), t = view.translate;
        const triggered = t("details.resourceControlCreditTriggered", { source: testCardTitle(1304, locale), die: 1 });
        const question = t("details.drawReplacementChoiceOpened", { source: testCardTitle(369, locale) });
        const openGain = firm ? t("details.creditGainChoiceOpened", {
          subject: "", sourceKnown: "yes", source: testCardTitle(1304, locale),
          target: testCardTitle(541, locale), amount: 1,
        }).replace(/^\s*:\s*/u, "") : undefined;
        const gainText = firm ? t("details.creditGainRedirected", {
          subject: t(side === "corp" ? "actor.you" : "actor.corp"),
          sourceKnown: "yes", source: testCardTitle(1304, locale), target: testCardTitle(541, locale),
          pool: 0, redirected: 1, hosted: 2,
        }) : undefined;
        const discardText = t("effect.namedCardDiscardedBySource", {
          subject: t(side === "runner" ? "actor.you" : "actor.runner"),
          source: testCardTitle(1304, locale), card: catalog[step.cardInstances[discarded]!.definitionId]!.title,
        });
        const replacement = disposition === "top"
          ? t("details.drawReplacementReturned", { source: testCardTitle(369, locale) })
          : t("effect.namedCardTrashedBySource", {
              subject: t(side === "runner" ? "actor.you" : "actor.runner"),
              source: testCardTitle(369, locale), card: catalog[state.cardInstances[replacementTarget]!.definitionId]!.title,
            });
        for (const mode of ["simple", "medium", "full"] as const) {
          const visible = view.render(events, mode);
          expect(visible.split(discardText)).toHaveLength(step === states[0] ? 1 : 2);
          expect(visible.split(triggered)).toHaveLength(1 + opened);
          if (gainText) expect(visible.split(gainText), visible).toHaveLength(1 + gains.length);
          if (openGain) expect(visible.split(openGain), visible).toHaveLength(step.pendingChoice?.side === "corp" ? 2 : 1);
          if (firm && step === state) expect(visible).not.toContain({
            de: "Credit-Gewinn ist noch offen", en: "credit gain is pending", fr: "gain de crédit est en attente",
          }[locale]);
          expect(visible.split(replacement)).toHaveLength(step === state ? 2 : 1);
          expect(visible.split(question)).toHaveLength(step.pendingChoice?.presentationKey === "crash_draw" ? 2 : 1);
        }
      }
    }
  }
});
