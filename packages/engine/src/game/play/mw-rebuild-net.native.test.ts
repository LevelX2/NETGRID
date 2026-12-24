import { expect, it } from "vitest";
import { buildMatchPlayerOffer, getPlayerView, hashState } from "../../index";
import { assertCorpDiscardReplay } from "../../test-fixtures/corp-draw-discard-fixture";
import {
  apply,
  applyChoice,
  applyChoices,
  putCorpIceOnServer,
} from "../../test-fixtures/mechanic-smoke-fixtures";
import { rebuildNetFixture } from "../../test-fixtures/mw-rebuild-net-fixture";

it("shows each insertion at the innermost slot on both boards, including after reconnect", () => {
  const f = rebuildNetFixture();
  const gate = putCorpIceOnServer(f.state, "archives", 590);
  const barrier = putCorpIceOnServer(f.state, "hq", 589);
  const order = [f.tribunal, f.mobius, gate, barrier];
  let state = apply(
    f.state,
    "corp",
    (a) => a.type === "play_operation" && a.source === f.source,
  );
  const select = state.pendingChoice!;
  const afterPlayCredits = state.corp.credits;
  const afterPlayClicks = state.corp.clicks;
  state = applyChoices(
    state,
    "corp",
    order.map((id) => select.options.find((o) => o.value === id)!.id),
  );
  for (let step = 0; step < order.length; step++) {
    const restored = structuredClone(state);
    const before = hashState(restored);
    for (const side of ["corp", "runner"] as const) {
      const native = getPlayerView(restored, side);
      for (const view of [native, buildMatchPlayerOffer(native)]) {
        const layout = view.iceRedistribution!;
        const ids = layout.forts.find((s) => s.serverId === "rd")!.ice;
        expect(ids).toHaveLength(step);
        expect(layout.waiting).toHaveLength(order.length - step);
        expect(
          layout.forts.filter((s) => s.serverId !== "rd").flatMap((s) => s.ice),
        ).toEqual([]);
        if (side === "corp") {
          expect(ids).toEqual(order.slice(0, step).reverse());
          expect(layout.waiting).toEqual(order.slice(step));
          expect(
            view
              .pendingChoice!.options.filter(
                (o) => o.metadata?.targetServerId === "rd",
              )
              .map((o) => o.metadata?.targetIcePosition),
          ).toEqual(Array.from({ length: step + 1 }, (_, i) => i));
        } else {
          expect(view.pendingChoice).toBeUndefined();
          const visible = view.servers.flatMap((server) =>
            server.ice.map((ice) => ice.instanceId),
          );
          expect([...ids, ...layout.waiting].sort()).toEqual(visible.sort());
          for (const hidden of [f.mobius, gate, barrier])
            expect(JSON.stringify(layout)).not.toContain(hidden);
          expect(JSON.stringify(view)).not.toContain("Möbius");
        }
      }
    }
    expect(hashState(restored)).toBe(before);
    const slot = restored.pendingChoice!.options.find(
      (o) =>
        o.metadata?.targetServerId === "rd" &&
        o.metadata.targetIcePosition === 0,
    )!;
    state = applyChoice(restored, "corp", slot.id);
    expect(state.corp.credits).toBe(afterPlayCredits);
    expect(state.corp.clicks).toBe(afterPlayClicks);
  }
  expect(state.corp.servers.find((s) => s.id === "rd")!.ice).toEqual([
    barrier,
    gate,
    f.mobius,
    f.tribunal,
  ]);
  for (const id of order)
    expect(state.cardInstances[id]?.zone).toEqual({ side: "corp", zone: "serverIce", serverId: "rd" });
  for (const side of ["corp", "runner"] as const)
    expect(getPlayerView(state, side).iceRedistribution).toBeUndefined();
  assertCorpDiscardReplay(f.state, state);
});

it("moves ICE to any legal position without reinstalling, preserves rez, removes all wear, and uses canonical six-credit rez discount", () => {
  const f = rebuildNetFixture();
  const start = f.state;
  let state = apply(
    start,
    "corp",
    (a) => a.type === "play_operation" && a.source === f.source,
  );
  expect(start.corp.credits - state.corp.credits).toBe(8);
  expect(start.corp.clicks - state.corp.clicks).toBe(1);
  expect(
    getPlayerView(state, "runner").pendingChoice?.options ?? [],
  ).toHaveLength(0);
  state = applyChoices(state, "corp", [
    `card_${f.tribunal}`,
    `card_${f.mobius}`,
  ]);
  state = applyChoice(state, "corp", "place_rd_0");
  expect(state.corp.servers.find(({ id }) => id === "hq")!.ice).toEqual([
    f.tribunal,
  ]);
  state = applyChoice(state, "corp", "place_rd_0");
  expect(state.corp.servers.find(({ id }) => id === "hq")!.ice).toEqual([]);
  expect(state.corp.servers.find(({ id }) => id === "rd")!.ice).toEqual([
    f.mobius,
    f.tribunal,
  ]);
  expect(state.cardInstances[f.mobius]!.rezzed).toBe(false);
  expect(state.cardInstances[f.tribunal]!.rezzed).toBe(true);
  expect(state.cardInstances[f.mobius]!.counters?.strain ?? 0).toBe(0);
  expect(state.cardInstances[f.tribunal]!.counters?.strain ?? 0).toBe(0);
  expect(state.pendingChoice?.options.map((o) => o.id)).toEqual([
    "decline",
    `rez_${f.mobius}_0`,
  ]);
  const rez = state.pendingChoice!.options.find((option) => option.id === `rez_${f.mobius}_0`)!;
  state = applyChoice(state, "corp", rez.id);
  expect(state.cardInstances[f.mobius]!.rezzed).toBe(true);
  expect(state.pendingCorpIceRedistribution).toBeUndefined();
  expect(start.corp.credits - state.corp.credits).toBe(8 + 3);
  assertCorpDiscardReplay(start, state);
});

it("allows a zero-target operation without modifying any matching installed card", () => {
  const f = rebuildNetFixture();
  let state = apply(
    f.state,
    "corp",
    (a) => a.type === "play_operation" && a.source === f.source,
  );
  state = applyChoices(state, "corp", []);
  expect(state.pendingChoice).toBeUndefined();
  expect(state.pendingCorpIceRedistribution).toBeUndefined();
  expect(state.cardInstances[f.mobius]!.counters?.strain).toBe(2);
  expect(state.cardInstances[f.tribunal]!.counters?.strain).toBe(2);
});
