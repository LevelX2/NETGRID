import { afterEach, expect, it, vi } from "vitest";
import { getPlayerView, hashState, replayEvents } from "@netgrid/engine";
import { listPublicCardViews } from "@netgrid/cards/server";
import type { GameState } from "@netgrid/shared";
import * as registry from "../../../packages/engine/src/card-implementations/registry";
import { normalMaintenanceRewardFixture } from "../../../packages/engine/src/test-fixtures/normal-maintenance-reward-fixture";
import { runnerInstallationRewardFixture } from "../../../packages/engine/src/test-fixtures/runner-installation-reward-fixture";
import { apply, applyChoice } from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import { addRezzedCorpRootForTest } from "../../../packages/engine/src/test-fixtures/index-test-helpers";
import { projectEngineEventToPublicEvent } from "../../server/src/event-projection";
import { spectatorEvent } from "../../server/src/spectator-view";
import { formatChronicleEvent } from "../features/chronicle/model/event";
import { chronicleSequencePresentation } from "../features/chronicle/model/sequence-presentation";
import { markupAttributes } from "../test-utils/markup";
import { presentation } from "../test-utils/chronicle-run-start";
import { previewResourceControlDice } from "../../../tests/cards/resource-control/fixture";
import { testCardTitle } from "../../../tests/fixtures/card-title";

afterEach(() => vi.restoreAllMocks());

function completionFixture(kind: "maintenance" | "installation", copies = 2, crash = true) {
  if (kind === "maintenance") {
    const lookup = registry.cardImplementationForDefinitionId;
    vi.spyOn(registry, "cardImplementationForDefinitionId").mockImplementation(id => {
      const rule = lookup(id);
      return id !== 694 || !rule ? rule : {
        ...rule, normalMaintenanceReward: {
          availability: "runner_installed", trigger: "first_own_normal_maintenance_completed",
          optional: true, effect: { kind: "draw_cards", amount: 2 }, visibility: "public",
        },
      };
    });
  }
  const maintenance = kind === "maintenance" ? normalMaintenanceRewardFixture(copies, false, crash) : undefined;
  const installation = kind === "installation" ? runnerInstallationRewardFixture(copies, crash) : undefined;
  const initial = maintenance?.state ?? installation!.state;
  const target = maintenance?.targets[0] ?? installation!.target;
  const sources = maintenance?.sources ?? installation!.sources;

  const amount = kind === "maintenance" ? 2 : 1;
  const prefix = kind === "maintenance" ? "normalMaintenance" : "runnerInstallation";
  const sourceDef = kind === "maintenance" ? 694 : 1228;
  return { initial, target, sources, amount, prefix, sourceDef, targetDef: initial.cardInstances[target]!.definitionId };
}

it.each((["maintenance", "installation"] as const).flatMap(kind =>
  (["top", "trash"] as const).map(disposition => [kind, disposition] as const),
))("settles %s draw followups after %s replacement (maintenance uses a controlled rule variant)", (kind, disposition) => {
  const { initial, target, sources, amount, prefix, sourceDef, targetDef } = completionFixture(kind);
  addRezzedCorpRootForTest(initial, 525, "r4", "completion-city");
  const total = amount + 1;
  let state = apply(initial, "runner", a => a.type === (kind === "maintenance" ? "repair_card" : "install_card") && a.source === target);
  expect(state.pendingChoice?.sourceCardInstanceId).toBe(sources.slice().sort()[0]);
  const states: GameState[] = [state];
  state = applyChoice(state, "runner", "draw");
  states.push(state);
  let taxes = 0, replacement: string | undefined;
  for (let budget = 0; budget < 12 && state.pendingChoice && state.pendingChoice.options.some(o => o.id === "pay_credit"); budget++) {
    state = applyChoice(state, "runner", "pay_credit");
    taxes++;
    states.push(state);
  }
  expect(taxes).toBe(total);
  expect(state.pendingChoice?.presentationKey).toBe("crash_draw");
  const option = state.pendingChoice!.options.find(o => o.id.startsWith(disposition + "_"))!;
  replacement = String(option.value).split(":")[0]!;
  state = applyChoice(state, "runner", option.id);
  states.push(state);
  expect(state.pendingChoice?.sourceCardInstanceId).toBe(sources.slice().sort()[1]);
  expect(state.eventLog.at(-1)!.publicPayload).toMatchObject({
    [prefix + "DrawStatus"]: "completed", [prefix + "DrawnCount"]: total,
    [prefix + "DrawOpenedSourceDefinitionId"]: sourceDef,
  });
  const firstCompleted = state;
  state = applyChoice(state, "runner", "decline");
  states.push(state);
  expect(state.pendingChoice).toBeUndefined();
  expect(state.pendingNormalMaintenanceRewards).toBeUndefined();
  expect(state.pendingRunnerInstallationRewards).toBeUndefined();
  expect(state.runnerDrawSequence).toBeUndefined();
  expect(state.runner.stack.includes(replacement)).toBe(disposition === "top");
  expect(state.runner.heap.includes(replacement)).toBe(disposition === "trash");
  expect(initial.runner.stack.length - state.runner.stack.length + (disposition === "top" ? 1 : 0)).toBe(total);
  expect(state.runner.grip.length - initial.runner.grip.length + 1 + (initial.runner.grip.includes(target) ? 1 : 0)).toBe(total);
  expect(state.runner.credits).toBe(states[0]!.runner.credits - taxes);
  const completed = state, cards = listPublicCardViews();
  for (const step of states) {
    const replay = replayEvents(initial, step.eventLog.slice(initial.eventLog.length));
    expect(replay.ok).toBe(true);
    expect(replay.actualFinalStateHash).toBe(hashState(step));
    for (const side of ["corp", "runner", "observer"] as const) {
      const read = (actual: GameState) => side === "observer"
        ? actual.eventLog.filter(e => e.stateVersionAfter > initial.stateVersion).map(e => spectatorEvent(projectEngineEventToPublicEvent(e)))
        : getPlayerView(actual, side).publicEvents.filter(e => e.stateVersionAfter > initial.stateVersion);
      const events = read(step);
      expect(read(replay.state)).toEqual(events);
      for (const event of events) for (const part of event.publicPayload.chronicleParts ?? [])
        expect(part).not.toHaveProperty("lastReportedStateVersion");
      if (step === completed) {
        const raw = structuredClone(events);
        const plan = chronicleSequencePresentation(events);
        expect(plan.diagnostics).toEqual([]);
        const firstOffer = events[0]!;
        expect(plan.present(firstOffer).settledReceipts?.has("completionDraw:" + kind + ":opened")).toBe(true);
        const cut = chronicleSequencePresentation(events.slice(1));
        expect(cut.diagnostics.map(d => d.code)).toContain("missing_start");
        expect(events).toEqual(raw);
        if (side !== "observer") {
          const de = presentation(cards, "de", side);
          for (const event of events)
            expect(formatChronicleEvent(event, side, { cardPresentationsById: de.cardPresentationsById }).title).toBe(de.show(event).title);
        }
      }
      for (const locale of ["de", "en", "fr"] as const) {
        const view = presentation(cards, locale, side), t = view.translate;
        for (const mode of ["simple", "medium", "full"] as const) {
          const visible = view.render(events, mode);
          const prompt = t("details." + prefix + "Draw_opened", {
            source: testCardTitle(sourceDef, locale), target: testCardTitle(targetDef, locale), amount,
          });
          expect(visible.split(prompt)).toHaveLength(step === firstCompleted || (step === states[0] && kind === "installation") ? 2 : 1);
          if (kind === "maintenance") expect(visible.split(t("details.maintenanceDrawOffer", {
            source: testCardTitle(sourceDef, locale), amount,
          }))).toHaveLength(step === states[0] ? 2 : 1);
          const paid = states[0]!.runner.credits - step.runner.credits;
          const taxText = t("details.drawTaxChoice", {
            source: testCardTitle(525, locale), subject: t(side === "runner" ? "actor.you" : "actor.runner"), credits: 1, tags: 0,
          });
          expect(visible.split(taxText)).toHaveLength(paid + 1);
          if (step === firstCompleted || step === completed) {
            const result = t("details." + prefix + "Draw_completed", {
              source: testCardTitle(sourceDef, locale), target: testCardTitle(targetDef, locale), amount: total,
            });
            expect(visible.split(result), visible).toHaveLength(2);
            for (let count = 0; count <= total; count++)
              expect(visible).not.toContain(t("details." + prefix + "Draw_pending", {
                source: testCardTitle(sourceDef, locale), target: testCardTitle(targetDef, locale), amount: count,
              }));
          }
          if (step === completed) {
            const emptyChoice = t("event.choiceResolved", { subject: "" }).replace(/^[\s:]+/u, "");
            expect(visible).not.toContain(emptyChoice);
            const clicks = initial.runner.clicks - completed.runner.clicks;
            if (clicks > 0) {
              const use = view.show(events[0]!).actionUse!;
              expect(use.clicks).toBe(clicks);
              const labelCount = (shown: typeof events) => markupAttributes(view.renderMarkup(shown, mode), "span", "aria-label").filter(label => label === use.title).length;
              expect(labelCount(events)).toBe(1);
              expect(labelCount(events.slice(1))).toBe(0);
            }
            expect(visible).not.toContain(t("details." + prefix + "Draw_opened", {
              source: testCardTitle(sourceDef, locale), target: testCardTitle(targetDef, locale), amount,
            }));
            expect(visible.split(t("details." + prefix + "Draw_declined", {
              source: testCardTitle(sourceDef, locale), target: testCardTitle(targetDef, locale), amount: 0,
            }))).toHaveLength(2);
          }
        }
      }
    }
  }
}, 30_000);

it.each((["maintenance", "installation"] as const).flatMap(kind =>
  (["draw", "decline"] as const).map(choice => [kind, choice] as const),
))("records %s %s at an empty stack without inventing a draw", (kind, choice) => {
  const f = completionFixture(kind, 1, false), { initial, prefix, sourceDef, targetDef } = f;
  for (const id of initial.runner.stack.splice(0)) {
    initial.runner.heap.push(id);
    initial.cardInstances[id]!.zone = { side: "runner", zone: "heap" };
    initial.cardInstances[id]!.faceup = true;
  }
  const offered = apply(initial, "runner", a => a.type === (kind === "maintenance" ? "repair_card" : "install_card") && a.source === f.target);
  const completed = applyChoice(offered, "runner", choice);
  expect(completed.runner.stack).toHaveLength(0);
  expect(completed.runner.grip).toEqual(offered.runner.grip);
  expect(completed.pendingChoice).toBeUndefined();
  expect(completed.eventLog.at(-1)!.publicPayload).toMatchObject({
    [prefix + "DrawStatus"]: choice === "draw" ? "completed" : "declined", [prefix + "DrawnCount"]: 0,
  });
  const replay = replayEvents(initial, completed.eventLog.slice(initial.eventLog.length));
  expect(replay.ok).toBe(true);
  expect(replay.actualFinalStateHash).toBe(hashState(completed));
  for (const side of ["runner", "corp"] as const) for (const locale of ["de", "en", "fr"] as const) {
    const view = presentation(listPublicCardViews(), locale, side);
    const events = getPlayerView(completed, side).publicEvents.filter(e => e.stateVersionAfter > initial.stateVersion);
    expect(chronicleSequencePresentation(events).diagnostics).toEqual([]);
    const result = view.translate("details." + prefix + "Draw_" + (choice === "draw" ? "completed" : "declined"), {
      source: testCardTitle(sourceDef, locale), target: testCardTitle(targetDef, locale), amount: 0,
    });
    for (const mode of ["simple", "medium", "full"] as const) expect(view.render(events, mode).split(result)).toHaveLength(2);
  }
});

it.each(["maintenance", "installation"] as const)("preserves %s draw, an independent discard and nested Corp credit allocation", kind => {
  const f = completionFixture(kind, 1, true);
  let bound: { initial: GameState; offered: GameState; firm: string } | undefined;
  for (let n = 0; n < 128; n++) {
    const initial = structuredClone(f.initial);
    initial.runner.tags = 1;
    addRezzedCorpRootForTest(initial, 525, "r4", "completion-credit-city");
    const control = addRezzedCorpRootForTest(initial, 1304, "r5", "completion-control-" + n);
    const firm = addRezzedCorpRootForTest(initial, 541, "r6", "completion-firm");
    const offered = apply(initial, "runner", a => a.type === (kind === "maintenance" ? "repair_card" : "install_card") && a.source === f.target);
    const planned = previewResourceControlDice({ state: offered, sources: [control], event: "" }, f.amount + 1);
    if (planned[0] === 2 && planned[1] === 1 && planned.slice(1).every(d => d !== 2)) {
      bound = { initial, offered, firm };
      break;
    }
  }
  expect(bound).toBeDefined();
  const { initial, offered, firm } = bound!;
  const old = initial.runner.grip.find(id => id !== f.target)!;
  expect(old).toBeDefined();
  const states: GameState[] = [offered];
  let state = applyChoice(offered, "runner", "draw"), allocations = 0, discarded = false;
  states.push(state);
  for (let budget = 0; budget < 20 && state.pendingChoice; budget++) {
    const choice = state.pendingChoice;
    if (choice.side === "corp") {
      state = applyChoice(state, "corp", "redirect_1");
      allocations++;
    } else if (choice.options.some(o => o.id === "pay_credit"))
      state = applyChoice(state, "runner", "pay_credit");
    else if (choice.presentationKey === "resource_control_discard") {
      state = applyChoice(state, "runner", choice.options.find(o => o.value === old)!.id);
      expect(discarded).toBe(false);
      discarded = true;
    } else {
      expect(choice.presentationKey).toBe("crash_draw");
      state = applyChoice(state, "runner", choice.options.find(o => o.id.startsWith("top_"))!.id);
    }
    states.push(state);
  }
  expect(discarded).toBe(true);
  expect(allocations).toBeGreaterThan(0);
  expect(state.cardInstances[firm]!.counters?.recurring_credit).toBe(allocations * 2);
  expect(state.corp.credits).toBe(initial.corp.credits);
  expect(state.runner.heap).toContain(old);
  expect(initial.runner.stack.length - state.runner.stack.length + 1).toBe(f.amount + 1);
  expect(state.pendingChoice).toBeUndefined();
  expect(state.runnerDrawSequence).toBeUndefined();
  const cards = listPublicCardViews();
  const discardedCard = cards.find(c => c.cardDefinitionId === initial.cardInstances[old]!.definitionId)!;
  for (const step of states) {
    const replay = replayEvents(initial, step.eventLog.slice(initial.eventLog.length));
    expect(replay.ok).toBe(true);
    expect(replay.actualFinalStateHash).toBe(hashState(step));
    for (const side of ["runner", "corp"] as const) {
      const events = getPlayerView(step, side).publicEvents.filter(e => e.stateVersionAfter > initial.stateVersion);
      expect(chronicleSequencePresentation(events).diagnostics).toEqual([]);
      for (const locale of ["de", "en", "fr"] as const) {
        const view = presentation(cards, locale, side), t = view.translate;
        for (const mode of ["simple", "medium", "full"] as const) {
          const visible = view.render(events, mode);
          if (step === state) {
            expect(visible.split(t("details." + f.prefix + "Draw_completed", {
              source: testCardTitle(f.sourceDef, locale), target: testCardTitle(f.targetDef, locale), amount: f.amount + 1,
            }))).toHaveLength(2);
            expect(visible.split(t("effect.namedCardDiscardedBySource", {
              subject: t(side === "runner" ? "actor.you" : "actor.runner"), source: testCardTitle(1304, locale),
              card: discardedCard.localizations?.[locale]?.title ?? discardedCard.title,
            }))).toHaveLength(2);
            expect(visible.split(t("details.creditGainRedirected", {
              subject: t(side === "corp" ? "actor.you" : "actor.corp"), sourceKnown: "yes",
              source: testCardTitle(1304, locale), target: testCardTitle(541, locale), pool: 0, redirected: 1, hosted: 2,
            }))).toHaveLength(allocations + 1);
          }
        }
      }
    }
  }
});
