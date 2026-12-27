import { describe, expect, it } from "vitest";

import emergencyCashoutJson from "../../../../../data/scenarios/ai-decision-checkpoints/cp-ecfe3ce-broker-01-emergency-cashout.json";
import holdThreeJson from "../../../../../data/scenarios/ai-decision-checkpoints/cp-ecfe3ce-broker-02-hold-three-with-liquid-five.json";
import scoreWindowCashoutJson from "../../../../../data/scenarios/ai-decision-checkpoints/cp-ecfe3ce-broker-03-score-window-cashout.json";
import pressureCashoutJson from "../../../../../data/scenarios/ai-decision-checkpoints/cp-ecfe3ce-broker-04-pressure-cashout.json";
import reactionFloorCashoutJson from "../../../../../data/scenarios/ai-decision-checkpoints/cp-ecfe3ce-broker-05-reaction-floor-cashout.json";
import lastClickLoadJson from "../../../../../data/scenarios/ai-decision-checkpoints/cp-ecfe3ce-broker-06-last-click-load.json";
import secondInstallJson from "../../../../../data/scenarios/ai-decision-checkpoints/cp-ecfe3ce-broker-07-build-phase-second-install.json";
import twoSourceFirstLoadJson from "../../../../../data/scenarios/ai-decision-checkpoints/cp-ecfe3ce-broker-08-two-source-first-load.json";
import maturePoolCashoutJson from "../../../../../data/scenarios/ai-decision-checkpoints/cp-ecfe3ce-broker-09-mature-pool-cashout.json";
import twoSourceBalancedLoadJson from "../../../../../data/scenarios/ai-decision-checkpoints/cp-ecfe3ce-broker-10-two-source-balanced-load.json";
import { bindHistoricalRunEventCadence } from "./checkpoint-cadence-fixture.test-support";
import type { AiDecisionCheckpointV1 } from "./checkpoint-types";
import { runAiDecisionCheckpoint } from "./checkpoint-runner";
import { expectCurrentPlanBinding } from "../../test-fixtures/current-plan-binding.test-support";
import { applyAction } from "@netgrid/engine";
import type { GameState } from "@netgrid/shared";

describe("match ECFE3CE Broker portfolio checkpoints", () => {
  it.each([
    ["emergency liquidity", emergencyCashoutJson, 3],
    ["an unsafe score-window contest", scoreWindowCashoutJson, 3],
    ["unavailable central pressure", pressureCashoutJson, 3],
    ["the reaction floor", reactionFloorCashoutJson, 9],
  ] as const)(
    "cashes out the full Broker balance for %s",
    (_label, json, amount) => {
      const turn = playCheckpoint(fixture(json));
      expectBankTransfer(turn, "cash_out", amount);
    },
  );

  it("keeps savings while taking already funded free HQ pressure", () => {
    const { result, before, after } = playCheckpoint(fixture(holdThreeJson));
    expectHqPlan(result);
    expect(result.selectedAction).toMatchObject({
      source: "basic_action",
      costs: [{ clicks: 1 }],
    });
    expect(after.run?.attackedServerId).toBe("hq");
    expect(after.runner.credits).toBe(before.runner.credits);
    expect(after.runner.clicks).toBe(before.runner.clicks - 1);
    expectSavingsPreserved(before, after);
  });

  it("uses the last click to store three credits instead of taking one liquid credit", () => {
    const turn = playCheckpoint(fixture(lastClickLoadJson));
    expect(turn.before.runner.clicks).toBe(1);
    expectBankTransfer(turn, "build", 3);
    expect(
      turn.result.decision?.decisionDebug?.planFirstDecision?.portfolio,
    ).toContainEqual(
      expect.objectContaining({
        moduleId: "runner.credit_bank",
        phase: "build",
        viability: "ready",
      }),
    );
  });

  it("can install a second Broker, load the existing one or unlock HQ", () => {
    const turn = playCheckpoint(fixture(secondInstallJson));
    const { result, before, after } = turn;
    const action = result.selectedAction!;
    if (action.type === "install_card") {
      const expected = balances(before);
      expect(expected.size).toBe(1);
      expect(before.runner.grip).toContain(action.source);
      expect(action.costs).toEqual([{ clicks: 1, credits: 3 }]);
      expected.set(action.source!, 0);
      expect(balances(after)).toEqual(expected);
      expect(after.runner.credits).toBe(before.runner.credits - 3);
      expect(after.runner.clicks).toBe(before.runner.clicks - 1);
    } else if (action.type === "activated_card_ability") {
      expectBankTransfer(turn, "build", 3);
    } else {
      expectRunLockRelease(turn);
    }
  });

  it("unlocks HQ without spending either Broker balance", () => {
    const turn = playCheckpoint(fixture(twoSourceFirstLoadJson));
    expect(balances(turn.before).size).toBe(2);
    expectRunLockRelease(turn);
  });

  it("can cash out only the mature bank or release the HQ run lock", () => {
    const turn = playCheckpoint(fixture(maturePoolCashoutJson));
    const banks = balances(turn.before);
    expect([...banks.values()].sort((a, b) => a - b)).toEqual([6, 12]);
    const payouts = turn.result.input.legalActions.filter(
      (action) =>
        action.source &&
        banks.has(action.source) &&
        action.payload?.hostedCreditTakeMode === "all",
    );
    expect(payouts).toContainEqual(
      expect.objectContaining({
        source: [...banks].find(([, amount]) => amount === 12)![0],
        payload: expect.objectContaining({ hostedCreditTakeAmount: 12 }),
      }),
    );
    if (turn.result.selectedAction!.type === "activated_card_ability") {
      expectBankTransfer(turn, "cash_out", 12);
    } else {
      expectRunLockRelease(turn);
    }
  });

  it("declines the optional bonus run and rebuilds the hand without touching either bank", () => {
    const checkpoint = fixture(twoSourceBalancedLoadJson);
    const { result, before, applied, after } = playCheckpoint(checkpoint);
    expectCurrentPlanBinding(result.input, result.decision!, {
      root: "runner.convert_run_window",
    });
    expect(result.selectedAction).toMatchObject({
      source: "game_rule",
      costs: [],
    });
    expect(before.runnerTurnFlags?.bonusRunPending).toBe(true);
    expect(applied.event.publicPayload.bonusRunDecline).toEqual({
      sourceDefinitionId: 288,
      afterRun: true,
    });
    expect(after.runnerTurnFlags?.bonusRunPending).toBe(false);
    expect(after.runner.clicks).toBe(before.runner.clicks);
    expect(after.runner.credits).toBe(before.runner.credits);
    expect(balances(before).size).toBe(2);
    expectSavingsPreserved(before, after);

    checkpoint.engine.testOnlyGameState = after;
    checkpoint.engine.eventPrefix = applied.publicEvents.map(
      (event) => ({
        ...event,
        stateHashAfter: after.eventLog.find(
          ({ eventId }) => eventId === event.eventId,
        )!.stateHashAfter,
      }),
    );
    checkpoint.engine.stateVersion = after.stateVersion;
    checkpoint.engine.stateHash = applied.stateHash;
    checkpoint.source.stateVersion = after.stateVersion;
    if (checkpoint.source.decisionIndex !== undefined)
      checkpoint.source.decisionIndex++;
    checkpoint.expectation = {
      contractKind: "correctness",
      acceptableActions: [{ type: "play_event", sourceDefinitionId: 313 }],
      forbiddenActions: [
        { type: "activated_card_ability", sourceDefinitionId: 366 },
      ],
      planExecution: {
        acceptablePlanKinds: ["runner.defense_and_recovery"],
        acceptableCapabilities: ["build_required_hand_buffer"],
      },
    };
    const recycle = playCheckpoint(checkpoint);
    expectCurrentPlanBinding(recycle.result.input, recycle.result.decision!, {
      root: "runner.defense_and_recovery",
      target: { kind: "player", id: "runner" },
    });
    expect(recycle.result.selectedAction!.costs).toEqual([
      { clicks: 1, credits: 3 },
    ]);
    expect(recycle.before.runner.grip).toHaveLength(1);
    expect(recycle.after.runner.grip).toHaveLength(5);
    expect(recycle.after.runner.credits).toBe(8);
    expect(recycle.after.runner.clicks).toBe(0);
    expectSavingsPreserved(recycle.before, recycle.after);
  });
});

function balances(state: GameState) {
  return new Map(
    state.runner.rig.resources
      .filter((id) => state.cardInstances[id]!.definitionId === 366)
      .map((id) => [id, state.cardInstances[id]!.counters?.bit ?? 0] as const),
  );
}

function expectSavingsPreserved(before: GameState, after: GameState) {
  const saved = balances(before);
  expect([...saved.values()].some((value) => value > 0)).toBe(true);
  expect(balances(after)).toEqual(saved);
}

function expectBankTransfer(
  { result, before, after }: ReturnType<typeof playCheckpoint>,
  phase: "build" | "cash_out",
  amount: number,
) {
  const source = result.selectedAction!.source!;
  const expected = balances(before);
  expect(expected.has(source)).toBe(true);
  const { root, action } = expectCurrentPlanBinding(
    result.input,
    result.decision!,
    {
      root: "runner.credit_bank",
      target: { kind: "bank", id: source },
    },
  );
  expect(root.phase).toBe(phase);
  expect(action.costs).toEqual([{ clicks: 1 }]);
  expect(action.payload?.cardId).toBe(source);
  const stored = expected.get(source)!;
  if (phase === "cash_out") {
    expect(stored).toBe(amount);
    expect(action.payload).toMatchObject({
      hostedCreditTakeMode: "all",
      hostedCreditTakeAmount: amount,
    });
    expected.set(source, 0);
  } else {
    expect(action.payload?.hostedCreditAddAmount).toBe(amount);
    expected.set(source, stored + amount);
  }
  expect(balances(after)).toEqual(expected);
  expect(after.runner.credits).toBe(
    before.runner.credits + (phase === "cash_out" ? amount : 0),
  );
  expect(after.runner.clicks).toBe(before.runner.clicks - 1);
}

function expectHqPlan(result: ReturnType<typeof runAiDecisionCheckpoint>) {
  expectCurrentPlanBinding(result.input, result.decision!, {
    root: "runner.pressure_central",
    target: { kind: "server", id: "hq" },
  });
}

function expectRunLockRelease({
  result,
  before,
  after,
}: ReturnType<typeof playCheckpoint>) {
  expectHqPlan(result);
  expect(result.selectedAction).toMatchObject({
    source: "game_rule",
    costs: [{ clicks: 1, credits: 2 }],
    payload: { abilityId: "pay_to_remove_run_lock" },
  });
  expect(before.runnerTurnFlags?.runnerRunLockCreditCost).toBe(2);
  expect(after.runnerTurnFlags?.runnerRunLockCreditCost).toBe(0);
  expect(after.runner.credits).toBe(before.runner.credits - 2);
  expect(after.runner.clicks).toBe(before.runner.clicks - 1);
  expectSavingsPreserved(before, after);
}

function fixture(value: unknown): AiDecisionCheckpointV1 {
  return bindHistoricalRunEventCadence(
    structuredClone(value) as AiDecisionCheckpointV1,
    ["cp-ecfe3ce-broker-02-hold-three-with-liquid-five"],
  );
}

function playCheckpoint(checkpoint: AiDecisionCheckpointV1) {
  const result = runAiDecisionCheckpoint(checkpoint);
  expect(result.ok, `${result.code}: ${result.message}`).toBe(true);
  const before = structuredClone(checkpoint.engine.testOnlyGameState);
  before.eventLog = structuredClone(checkpoint.engine.eventPrefix);
  const applied = applyAction(structuredClone(before), {
    matchId: before.matchId,
    side: "runner",
    actionId: result.selectedAction!.actionId,
    clientKnownStateVersion: before.stateVersion,
    idempotencyKey: `${checkpoint.checkpointId}:${before.stateVersion}:broker`,
  });
  if (!applied.ok)
    throw new Error(`Broker action failed: ${applied.error.code}`);
  return { result, before, applied, after: applied.state };
}
