import { describe, it, expect } from "vitest";
import { cardSpec as helix } from "../../../packages/cards/src/specs/maintenance-window/mw_c18_priority-relay.card-spec";
import {
  applyAction,
  getLegalActions,
  hashState,
} from "../../../packages/engine/src/index";
import { CARD_DEFINITIONS } from "../../../packages/engine/src/card-definitions";
import {
  removeEverywhere,
  putCorpIceOnServer,
  putCorpRootInRemote,
} from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import { payMaintenanceEntryCost } from "../../../packages/engine/src/mechanics/maintenance-state";
import { fortFixture, apply, offered, assertReplay } from "./fixture";
import type { GameState } from "../../../packages/shared/src/index";

function root(state: GameState, definitionId = 671) {
  const id = putCorpRootInRemote(state, definitionId);
  Object.assign(state.cardInstances[id]!, { faceup: true, rezzed: true });
  return id;
}
function relay(credits: number, targetTitle = "Cerberus", donorId = 491) {
  const target = CARD_DEFINITIONS.find((c) => c.title === targetTitle)!;
  const f = fortFixture([], target.id, [donorId]);
  const source = root(f.state);
  const donor = putCorpIceOnServer(f.state, "rd", donorId);
  Object.assign(f.state.cardInstances[donor]!, { rezzed: true, faceup: true });
  f.state.corp.credits = credits;
  return { ...f, source, donor, before: structuredClone(f.state) };
}
const start = (f: ReturnType<typeof relay>) =>
  apply(
    f.state,
    offered(
      f.state,
      "runner",
      (a) => a.type === "start_run" && a.payload?.serverId === "hq",
    ),
  );
const exchange = (s: GameState) =>
  getLegalActions(s, "corp").filter(
    (a) =>
      a.type === "rez_ice" && a.payload?.iceRezDerezSourceCardId !== undefined,
  );

describe("actual complete rez transaction with optional derez and source maintenance", () => {
  it("keeps the optional state costs unpaid until a real partial reserve allocation completes", () => {
    const f = relay(1, "Millipede"),
      pool = Object.values(f.state.cardInstances).find(
        (c) => c.definitionId === 657,
      )!;
    removeEverywhere(f.state, pool.instanceId);
    f.state.corp.servers.push({
      id: "r2",
      kind: "remote",
      label: "Remote 2",
      ice: [],
      root: [pool.instanceId],
    });
    Object.assign(pool, {
      zone: { side: "corp", zone: "serverRoot", serverId: "r2" },
      rezzed: true,
      faceup: true,
      counters: { bit: 5 },
    });
    const before = structuredClone(f.state);
    let s = start(f);
    s = apply(s, exchange(s)[0]!);
    expect(s.pendingChoice?.source).toBe("corp.ice_rez_payment");
    expect(s.cardInstances[f.source]!.maintenance).toBeUndefined();
    expect(s.cardInstances[f.donor]!.rezzed).toBe(true);
    const a = offered(s, "corp", (a) => a.type === "resolve_choice"),
      result = applyAction(s, {
        matchId: s.matchId,
        side: "corp",
        actionId: a.actionId,
        clientKnownStateVersion: s.stateVersion,
        selectedChoices: {
          choiceId: s.pendingChoice!.choiceId,
          selectedOptionIds: [`ice_rez_credit:${pool.instanceId}`],
          selectedOptionAmounts: [2],
        },
      });
    if (!result.ok) throw Error(result.error.message);
    s = result.state;
    expect(s.corp.credits).toBe(0);
    expect(s.cardInstances[pool.instanceId]!.counters?.bit).toBe(
      (before.cardInstances[pool.instanceId]!.counters?.bit ?? 0) - 2,
    );
    expect(s.cardInstances[f.source]!.maintenance).toBe(true);
    expect(s.cardInstances[f.donor]!.rezzed).toBe(false);
    assertReplay(before, s);
  });

  it("quotes paid-X and the capped discount as one current price", () => {
    const f = relay(4, "Digiconda"),
      s = start(f);
    const a = exchange(s).find((a) => a.payload?.variableRezValue === 1)!;
    expect(a.costs[0]?.credits).toBe(4);
    const paid = apply(s, a);
    expect(paid.corp.credits).toBe(0);
    expect(paid.cardInstances[f.ice]!.variableIceState).toMatchObject({
      family: "x_strength",
      value: 1,
      strength: 1,
      additionalCostPaid: 1,
    });
    assertReplay(f.before, paid);
  });
  it("floors a cheaper fixed ICE at zero without credit gain", () => {
    const f = relay(0, "Wall of Static", 78),
      s = start(f),
      a = exchange(s)[0]!;
    expect(a.costs[0]?.credits).toBe(0);
    expect(a.corpIceRezPaymentQuote?.sources).toEqual([]);
    const paid = apply(s, a);
    expect(paid.corp.credits).toBe(0);
    expect(paid.cardInstances[f.donor]!.rezzed).toBe(false);
    assertReplay(f.before, paid);
  });
  it("binds one exact donor among two complete choices, excluding same-fort or printed-zero costs", () => {
    const f = relay(20),
      second = Object.values(f.state.cardInstances).find(
        (c) => c.definitionId === 491 && c.instanceId !== f.donor,
      )!.instanceId;
    removeEverywhere(f.state, second);
    f.state.corp.servers.find((s) => s.id === "hq")!.ice.unshift(second);
    Object.assign(f.state.cardInstances[second]!, {
      zone: { side: "corp", zone: "serverIce", serverId: "hq" },
      rezzed: true,
      faceup: true,
    });
    const s = start(f);
    expect(
      exchange(s).map((a) => a.payload?.iceRezDerezDonorIceId),
    ).not.toContain(second);
    expect(exchange(s).map((a) => a.payload?.iceRezDerezDonorIceId)).toContain(
      f.donor,
    );
    const zero = CARD_DEFINITIONS.find(
        (c) => c.type === "ice" && c.rezCost === 0,
      )!,
      g = relay(20, "Cerberus", zero.id);
    expect(exchange(start(g))).toEqual([]);
  });
  it("locks Flanking Run's full price before derezzing the last contributing donor ICE", () => {
    const f = relay(4, "Millipede");
    const s = apply(
      f.state,
      offered(
        f.state,
        "runner",
        (a) =>
          a.type === "play_event" &&
          a.source === f.event &&
          a.payload?.serverId === "hq",
      ),
    );
    const a = exchange(s)[0]!;
    expect(a.payload?.corpRezCostSurchargeAmount).toBe(1);
    expect(a.costs[0]?.credits).toBe(4);
    const paid = apply(s, a);
    expect(paid.corp.credits).toBe(0);
    expect(paid.cardInstances[f.donor]!.rezzed).toBe(false);
    expect(paid.eventLog.at(-1)?.publicPayload.rezCostPaid).toBe(4);
    assertReplay(f.before, paid);
  });

  it("uses the printed positive donor price before affordability, then pays every bound cost and replays", () => {
    const f = relay(8);
    let s = start(f);
    expect(exchange(s)).toHaveLength(1);
    const a = exchange(s)[0]!;
    expect(a.costs).toEqual([
      { credits: 8 },
      { maintenanceSourceCardId: f.source },
      { derezCardId: f.donor },
    ]);
    expect(a.corpIceRezPaymentQuote?.derezDiscount).toMatchObject({
      donorPrintedRezCredits: 3,
      discountCredits: 3,
    });
    s = apply(s, a);
    expect(s.corp.credits).toBe(0);
    expect(s.cardInstances[f.source]!.maintenance).toBe(true);
    expect(s.cardInstances[f.donor]!.rezzed).toBe(false);
    expect(s.cardInstances[f.ice]!.rezzed).toBe(true);
    expect(exchange(s)).toEqual([]);
    assertReplay(f.before, s);
  });
  it("offers no partial reservation or payment one credit short", () => {
    const f = relay(7),
      s = start(f),
      before = hashState(s);
    expect(exchange(s)).toEqual([]);
    expect(s.cardInstances[f.source]!.maintenance).toBeUndefined();
    expect(s.cardInstances[f.donor]!.rezzed).toBe(true);
    expect(hashState(s)).toBe(before);
  });
  it("caps the reduction at the printed limit and floors the actual target price without generating cash", () => {
    const donor = CARD_DEFINITIONS.find((c) => c.title === "Cerberus")!,
      f = relay(2, "Millipede", donor.id);
    const s = start(f),
      a = exchange(s)[0]!;
    expect(a.corpIceRezPaymentQuote?.derezDiscount?.discountCredits).toBe(
      helix.engine.fortRunWindows[0]!.maximumDiscount,
    );
    expect(a.costs[0]?.credits).toBe(0);
    const paid = apply(s, a);
    expect(paid.corp.credits).toBe(s.corp.credits);
    assertReplay(f.before, paid);
  });
  it("rejects a maintenance donor and an inactive source as current cost routes", () => {
    const f = relay(20, "Cerberus", 659);
    payMaintenanceEntryCost(f.state, f.donor);
    expect(exchange(start(f))).toEqual([]);
    const g = relay(20);
    g.state.cardInstances[g.source]!.rezzed = false;
    expect(exchange(start(g))).toEqual([]);
  });
  it("revalidates before source costs and leaves the original state intact on an invalid old offer", () => {
    const f = relay(8),
      s = start(f),
      a = exchange(s)[0]!;
    const changed = structuredClone(s);
    changed.cardInstances[f.donor]!.rezzed = false;
    const before = hashState(changed);
    const result = applyAction(changed, {
      matchId: changed.matchId,
      side: "corp",
      actionId: a.actionId,
      clientKnownStateVersion: changed.stateVersion,
    });
    expect(result.ok).toBe(false);
    expect(hashState(changed)).toBe(before);
    expect(changed.cardInstances[f.source]!.maintenance).toBeUndefined();
  });
  it("pays the printed repair cost before restoring the ordinary income action", () => {
    const f = fortFixture([]),
      s = f.corpMainState,
      source = root(s);
    payMaintenanceEntryCost(s, source);
    s.corp.credits = helix.engine.maintenance.repair.credits;
    const before = structuredClone(s);
    expect(
      getLegalActions(s, "corp").some(
        (a) => a.type === "activated_card_ability" && a.source === source,
      ),
    ).toBe(false);
    let paid = apply(
      s,
      offered(
        s,
        "corp",
        (a) => a.type === "repair_card" && a.source === source,
      ),
    );
    expect(paid.corp.credits).toBe(0);
    expect(paid.corp.clicks).toBe(s.corp.clicks - 1);
    paid = apply(
      paid,
      offered(
        paid,
        "corp",
        (a) => a.type === "activated_card_ability" && a.source === source,
      ),
    );
    expect(paid.corp.credits).toBe(
      helix.engine.abilities[0]!.effects[0]!.amount,
    );
    expect(paid.corp.clicks).toBe(s.corp.clicks - 2);
    assertReplay(before, paid);
  });
});
