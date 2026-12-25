import { describe, it, expect } from "vitest";
import {
  createGameAfterSetup,
  getLegalActions,
  getPlayerView,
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
  it("binds installation, rez and actual collection to the same campaign", () => {
    let state = createGameAfterSetup({
      seed: "corp-income-test",
      corpDeck: {
        ...DEMO_DECKS.demo_corp_001,
        id: "corp-income",
        cards: [...DEMO_DECKS.demo_corp_001.cards, { id: 521, quantity: 1 }],
      },
      runnerDeck: DEMO_DECKS.demo_runner_001,
    });
    function play(actionId: string) {
      const r = applyAction(state, {
        matchId: state.matchId,
        side: "corp",
        actionId,
        clientKnownStateVersion: state.stateVersion,
      });
      if (!r.ok) throw Error(r.error.message);
      state = r.state;
    }
    play(
      getLegalActions(state, "corp").find((a) => a.type === "mandatory_draw")!
        .actionId,
    );
    const card = Object.values(state.cardInstances).find(
      (c) => c.definitionId === 521,
    )!;
    if (!state.corp.hq.includes(card.instanceId)) {
      state.corp.rd = state.corp.rd.filter((i) => i !== card.instanceId);
      state.corp.hq.push(card.instanceId);
      card.zone = { side: "corp", zone: "hq" };
    }
    const install = getLegalActions(state, "corp").find(
      (a) =>
        a.type === "install_card" &&
        a.source === card.instanceId &&
        a.payload?.serverId === "new_remote",
    )!;
    const start = createCorpTurnForecast(state, true).start(install.actionId);
    if (!start.known) throw Error(start.reason);
    const rez = start.continuations.find(
      (x) => x.type === "rez_card" && x.source === card.instanceId,
    )!;
    const ready = rez.project();
    if (!ready.known) throw Error(ready.reason);
    const take = ready.continuations.find(
      (x) => x.activation === "payout" && x.source === card.instanceId,
    )!;
    const paid = take.project();
    if (!paid.known) throw Error(paid.reason);
    expect(paid.view.own.credits).toBe(ready.view.own.credits + 2);
    expect(paid.view.own.clicks).toBe(ready.view.own.clicks - 1);
    const runnerBefore = getPlayerView(state, "runner");
    expect(JSON.stringify(runnerBefore)).not.toContain(
      JSON.stringify(card.instanceId),
    );
    play(install.actionId);
    const zone = state.cardInstances[card.instanceId]!.zone;
    if (zone.side !== "corp" || zone.zone !== "serverRoot")
      throw Error("expected native root installation");
    const concealed = getPlayerView(state, "runner").servers.find(
      (s) => s.id === zone.serverId,
    )!.root[0]!;
    expect(concealed.known).toBe(false);
    expect(concealed.definitionId).toBeUndefined();
    expect(concealed.instanceId).toBe(`h${zone.serverId}.r0`);
    expect(concealed).not.toHaveProperty("title");
    const installedRef =
      state.cardInstances[card.instanceId]!.publicInstallation;
    expect(installedRef).toMatch(/^installed-position-v2:\d+$/);
    expect(
      getPlayerView(state, "corp").servers.find((s) => s.id === zone.serverId)!
        .root[0],
    ).toMatchObject({ instanceId: card.instanceId, definitionId: 521 });
    play(getLegalActions(state, "corp").find(rez.matches)!.actionId);
    expect(state.cardInstances[card.instanceId]!.publicInstallation).toBe(
      installedRef,
    );
    const runnerAfterRez = getPlayerView(state, "runner");
    expect(
      runnerAfterRez.servers.find((s) => s.id === zone.serverId)!.root[0],
    ).toMatchObject({
      known: true,
      instanceId: installedRef,
      definitionId: 521,
    });
    expect(JSON.stringify(runnerAfterRez)).not.toContain(
      JSON.stringify(card.instanceId),
    );
    const actual = getLegalActions(state, "corp").find(take.matches)!;
    expect(
      take.matches({
        ...actual,
        payload: { ...actual.payload, gainCreditsAmount: 3 },
      }),
    ).toBe(false);
    expect(createCorpTurnForecast(state).start(actual.actionId)).toEqual({
      known: false,
      reason: "outside_forecast",
    });
    play(actual.actionId);
    expect(state.corp.credits).toBe(paid.view.own.credits);
    expect(state.corp.clicks).toBe(paid.view.own.clicks);
  });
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
