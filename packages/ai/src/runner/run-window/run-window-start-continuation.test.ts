import { describe, expect, it } from "vitest";
import type { PlanSchedulerContext } from "../../plans/plan-scheduler";
import type { ResidentPlanPortfolio } from "../../plans/resident-plan-portfolio";
import { resolvePlanBoundRunnerRunStartOrderChoice } from "./run-window-start-continuation";

// Reduced owner-contract fixture: the captured native Lab failure has this
// exact transition shape. No complete game state or confidential Corp choice
// data are necessary to verify the Runner's continuation binding.
function fixture() {
  const optionIds = ["source_a", "source_b"];
  const events = [
    {
      type: "start_run",
      stateVersionBefore: 10,
      stateVersionAfter: 11,
      turnSerial: 5,
      visibilityClass: "private_to_side",
      publicPayload: {
        actor: "runner",
        actionType: "start_run",
        serverId: "r2",
      },
    },
    {
      type: "resolve_choice",
      stateVersionBefore: 11,
      stateVersionAfter: 12,
      turnSerial: 5,
      visibilityClass: "private_to_side",
      publicPayload: {
        actor: "corp",
        actionType: "resolve_choice",
        redactedKind: "choice",
        resolvedEffects: [
          {
            kind: "counter_change",
            visibility: "public",
            side: "corp",
            reason: "run_start",
            addedCounterAmount: 1,
          },
        ],
      },
    },
  ];
  const origin = {
    rootPlanInstanceId: "root",
    executorInstanceId: "executor",
    selectedActionId: "rs.r2",
    sourceActionType: "start_run",
    sourceStepId: "executor:contest",
    selectedAtStateVersion: 10,
    continuedThroughStateVersion: 10,
    immediateChoicePolicy: "resolve_runner_run_start_order",
  };
  const portfolio = {
    side: "runner",
    stateVersion: 10,
    selectedActionOrigin: origin,
    rootForegroundInstanceId: "root",
    executorInstanceId: "executor",
    instances: [
      { instanceId: "root", side: "runner" },
      { instanceId: "executor", side: "runner", executionState: "executor" },
    ],
    turnPlanCommitment: {
      status: "active",
      commitmentId: "commitment",
      sourcePlanId: "plan",
      sequenceRootPlanInstanceId: "root",
    },
    turnPlanExecutionLease: {
      commitmentId: "commitment",
      sourcePlanId: "plan",
      actionType: "start_run",
      currentBinding: { stateVersion: 10, actionId: "rs.r2" },
    },
  };
  const choice = {
    kind: "select_cards",
    source: "runner_run_start.order:11",
    side: "runner",
    choiceId: "runner_run_start_order_12",
    visibility: "hidden_info_barrier",
    stateVersion: 12,
    minSelections: 1,
    maxSelections: 1,
    options: optionIds.map((id) => ({ id })),
  };
  const action = {
    actionId: "rn",
    type: "resolve_choice",
    side: "runner",
    source: "game_rule",
    expiresAtStateVersion: 12,
    choiceRequirements: [
      {
        choiceId: choice.choiceId,
        minSelections: 1,
        maxSelections: 1,
        optionIds,
      },
    ],
  };
  const playerView = {
    turnSerial: 5,
    stateVersion: 12,
    timingPoint: "run.approach_ice",
    pendingChoice: choice,
    run: {
      runId: 11,
      attackedServerId: "r2",
      phase: "approach_ice",
      position: { kind: "ice", serverId: "r2", iceIndex: 0 },
    },
    servers: [{ id: "r2", ice: [{}] }],
  };
  const context = {
    input: {
      side: "runner",
      playerView,
      legalActions: [action],
      eventTail: events,
    },
    actionCandidates: [],
    turnKey: "runner:turn:5",
  };
  return {
    events,
    origin,
    portfolio,
    choice,
    action,
    playerView,
    resolve: () =>
      resolvePlanBoundRunnerRunStartOrderChoice(
        context as unknown as PlanSchedulerContext,
        portfolio as unknown as ResidentPlanPortfolio,
      ),
  };
}

describe("Runner run-start ordering continuation", () => {
  it("keeps the original root and executor after a certified Corp run-start interruption", () => {
    const f = fixture();
    const result = f.resolve();
    expect(result?.actionId).toBe(f.action.actionId);
    expect(result?.origin).toMatchObject({
      rootPlanInstanceId: f.origin.rootPlanInstanceId,
      leafPlanInstanceId: f.origin.executorInstanceId,
      stateVersion: f.choice.stateVersion,
      windowId: f.choice.choiceId,
    });
  });

  it.each([
    [
      "no public counter receipt",
      (f: ReturnType<typeof fixture>) => {
        f.events[1]!.publicPayload.resolvedEffects = [];
      },
    ],
    [
      "unrelated counter receipt",
      (f: ReturnType<typeof fixture>) => {
        f.events[1]!.publicPayload.resolvedEffects![0]!.reason = "other";
      },
    ],
    [
      "wrong server",
      (f: ReturnType<typeof fixture>) => {
        f.playerView.run.attackedServerId = "hq";
      },
    ],
    [
      "wrong run",
      (f: ReturnType<typeof fixture>) => {
        f.playerView.run.runId = 99;
      },
    ],
    [
      "foreign root",
      (f: ReturnType<typeof fixture>) => {
        f.portfolio.rootForegroundInstanceId = "other";
      },
    ],
    [
      "foreign executor",
      (f: ReturnType<typeof fixture>) => {
        f.portfolio.executorInstanceId = "other";
      },
    ],
    [
      "stale lease",
      (f: ReturnType<typeof fixture>) => {
        f.portfolio.turnPlanExecutionLease.currentBinding.stateVersion = 9;
      },
    ],
    [
      "foreign choice",
      (f: ReturnType<typeof fixture>) => {
        f.action.choiceRequirements[0]!.choiceId = "other";
      },
    ],
    [
      "event gap",
      (f: ReturnType<typeof fixture>) => {
        f.events[1]!.stateVersionBefore = 10;
      },
    ],
  ] as const)("rejects %s", (_name, alter) => {
    const f = fixture();
    alter(f);
    expect(() => f.resolve()).toThrow("window_origin_missing");
  });

  it("retains the ordinary uncontested start-run continuation", () => {
    const f = fixture();
    f.events.pop();
    f.playerView.stateVersion = 11;
    f.choice.stateVersion = 11;
    f.choice.choiceId = "runner_run_start_order_11";
    f.action.expiresAtStateVersion = 11;
    f.action.choiceRequirements[0]!.choiceId = f.choice.choiceId;
    expect(f.resolve()?.actionId).toBe(f.action.actionId);
  });
});
