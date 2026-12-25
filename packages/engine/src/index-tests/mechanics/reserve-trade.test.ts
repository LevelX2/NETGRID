import { temporaryBreakerStrengthBonusUntilEndOfTurn } from "../../game/state/temporary-breaker-strength";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  getLegalActions,
  getPlayerView,
  validateGameState,
  replayEvents,
  hashState,
  applyAction,
} from "../../index";
import {
  reserveTradeFixture,
  preparedTrade,
  installMarket,
  prepareTrade,
  nextTradeTurn,
  apply,
  applyChoice,
} from "../../test-fixtures/reserve-trade-fixture";
import { moveDistinctRunnerCardToGrip } from "../../test-fixtures/spare-part-memory-fixture";
import { removeFromAllZones } from "../../game/state/zone-mutation";
import * as registry from "../../card-implementations/registry";
import type { GameState } from "@netgrid/shared";
import { applyChoices } from "../../test-fixtures/mechanic-smoke-fixtures";
function fixtureInstall(
  state: GameState,
  definitionId: number,
  zone: "programs" | "resources",
  except: string[] = [],
) {
  const id = Object.values(state.cardInstances).find(
    (c) => c.definitionId === definitionId && !except.includes(c.instanceId),
  )!.instanceId;
  removeFromAllZones(state, id);
  state.runner.rig[zone].push(id);
  Object.assign(state.cardInstances[id]!, {
    faceup: true,
    rezzed: true,
    zone: { side: "runner", zone: "rig" },
  });
  return id;
}
function fillMemory(state: GameState) {
  const installed: string[] = [];
  for (let n = 0; n < 4; n++)
    installed.push(fixtureInstall(state, 220, "programs", installed));
  state.runner.memoryUsed = 4;
  return installed;
}
afterEach(() => vi.restoreAllMocks());
describe("next-turn reserve trade", () => {
  it.each(["sell", "install"])(
    "prepares a public inactive card and resolves %s at the next owner turn",
    (mode) => {
      const f = reserveTradeFixture();
      const before = structuredClone(f.state);
      let state = installMarket(f.state, f.source);
      const clicks = state.runner.clicks;
      const prepareCredits = state.runner.credits;
      state = prepareTrade(state, f.source, f.target);
      expect(state.runner.credits).toBe(prepareCredits);
      expect(state.runner.clicks).toBe(clicks - 1);
      expect(state.runner.grip).not.toContain(f.target);
      expect(state.runner.rig.hardware).not.toContain(f.target);
      expect(state.cardInstances[f.target]!.programReserve?.sourceCardId).toBe(
        f.source,
      );
      expect(state.cardInstances[f.target]!.rezzed).toBe(false);
      const reservePosition = state.specialZones!.setAside.indexOf(f.target);
      expect(reservePosition).toBeGreaterThanOrEqual(0);
      const sourceRef = state.cardInstances[f.source]!.publicInstallation;
      expect(sourceRef).toMatch(/^installed-position-v2:\d+$/);
      const corpView = getPlayerView(state, "corp");
      expect(
        corpView.specialZones?.setAside.find(
          (c) => c.instanceId === `hs${reservePosition.toString(36)}`,
        ),
      ).toMatchObject({
        known: true,
        definitionId: 351,
        rezzed: false,
        programReserve: { sourceCardId: sourceRef },
      });
      expect(
        getPlayerView(state, "runner").specialZones?.setAside.find(
          (c) => c.instanceId === f.target,
        ),
      ).toMatchObject({
        known: true,
        definitionId: 351,
        programReserve: { sourceCardId: f.source },
      });
      expect(JSON.stringify(corpView)).not.toContain(JSON.stringify(f.target));
      expect(
        getLegalActions(state, "runner").filter((a) => a.source === f.source),
      ).toHaveLength(0);
      expect(state.pendingChoice).toBeUndefined();
      state = nextTradeTurn(state);
      expect(state.pendingChoice?.source).toBe("runner_start.reserve_trade");
      const option = state.pendingChoice!.options.find((o) =>
        mode === "install" ? !!o.runnerInstallAction : o.id === mode,
      )!;
      if (mode === "install")
        expect(option.runnerInstallAction!.costs).toEqual([
          { clicks: 0, credits: 2 },
        ]);
      const oldAction = getLegalActions(state, "runner").find(
        (a) => a.type === "resolve_choice",
      )!;
      const money = state.runner.credits,
        actions = state.runner.clicks;
      state = applyChoice(state, "runner", option.id);
      expect(state.runner.clicks).toBe(actions);
      expect(state.runner.credits).toBe(money + (mode === "sell" ? 4 : -2));
      expect(state.cardInstances[f.target]!.programReserve).toBeUndefined();
      expect(state.specialZones?.setAside).not.toContain(f.target);
      expect(
        mode === "sell"
          ? state.specialZones!.removedFromGame
          : state.runner.rig.hardware,
      ).toContain(f.target);
      expect(state.runner.heap).not.toContain(f.target);
      expect(validateGameState(state)).toEqual({ ok: true, errors: [] });
      const replay = replayEvents(
        before,
        state.eventLog.slice(before.eventLog.length),
      );
      expect(replay.ok).toBe(true);
      expect(replay.actualFinalStateHash).toBe(hashState(state));
      expect(
        applyAction(state, {
          matchId: state.matchId,
          side: "runner",
          actionId: oldAction.actionId,
          clientKnownStateVersion: oldAction.expiresAtStateVersion,
          selectedChoices: { selectedOptionIds: [option.id] },
        }).ok,
      ).toBe(false);
      for (const side of ["runner", "corp"] as const) {
        expect(
          getPlayerView(state, side)
            .publicEvents.flatMap(
              (e) => e.publicPayload.programReserveChanges ?? [],
            )
            .map((c) => c.status),
        ).toEqual([
          "prepared",
          "trade_opened",
          mode === "sell" ? "sold" : "installed",
        ]);
      }
    },
  );
  it("omits an unaffordable installation and never substitutes an automatic return", () => {
    const f = preparedTrade();
    f.state.runner.credits = 0;
    const state = nextTradeTurn(f.state);
    expect(state.pendingChoice!.options.map((o) => o.id)).toEqual(["sell"]);
    const action = getLegalActions(state, "runner").find(
      (a) => a.type === "resolve_choice",
    )!;
    const before = hashState(state);
    for (const id of ["return", "keep"]) {
      expect(
        applyAction(state, {
          side: "runner",
          matchId: state.matchId,
          actionId: action.actionId,
          clientKnownStateVersion: state.stateVersion,
          selectedChoices: {
            choiceId: state.pendingChoice!.choiceId,
            selectedOptionIds: [id],
          },
        }).ok,
      ).toBe(false);
      expect(hashState(state)).toBe(before);
    }
    const after = applyChoice(state, "runner", "sell");
    expect(after.runner.credits).toBe(4);
    expect(after.specialZones?.removedFromGame).toContain(f.target);
    expect(
      replayEvents(state, after.eventLog.slice(state.eventLog.length)),
    ).toMatchObject({
      ok: true,
      actualFinalStateHash: hashState(after),
    });
  });
  it.each([
    [0, 0],
    [0, 3],
    [6, 0],
    [6, 3],
  ])(
    "keeps sale %i and discount %i independent",
    (saleCredits, installDiscount) => {
      const original = registry.cardImplementationForDefinitionId;
      vi.spyOn(
        registry,
        "cardImplementationForDefinitionId",
      ).mockImplementation((id) => {
        const impl = original(id);
        return id === 1238
          ? {
              ...impl!,
              runnerReserveTrade: {
                ...impl!.runnerReserveTrade!,
                saleCredits,
                installDiscount,
              },
            }
          : impl;
      });
      for (const [target, printed, memory] of [
        [220, 0, false],
        [227, 7, false],
        [227, 7, true],
        [351, 4, false],
      ] as const)
        for (const mode of ["sell", "install"]) {
          const f = preparedTrade(
            target,
            memory ? [{ id: 220, quantity: 4 }] : [],
          );
          const trash = memory ? fillMemory(f.state) : [];
          const state = nextTradeTurn(f.state),
            money = state.runner.credits,
            clicks = state.runner.clicks;
          const before = structuredClone(state);
          const option = state.pendingChoice!.options.find((o) =>
            mode === "sell"
              ? o.id === "sell"
              : !!o.runnerInstallAction &&
                (o.runnerInstallAction.payload
                  ?.runnerProgramTrashBeforeInstall ===
                  true) ===
                  memory,
          )!;
          expect(option).toBeDefined();
          if (mode === "install")
            expect(option.runnerInstallAction!.costs).toEqual([
              { clicks: 0, credits: Math.max(0, printed - installDiscount) },
            ]);
          let after = applyChoice(state, "runner", option.id);
          if (mode === "install" && memory)
            after = applyChoice(after, "runner", `card_${trash[0]}`);
          expect(after.runner.credits).toBe(
            money +
              (mode === "sell"
                ? saleCredits
                : -Math.max(0, printed - installDiscount)),
          );
          expect(after.runner.clicks).toBe(clicks);
          if (mode === "install")
            expect(
              target === 351
                ? after.runner.rig.hardware
                : after.runner.rig.programs,
            ).toContain(f.target);
          expect(validateGameState(after)).toEqual({ ok: true, errors: [] });
          const replay = replayEvents(
            before,
            after.eventLog.slice(before.eventLog.length),
          );
          expect(replay.ok).toBe(true);
          expect(replay.actualFinalStateHash).toBe(hashState(after));
        }
    },
  );
  it("keeps separate copies through ordered next-turn choices", () => {
    const f = preparedTrade(351, [{ id: 220, quantity: 1 }]);
    const second = moveDistinctRunnerCardToGrip(f.state, 1238, [f.source]);
    const target = moveDistinctRunnerCardToGrip(f.state, 220, []);
    const prepared = prepareTrade(
      installMarket(f.state, second),
      second,
      target,
    );
    const before = structuredClone(prepared);
    let state = nextTradeTurn(prepared);
    expect(state.pendingChoice?.source).toMatch(/runner_start.order/);
    const order = state.pendingChoice!.options.find(
      (o) => o.value === f.source,
    )!;
    expect(order).toBeDefined();
    state = applyChoice(state, "runner", order.id);
    expect(state.pendingChoice?.sourceCardInstanceId).toBe(f.source);
    state = applyChoice(
      state,
      "runner",
      state.pendingChoice!.options.find((o) => o.runnerInstallAction)!.id,
    );
    expect(state.pendingChoice?.sourceCardInstanceId).toBe(second);
    state = applyChoice(state, "runner", "sell");
    expect(state.pendingChoice).toBeUndefined();
    expect(state.pendingRunnerReserveTrade).toBeUndefined();
    expect(state.runner.rig.hardware).toContain(f.target);
    expect(state.specialZones!.removedFromGame).toContain(target);
    expect(
      replayEvents(before, state.eventLog.slice(before.eventLog.length))
        .actualFinalStateHash,
    ).toBe(hashState(state));
  });
  it("retains the spare and its free action through native payment support", () => {
    const f = preparedTrade(351, [{ id: 191, quantity: 1 }]);
    const support = fixtureInstall(f.state, 191, "resources");
    Object.assign(f.state.cardInstances[support]!, {
      faceup: false,
      rezzed: false,
    });
    f.state.runner.credits = 1;
    let state = nextTradeTurn(f.state);
    const option = state.pendingChoice!.options.find(
      (o) => o.runnerInstallAction,
    )!;
    expect(option).toBeDefined();
    expect(option.metadata!.installPoolCreditCost).toBe(0);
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
      (a) =>
        a.type === "activated_card_ability" && a.payload?.cardId === support,
    );
    state = apply(
      state,
      "runner",
      (a) => a.type === "install_card" && a.payload?.cardId === f.target,
    );
    expect(state.runner.rig.hardware).toContain(f.target);
    expect(state.runnerCostPenaltySupportWindow).toBeUndefined();
    expect(state.pendingRunnerReserveTrade).toBeUndefined();
    expect(state.runner.clicks).toBe(clicks);
    expect(validateGameState(state)).toEqual({ ok: true, errors: [] });
    expect(
      replayEvents(before, state.eventLog.slice(before.eventLog.length))
        .actualFinalStateHash,
    ).toBe(hashState(state));
  });
  it("keeps the explicit delivery after declining MU sacrifice", () => {
    const f = preparedTrade(227, [{ id: 220, quantity: 4 }]);
    fillMemory(f.state);
    let state = nextTradeTurn(f.state),
      money = state.runner.credits;
    const option = state.pendingChoice!.options.find(
      (o) => o.runnerInstallAction?.payload?.runnerProgramTrashBeforeInstall,
    )!;
    state = applyChoice(state, "runner", option.id);
    state = applyChoices(state, "runner", []);
    expect(state.pendingChoice?.source).toBe("runner_start.reserve_trade");
    expect(state.runner.credits).toBe(money);
    state = applyChoice(state, "runner", "sell");
    expect(state.specialZones!.removedFromGame).toContain(f.target);
    expect(state.runner.credits).toBe(money + 4);
    expect(validateGameState(state).ok).toBe(true);
  });
  it("uses hosted installation and the exact optional payment split", () => {
    const f = reserveTradeFixture(227, [
      { id: 213, quantity: 1 },
      { id: 287, quantity: 1 },
    ]);
    const host = moveDistinctRunnerCardToGrip(f.state, 213, []);
    const funding = moveDistinctRunnerCardToGrip(f.state, 287, []);
    let prepared = apply(
      f.state,
      "runner",
      (a) => a.type === "install_card" && a.source === host,
    );
    prepared = apply(
      prepared,
      "runner",
      (a) =>
        a.type === "install_card" &&
        a.source === funding &&
        !a.payload?.hostOnCardId,
    );
    prepared = prepareTrade(
      installMarket(prepared, f.source),
      f.source,
      f.target,
    );
    prepared.runner.credits = 3;
    let state = nextTradeTurn(prepared);
    const option = state.pendingChoice!.options.find(
      (o) =>
        o.runnerInstallAction?.payload?.hostOnCardId === host &&
        o.runnerInstallAction.payload.runnerInstallPaymentSourceAmounts === "2",
    )!;
    expect(option).toBeDefined();
    expect(option.metadata?.installPoolCreditCost).toBe(3);
    const before = structuredClone(state);
    state = applyChoice(state, "runner", option.id);
    expect(state.runner.credits).toBe(0);
    expect(state.cardInstances[f.target]!.hostedOn).toBe(host);
    expect(state.runner.memoryUsed).toBe(2);
    expect(state.eventLog.at(-1)!.publicPayload).toMatchObject({
      installCostPaid: 5,
      runnerInstallNormalCreditsPaid: 3,
      runnerInstallHostedCreditsPaid: 2,
    });
    expect(validateGameState(state)).toEqual({ ok: true, errors: [] });
    expect(
      replayEvents(before, state.eventLog.slice(before.eventLog.length))
        .actualFinalStateHash,
    ).toBe(hashState(state));
  });
  it.each(["sell", "install"])(
    "fires real reinstallation and hardware conditions only for %s",
    (mode) => {
      const f = preparedTrade(351, [
        { id: 1228, quantity: 1 },
        { id: 1225, quantity: 1 },
      ]);
      fixtureInstall(f.state, 1228, "resources");
      const spindle = fixtureInstall(f.state, 1225, "programs");
      f.state.runner.memoryUsed = 1;
      expect(
        temporaryBreakerStrengthBonusUntilEndOfTurn(f.state, spindle),
      ).toBe(0);
      let state = nextTradeTurn(f.state);
      const option = state.pendingChoice!.options.find((o) =>
        mode === "install" ? !!o.runnerInstallAction : o.id === mode,
      )!;
      state = applyChoice(state, "runner", option.id);
      if (mode === "install") {
        expect(state.firstRunnerReinstallationThisTurn).toMatchObject({
          origin: "spare_parts",
          targetCardId: f.target,
        });
        expect(
          temporaryBreakerStrengthBonusUntilEndOfTurn(state, spindle),
        ).toBe(2);
        expect(state.pendingChoice?.source).toBe(
          "installation.first_reinstallation_draw",
        );
        const hand = state.runner.grip.length;
        state = applyChoice(state, "runner", "draw");
        expect(state.runner.grip.length).toBe(hand + 1);
        expect(state.pendingRunnerReserveTrade).toBeUndefined();
      } else {
        expect(state.firstRunnerReinstallationThisTurn).toBeUndefined();
        expect(
          temporaryBreakerStrengthBonusUntilEndOfTurn(state, spindle),
        ).toBe(0);
        expect(state.pendingChoice).toBeUndefined();
      }
      expect(validateGameState(state)).toEqual({ ok: true, errors: [] });
    },
  );
  it("trashes the remaining spare when the Corp removes its tagged resource source", () => {
    const f = preparedTrade();
    f.state.runner.tags = 1;
    const before = structuredClone(f.state);
    let state = apply(f.state, "runner", (a) => a.type === "end_turn");
    while (state.pendingChoice)
      state = applyChoices(
        state,
        "runner",
        state.pendingChoice.options
          .slice(0, state.pendingChoice.minSelections)
          .map((o) => o.id),
      );
    if (getLegalActions(state, "corp").some((a) => a.type === "mandatory_draw"))
      state = apply(state, "corp", (a) => a.type === "mandatory_draw");
    state = apply(
      state,
      "corp",
      (a) => a.type === "trash_resource" && a.payload?.cardId === f.source,
    );
    expect(state.runner.heap).toEqual(
      expect.arrayContaining([f.source, f.target]),
    );
    expect(state.cardInstances[f.target]!.programReserve).toBeUndefined();
    expect(
      state.eventLog.at(-1)!.publicPayload.programReserveChanges,
    ).toContainEqual({
      status: "returned",
      sourceDefinitionId: 1238,
      targetDefinitionId: 351,
    });
    expect(
      replayEvents(before, state.eventLog.slice(before.eventLog.length))
        .actualFinalStateHash,
    ).toBe(hashState(state));
  });
  it("retains two independent deliveries and returns only the departing source's spare", () => {
    const f = preparedTrade(351, [{ id: 220, quantity: 1 }]);
    const second = moveDistinctRunnerCardToGrip(f.state, 1238, [f.source]);
    const secondTarget = moveDistinctRunnerCardToGrip(f.state, 220, []);
    let state = prepareTrade(
      installMarket(f.state, second),
      second,
      secondTarget,
    );
    removeFromAllZones(state, f.source);
    state.runner.grip.push(f.source);
    Object.assign(state.cardInstances[f.source]!, {
      faceup: false,
      rezzed: false,
      zone: { side: "runner", zone: "grip" },
    });
    expect(state.runner.heap).toContain(f.target);
    expect(state.cardInstances[f.target]!.programReserve).toBeUndefined();
    expect(
      state.cardInstances[secondTarget]!.programReserve?.sourceCardId,
    ).toBe(second);
    state = nextTradeTurn(state);
    expect(state.pendingChoice?.sourceCardInstanceId).toBe(second);
    state = applyChoice(state, "runner", "sell");
    expect(state.pendingChoice).toBeUndefined();
    expect(state.specialZones!.removedFromGame).toContain(secondTarget);
    expect(state.runner.heap).toContain(f.target);
  });
});
