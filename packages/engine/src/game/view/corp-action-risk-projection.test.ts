import { describe, it, expect } from "vitest";
import {
  createGameAfterSetup,
  getLegalActions,
  applyAction,
  createCorpTurnForecast,
} from "../../index";
import { DEMO_DECKS } from "@netgrid/shared";

function start() {
  const s = createGameAfterSetup({
    seed: "corp-turn-forecast",
    corpDeck: DEMO_DECKS.demo_corp_001,
    runnerDeck: DEMO_DECKS.demo_runner_001,
  });
  const a = getLegalActions(s, "corp")[0]!;
  const r = applyAction(s, {
    matchId: s.matchId,
    side: "corp",
    actionId: a.actionId,
    clientKnownStateVersion: s.stateVersion,
  });
  if (!r.ok || r.state.timingPoint !== "corp_action.main")
    throw Error("fixture");
  return r.state;
}

describe("Corp forecast", () => {
  it("binds to a current action and version, and stops before a draw", () => {
    const s = start(),
      f = createCorpTurnForecast(s);
    const a = getLegalActions(s, "corp").find((a) => a.type === "draw_card")!;
    expect(f.start(a.actionId)).toEqual({
      known: false,
      reason: "information_boundary",
    });
    expect(() => f.start("no-action")).toThrow("unbound_head");
    s.stateVersion++;
    expect(() => f.start(a.actionId)).toThrow("stale_request");
  });
  it("keeps branches independent and invariant under a hidden order change", () => {
    const s = start();
    const project = (state: typeof s) => {
      const original = structuredClone(state);
      const a = getLegalActions(state, "corp").find(
        (a) => a.type === "gain_credit",
      )!;
      const head = createCorpTurnForecast(state).start(a.actionId);
      if (!head.known) throw Error(head.reason);
      const next = head.continuations.find((o) => o.type === "gain_credit")!;
      const real = applyAction(state, {
        matchId: state.matchId,
        side: "corp",
        actionId: a.actionId,
        clientKnownStateVersion: state.stateVersion,
      });
      if (!real.ok) throw Error("fixture");
      const fresh = getLegalActions(real.state, "corp").find(
        (o) => o.type === "gain_credit",
      )!;
      expect(next.matches(fresh)).toBe(true);
      expect(next.matches(a)).toBe(false);
      expect(
        next.matches({
          ...fresh,
          payload: { ...fresh.payload, serverId: "rd" },
        }),
      ).toBe(false);
      expect(
        next.matches({
          ...fresh,
          costs: [...fresh.costs, { ...fresh.costs[0]!, credits: 2 }],
        }),
      ).toBe(false);
      const step = next.project();
      if (!step.known) throw Error(step.reason);
      expect(step.view.own.credits).toBe(state.corp.credits + 2);
      expect(step.view.own.clicks).toBe(state.corp.clicks - 2);
      expect(next.project()).toMatchObject({ known: true, view: step.view });
      expect(head.view.own.credits).toBe(state.corp.credits + 1);
      expect(state).toEqual(original);
      return JSON.stringify(step);
    };
    const altered = structuredClone(s);
    altered.corp.rd.reverse();
    altered.runner.grip.reverse();
    altered.runner.stack.reverse();
    expect(project(s)).toEqual(project(altered));
  });
});
