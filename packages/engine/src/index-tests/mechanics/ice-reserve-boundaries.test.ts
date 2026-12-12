import { afterEach, expect, it, vi } from "vitest";
import { getLegalActions, getPlayerView, validateGameState } from "../../index";
import {
  apply,
  applyChoice,
  moveCorpCardToHq,
} from "../../test-fixtures/mechanic-smoke-fixtures";
import {
  iceReserveFixture,
  prepareIceReserve,
  approachIceReserve,
  deployIceReserve,
} from "../../test-fixtures/ice-reserve-fixture";
import { removeFromAllZones } from "../../game/state/zone-mutation";
import * as registry from "../../card-implementations/registry";
import type { GameState } from "@netgrid/shared";
import {
  fixture as upgradeExchangeFixture,
  choose as chooseUpgradeExchange,
  assertReplay,
} from "../../../../../tests/maintenance-window/replacement-by-parts-list/fixture";

afterEach(() => vi.restoreAllMocks());
function outer(state: GameState, excluded: string, count: number) {
  for (let i = 0; i < count; i++) {
    const c = Object.values(state.cardInstances).find(
      (c) =>
        c.definitionId === 491 &&
        c.instanceId !== excluded &&
        c.zone.zone !== "serverIce",
    )!;
    removeFromAllZones(state, c.instanceId);
    state.corp.hq.push(c.instanceId);
    c.zone = { side: "corp", zone: "hq" };
    state = apply(
      state,
      "corp",
      (a) =>
        a.type === "install_card" &&
        a.source === c.instanceId &&
        a.payload?.serverId === "hq",
    );
  }
  return state;
}
it.each([0, 2, 5])(
  "carries discount %i through offer, paid continuation and the native quote owner",
  (discount) => {
    const original = registry.cardImplementationForDefinitionId;
    vi.spyOn(registry, "cardImplementationForDefinitionId").mockImplementation(
      (id) => {
        const impl = original(id);
        return id === 1229
          ? {
              ...impl!,
              corpIceReserve: {
                ...impl!.corpIceReserve!,
                installDiscount: discount,
              },
            }
          : impl;
      },
    );
    const f = iceReserveFixture();
    let state = approachIceReserve(
      prepareIceReserve(outer(f.state, f.target, 3), f.source, f.target),
    );
    const price = Math.max(0, 3 - discount);
    expect(
      state.pendingChoice!.options.find((o) => o.value === f.target)?.metadata
        ?.creditCost,
    ).toBe(price);
    const a = getLegalActions(state, "corp").find(
      (a) => a.type === "resolve_choice",
    )!;
    const q = JSON.parse(String(a.payload?.corpIceReserveQuoteJson));
    expect(q.installDiscount).toBe(discount);
    expect(q.targets[0]).toMatchObject({
      complete: true,
      currentCredits: price,
      installCredits: price,
      rezCredits: 3,
    });
    const credits = state.corp.credits;
    state = deployIceReserve(state, f.target);
    expect(state.corp.credits).toBe(credits - price);
  },
);
it("combines the reserve discount with Chester Mix and consumes restricted install funds once", () => {
  const f = iceReserveFixture();
  let state = outer(f.state, f.target, 5);
  const chester = moveCorpCardToHq(state, 564);
  state = apply(
    state,
    "corp",
    (a) =>
      a.type === "install_card" &&
      a.source === chester &&
      a.payload?.serverId === "hq",
  );
  state = apply(
    state,
    "corp",
    (a) => a.type === "rez_card" && a.source === chester,
  );
  state = approachIceReserve(prepareIceReserve(state, f.source, f.target));
  expect(
    state.pendingChoice!.options.find((o) => o.value === f.target)?.metadata
      ?.creditCost,
  ).toBe(1);
  state.corpTemporaryInstallRezCredits = {
    sourceCardInstanceId: f.source,
    sourceDefinitionId: 1229,
    remaining: 1,
    usableFor: "corp_install_or_rez",
    returnUnusedAtTurnEnd: true,
  };
  const credits = state.corp.credits;
  state = deployIceReserve(state, f.target);
  expect(state.corp.credits).toBe(credits - 1);
  expect(state.corpTemporaryInstallRezCredits?.remaining ?? 0).toBe(0);
  expect(validateGameState(state)).toEqual({ ok: true, errors: [] });
});
it("rederives Minotaur and every public ICE receiver after the native paid install and separate rez", () => {
  const f = iceReserveFixture(89);
  let state = approachIceReserve(
    prepareIceReserve(outer(f.state, f.target, 3), f.source, f.target),
  );
  const server = state.corp.servers.find((s) => s.id === "hq")!;
  // The already-passed board is the authored current reaction position.
  for (const id of server.ice.slice(0, 2))
    Object.assign(state.cardInstances[id]!, { rezzed: true, faceup: true });
  const a = getLegalActions(state, "corp").find(
    (a) => a.type === "resolve_choice",
  )!;
  const q = JSON.parse(String(a.payload?.corpIceReserveQuoteJson));
  expect(q.targets[0].complete).toBe(true);
  const projected = q.targets[0].after.servers.find(
    (s: { id: string }) => s.id === "hq",
  );
  expect(projected.ice[0].effectiveRunQuote.subroutines).toHaveLength(2);
  state = deployIceReserve(state, f.target);
  state = apply(
    state,
    "corp",
    (a) => a.type === "rez_ice" && a.source === f.target,
  );
  for (const fort of getPlayerView(state, "corp").servers)
    for (const ice of fort.ice) {
      const after = q.targets[0].after.servers
        .find((s: { id: string }) => s.id === fort.id)
        .ice.find(
          (c: { instanceId: string }) => c.instanceId === ice.instanceId,
        );
      expect(after.effectiveRunQuote).toEqual(ice.effectiveRunQuote);
      expect(after.strength).toEqual(ice.strength);
    }
});
it("allows two independent sources in successive final-fort windows and preserves installed spare ICE", () => {
  const f = iceReserveFixture();
  let state = prepareIceReserve(f.state, f.source, f.target);
  const source2 = Object.values(state.cardInstances).find(
    (c) => c.definitionId === 1229 && c.instanceId !== f.source,
  )!;
  const target2 = Object.values(state.cardInstances).find(
    (c) => c.definitionId === 491 && c.instanceId !== f.target,
  )!;
  removeFromAllZones(state, source2.instanceId);
  state.corp.hq.push(source2.instanceId);
  source2.zone = { side: "corp", zone: "hq" };
  removeFromAllZones(state, target2.instanceId);
  state.corp.archives.push(target2.instanceId);
  target2.zone = { side: "corp", zone: "archives" };
  state = prepareIceReserve(state, source2.instanceId, target2.instanceId);
  state = approachIceReserve(state);
  const firstSource = state.pendingChoice!.sourceCardInstanceId!;
  const first = Object.values(state.cardInstances).find(
    (c) => c.iceReserve?.sourceCardId === firstSource,
  )!.instanceId;
  state = deployIceReserve(state, first);
  for (let n = 0; n < 10 && !state.pendingChoice; n++) {
    const actions = getLegalActions(state, state.activeSide);
    const next = actions.find((a) =>
      ["continue_run", "decline_rez"].includes(a.type),
    );
    if (!next)
      throw Error(
        JSON.stringify({
          step: n,
          run: state.run,
          timing: state.timingPoint,
          actions: actions.map((a) => a.type),
        }),
      );
    state = apply(state, state.activeSide, (a) => a.actionId === next.actionId);
  }
  expect(state.pendingChoice?.sourceCardInstanceId).not.toBe(firstSource);
  const second = Object.values(state.cardInstances).find(
    (c) => c.iceReserve,
  )!.instanceId;
  state = deployIceReserve(state, second);
  expect(state.corp.servers.find((s) => s.id === "hq")!.ice).toEqual([
    second,
    first,
  ]);
  removeFromAllZones(state, firstSource);
  state.corp.archives.push(firstSource);
  state.cardInstances[firstSource]!.zone = { side: "corp", zone: "archives" };
  expect(state.corp.servers.find((s) => s.id === "hq")!.ice).toContain(first);
  expect(validateGameState(state)).toEqual({ ok: true, errors: [] });
});
it("returns a loaded ICE reserve through the native upgrade exchange without replacing the fort", () => {
  const f = upgradeExchangeFixture(1229, [672]);
  const target = moveCorpCardToHq(f.state, 635);
  removeFromAllZones(f.state, target);
  f.state.corp.archives.push(target);
  Object.assign(f.state.cardInstances[target]!, {
    faceup: false,
    rezzed: false,
    zone: { side: "corp", zone: "archives" },
  });
  const before = structuredClone(f.state);
  let state = apply(
    f.state,
    "corp",
    (a) =>
      a.payload?.corpIceReserveAction === "prepare" &&
      a.source === f.predecessor &&
      a.payload.targetCardId === target,
  );
  expect(state.cardInstances[target]!.iceReserve).toEqual({
    sourceCardId: f.predecessor,
  });
  state = apply(
    state,
    "corp",
    (a) =>
      a.type === "play_operation" &&
      a.source === f.source &&
      a.payload?.targetCardId === f.predecessor,
  );
  state = chooseUpgradeExchange(state, f.targets[0]);
  expect(state.corp.servers.find((s) => s.id === f.server)!.root).toEqual([
    f.targets[0],
  ]);
  expect(state.corp.archives.filter((id) => id === target)).toEqual([target]);
  expect(state.cardInstances[target]).toMatchObject({
    faceup: true,
    rezzed: false,
    zone: { side: "corp", zone: "archives" },
  });
  expect(state.cardInstances[target]!.iceReserve).toBeUndefined();
  expect(state.specialZones?.setAside).not.toContain(target);
  for (const side of ["corp", "runner"] as const) {
    const event = getPlayerView(state, side).publicEvents.at(-1)!;
    expect(event.publicPayload.upgradeExchangeStatus).toBe("complete");
    expect(event.publicPayload.iceReserveChanges).toEqual([
      { status: "returned", sourceDefinitionId: 1229, targetDefinitionId: 635 },
    ]);
  }
  expect(validateGameState(state)).toEqual({ ok: true, errors: [] });
  assertReplay(before, state);
});

it("declines the first source without suppressing a second source at the same boundary", () => {
  const f = iceReserveFixture();
  let state = prepareIceReserve(f.state, f.source, f.target);
  const source2 = Object.values(state.cardInstances).find(
    (c) => c.definitionId === 1229 && c.instanceId !== f.source,
  )!;
  const target2 = Object.values(state.cardInstances).find(
    (c) => c.definitionId === 491 && c.instanceId !== f.target,
  )!;
  removeFromAllZones(state, source2.instanceId);
  state.corp.hq.push(source2.instanceId);
  source2.zone = { side: "corp", zone: "hq" };
  removeFromAllZones(state, target2.instanceId);
  state.corp.archives.push(target2.instanceId);
  target2.zone = { side: "corp", zone: "archives" };
  state = approachIceReserve(
    prepareIceReserve(state, source2.instanceId, target2.instanceId),
  );
  const firstSource = state.pendingChoice!.sourceCardInstanceId!;
  state = applyChoice(state, "corp", "decline");
  expect(state.pendingChoice?.sourceCardInstanceId).not.toBe(firstSource);
  expect(state.pendingChoice?.presentationKey).toBe("ice_reserve");
});
it("reveals only the selected Archives ICE, refuses foreign forts and keeps an inactive spare inert", () => {
  const f = iceReserveFixture();
  const other = moveCorpCardToHq(f.state, 564);
  removeFromAllZones(f.state, other);
  f.state.corp.archives.push(other);
  f.state.cardInstances[other]!.zone = { side: "corp", zone: "archives" };
  f.state.cardInstances[other]!.faceup = false;
  expect(
    getLegalActions(f.state, "corp").some(
      (a) => a.payload?.corpIceReserveAction,
    ),
  ).toBe(false);
  let state = prepareIceReserve(f.state, f.source, f.target);
  const archives = getPlayerView(state, "runner").servers.find(
    (s) => s.id === "archives",
  )!.root;
  expect(archives.some((c) => c.known && c.definitionId === 564)).toBe(false);
  expect(
    getLegalActions(state, "corp").some((a) => a.source === f.target),
  ).toBe(false);
  state = approachIceReserve(state, "rd");
  expect(state.pendingChoice?.presentationKey).not.toBe("ice_reserve");
  expect(state.cardInstances[f.target]!.iceReserve).toBeDefined();
});
