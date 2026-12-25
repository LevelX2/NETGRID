import { sellHardware } from "../../test-fixtures/still-worth-something";
import { afterEach, expect, it, vi } from "vitest";
import {
  applyAction,
  getLegalActions,
  getPlayerView,
  validateGameState,
  replayEvents,
  hashState,
  buildMatchPlayerOffer,
} from "../../index";
import {
  loadedMemoryAdapterFixture,
  sparePartMemoryFixture,
  installMemoryAdapter,
  attachSparePart,
  moveDistinctRunnerCardToGrip,
} from "../../test-fixtures/spare-part-memory-fixture";
import {
  moveRunnerCardToGrip,
  applyChoices,
} from "../../test-fixtures/mechanic-smoke-fixtures";
import { nextRunnerTurn } from "../../test-fixtures/program-reserve-fixture";
import { removeFromAllZones } from "../../game/state/zone-mutation";
import { programReserveReady } from "../../game/install/program-reserve-state";
import * as registry from "../../card-implementations/registry";
afterEach(() => vi.restoreAllMocks());
const reserveOffers = (state: Parameters<typeof getLegalActions>[0]) =>
  getLegalActions(state, "runner").filter(
    (a) =>
      a.payload?.cardImplementationEffectKind ===
      "reserve_heap_card_for_memory",
  );

it.each([358, 1231])(
  "pays only one action, keeps spare %i inactive and replays the public binding",
  (targetDefinitionId) => {
    const f = sparePartMemoryFixture(targetDefinitionId);
    const before = structuredClone(f.state);
    let state = installMemoryAdapter(f.state, f.source);
    expect(getPlayerView(state, "runner").own.memoryLimit).toBe(5);
    const credits = state.runner.credits,
      clicks = state.runner.clicks;
    const offer = reserveOffers(state).find(
      (a) => a.payload?.targetCardId === f.target,
    )!;
    expect(offer.runnerSparePartMemoryQuote).toMatchObject({
      memoryLimitBefore: 5,
      memoryLimitAfter: 6,
      memoryUsed: 0,
    });
    expect(
      buildMatchPlayerOffer(getPlayerView(state, "runner")).legalActions.find(
        (a) => a.source === f.source,
      ),
    ).not.toHaveProperty("runnerSparePartMemoryQuote");
    state = attachSparePart(state, f.source, f.target);
    expect(state.runner.credits).toBe(credits);
    expect(state.runner.clicks).toBe(clicks - 1);
    expect(getPlayerView(state, "runner").own.memoryLimit).toBe(6);
    expect(state.runner.heap).not.toContain(f.target);
    expect(state.runner.rig.hardware).toEqual([f.source]);
    expect(programReserveReady(state, f.target)).toBe(false);
    expect(reserveOffers(state)).toHaveLength(0);
    expect(
      getLegalActions(state, "runner").some((a) => a.source === f.target),
    ).toBe(false);
    const reservePosition = state.specialZones!.setAside.indexOf(f.target);
    expect(reservePosition).toBeGreaterThanOrEqual(0);
    const sourceRef = state.cardInstances[f.source]!.publicInstallation;
    expect(sourceRef).toMatch(/^installed-position-v2:\d+$/);
    for (const side of ["runner", "corp"] as const) {
      const view = getPlayerView(state, side);
      expect(
        view.specialZones?.setAside.find(
          (c) =>
            c.instanceId ===
            (side === "corp" ? `hs${reservePosition.toString(36)}` : f.target),
        ),
      ).toMatchObject({
        known: true,
        definitionId: targetDefinitionId,
        faceup: true,
        rezzed: false,
        programReserve: {
          sourceCardId: side === "corp" ? sourceRef : f.source,
        },
      });
      if (side === "corp")
        expect(JSON.stringify(view)).not.toContain(JSON.stringify(f.target));
      expect(
        view.publicEvents.at(-1)?.publicPayload.programReserveChanges,
      ).toEqual([
        {
          status: "prepared",
          sourceDefinitionId: 1231,
          targetDefinitionId,
          actions: 1,
          memoryBonus: 1,
        },
      ]);
    }
    expect(state.eventLog.at(-1)?.type).toBe("activated_card_ability");
    expect(validateGameState(state)).toEqual({ ok: true, errors: [] });
    const replay = replayEvents(
      before,
      state.eventLog.slice(before.eventLog.length),
    );
    expect(replay.ok).toBe(true);
    expect(replay.actualFinalStateHash).toBe(hashState(state));
  },
);

it("keeps copies separate and returns only the departing source's spare for every destination", () => {
  for (const destination of ["heap", "grip", "removed_from_game"] as const) {
    const f = sparePartMemoryFixture(358, [{ id: 357, quantity: 1 }]);
    let state = installMemoryAdapter(f.state, f.source);
    state = attachSparePart(state, f.source, f.target);
    const second = moveDistinctRunnerCardToGrip(state, 1231, [
      f.source,
      f.target,
    ]);
    state = installMemoryAdapter(state, second);
    const other = moveRunnerCardToGrip(state, 357);
    removeFromAllZones(state, other);
    state.runner.heap.push(other);
    Object.assign(state.cardInstances[other]!, {
      faceup: true,
      rezzed: false,
      zone: { side: "runner", zone: "heap" },
    });
    state = attachSparePart(state, second, other);
    expect(getPlayerView(state, "runner").own.memoryLimit).toBe(8);
    removeFromAllZones(state, f.source);
    if (destination === "removed_from_game") {
      state.specialZones!.removedFromGame.push(f.source);
      state.cardInstances[f.source]!.zone = {
        side: "special",
        zone: destination,
        visibility: "public",
      };
    } else {
      state.runner[destination].push(f.source);
      state.cardInstances[f.source]!.zone = {
        side: "runner",
        zone: destination,
      };
    }
    expect(state.runner.heap.filter((id) => id === f.target)).toHaveLength(1);
    expect(state.cardInstances[other]!.programReserve?.sourceCardId).toBe(
      second,
    );
    expect(state.cardInstances[f.target]!.programReserve).toBeUndefined();
    expect(getPlayerView(state, "runner").own.memoryLimit).toBe(6);
    expect(validateGameState(state)).toEqual({ ok: true, errors: [] });
    if (destination === "grip") {
      state = nextRunnerTurn(state);
      state = installMemoryAdapter(state, f.source);
      expect(getPlayerView(state, "runner").own.memoryLimit).toBe(7);
      expect(
        reserveOffers(state).filter((a) => a.source === f.source).length,
      ).toBeGreaterThan(0);
    }
  }
});

it("rejects stale targets, occupied sources, wrong sides/zones/types and unavailable timing before payment", () => {
  const f = sparePartMemoryFixture();
  const installed = installMemoryAdapter(f.state, f.source);
  const offered = reserveOffers(installed)[0]!;
  for (const kind of [
    "target_zone",
    "target_type",
    "source_zone",
    "no_actions",
    "corp_turn",
    "face_down",
  ] as const) {
    const state = structuredClone(installed);
    if (kind === "target_zone") {
      removeFromAllZones(state, f.target);
      state.runner.grip.push(f.target);
      state.cardInstances[f.target]!.zone = { side: "runner", zone: "grip" };
    }
    if (kind === "target_type")
      state.cardInstances[f.target]!.definitionId = 220;
    if (kind === "source_zone") {
      removeFromAllZones(state, f.source);
      state.runner.grip.push(f.source);
      state.cardInstances[f.source]!.zone = { side: "runner", zone: "grip" };
    }
    if (kind === "no_actions") state.runner.clicks = 0;
    if (kind === "corp_turn") {
      state.activeSide = "corp";
      state.phase = "corp_action_phase";
      state.timingPoint = "corp_action.main";
    }
    if (kind === "face_down") state.cardInstances[f.source]!.faceup = false;
    const before = hashState(state);
    const result = applyAction(state, {
      matchId: state.matchId,
      side: "runner",
      actionId: offered.actionId,
      clientKnownStateVersion: state.stateVersion,
    });
    expect(result.ok, kind).toBe(false);
    expect(hashState(state)).toBe(before);
  }
  const state = attachSparePart(installed, f.source, f.target);
  expect(
    applyAction(state, {
      matchId: state.matchId,
      side: "runner",
      actionId: offered.actionId,
      clientKnownStateVersion: offered.expiresAtStateVersion,
    }).ok,
  ).toBe(false);
});

it.each([
  ["hardware", 1, 1],
  ["hardware", 1, 3],
  ["hardware", 2, 1],
  ["hardware", 2, 3],
  ["program", 1, 1],
  ["program", 1, 3],
  ["program", 2, 1],
  ["program", 2, 3],
] as const)(
  "shares placement and memory derivation for %s / %i actions / %i MU",
  (target, actions, memoryBonus) => {
    const original = registry.cardImplementationForDefinitionId;
    vi.spyOn(registry, "cardImplementationForDefinitionId").mockImplementation(
      (id) => {
        const impl = original(id);
        return id === 1231 && impl?.runnerSparePartMemory
          ? {
              ...impl,
              runnerSparePartMemory: {
                ...impl.runnerSparePartMemory,
                target,
                actions,
                memoryBonus,
              },
            }
          : impl;
      },
    );
    const f = sparePartMemoryFixture(target === "program" ? 220 : 358);
    let state = installMemoryAdapter(f.state, f.source);
    const offer = reserveOffers(state).find(
      (a) => a.payload?.targetCardId === f.target,
    )!;
    expect(offer.costs).toEqual([{ clicks: actions }]);
    expect(offer.runnerSparePartMemoryQuote?.memoryLimitAfter).toBe(
      5 + memoryBonus,
    );
    const clicks = state.runner.clicks;
    state = attachSparePart(state, f.source, f.target);
    expect(state.runner.clicks).toBe(clicks - actions);
    expect(getPlayerView(state, "runner").own.memoryLimit).toBe(
      5 + memoryBonus,
    );
    expect(state.runner.memoryUsed).toBe(0);
    expect(validateGameState(state)).toEqual({ ok: true, errors: [] });
  },
);

it("returns the bound hardware during native source costs and completes normal MU cleanup with replay", () => {
  const f = loadedMemoryAdapterFixture();
  const offer = getLegalActions(f.state, "runner").find(
    (a) => a.source === f.event && a.payload?.onPlayTrashCardId === f.source,
  )!;
  expect(offer.runnerInstalledCardCostQuote).toMatchObject({
    complete: true,
    before: { own: { memoryLimit: 6 } },
    after: { own: { memoryLimit: 4 } },
  });
  let state = sellHardware(f.state, f.event, f.source);
  expect(state.runner.heap.filter((id) => id === f.target)).toHaveLength(1);
  expect(state.cardInstances[f.target]!.programReserve).toBeUndefined();
  expect(state.eventLog.at(-1)?.publicPayload.programReserveChanges).toEqual([
    { status: "returned", sourceDefinitionId: 1231, targetDefinitionId: 358 },
  ]);
  expect(state.pendingChoice?.source).toContain(
    "runner.checkpoint_memory_cleanup",
  );
  state = applyChoices(
    state,
    "runner",
    state.pendingChoice!.options.slice(0, 2).map((o) => o.id),
  );
  expect(state.pendingChoice).toBeUndefined();
  expect(state.runner.memoryUsed).toBe(4);
  expect(validateGameState(state)).toEqual({ ok: true, errors: [] });
  const replay = replayEvents(
    f.state,
    state.eventLog.slice(f.state.eventLog.length),
  );
  expect(replay.ok).toBe(true);
  expect(replay.actualFinalStateHash).toBe(hashState(state));
});
