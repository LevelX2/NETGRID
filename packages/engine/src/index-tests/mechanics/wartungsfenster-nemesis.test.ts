import { expect, it } from "vitest";
import type { GameState } from "@netgrid/shared";
import { getLegalActions, getPlayerView, hashState, replayEvents } from "../../index";
import { applyChoice } from "../../test-fixtures/mechanic-smoke-fixtures";
import { setupNemesis, successfulNemesisRun } from "../../test-fixtures/nemesis-defense-center-fixture";

function replay(before: GameState, after: GameState) {
  expect(replayEvents(before, after.eventLog.slice(before.eventLog.length))).toMatchObject({
    ok: true,
    actualFinalStateHash: hashState(after),
  });
}

it("revalidates strength per copy on the physically attacked central fort", () => {
  const f = setupNemesis(1);
  const state = successfulNemesisRun(f.state, f.event);
  expect(state.pendingChoice?.source).toBe("successful_run.corp_ice_strain");
  expect(state.run?.attackedServerId).toBe("rd");
  expect(f.sources).toContain(state.pendingChoice?.sourceCardInstanceId);
  expect(state.run?.breach).toBeUndefined();
  expect(state.pendingChoice?.options.map((o) => o.id)).toEqual([
    "decline", `credit:${f.ice}`, `trace:${f.ice}`,
  ]);
  const before = hashState(state);
  expect(() => applyChoice(state, "corp", `credit:${f.outside}`)).toThrow();
  expect(hashState(state)).toBe(before);
  const next = applyChoice(state, "corp", `credit:${f.ice}`);
  expect(next.runner.credits).toBe(Math.max(0, state.runner.credits - 2));
  expect(next.cardInstances[f.ice]!.counters?.strain).toBe(2);
  expect(next.cardInstances[f.outside]!.counters?.strain).toBeUndefined();
  expect(next.pendingChoice).toBeUndefined();
  expect(next.run?.breach).toBeDefined();
  expect(getLegalActions(next, "runner").some((a) => a.type === "access_card")).toBe(true);
  replay(f.state, next);
});

it("resumes the second still-eligible source after the ordinary Trace before creating access", () => {
  const f = setupNemesis(2, 2, 2);
  let state = successfulNemesisRun(f.state, f.event);
  const source = state.pendingChoice!.sourceCardInstanceId;
  state = applyChoice(state, "corp", `trace:${f.ice}`);
  expect(state.cardInstances[f.ice]!.counters?.strain).toBe(1);
  expect(state.trace?.traceLimit).toBe(3);
  expect(state.run?.breach).toBeUndefined();
  for (let i = 0; state.trace && i < 10; i++) {
    const choice = state.pendingChoice!;
    const option = choice.options.find((o) => o.id === "bid_0" || o.id === "pass" || o.id === "no_base_link")!;
    expect(option).toBeDefined();
    state = applyChoice(state, choice.side, option.id);
  }
  expect(state.trace).toBeUndefined();
  expect(state.runner.tags).toBe(1);
  expect(state.pendingChoice?.source).toBe("successful_run.corp_ice_strain");
  expect(state.pendingChoice?.sourceCardInstanceId).not.toBe(source);
  const next = applyChoice(state, "corp", "decline");
  expect(next.runner.tags).toBe(1);
  expect(next.cardInstances[f.ice]!.counters?.strain).toBe(1);
  expect(next.run?.breach).toBeDefined();
  expect(getPlayerView(next, "runner").pendingChoice).toBeUndefined();
  replay(f.state, next);
});

it("does not react to zero strength even when a different fort has eligible ICE", () => {
  const f = setupNemesis(0);
  const state = successfulNemesisRun(f.state, f.event);
  expect(state.pendingChoice).toBeUndefined();
  expect(state.trace).toBeUndefined();
  expect(state.run?.breach).toBeDefined();
  expect(state.runner.credits).toBe(f.state.runner.credits - 2);
  expect(state.cardInstances[f.ice]!.counters?.strain).toBe(2);
  replay(f.state, state);
});
