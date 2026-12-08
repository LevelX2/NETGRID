import { afterEach, expect, it } from "vitest";
import { chooseRunnerAction } from "../index";
import {
  resetResidentPlanPortfolioMemory,
  residentPlanPortfolioSnapshot,
} from "../plans/resident-plan-portfolio-memory";
import {
  getLegalActions,
  getPlayerView,
  validateGameState,
} from "../../../engine/src/index";
import { AI_HINTS_BY_CARD } from "../ai-hints";
import {
  apply,
  replayMatches,
  fixture,
} from "../../../../tests/maintenance-window/reactive-trace/fixture";
import {
  input,
  nativeBoundTrace,
} from "../../../../tests/maintenance-window/reactive-trace/ai-fixture";
afterEach(resetResidentPlanPortfolioMemory);
it("establishes five actual scored Corp points before the native urgent Run, with a real zero-point control", () => {
  const urgent = fixture(461, true, "modern_open", true);
  const ordinary = fixture(461, true);
  expect(validateGameState(urgent.state)).toEqual({ ok: true, errors: [] });
  expect(
    urgent.state.corp.scoreArea
      .map((id) => urgent.state.cardInstances[id]!.definitionId)
      .sort(),
  ).toEqual([599, 617]);
  expect(getPlayerView(urgent.state, "corp").own.agendaPoints).toBe(5);
  expect(input(urgent.state).playerView.opponent.agendaPoints).toBe(5);
  expect(getPlayerView(ordinary.state, "corp").own.agendaPoints).toBe(0);
  expect(ordinary.state.corp.scoreArea).toEqual([]);
  replayMatches(urgent.initial, urgent.state);
});
it.each([false, true])(
  "keeps the real Run owner and makes a bounded current reaction (automatic success=%s)",
  (crash) => {
    const { f, origin, current, state: opened } = nativeBoundTrace(crash);
    let state = opened;
    const q = current.playerView.trace!.startReactionQuote!;
    expect(AI_HINTS_BY_CARD.get(644)?.functionSignals).toContain(
      "defense.trace_defense",
    );
    expect(q.automaticSuccess).toBe(crash);
    expect(q.successExposure).toEqual({ kind: "tags", amount: crash ? 2 : 1 });
    const d = chooseRunnerAction(current),
      offer = getLegalActions(state, "runner").find(
        (a) => a.actionId === d.actionId,
      )!;
    const p = residentPlanPortfolioSnapshot(current)!;
    expect(d.fallbackUsed || d.timeoutUsed).toBe(false);
    expect(p.rootForegroundInstanceId).toBe(origin.rootForegroundInstanceId);
    expect(p.executorInstanceId).toBe(origin.executorInstanceId);
    expect(
      p.instances.find((x) => x.instanceId === p.rootForegroundInstanceId)
        ?.moduleId,
    ).toBe("runner.contest_remote");
    expect(
      p.instances.find((x) => x.instanceId === p.executorInstanceId)?.moduleId,
    ).toBe("runner.contest_remote");
    expect(offer.actionId).toBe(q.actionId);
    expect(d.selectedChoices?.selectedOptionIds).toEqual([
      crash ? q.options[0]!.optionId : "pass",
    ]);
    state = apply(state, offer, d.selectedChoices);
    expect(state.runner.heap.includes(f.transmitter)).toBe(crash);
    expect(state.runner.tags).toBe(0);
    expect(state.trace?.status).toBe(crash ? undefined : "corp_bid");
    if (crash) {
      const next = input(state),
        follow = chooseRunnerAction(next),
        nextOffer = getLegalActions(state, "runner").find(
          (a) => a.actionId === follow.actionId,
        )!;
      expect(follow.fallbackUsed || follow.timeoutUsed).toBe(false);
      expect(
        residentPlanPortfolioSnapshot(next)!.rootForegroundInstanceId,
      ).toBe(origin.rootForegroundInstanceId);
      state = apply(state, nextOffer, follow.selectedChoices);
    }
    replayMatches(f.initial, state);
  },
);
