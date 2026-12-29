import { publicInstallationOf } from "../../../packages/engine/src/game/state/public-installation";
import { describe, expect, it } from "vitest";
import {
  applyAction,
  applyMatchActionOffer,
  buildMatchPlayerOffer,
  getLegalActions,
  getPlayerView,
  hashState,
  replayEvents,
  validateGameState,
} from "../../../packages/engine/src/index";
import type { GameState } from "../../../packages/shared/src/index";
import {
  encounterIce,
  moveRunnerCardToGrip,
  toRunnerTurnFromCorpMain,
} from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import { removeFromAllZones } from "../../../packages/engine/src/game/state/zone-mutation";
import { visibleRunnerRunPathCreditBudgetForRig } from "../../../packages/ai/src/run-analysis/visible-run-credit-budget";
import { visibleRunnerRunCreditPool } from "../../../packages/ai/src/runtime/visible-run-credit-facts";
import { chooseAiAction } from "../../../packages/ai/src/index";
import { apply, offered, nativeInput } from "./fixture";
import {
  bufferReservationFixture,
  unusedBufferToGrip,
} from "./buffer-reservation.fixture";

const toggle = (state: GameState, source: string) =>
  offered(
    state,
    "runner",
    (a) => a.type === "set_hosted_credit_reservation" && a.source === source,
  );
function assertReplay(before: GameState, after: GameState) {
  const result = replayEvents(
    before,
    after.eventLog.slice(before.eventLog.length),
  );
  expect(result.ok).toBe(true);
  if (result.ok) expect(hashState(result.state)).toBe(hashState(after));
}

describe("finite Runner credit reservations", () => {
  it("reserves and releases without costs, retains the amount and MU, and replays", () => {
    const f = bufferReservationFixture();
    const original = structuredClone(f.state);
    const action = toggle(f.state, f.core);
    expect(action.costs).toEqual([]);
    const reserved = apply(f.state, action);
    expect(reserved.cardInstances[f.core]!.hostedCreditsReserved).toBe(true);
    expect(reserved.runner.credits).toBe(original.runner.credits);
    expect(reserved.runner.clicks).toBe(original.runner.clicks);
    expect(reserved.timingPoint).toBe(original.timingPoint);
    expect(reserved.activeSide).toBe(original.activeSide);
    expect(reserved.randomCounter).toBe(original.randomCounter);
    expect(f.state).toEqual(original);
    expect(hashState(reserved)).not.toBe(hashState(original));
    for (const side of ["runner", "corp"] as const) {
      const view = getPlayerView(reserved, side);
      const rig = side === "runner" ? view.own.rig! : view.opponent.rig!;
      const cardRef = side === "runner" ? f.core : publicInstallationOf(reserved, f.core);
      expect(rig.find((c) => c.instanceId === cardRef)?.counterDisplays).toEqual(
        expect.arrayContaining([
          expect.objectContaining({
            amount: 3,
            creditPool: expect.objectContaining({ reserved: true }),
          }),
        ]),
      );
    }
    const rig = getPlayerView(reserved, "runner").own.rig!;
    expect(visibleRunnerRunCreditPool(rig)).toBe(0);
    for (const horizon of ["current", "next_runner_turn"] as const)
      expect(
        visibleRunnerRunPathCreditBudgetForRig(rig, {
          creditPoolHorizon: horizon,
        }).icebreakerCredits,
      ).toBe(0);
    expect(getPlayerView(reserved, "runner").own.memoryLimit).toBe(
      getPlayerView(original, "runner").own.memoryLimit,
    );
    const released = apply(reserved, toggle(reserved, f.core));
    expect(
      released.cardInstances[f.core]!.hostedCreditsReserved,
    ).toBeUndefined();
    expect(released.cardInstances[f.core]!.counters?.bit).toBe(3);
    assertReplay(original, released);
  });

  it("pays with normal credits while reserved, then spends the released bank", () => {
    const f = bufferReservationFixture();
    f.state.runner.credits = 4;
    let state = encounterIce(f.state, "hq", 98);
    const before = structuredClone(state);
    const encounter = structuredClone(state.run);
    state = apply(state, toggle(state, f.core));
    expect(state.run).toEqual(encounter);
    state = apply(
      state,
      offered(
        state,
        "runner",
        (a) => a.type === "pump_breaker" && a.source === f.breaker,
      ),
    );
    expect(state.runner.credits).toBe(2);
    expect(state.cardInstances[f.core]!.counters?.bit).toBe(3);
    state = apply(state, toggle(state, f.core));
    state = apply(
      state,
      offered(
        state,
        "runner",
        (a) => a.type === "break_subroutine" && a.source === f.breaker,
      ),
    );
    expect(state.runner.credits).toBe(2);
    expect(state.cardInstances[f.core]!.counters?.bit).toBe(1);
    assertReplay(before, state);
  });

  it("keeps unaffordable actions unavailable until the player explicitly releases the bank", () => {
    const f = bufferReservationFixture();
    f.state.runner.credits = 0;
    let state = encounterIce(f.state, "hq", 98);
    state = apply(state, toggle(state, f.core));
    expect(
      getLegalActions(state, "runner").some((a) => a.type === "pump_breaker"),
    ).toBe(false);
    expect(state.cardInstances[f.core]!.counters?.bit).toBe(3);
    state = apply(state, toggle(state, f.core));
    state = apply(
      state,
      offered(
        state,
        "runner",
        (a) => a.type === "pump_breaker" && a.source === f.breaker,
      ),
    );
    expect(state.cardInstances[f.core]!.counters?.bit).toBe(1);
    expect(state.runner.credits).toBe(0);
  });

  it("keeps copies independent and spends renewable credits before finite banks", () => {
    const f = bufferReservationFixture();
    const second = unusedBufferToGrip(f.state);
    const renewable = moveRunnerCardToGrip(f.state, 349);
    let state = f.state;
    for (const source of [second, renewable])
      state = apply(
        state,
        offered(
          state,
          "runner",
          (a) => a.type === "install_card" && a.source === source,
        ),
      );
    state = apply(
      state,
      offered(state, "runner", (a) => a.type === "end_turn"),
    );
    state = apply(
      state,
      offered(state, "corp", (a) => a.type === "mandatory_draw"),
    );
    state = toRunnerTurnFromCorpMain(state);
    state = apply(state, toggle(state, f.core));
    expect(
      getLegalActions(state, "runner").some(
        (a) =>
          a.type === "set_hosted_credit_reservation" && a.source === renewable,
      ),
    ).toBe(false);
    const before = structuredClone(state);
    state = encounterIce(state, "hq", 98);
    expect(state.cardInstances[renewable]!.counters?.bit).toBe(1);
    state = apply(
      state,
      offered(
        state,
        "runner",
        (a) => a.type === "pump_breaker" && a.source === f.breaker,
      ),
    );
    expect(state.cardInstances[f.core]!.counters?.bit).toBe(3);
    expect(state.cardInstances[second]!.counters?.bit).toBe(2);
    expect(state.cardInstances[renewable]!.counters?.bit ?? 0).toBe(0);
    assertReplay(before, state);
  });

  it("persists through turn changes and a serialized snapshot", () => {
    const f = bufferReservationFixture();
    let state = apply(f.state, toggle(f.state, f.core));
    const before = structuredClone(state);
    state = apply(
      state,
      offered(state, "runner", (a) => a.type === "end_turn"),
    );
    expect(
      getLegalActions(state, "runner").some(
        (a) => a.type === "set_hosted_credit_reservation",
      ),
    ).toBe(false);
    state = apply(
      state,
      offered(state, "corp", (a) => a.type === "mandatory_draw"),
    );
    state = toRunnerTurnFromCorpMain(state);
    const snapshot = JSON.parse(JSON.stringify(state)) as GameState;
    expect(validateGameState(snapshot).ok).toBe(true);
    expect(snapshot.cardInstances[f.core]!.hostedCreditsReserved).toBe(true);
    expect(toggle(snapshot, f.core).payload?.reserveHostedCredits).toBe(false);
    assertReplay(before, state);
  });

  it("submits the numbered offer, rejects stale/wrong-side actions and does not offer a hand target", () => {
    const f = bufferReservationFixture();
    const action = toggle(f.state, f.core);
    const view = buildMatchPlayerOffer(getPlayerView(f.state, "runner"));
    const numbered = view.legalActions.find(
      (a) => a.type === action.type && a.source === f.core,
    )!;
    const result = applyMatchActionOffer(f.state, {
      matchId: f.state.matchId,
      side: "runner",
      actionId: numbered.actionId,
      clientKnownStateVersion: f.state.stateVersion,
      clientKnownMatchVersion: 1,
      idempotencyKey: "reservation-numbered",
    });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    const stale = applyAction(result.state, {
      matchId: f.state.matchId,
      side: "runner",
      actionId: action.actionId,
      clientKnownStateVersion: f.state.stateVersion,
    });
    expect(stale.ok).toBe(false);
    if (!stale.ok) expect(stale.error.code).toBe("ERR_STALE_STATE");
    const wrongSide = applyAction(f.state, {
      matchId: f.state.matchId,
      side: "corp",
      actionId: action.actionId,
      clientKnownStateVersion: f.state.stateVersion,
    });
    expect(wrongSide.ok).toBe(false);
    assertReplay(f.state, result.state);
    const handCore = unusedBufferToGrip(f.state);
    expect(
      getLegalActions(f.state, "runner").some(
        (a) => a.type === action.type && a.source === handCore,
      ),
    ).toBe(false);
  });

  it("removes the installation-bound instruction when the source leaves play", () => {
    const f = bufferReservationFixture();
    const state = apply(f.state, toggle(f.state, f.core));
    removeFromAllZones(state, f.core);
    state.runner.heap.push(f.core);
    state.cardInstances[f.core]!.zone = { side: "runner", zone: "heap" };
    expect(state.cardInstances[f.core]!.hostedCreditsReserved).toBeUndefined();
    expect(validateGameState(state).ok).toBe(true);
  });

  it("keeps native AI decisions on their existing plan route without toggling the player instruction", () => {
    const f = bufferReservationFixture();
    f.state.runner.credits = 0;
    const state = apply(f.state, toggle(f.state, f.core));
    const input = nativeInput(state, "runner");
    const rig = input.playerView.own.rig!;
    expect(
      rig
        .find((card) => card.instanceId === f.core)
        ?.counterDisplays?.find((display) =>
          display.creditPool?.uses?.includes("using_icebreaker_during_run"),
        )?.creditPool?.reserved,
    ).toBe(true);
    expect(visibleRunnerRunCreditPool(rig)).toBe(0);
    expect(visibleRunnerRunPathCreditBudgetForRig(rig).icebreakerCredits).toBe(
      0,
    );
    const decision = chooseAiAction(input);
    expect(decision.fallbackUsed || decision.timeoutUsed).toBe(false);
    const action = input.legalActions.find(
      (a) => a.actionId === decision.actionId,
    )!;
    expect(action).toBeDefined();
    expect(action.type).not.toBe("set_hosted_credit_reservation");
    const debug = decision.decisionDebug!.planFirstDecision!;
    expect(debug.selectedPlan?.moduleId).toBeDefined();
    expect(debug.selectedStep).toBeDefined();
    expect(debug.route).toMatchObject({
      actionId: decision.actionId,
      stateVersion: state.stateVersion,
      planInstanceId: debug.selectedStep!.planInstanceId,
      stepId: debug.selectedStep!.stepId,
    });
    const after = apply(state, action, decision.selectedChoices);
    expect(after.cardInstances[f.core]!.hostedCreditsReserved).toBe(true);
    expect(after.cardInstances[f.core]!.counters?.bit).toBe(3);
    assertReplay(state, after);
  });
});
