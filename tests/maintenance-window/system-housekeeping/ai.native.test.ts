import { afterEach, expect, it } from "vitest";
import { chooseCorpAction } from "../../../packages/ai/src/index";
import { resetResidentPlanPortfolioMemory } from "../../../packages/ai/src/plans/resident-plan-portfolio-memory";
import { currentCorpHandArchiveChoiceFacts } from "../../../packages/ai/src/corp/hand-management/hand-archive-choice-facts";
import {
  corpHandArchiveFunctionSignals,
  selectedCorpHandArchiveOptions,
} from "../../../packages/ai/src/corp/hand-management/hand-archive-owner";
import { buildCorpVirusPressureSignals } from "../../../packages/ai/src/corp/virus-pressure/virus-pressure-signals";
import {
  getLegalActions,
  type GameState,
} from "../../../packages/engine/src/index";
import {
  candidates,
  exactHq,
  input,
} from "../repair-reactive-group/ai-fixture";
import {
  apply,
  assertReplay,
  fixture,
  offer,
  operation,
  trimRd,
} from "./fixture";
afterEach(resetResidentPlanPortfolioMemory);

function decision(state: GameState, owner: string) {
  const i = input(state, "corp"),
    d = chooseCorpAction(i);
  expect(d.fallbackUsed || d.timeoutUsed).toBe(false);
  const debug = d.decisionDebug!.planFirstDecision!;
  expect(debug.selectedPlan?.moduleId).toBe(owner);
  expect(debug.route).toMatchObject({
    actionId: d.actionId,
    stepId: debug.selectedStep.stepId,
    planInstanceId: debug.selectedStep.planInstanceId,
  });
  const a = offer(state, "corp", (a) => a.actionId === d.actionId);
  return { i, d, debug, a, after: apply(state, a, d.selectedChoices) };
}

it("the native Virus owner chooses the exact affected location without claiming the other mode or other counters", () => {
  const f = fixture();
  exactHq(f.state, [f.source]);
  f.state.corp.clicks = 1;
  f.state.purgeableRunnerVirusCounters = { corp: { pipe: 5 } };
  const i = input(f.state, "corp"),
    cs = candidates(i);
  const purge = operation(f.state, f.source, "purge_location", "corp");
  const signals = buildCorpVirusPressureSignals(i);
  expect(
    signals.find((s) => s.actionId === purge.actionId)?.virusCounters,
  ).toBe(5);
  for (const a of getLegalActions(f.state, "corp").filter(
    (a) => a.source === f.source && a.actionId !== purge.actionId,
  ))
    expect(
      signals.find((s) => s.actionId === a.actionId)?.virusCounters ?? 0,
    ).toBe(0);
  expect(
    cs.find((c) => c.actionId === purge.actionId)?.semanticActionType,
  ).toBe("counter.purge_virus");
  expect(
    cs.find((c) => c.actionId === purge.actionId)?.functionalEffects,
  ).toEqual([]);
  const before = structuredClone(f.state);
  const s = decision(before, "corp.respond_to_virus_pressure");
  expect(s.a.actionId).toBe(purge.actionId);
  expect(s.after.purgeableRunnerVirusCounters?.corp).toEqual({});
  expect(s.after.corp.hq).toHaveLength(before.corp.hq.length);
  assertReplay(before, s.after);
});

it("does not claim zero net HQ growth and still resolves the real private bottom choice through Hand", () => {
  const f = fixture();
  exactHq(f.state, [f.source]);
  const before = structuredClone(f.state);
  const drawMode = operation(before, f.source, "draw_bottom");
  const current = input(before, "corp");
  expect(corpHandArchiveFunctionSignals(current, candidates(current)).some(
    (signal) => signal.actionIds?.includes(drawMode.actionId),
  )).toBe(false);
  const opened = apply(before, drawMode);
  const choice = opened.pendingChoice!;
  const s = decision(opened, "corp.hand_and_agenda_management");
  expect(s.d.selectedChoices?.choiceId).toBe(choice.choiceId);
  const ids = s.d.selectedChoices!.selectedOptionIds;
  expect(ids).toHaveLength(1);
  if (!Array.isArray(ids))
    throw Error("Expected an exact selected-option array");
  expect(s.after.corp.rd.at(-1)).toBe(ids[0]);
  expect(s.after.corp.hq).toHaveLength(before.corp.hq.length);
  assertReplay(before, s.after);
});

it("the Hand choice fails closed without exact source/options/state/executor; a losing draw is not a voluntary route", () => {
  const f = fixture();
  let state = apply(f.state, operation(f.state, f.source));
  const i = input(state, "corp"),
    action = i.legalActions.find((a) => a.type === "resolve_choice")!;
  expect(currentCorpHandArchiveChoiceFacts(i, action).cards).toHaveLength(
    state.corp.hq.length,
  );
  expect(() => selectedCorpHandArchiveOptions(i, action, undefined)).toThrow();
  for (const kind of ["source", "options", "stale"] as const) {
    const changed = structuredClone(i);
    const a = changed.legalActions.find((a) => a.actionId === action.actionId)!;
    if (kind === "source") changed.playerView.own.heapOrArchives = [];
    if (kind === "options") changed.playerView.pendingChoice!.options.pop();
    if (kind === "stale") a.expiresAtStateVersion++;
    expect(() => currentCorpHandArchiveChoiceFacts(changed, a)).toThrow();
  }
  exactHq(f.state, [f.source]);
  trimRd(f.state, 1);
  f.state.corp.clicks = 1;
  const shortInput = input(f.state, "corp");
  const losing = operation(f.state, f.source);
  expect(losing.payload?.corpZoneTransitionProjectionResolution).toBe(
    "corp_deckout_before_completion",
  );
  expect(
    corpHandArchiveFunctionSignals(shortInput, candidates(shortInput)).some(
      (s) => s.actionIds?.includes(losing.actionId),
    ),
  ).toBe(false);
  const d = chooseCorpAction(shortInput);
  const chosen = offer(f.state, "corp", (a) => a.actionId === d.actionId);
  expect(chosen.payload?.virusHandMode).not.toBe("draw_bottom");
});
