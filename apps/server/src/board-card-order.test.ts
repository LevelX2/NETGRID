import {
  CARD_DEFINITIONS_BY_ID,
  createGameAfterSetup,
  getPlayerView,
  hashState,
} from "@netgrid/engine";
import { describe, expect, it } from "vitest";
import { resolveDeckSetup } from "./deck-setup";
import {
  advanceCardOrders,
  changeCardOrder,
  visibleCardOrders,
  type StoredCardOrders,
} from "./board-card-order";

function rigFixture() {
  const { corpDeck, runnerDeck } = resolveDeckSetup();
  const state = createGameAfterSetup({ runnerDeck, corpDeck, seed: "sort-18" });
  const rig = state.runner.rig;
  function install(type: "program" | "hardware" | "resource") {
    const id = [...state.runner.grip, ...state.runner.stack].find(
      (id) =>
        CARD_DEFINITIONS_BY_ID[state.cardInstances[id]!.definitionId]!.type ===
        type,
    )!;
    const card = state.cardInstances[id]!;
    state.runner.grip = state.runner.grip.filter((item) => item !== id);
    state.runner.stack = state.runner.stack.filter((item) => item !== id);
    card.zone = { side: "runner", zone: "rig" };
    card.faceup = card.rezzed = true;
    const row =
      type === "program"
        ? rig.programs
        : type === "resource"
          ? rig.resources
          : rig.hardware;
    row.push(id);
    return id;
  }
  for (const zone of ["program", "hardware", "resource"] as const) {
    install(zone);
    install(zone);
  }
  return { state, rig, install };
}

describe("board card orders", () => {
  it("moves only owned roots of one group, preserving identical copies, counters and hosted children", () => {
    const { state, rig, install } = rigFixture();
    const child = install("program");
    const programs = rig.programs.slice(0, 2);
    expect(state.cardInstances[programs[0]!]!.definitionId).toBe(
      state.cardInstances[programs[1]!]!.definitionId,
    );
    state.cardInstances[child]!.hostedOn = rig.hardware[0]!;
    state.cardInstances[programs[1]!]!.counters = { virus: 2 };
    const before = structuredClone(state);
    const orders: StoredCardOrders = {};
    for (const [zone, row] of [
      ["program", programs],
      ["hardware", rig.hardware],
      ["resource", rig.resources],
    ] as const) {
      const request = { zone, revision: 0, instanceIds: [...row].reverse() };
      expect(changeCardOrder(state, orders, "corp", request)).toBeUndefined();
      for (const invalid of [
        child,
        state.runner.grip[0]!,
        zone === "resource" ? programs[0]! : rig.resources[0]!,
      ]) {
        expect(
          changeCardOrder(state, orders, "runner", {
            ...request,
            instanceIds: [invalid, row[0]!],
          }),
        ).toBeUndefined();
      }
      expect(changeCardOrder(state, orders, "runner", request)).toEqual({
        revision: 1,
        positions: [1, 0],
      });
      expect(visibleCardOrders(state, orders, "runner")[zone]).toEqual(
        visibleCardOrders(state, orders, "corp")[zone],
      );
    }
    expect(state).toEqual(before);
    expect(hashState(state)).toBe(hashState(before));
  });

  it("uses only public positions even for concealed resources", () => {
    const { state, rig } = rigFixture();
    const hidden = state.cardInstances[rig.resources[0]!]!;
    hidden.definitionId = Object.values(CARD_DEFINITIONS_BY_ID).find(
      (card) => card.type === "resource" && card.subtypes?.includes("hidden"),
    )!.id;
    hidden.rezzed = hidden.faceup = false;
    const orders: StoredCardOrders = {};
    const update = changeCardOrder(state, orders, "runner", {
      zone: "resource",
      revision: 0,
      instanceIds: [...rig.resources].reverse(),
    });
    const corp = getPlayerView(state, "corp").opponent.rig!.filter(
      (card) => card.type === "resource",
    );
    expect(corp[0]).toMatchObject({ known: false, hiddenRunnerResource: true });
    expect(corp[0]!.instanceId).not.toBe(hidden.instanceId);
    expect(update).toEqual({ revision: 1, positions: [1, 0] });
    expect(visibleCardOrders(state, orders, "corp")).toEqual({
      resource: update,
    });
    expect(corp[update!.positions[1]!]!.known).toBe(false);
  });

  it("forgets departed slots, appends returning cards and keeps survivors in their relative order", () => {
    const { state } = rigFixture();
    const [a, b, c, d] = state.corp.hq as [string, string, string, string];
    const record = { gameState: state, cardOrders: {} as StoredCardOrders };
    const initial = [c, a, d, b, ...state.corp.hq.slice(4)];
    expect(
      changeCardOrder(state, record.cardOrders, "corp", {
        zone: "hand",
        revision: 0,
        instanceIds: initial,
      }),
    ).toBeDefined();
    function expectVisibleHand(gameState: typeof state, expected: string[]) {
      const ownHand = getPlayerView(gameState, "corp").own.gripOrHq;
      const order = visibleCardOrders(
        gameState,
        record.cardOrders,
        "corp",
      ).hand!;
      expect(
        order.positions.map((position) => ownHand[position]?.instanceId),
      ).toEqual(expected);
      expect(visibleCardOrders(gameState, record.cardOrders, "runner")).toEqual(
        {},
      );
    }
    expectVisibleHand(state, initial);

    // Synthetic departure and return: preserve physical membership as well as display order.
    const next = structuredClone(state);
    next.corp.hq = next.corp.hq.filter((id) => id !== a);
    next.corp.rd.push(a);
    next.cardInstances[a]!.zone = { side: "corp", zone: "rd" };
    advanceCardOrders(record, next);
    const kept = initial.filter((id) => id !== a);
    expect(record.cardOrders.corp?.instanceIds).toEqual(kept);
    expectVisibleHand(next, kept);
    record.gameState = next;
    advanceCardOrders(record, state);
    expect(record.cardOrders.corp?.instanceIds).toEqual([...kept, a]);
    expectVisibleHand(state, [...kept, a]);
  });
});
