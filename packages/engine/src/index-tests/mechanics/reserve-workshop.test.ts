import { afterEach, expect, it, vi } from "vitest";
import {
  getLegalActions,
  getPlayerView,
  validateGameState,
  replayEvents,
  hashState,
  applyAction,
} from "../../index";
import { runnerMemoryLimit } from "../../ability-engine/effective-values";
import * as registry from "../../card-implementations/registry";
import { removeFromAllZones } from "../../game/state/zone-mutation";
import { executeRunnerReserveTrade } from "../../game/turn/runner-reserve-trade-actions";
import { moveDistinctRunnerCardToGrip } from "../../test-fixtures/spare-part-memory-fixture";
import {
  reserveWorkshopFixture,
  preparedWorkshop,
  installWorkshop,
  prepareWorkshop,
  nextTradeTurn,
  apply,
  applyChoice,
  applyChoices,
} from "../../test-fixtures/reserve-workshop-fixture";
afterEach(() => vi.restoreAllMocks());

it("retains the hand chip, keeps the spare inactive, declines then installs Aster at a later own turn; replays", () => {
  const f = reserveWorkshopFixture(),
    before = structuredClone(f.state);
  let state = installWorkshop(f.state, f.source);
  const clicks = state.runner.clicks,
    memory = runnerMemoryLimit(state);
  state = prepareWorkshop(state, f.source, f.target);
  expect(state.runner.clicks).toBe(clicks - 1);
  expect(state.runner.grip).toContain(f.material);
  expect(state.runner.heap).not.toContain(f.target);
  expect(state.cardInstances[f.target]!.counters?.bit ?? 0).toBe(0);
  expect(runnerMemoryLimit(state)).toBe(memory);
  expect(state.pendingChoice).toBeUndefined();
  const reservePosition = state.specialZones!.setAside.indexOf(f.target);
  expect(reservePosition).toBeGreaterThanOrEqual(0);
  const sourceRef = state.cardInstances[f.source]!.publicInstallation;
  expect(sourceRef).toMatch(/^installed-position-v2:\d+$/);
  for (const side of ["corp", "runner"] as const) {
    const view = getPlayerView(state, side);
    expect(
      view.specialZones?.setAside.find(
        (c) =>
          c.instanceId ===
          (side === "corp" ? `hs${reservePosition.toString(36)}` : f.target),
      ),
    ).toMatchObject({
      known: true,
      definitionId: 668,
      rezzed: false,
      programReserve: { sourceCardId: side === "corp" ? sourceRef : f.source },
    });
    if (side === "corp")
      expect(JSON.stringify(view)).not.toContain(JSON.stringify(f.target));
    expect(
      view.publicEvents.at(-1)?.publicPayload.programReserveChanges,
    ).toContainEqual(
      expect.objectContaining({
        status: "prepared",
        targetDefinitionId: 668,
        actions: 1,
      }),
    );
  }
  state = nextTradeTurn(state);
  expect(
    state.pendingChoice!.options.map((o) => o.metadata?.optionKind),
  ).toEqual(["install", "keep"]);
  const keepCredits = state.runner.credits;
  const keepClicks = state.runner.clicks;
  state = applyChoice(state, "runner", "keep");
  expect(state.runner.credits).toBe(keepCredits);
  expect(state.runner.clicks).toBe(keepClicks);
  expect(state.cardInstances[f.target]!.programReserve?.sourceCardId).toBe(
    f.source,
  );
  expect(state.pendingRunnerReserveTrade).toBeUndefined();
  state = nextTradeTurn(state);
  const option = state.pendingChoice!.options.find(
    (o) => o.runnerInstallAction,
  )!;
  expect(option.runnerInstallAction!.costs).toEqual([
    { clicks: 0, credits: 0 },
  ]);
  const credits = state.runner.credits,
    actions = state.runner.clicks;
  state = applyChoice(state, "runner", option.id);
  expect(state.runner.rig.hardware).toContain(f.target);
  expect(state.runner.credits).toBe(credits);
  expect(state.runner.clicks).toBe(actions);
  expect(runnerMemoryLimit(state)).toBe(memory + 1);
  expect(state.cardInstances[f.target]!.counters?.bit).toBe(3);
  expect(state.cardInstances[f.target]!.programReserve).toBeUndefined();
  expect(validateGameState(state)).toEqual({ ok: true, errors: [] });
  const replay = replayEvents(
    before,
    state.eventLog.slice(before.eventLog.length),
  );
  expect(replay.ok).toBe(true);
  expect(replay.actualFinalStateHash).toBe(hashState(state));
});

it("binds only the heap target, accepts an empty hand and rejects forged chip costs and stale actions", () => {
  const f = reserveWorkshopFixture(346);
  let state = installWorkshop(f.state, f.source);
  const action = getLegalActions(state, "runner").find(
    (a) => a.source === f.source && a.payload?.targetCardId === f.target,
  )!;
  expect(action.payload?.targetCardId).toBe(f.target);
  const broken = structuredClone(action);
  broken.payload!.secondTargetCardId = f.material;
  const hash = hashState(state);
  expect(() => executeRunnerReserveTrade(state, broken)).toThrow();
  expect(hashState(state)).toBe(hash);
  for (const removed of [f.target]) {
    const copy = structuredClone(state);
    removeFromAllZones(copy, removed);
    copy.runner.stack.push(removed);
    Object.assign(copy.cardInstances[removed]!, {
      zone: { side: "runner", zone: "stack" },
      faceup: false,
    });
    expect(
      getLegalActions(copy, "runner").some((a) => a.source === f.source),
    ).toBe(false);
  }
  const installed = apply(
    state,
    "runner",
    (a) => a.type === "install_card" && a.source === f.material,
  );
  expect(installed.runner.grip).toHaveLength(0);
  const emptyHand = prepareWorkshop(installed, f.source, f.target);
  expect(emptyHand.runner.rig.hardware).toContain(f.material);
  expect(emptyHand.cardInstances[f.target]!.programReserve?.sourceCardId).toBe(
    f.source,
  );
  state = prepareWorkshop(state, f.source, f.target);
  expect(state.runner.grip).toContain(f.material);
  expect(
    getLegalActions(state, "runner").some((a) => a.source === f.source),
  ).toBe(false);
  expect(
    applyAction(state, {
      matchId: state.matchId,
      side: "runner",
      actionId: action.actionId,
      clientKnownStateVersion: action.expiresAtStateVersion,
    }).ok,
  ).toBe(false);
});

it.each([346, 668, 351])(
  "retains an unpaid target and applies the zero floor on actual installation (%i)",
  (id) => {
    let f = preparedWorkshop(id);
    f.state.runner.credits = 0;
    let state = nextTradeTurn(f.state);
    if (id === 351) {
      expect(state.pendingChoice!.options.map((o) => o.id)).toEqual(["keep"]);
      state = applyChoice(state, "runner", "keep");
      expect(state.specialZones?.setAside).toContain(f.target);
    } else {
      const option = state.pendingChoice!.options.find(
        (o) => o.runnerInstallAction,
      )!;
      expect(option.runnerInstallAction!.costs).toEqual([
        { clicks: 0, credits: 0 },
      ]);
      state = applyChoice(state, "runner", option.id);
      expect(state.runner.credits).toBe(0);
      expect(state.runner.rig.hardware).toContain(f.target);
    }
    expect(validateGameState(state).ok).toBe(true);
  },
);

it.each(["grip", "removed_from_game", "heap"] as const)(
  "returns only the still-bound spare on source movement to %s",
  (destination) => {
    const f = preparedWorkshop(),
      state = structuredClone(f.state);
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
    expect(state.cardInstances[f.target]!.programReserve).toBeUndefined();
    expect(validateGameState(state)).toEqual({ ok: true, errors: [] });
  },
);

it("starts Pico's private inspection only at actual installation and resumes the same start sequence", () => {
  const f = preparedWorkshop(1236);
  expect(f.state.pendingChoice).toBeUndefined();
  let state = nextTradeTurn(f.state);
  state = applyChoice(
    state,
    "runner",
    state.pendingChoice!.options.find((o) => o.runnerInstallAction)!.id,
  );
  expect(state.runner.rig.hardware).toContain(f.target);
  expect(state.pendingChoice?.visibility).toBe("hidden_info_barrier");
  expect(
    getPlayerView(state, "corp").pendingChoice?.options ?? [],
  ).toHaveLength(0);
  for (let n = 0; state.pendingChoice && n < 10; n++) {
    const c = state.pendingChoice;
    state = applyChoices(
      state,
      c.side,
      c.options
        .filter((o) => o.selectable !== false)
        .slice(0, c.minSelections)
        .map((o) => o.id),
    );
  }
  expect(state.pendingChoice).toBeUndefined();
  expect(state.pendingRunnerReserveTrade).toBeUndefined();
  expect(validateGameState(state).ok).toBe(true);
});

it("keeps two workshops independent, replaces a deck only on installation and preserves installed hardware after source loss", () => {
  const f = reserveWorkshopFixture(349, [{ id: 349, quantity: 2 }]);
  const second = moveDistinctRunnerCardToGrip(f.state, 1242, [f.source]);
  const secondTarget = moveDistinctRunnerCardToGrip(f.state, 349, [f.target]);
  const oldDeck = moveDistinctRunnerCardToGrip(f.state, 349, [
    f.target,
    secondTarget,
  ]);
  removeFromAllZones(f.state, oldDeck);
  f.state.runner.rig.hardware.push(oldDeck);
  Object.assign(f.state.cardInstances[oldDeck]!, {
    faceup: true,
    rezzed: true,
    zone: { side: "runner", zone: "rig" },
  });
  removeFromAllZones(f.state, secondTarget);
  f.state.runner.heap.push(secondTarget);
  Object.assign(f.state.cardInstances[secondTarget]!, {
    faceup: true,
    rezzed: false,
    zone: { side: "runner", zone: "heap" },
  });
  f.state.runner.tags = 1;
  const before = structuredClone(f.state);
  let state = prepareWorkshop(
    installWorkshop(f.state, f.source),
    f.source,
    f.target,
  );
  state = prepareWorkshop(installWorkshop(state, second), second, secondTarget);
  expect(state.runner.rig.hardware).toContain(oldDeck);
  state = nextTradeTurn(state);
  expect(state.pendingChoice?.source).toMatch(/runner_start.order/);
  state = applyChoice(
    state,
    "runner",
    state.pendingChoice!.options.find((o) => o.value === f.source)!.id,
  );
  expect(state.pendingChoice?.sourceCardInstanceId).toBe(f.source);
  const firstInstall = state.pendingChoice!.options.find(
    (o) => o.runnerInstallAction,
  )!;
  expect(firstInstall.runnerInstallAction!.costs).toEqual([
    { clicks: 0, credits: 3 },
  ]);
  const money = state.runner.credits,
    clicks = state.runner.clicks;
  state = applyChoice(state, "runner", firstInstall.id);
  expect(state.runner.heap).toContain(oldDeck);
  expect(state.runner.rig.hardware).toContain(f.target);
  expect(state.pendingChoice?.sourceCardInstanceId).toBe(second);
  expect(
    state.pendingChoice!.options.find((o) => o.runnerInstallAction)!
      .runnerInstallAction!.costs,
  ).toEqual([{ clicks: 0, credits: 3 }]);
  state = applyChoice(state, "runner", "keep");
  expect(state.runner.credits).toBe(money - 3);
  expect(state.runner.clicks).toBe(clicks);
  state = apply(state, "runner", (a) => a.type === "end_turn");
  if (getLegalActions(state, "corp").some((a) => a.type === "mandatory_draw"))
    state = apply(state, "corp", (a) => a.type === "mandatory_draw");
  state = apply(
    state,
    "corp",
    (a) => a.type === "trash_resource" && a.payload?.cardId === f.source,
  );
  expect(state.runner.rig.hardware).toContain(f.target);
  expect(state.cardInstances[secondTarget]!.programReserve?.sourceCardId).toBe(
    second,
  );
  state = apply(state, "corp", (a) => a.type === "end_turn");
  while (state.pendingChoice?.side === "corp") {
    const choice = state.pendingChoice;
    state = applyChoices(
      state,
      "corp",
      choice.options
        .filter((o) => o.selectable !== false)
        .slice(0, choice.minSelections)
        .map((o) => o.id),
    );
  }
  expect(
    state.pendingChoice?.sourceCardInstanceId,
    JSON.stringify({
      phase: state.phase,
      side: state.activeSide,
      choice: state.pendingChoice,
    }),
  ).toBe(second);
  state = applyChoice(
    state,
    "runner",
    state.pendingChoice!.options.find((o) => o.runnerInstallAction)!.id,
  );
  expect(state.runner.rig.hardware).toContain(secondTarget);
  expect(state.runner.heap.filter((id) => id === f.target)).toHaveLength(1);
  expect(validateGameState(state)).toEqual({ ok: true, errors: [] });
  expect(
    replayEvents(before, state.eventLog.slice(before.eventLog.length))
      .actualFinalStateHash,
  ).toBe(hashState(state));
});

it("retains the recovered spare, discount and free action through native payment support", () => {
  const f = preparedWorkshop(351, [{ id: 191, quantity: 1 }]);
  const support = moveDistinctRunnerCardToGrip(f.state, 191, []);
  removeFromAllZones(f.state, support);
  f.state.runner.rig.resources.push(support);
  Object.assign(f.state.cardInstances[support]!, {
    faceup: false,
    rezzed: false,
    zone: { side: "runner", zone: "rig" },
  });
  f.state.runner.credits = 1;
  let state = nextTradeTurn(f.state);
  const option = state.pendingChoice!.options.find(
    (o) => o.runnerInstallAction,
  )!;
  expect(option.metadata?.installPoolCreditCost).toBe(0);
  const before = structuredClone(state),
    clicks = state.runner.clicks;
  state = applyChoice(state, "runner", option.id);
  expect(state.runnerCostPenaltySupportWindow).toBeDefined();
  expect(state.cardInstances[f.target]!.programReserve?.sourceCardId).toBe(
    f.source,
  );
  state = apply(
    state,
    "runner",
    (a) => a.type === "activated_card_ability" && a.payload?.cardId === support,
  );
  const credits = state.runner.credits;
  state = apply(
    state,
    "runner",
    (a) => a.type === "install_card" && a.payload?.cardId === f.target,
  );
  expect(state.runner.credits).toBe(credits - 2);
  expect(state.runner.clicks).toBe(clicks);
  expect(state.runner.rig.hardware).toContain(f.target);
  expect(state.runnerCostPenaltySupportWindow).toBeUndefined();
  expect(state.pendingRunnerReserveTrade).toBeUndefined();
  expect(state.cardInstances[f.target]!.programReserve).toBeUndefined();
  expect(validateGameState(state)).toEqual({ ok: true, errors: [] });
  expect(
    replayEvents(before, state.eventLog.slice(before.eventLog.length))
      .actualFinalStateHash,
  ).toBe(hashState(state));
});

it("keeps origin, material cost and settlement independent through the common native owners", () => {
  const original = registry.cardImplementationForDefinitionId;
  for (const fromZone of ["grip", "heap"] as const)
    for (const materialCost of [false, true])
      for (const retain of [false, true])
        for (const saleCredits of [null, 0, 4]) {
          vi.spyOn(
            registry,
            "cardImplementationForDefinitionId",
          ).mockImplementation((id) => {
            const impl = original(id);
            if (id !== 1242) return impl;
            const {
              trashGripSubtype: _material,
              decline: _decline,
              ...rule
            } = impl!.runnerReserveTrade!;
            return {
              ...impl!,
              runnerReserveTrade: {
                ...rule,
                fromZone,
                saleCredits,
                ...(materialCost ? { trashGripSubtype: "chip" } : {}),
                decline: retain ? "keep" : "return",
              },
            };
          });
          const f = reserveWorkshopFixture(357);
          if (fromZone === "grip") {
            removeFromAllZones(f.state, f.target);
            f.state.runner.grip.push(f.target);
            Object.assign(f.state.cardInstances[f.target]!, {
              faceup: false,
              zone: { side: "runner", zone: "grip" },
            });
          }
          let state = installWorkshop(f.state, f.source);
          state = apply(
            state,
            "runner",
            (a) =>
              a.source === f.source &&
              a.payload?.targetCardId === f.target &&
              (materialCost
                ? a.payload.secondTargetCardId === f.material
                : a.payload?.secondTargetCardId === undefined),
          );
          expect(state.runner.heap.includes(f.material)).toBe(materialCost);
          state = nextTradeTurn(state);
          expect(
            state.pendingChoice!.options.some((o) => o.id === "sell"),
          ).toBe(saleCredits !== null);
          expect(
            state.pendingChoice!.options.some((o) => o.id === "keep"),
          ).toBe(retain);
          const installed = applyChoice(
            state,
            "runner",
            state.pendingChoice!.options.find((o) => o.runnerInstallAction)!.id,
          );
          expect(installed.runner.rig.hardware).toContain(f.target);
          expect(installed.runner.credits).toBe(state.runner.credits);
          const declined = applyChoice(
            state,
            "runner",
            retain ? "keep" : "return",
          );
          expect(
            retain ? declined.specialZones!.setAside : declined.runner.grip,
          ).toContain(f.target);
          expect(validateGameState(declined).ok).toBe(true);
          if (saleCredits !== null) {
            const sold = applyChoice(state, "runner", "sell");
            expect(sold.runner.credits).toBe(
              state.runner.credits + saleCredits,
            );
          }
          vi.restoreAllMocks();
        }
});
