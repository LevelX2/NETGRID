import { currentStoredAiInputs } from "./stored-ai-input.test-support";
import { expectCurrentPlanBinding } from "../../test-fixtures/current-plan-binding.test-support";
import {
  isRemoteServerId,
  type AiDecisionInput,
  type PublicGameEvent,
} from "@netgrid/shared";
import { describe, expect, it } from "vitest";

import emptyGripRdJackOutJson from "../../../../../data/scenarios/ai-decision-checkpoints/cp-selfplay-184-01-empty-grip-rd-jack-out-d43.json";
import confirmedDamageTaxedDrawJson from "../../../../../data/scenarios/ai-decision-checkpoints/cp-selfplay-184-02-confirmed-damage-taxed-draw-d164.json";
import criticalDamageRemoteContestJson from "../../../../../data/scenarios/ai-decision-checkpoints/cp-selfplay-184-03-critical-damage-remote-contest-d64.json";
import confirmedDamageUnrezzedRdJson from "../../../../../data/scenarios/ai-decision-checkpoints/cp-selfplay-184-04-confirmed-damage-unrezzed-rd-d63.json";
import terminalRemoteNonlethalDamageJson from "../../../../../data/scenarios/ai-decision-checkpoints/cp-selfplay-184-05-terminal-remote-nonlethal-damage-d265.json";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import { evaluateRunnerRunTargets } from "../../runner-run-target-evaluation";
import { resetResidentPlanPortfolioMemory } from "../../plans/resident-plan-portfolio-memory";
import { bindPublicBoardStealQuoteCompanion } from "../../public-board-steal-quotes.test-support";
import type { AiDecisionInputWithDeckCapabilities } from "../../runtime/ai-decision-input";
import {
  restoreAiRuntimeCheckpoint,
  type AiRuntimeCheckpointV1,
} from "./runtime-checkpoint";

type ReconstructedDecisionCapture = {
  provenance: "reconstructed_from_persisted_decision_sources";
  input: AiDecisionInputWithDeckCapabilities;
  runtime: AiRuntimeCheckpointV1;
};

function expectHandBuffer(input: AiDecisionInputWithDeckCapabilities) {
  const decision = chooseAiAction(input);
  const { action, root, executor, plan } = expectCurrentPlanBinding(
    input,
    decision,
    {
      root: "runner.defense_and_recovery",
      target: { kind: "player", id: "runner" },
    },
  );
  expect(executor.instanceId).toBe(root.instanceId);
  expect(decision.reasonCode).toBe("plan_first.runner.defense_and_recovery");
  expect(action).toMatchObject({
    type: "draw_card",
    source: "basic_action",
    costs: [{ clicks: 1 }],
    payload: { projectedNetHandDelta: 1 },
  });
  expect(plan.route).toMatchObject({
    actionType: action.type,
    capabilityId: "build_required_hand_buffer",
  });
  return plan;
}

function advancedRemote(input: AiDecisionInputWithDeckCapabilities) {
  const targets = input.playerView.servers.filter(
    (server) =>
      isRemoteServerId(server.id) &&
      server.root.some((card) => !card.known && card.advancementCounters === 1),
  );
  expect(targets).toHaveLength(1);
  return targets[0]!;
}

function expectTerminalContest(
  input: AiDecisionInputWithDeckCapabilities,
  serverId: string,
) {
  const decision = chooseAiAction(input);
  const { root, executor, plan, action } = expectCurrentPlanBinding(
    input,
    decision,
    {
      root: "runner.contest_remote",
      target: { kind: "server", id: serverId },
    },
  );
  expect(executor.instanceId).toBe(root.instanceId);
  expect(decision.reasonCode).toBe("plan_first.runner.contest_remote");
  expect(action).toMatchObject({
    type: "start_run",
    source: "basic_action",
    payload: { serverId },
    costs: [{ clicks: 1 }],
  });
  expect(plan.route).toMatchObject({
    actionType: action.type,
    capabilityId: "contest_remote",
  });
  return { decision, root, action };
}

describe("selfplay cycle 184 decision checkpoints", () => {
  it("jacks out before unknown central access with an empty grip under critical damage pressure", () => {
    const capture = currentStoredAiInputs<unknown>(
      emptyGripRdJackOutJson,
    ) as ReconstructedDecisionCapture;
    const deckSnapshotId = capture.input.ownDeckSnapshot?.deckSnapshotId;
    expect(deckSnapshotId).toBeDefined();
    resetResidentPlanPortfolioMemory();
    restoreAiRuntimeCheckpoint(capture.input, deckSnapshotId!, capture.runtime);

    const input = capture.input;
    const run = input.playerView.run!;
    expect(run).toMatchObject({
      attackedServerId: "rd",
      phase: "movement",
      position: { kind: "server", serverId: "rd" },
    });
    expect(input.playerView.own.gripOrHq).toHaveLength(0);
    expect(input.legalActions.some((a) => a.type === "continue_run")).toBe(
      true,
    );
    const decision = chooseAiAction(input);
    const { root, executor, action, plan } = expectCurrentPlanBinding(
      input,
      decision,
      {
        root: "runner.pressure_central",
        executor: "runner.convert_run_window",
        target: { kind: "server", id: run.attackedServerId },
      },
    );
    expect(action).toMatchObject({
      type: "jack_out",
      source: "game_rule",
      timingPoint: "run.jack_out_window",
    });
    expect(executor.target).toEqual({ kind: "window", id: `run:${run.runId}` });
    expect(executor.parentInstanceId).toBe(root.instanceId);
    expect(plan.selectedStep?.parentInstanceId).toBe(root.instanceId);
    expect(decision.reasonCode).toBe("plan_first.runner.convert_run_window");
    expect(plan.route).toMatchObject({
      actionType: action.type,
      capabilityId: "convert_active_run_window",
    });
    expect(decision.evidence).toEqual(
      expect.arrayContaining([
        expect.stringContaining(
          "runner_critical_empty_grip_unknown_central_access_requires_jack_out",
        ),
      ]),
    );
  });

  it("does not treat a guaranteed draw-tax tag as defensive hand buffering under confirmed damage pressure", () => {
    const capture = currentStoredAiInputs<unknown>(
      confirmedDamageTaxedDrawJson,
    ) as ReconstructedDecisionCapture;
    const deckSnapshotId = capture.input.ownDeckSnapshot?.deckSnapshotId;
    expect(deckSnapshotId).toBeDefined();
    resetResidentPlanPortfolioMemory();
    restoreAiRuntimeCheckpoint(capture.input, deckSnapshotId!, capture.runtime);

    const input = capture.input;
    expect(input.playerView.own.credits).toBe(0);
    expect(
      input.legalActions.find(
        (a) => a.type === "draw_card" && a.source === "basic_action",
      )?.payload,
    ).toMatchObject({ visibleDrawTaxSourceCount: 1, projectedNetHandDelta: 1 });
    const decision = chooseAiAction(input);
    const { action, root, executor, plan } = expectCurrentPlanBinding(
      input,
      decision,
      {
        root: "runner.economy",
        target: { kind: "capability", id: "runner-portfolio-credit-reserve" },
      },
    );
    expect(executor.instanceId).toBe(root.instanceId);
    expect(decision.reasonCode).toBe("plan_first.runner.economy");
    expect(action).toMatchObject({
      type: "gain_credit",
      source: "basic_action",
      costs: [{ clicks: 1 }],
      payload: { gainCreditsAmount: 1 },
    });
    expect(plan.route).toMatchObject({
      actionType: action.type,
      capabilityId: "gain_general_liquid_credits",
    });
    expect(
      plan.portfolio.some((p) => p.moduleId === "runner.defense_and_recovery"),
    ).toBe(false);
  });

  it("builds hand buffer before a nonterminal risky remote contest under critical damage pressure", () => {
    const capture = currentStoredAiInputs<unknown>(
      criticalDamageRemoteContestJson,
    ) as ReconstructedDecisionCapture;
    const deckSnapshotId = capture.input.ownDeckSnapshot?.deckSnapshotId;
    expect(deckSnapshotId).toBeDefined();
    resetResidentPlanPortfolioMemory();
    restoreAiRuntimeCheckpoint(capture.input, deckSnapshotId!, capture.runtime);

    const remote = advancedRemote(capture.input);
    const plan = expectHandBuffer(capture.input);
    expect(plan.portfolio).toContainEqual(
      expect.objectContaining({
        moduleId: "runner.contest_remote",
        target: { kind: "server", id: remote.id },
        viability: "blocked",
        evidenceCodes: expect.arrayContaining([
          `runner_critical_damage_remote_contest_requires_hand_buffer:${remote.id}`,
        ]),
      }),
    );
  });

  it("builds hand buffer before a nonterminal risky central run with unrezzed ice under confirmed damage pressure", () => {
    const capture = currentStoredAiInputs<unknown>(
      confirmedDamageUnrezzedRdJson,
    ) as ReconstructedDecisionCapture;
    const deckSnapshotId = capture.input.ownDeckSnapshot?.deckSnapshotId;
    expect(deckSnapshotId).toBeDefined();
    resetResidentPlanPortfolioMemory();
    restoreAiRuntimeCheckpoint(capture.input, deckSnapshotId!, capture.runtime);

    const rd = capture.input.playerView.servers.find((s) => s.id === "rd")!;
    expect(rd.ice.some((ice) => ice.rezzed === false)).toBe(true);
    const plan = expectHandBuffer(capture.input);
    expect(plan.portfolio).toContainEqual(
      expect.objectContaining({
        moduleId: "runner.pressure_central",
        target: { kind: "server", id: rd.id },
        viability: "blocked",
        evidenceCodes: expect.arrayContaining([
          `runner_confirmed_damage_central_pressure_requires_hand_buffer:${rd.id}`,
        ]),
      }),
    );
  });

  it("keeps the terminal contest owner for survivable known access damage below the normal hand floor", () => {
    const capture = currentStoredAiInputs<unknown>(
      terminalRemoteNonlethalDamageJson,
    ) as ReconstructedDecisionCapture;
    const input = capture.input;
    input.playerView.own.gripOrHq = input.playerView.own.gripOrHq.slice(0, 4);
    while (input.playerView.own.gripOrHq.length < 4) {
      input.playerView.own.gripOrHq.push({
        ...input.playerView.own.gripOrHq[0]!,
        instanceId: `access-buffer-${input.playerView.own.gripOrHq.length}`,
      });
    }
    input.playerView.own.credits = 2;
    input.playerView.own.clicks = 1;
    input.playerView.own.agendaPoints = 0;
    input.playerView.opponent.agendaPoints = 6;
    const remote = advancedRemote(input);
    remote.ice = [];
    remote.root = [
      {
        instanceId: "hidden-previously-accessed-agenda",
        known: false,
        advancementCounters: 4,
      },
    ];
    const observedAccess: PublicGameEvent = {
      eventId: input.playerView.stateVersion - 1 + 1,
      type: "access_card",
      stateVersionBefore: input.playerView.stateVersion - 2,
      stateVersionAfter: input.playerView.stateVersion - 1,
      stateHashAfter: "fnv1a:12345678",
      visibilityClass: "public" as const,
      publicPayload: {
        actor: "runner",
        actionType: "access_card",
        serverId: remote.id,
        accessedCardPositionKey: "root:0",
        cardDefinitionId: 62,
        damageResolved: true,
        damageType: "net",
        damageAmount: 2,
      },
    };
    const confirmedDamage: PublicGameEvent = {
      ...observedAccess,
      eventId: observedAccess.eventId + 1,
      type: "play_operation",
      publicPayload: {
        actor: "corp",
        damageResolved: true,
        damageType: "meat",
        damageAmount: 2,
        sourceDefinitionId: 513,
      },
    };
    input.eventTail = [...input.eventTail, observedAccess, confirmedDamage];
    input.playerView.publicEvents = [
      ...input.playerView.publicEvents,
      observedAccess,
      confirmedDamage,
    ];
    bindPublicBoardStealQuoteCompanion(input);
    resetResidentPlanPortfolioMemory();
    restoreAiRuntimeCheckpoint(
      input,
      input.ownDeckSnapshot!.deckSnapshotId,
      capture.runtime,
    );
    const target = evaluateRunnerRunTargets({ input }).find(
      (target) => target.targetServerId === remote.id,
    );
    expect(target?.pathPassability, target?.evidence.join("\n")).toBe(
      "blocked_by_visible_damage_hand_buffer",
    );
    const { action } = expectTerminalContest(input, remote.id);
    expect(action.actionId).toBe(target!.actionId);
  });

  it("contests a terminal remote when the visible damage only violates the normal hand floor", () => {
    const capture = currentStoredAiInputs<unknown>(
      terminalRemoteNonlethalDamageJson,
    ) as ReconstructedDecisionCapture;
    // The historical Nerve Labyrinth also had an unbreakable ETR. Use a
    // canonical damage-only final ICE so this test isolates the floor waiver.
    const server = advancedRemote(capture.input);
    const ice = server.ice[0]!;
    server.ice = [
      {
        ...ice,
        definitionId: 446,
        title: "Data Darts",
        rulesText:
          "[Subroutine] Do 3 net damage.\n[Subroutine] The Runner cannot break any subroutines of the next piece of ice encountered during this run.",
        subtypes: ["ap", "hellbolt", "sentry"],
        strength: 3,
        rezCost: 5,
        effectiveRunQuote: {
          iceInstanceId: ice.instanceId,
          iceDefinitionId: 446,
          // The quoted +1 strength makes pump plus break cost three while
          // only two credits are available. This isolates accepting damage,
          // rather than relying on damage already paid away by MS-todon.
          effectiveStrength: 4,
          subroutines: [
            {
              id: "0",
              type: "do_damage",
              damageType: "net",
              amount: 3,
              sourceDefinitionId: 446,
              sourceTitle: "Data Darts",
              unbrokenRunEffect: { causesDamageOrProgramTrash: true },
            },
            {
              id: "1",
              type: "set_next_encounter_no_break_subroutines",
              sourceDefinitionId: 446,
              sourceTitle: "Data Darts",
            },
          ],
        },
      },
    ];
    bindPublicBoardStealQuoteCompanion(capture.input);
    const target = evaluateRunnerRunTargets({ input: capture.input }).find(
      (target) => target.targetServerId === server.id,
    );
    expect(target?.pathPassability).toBe(
      "blocked_by_visible_damage_hand_buffer",
    );
    const deckSnapshotId = capture.input.ownDeckSnapshot?.deckSnapshotId;
    expect(deckSnapshotId).toBeDefined();
    resetResidentPlanPortfolioMemory();
    restoreAiRuntimeCheckpoint(capture.input, deckSnapshotId!, capture.runtime);

    const { decision, root, action } = expectTerminalContest(
      capture.input,
      server.id,
    );
    expect(action.actionId).toBe(target!.actionId);
    expect(decision.evidence).toEqual(
      expect.arrayContaining([
        expect.stringContaining("runner_terminal_remote_contest_mandatory"),
      ]),
    );

    const continuation = structuredClone(capture.input);
    continuation.playerView.stateVersion += 1;
    continuation.playerView.timingPoint = "run.jack_out_window";
    continuation.playerView.own.clicks -= 1;
    continuation.playerView.run = {
      runId: continuation.playerView.stateVersion,
      attackedServerId: server.id,
      phase: "movement",
      position: { kind: "ice", serverId: server.id, iceIndex: 0 },
      successful: false,
    };
    continuation.legalActions = [
      {
        actionId: "r5",
        side: "runner",
        type: "continue_run",
        label: "Run fortsetzen",
        source: "game_rule",
        timingPoint: "run.jack_out_window",
        costs: [],
        targetRequirements: [],
        visibility: "private_to_actor",
        expiresAtStateVersion: continuation.playerView.stateVersion,
        payload: { serverId: server.id },
      },
      {
        actionId: "rd",
        side: "runner",
        type: "jack_out",
        label: "Jack-out",
        source: "game_rule",
        timingPoint: "run.jack_out_window",
        costs: [],
        targetRequirements: [],
        visibility: "private_to_actor",
        expiresAtStateVersion: continuation.playerView.stateVersion,
      },
    ];

    const continuationDecision = chooseAiAction(continuation);
    const follow = expectCurrentPlanBinding(
      continuation,
      continuationDecision,
      {
        root: "runner.contest_remote",
        executor: "runner.convert_run_window",
        target: { kind: "server", id: server.id },
      },
    );
    expect(continuationDecision.reasonCode).toBe(
      "plan_first.runner.convert_run_window",
    );
    expect(follow.root.instanceId).toBe(root.instanceId);
    expect(follow.executor.target).toEqual({
      kind: "window",
      id: `run:${continuation.playerView.run.runId}`,
    });
    expect(follow.executor.parentInstanceId).toBe(root.instanceId);
    expect(follow.plan.selectedStep?.parentInstanceId).toBe(root.instanceId);
    expect(follow.action).toMatchObject({
      type: "continue_run",
      source: "game_rule",
      timingPoint: "run.jack_out_window",
      payload: { serverId: server.id },
    });
    expect(follow.plan.route?.actionType).toBe(follow.action.type);
    expect(
      continuationDecision.decisionDebug?.planFirstDecision?.selectedPlan
        ?.evidenceCodes,
    ).not.toEqual(
      expect.arrayContaining([
        expect.stringContaining(
          "runner_visible_ice_damage_below_required_hand_floor_requires_jack_out",
        ),
      ]),
    );

    const repeatAfterFailedPath = structuredClone(capture.input);
    repeatAfterFailedPath.playerView.stateVersion += 3;
    repeatAfterFailedPath.playerView.own.clicks -= 1;
    repeatAfterFailedPath.legalActions = repeatAfterFailedPath.legalActions.map(
      (action) => ({
        ...action,
        expiresAtStateVersion: repeatAfterFailedPath.playerView.stateVersion,
      }),
    );
    const turnSerial = capture.input.playerView.turnSerial;
    expect(turnSerial).toBeDefined();
    const failedRunEvents: NonNullable<AiDecisionInput["eventTail"]> = [
      {
        eventId: capture.input.playerView.stateVersion + 1 + 1,
        type: "start_run",
        stateVersionBefore: capture.input.playerView.stateVersion,
        stateVersionAfter: capture.input.playerView.stateVersion + 1,
        turnSerial: turnSerial!,
        visibilityClass: "private_to_side",
        publicPayload: {
          actor: "runner",
          actionType: "start_run",
          serverId: server.id,
        },
      },
      {
        eventId: capture.input.playerView.stateVersion + 2 + 1,
        type: "continue_run",
        stateVersionBefore: capture.input.playerView.stateVersion + 1,
        stateVersionAfter: capture.input.playerView.stateVersion + 2,
        turnSerial: turnSerial!,
        visibilityClass: "private_to_side",
        publicPayload: {
          actor: "runner",
          actionType: "continue_run",
        },
      },
    ];
    repeatAfterFailedPath.eventTail = [
      ...(repeatAfterFailedPath.eventTail ?? []),
      ...failedRunEvents,
    ];
    resetResidentPlanPortfolioMemory();
    restoreAiRuntimeCheckpoint(
      repeatAfterFailedPath,
      deckSnapshotId!,
      capture.runtime,
    );

    const repeatDecision = chooseAiAction(
      repeatAfterFailedPath as AiDecisionInput,
    );

    const retry = repeatAfterFailedPath.legalActions.find(
      (a) =>
        a.type === "start_run" &&
        a.payload?.serverId === server.id &&
        a.source === "basic_action",
    )!;
    expect(retry.expiresAtStateVersion).toBe(
      repeatAfterFailedPath.playerView.stateVersion,
    );
    expect(
      repeatAfterFailedPath.legalActions.some(
        (a) => a.actionId === repeatDecision.actionId,
      ),
    ).toBe(true);
    expect(repeatDecision.actionId).not.toBe(retry.actionId);
    expect(
      repeatDecision.decisionDebug?.planFirstDecision?.dispositions,
    ).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          actionId: retry.actionId,
          disposition: "explicitly_nonproductive",
          ownerModuleId: "runner.contest_remote",
          evidenceCode: `runner_terminal_remote_contest_repeat_blocked_after_failed_path:${server.id}`,
        }),
      ]),
    );
  });
});
