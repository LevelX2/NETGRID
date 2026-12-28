import { expect, it } from "vitest";
import { getPlayerView, hashState, replayEvents } from "@netgrid/engine";
import { listPublicCardViews } from "@netgrid/cards/server";
import type { GameState } from "@netgrid/shared";
import { add, taxedFixture, play, choose, installOption } from "../../../tests/maintenance-window/look-what-turned-up/fixture";
import { previewResourceControlDice } from "../../../tests/cards/resource-control/fixture";
import { addRezzedCorpRootForTest } from "../../../packages/engine/src/test-fixtures/index-test-helpers";
import { applyChoice } from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import { presentation } from "../test-utils/chronicle-run-start";
import { publicChronicleCardDefinitionIds } from "../features/chronicle/chronicle-public-card-ids";
import { testCardTitle } from "../../../tests/fixtures/card-title";
import { projectEngineEventToPublicEvent } from "../../server/src/event-projection";
import { spectatorEvent } from "../../server/src/spectator-view";

function installationDraw() {
  const base = taxedFixture(true);
  base.runner.tags = 1;
  add(base, 307, "old_hand");
  add(base, 307, "draw_event_one", "stack");
  add(base, 307, "draw_event_two", "stack");
  base.runner.stack = ["drawn_program", ...base.runner.stack.filter(id => id !== "drawn_program")];
  for (let n = 0; n < 128; n++) {
    const state = structuredClone(base);
    const control = addRezzedCorpRootForTest(state, 1304, "r2", "install-control-" + n);
    const firm = addRezzedCorpRootForTest(state, 541, "r3", "install-firm");
    const planned = previewResourceControlDice({ state, sources: [control], event: "prep" }, 3);
    if (planned[0] === 2 && planned.slice(1).every(d => d !== 2) && planned.includes(1))
      return { state, control, firm, planned };
  }
  throw Error("No bound installation draw fixture");
}

it.each((["old", "fresh"] as const).flatMap(discard =>
  (["trash", "top"] as const).map(disposition => [discard, disposition] as const),
))("continues an installation draw after %s discard and %s replacement", (discard, disposition) => {
  const f = installationDraw(), states: GameState[] = [play(f.state)];
  let state = states[0]!, discarded: string | undefined, replacement: string | undefined;
  let allocations = 0, taxes = 0;
  for (let budget = 0; budget < 12 && state.pendingChoice; budget++) {
    const choice = state.pendingChoice;
    if (choice.side === "corp") {
      expect(choice.source).toContain("investment_firm.credit_gain");
      state = applyChoice(state, "corp", "redirect_1");
      allocations++;
    } else if (choice.options.some(o => o.id === "pay_credit")) {
      state = applyChoice(state, "runner", "pay_credit");
      taxes++;
    } else if (choice.presentationKey === "resource_control_discard") {
      expect(discarded).toBeUndefined();
      discarded = discard === "old" ? "old_hand" : "drawn_program";
      state = applyChoice(state, "runner", choice.options.find(o => o.value === discarded)!.id);
    } else if (choice.presentationKey === "crash_draw") {
      const option = choice.options.find(o => o.id.startsWith(disposition + "_") && !String(o.value).startsWith("drawn_program:"))!;
      replacement = String(option.value).split(":")[0]!;
      state = applyChoice(state, "runner", option.id);
    } else {
      expect(choice.source).toBe("runner.draw_then_optional_grip_install");
      state = discard === "old"
        ? choose(state, [installOption(state, "drawn_program")])
        : choose(state, []);
    }
    states.push(state);
  }
  expect(state.pendingChoice).toBeUndefined();
  expect(state.runnerDrawSequence).toBeUndefined();
  expect(discarded).toBeDefined();
  expect(replacement).toBeDefined();
  expect(taxes).toBe(3);
  expect(allocations).toBe(f.planned.filter(d => d === 1).length);
  expect(state.runner.heap).toContain(discarded);
  expect(state.runner.rig.programs.includes("drawn_program")).toBe(discard === "old");
  expect(state.runner.clicks).toBe(f.state.runner.clicks - 1);
  // Three draw taxes and Corrosion's printed installation cost of three.
  expect(state.runner.credits).toBe(f.state.runner.credits - 3 - (discard === "old" ? 3 : 0));
  expect(state.eventLog.at(-1)!.publicPayload).toMatchObject({
    drawInstallSourceDefinitionId: 719, drawInstallDrawnCount: 3,
    drawInstallStatus: discard === "old" ? "installed" : "declined",
  });
  const completed = state, cards = listPublicCardViews();
  const catalog = Object.fromEntries(cards.map(c => [c.cardDefinitionId, c]));
  const read = (actual: GameState, side: "corp" | "runner" | "observer") => side === "observer"
    ? actual.eventLog.filter(e => e.stateVersionAfter > f.state.stateVersion).map(e => spectatorEvent(projectEngineEventToPublicEvent(e)))
    : getPlayerView(actual, side).publicEvents.filter(e => e.stateVersionAfter > f.state.stateVersion);
  for (const step of states) {
    const replay = replayEvents(f.state, step.eventLog.slice(f.state.eventLog.length));
    expect(replay.ok).toBe(true);
    expect(replay.actualFinalStateHash).toBe(hashState(step));
    for (const side of ["corp", "runner", "observer"] as const) {
      const events = read(step, side);
      expect(read(replay.state, side)).toEqual(events);
      const programDefinition = f.state.cardInstances.drawn_program!.definitionId;
      const programPublic = step.runner.heap.includes("drawn_program") || step.runner.rig.programs.includes("drawn_program");
      expect(events.flatMap(publicChronicleCardDefinitionIds).includes(programDefinition)).toBe(programPublic);
      if (!programPublic) expect(JSON.stringify(events)).not.toContain("drawn_program");
      const effects = events.flatMap(e => e.publicPayload.resolvedEffects ?? []);
      const publicDiscard = effects.filter(e => e.kind === "discard_cards");
      for (const e of publicDiscard) expect(e).toMatchObject({
        sourceDefinitionId: 1304, cardDefinitionId: step.cardInstances[discarded!]!.definitionId, amount: 1,
      });
      for (const locale of ["de", "en", "fr"] as const) {
        const view = presentation(cards, locale, side), t = view.translate;
        const question = t("details.drawReplacementChoiceOpened", { source: testCardTitle(369, locale) });
        const discardText = t("effect.namedCardDiscardedBySource", {
          subject: t(side === "runner" ? "actor.you" : "actor.runner"), source: testCardTitle(1304, locale),
          card: catalog[step.cardInstances[discarded!]!.definitionId]!.localizations?.[locale]?.title ?? catalog[step.cardInstances[discarded!]!.definitionId]!.title,
        });
        for (const mode of ["simple", "medium", "full"] as const) {
          const visible = view.render(events, mode);
          expect(visible.split(discardText)).toHaveLength(step.runner.heap.includes(discarded!) ? 2 : 1);
          expect(visible.split(question)).toHaveLength(step.pendingChoice?.presentationKey === "crash_draw" ? 2 : 1);
          if (!programPublic) expect(visible).not.toContain(testCardTitle(programDefinition, locale));
          if (step === completed) {
            const result = t(discard === "old" ? "details.drawInstall_installed" : "details.drawInstall_declined", {
              source: testCardTitle(719, locale), amount: 3,
              target: testCardTitle(programDefinition, locale), credits: 3,
            });
            expect(visible.split(result), visible).toHaveLength(2);
            for (const amount of [0, 1, 2]) expect(visible).not.toContain(t("details.drawInstall_drawing", {
              source: testCardTitle(719, locale), amount,
            }));
          }
        }
      }
    }
  }
});
