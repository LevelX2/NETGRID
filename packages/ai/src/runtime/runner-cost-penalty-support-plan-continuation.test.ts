import { runnerCoverageOwnedActionIds } from "../runner/rig-coverage/coverage-actions";
import { expectedPlanId } from "../test-fixtures/expected-plan-id.test-support";
import {
  instantiatePlanProposal,
  planInstanceIdForProposal,
} from "../plans/plan-instance";
import type { AiDecisionInput, LegalAction } from "@netgrid/shared";
import { describe, expect, it } from "vitest";

import type { PlanSchedulerResult } from "../plans/plan-scheduler";
import type { ResidentPlanPortfolio } from "../plans/resident-plan-portfolio";
import { reconcileSelectedEngineWindowActionDispositions } from "./plan-first-live-runtime";
import {
  reconcileSelectedRunnerCostPenaltySupportOrigin,
  resolvePlanBoundRunnerCostPenaltyContinuation,
} from "../runner/run-window/run-window-cost-continuation";

import {
  currentBoundRunnerCoveragePaymentDraw,
  currentBoundRunnerDefensePaymentHandBuffer,
  currentBoundRunnerCoveragePaymentSearch,
  currentBoundRunnerCoveragePaymentInstall,
  currentBoundRunnerCoveragePaymentPreparation,
  currentBoundRunnerCentralPaymentInstall,
  reconcileBoundCentralPaymentPressure,
  currentBoundRunnerEconomyPaymentContinuation,
} from "../runner/run-window/run-window-cost-offers";

const coverageRootId = planInstanceIdForProposal({
  moduleId: "runner.rig_and_coverage",
  dedupeKey: "rig-root",
});
const hqRootId = planInstanceIdForProposal({
  moduleId: "runner.pressure_central",
  dedupeKey: "central:hq",
});
const runExecutorId = planInstanceIdForProposal({
  moduleId: "runner.convert_run_window",
  dedupeKey: "run:211",
});
const remoteRootId = planInstanceIdForProposal({
  moduleId: "runner.contest_remote",
  dedupeKey: "remote:r1",
});

describe("Runner cost/penalty support plan continuation", () => {
  // Synthetic binding counterprobes. The real Bodyweight payment window is
  // separately verified against its captured native P2-07 journal.
  it.each([
    "current",
    "wrong_step",
    "wrong_phase",
    "wrong_action",
    "wrong_source",
    "source_missing",
    "wrong_window",
    "missing_event",
    "no_net_draw",
    "hand_changed",
    "buffer_already_met",
  ] as const)(
    "reoffers only the selected Defense hand buffer: %s",
    (variant) => {
      const action = continuedPaymentAction(91, "runner.play.original");
      action.abilityRef = {
        sourceCardInstanceId: action.source,
        sourceAbilityId: 1,
      };
      action.payload = {
        ...action.payload,
        runnerDrawProjectionSchemaVersion: "runner-draw-projection-v1",
        projectedGrossDrawCount: 2,
        projectedPostDrawDispositionCount: variant === "no_net_draw" ? 2 : 0,
        projectedNetHandDelta: variant === "no_net_draw" ? 0 : 2,
        visibleDrawTaxSourceCount: 0,
      };
      const current = input(91, [action, supportAction(91, action.actionId)]);
      current.playerView.own.gripOrHq = [
        { known: true, type: "event", instanceId: action.source },
      ] as AiDecisionInput["playerView"]["own"]["gripOrHq"];
      current.eventTail = [
        {
          eventId: 91,
          type: "play_event",
          stateVersionBefore: 90,
          stateVersionAfter: 91,
          publicPayload: {
            actor: "runner",
            runnerCostPenaltySupportWindowOpened: true,
            runnerCostPenaltySupportWindowId: 91,
            runnerCostPenaltySupportOriginalActionId: action.actionId,
          },
        },
      ] as NonNullable<AiDecisionInput["eventTail"]>;
      const previous = portfolio(90, "defense-root");
      const owner = previous.instances[0]!;
      owner.moduleId = "runner.defense_and_recovery";
      owner.moduleState = {
        kind: "defense",
        phase:
          variant === "wrong_phase"
            ? "build_reaction_reserve"
            : "build_hand_buffer",
        signals: {
          handSize: variant === "hand_changed" ? 2 : 1,
          minimumHandBuffer: variant === "buffer_already_met" ? 1 : 3,
          handBufferActionIds:
            variant === "wrong_action"
              ? ["another-action"]
              : [action.actionId, "r8"],
          handBufferPriorityClass: "P3",
        },
      };
      previous.pendingRunnerCostPenaltySupportOrigin = {
        rootPlanInstanceId: owner.instanceId,
        executorInstanceId: owner.instanceId,
        sourceStepId: `${owner.instanceId}:${variant === "wrong_step" ? "build_reaction_reserve" : "build_hand_buffer"}`,
        originalActionId: action.actionId,
        selectedAtStateVersion: 90,
      };
      if (variant === "wrong_source")
        action.abilityRef.sourceCardInstanceId = "other";
      if (variant === "source_missing")
        current.playerView.own.gripOrHq[0]!.known = false;
      if (variant === "wrong_window")
        action.payload.runnerCostPenaltySupportWindowId = 92;
      if (variant === "missing_event") current.eventTail = [];
      const result = currentBoundRunnerDefensePaymentHandBuffer(
        current,
        previous,
      );
      expect(result).toEqual(
        variant === "current"
          ? {
              minimumHandBuffer: 3,
              handBufferActionIds: [action.actionId],
              handBufferPriorityClass: "P3",
            }
          : undefined,
      );
    },
  );
  it.each(["current", "wrong_action", "wrong_step", "missing_event"] as const)(
    "pins a multi-role installation to its original coverage gap: %s",
    (variant) => {
      const action: LegalAction = {
        ...continuedPaymentAction(91, "runner.install"),
        type: "install_card",
      };
      const current = input(91, [action, supportAction(91, action.actionId)]);
      current.eventTail =
        variant === "missing_event"
          ? []
          : ([
              {
                eventId: 91,
                type: "install_card",
                stateVersionBefore: 90,
                stateVersionAfter: 91,
                publicPayload: {
                  actor: "runner",
                  runnerCostPenaltySupportWindowOpened: true,
                  runnerCostPenaltySupportWindowId: 91,
                  runnerCostPenaltySupportOriginalActionId: action.actionId,
                },
              },
            ] as NonNullable<AiDecisionInput["eventTail"]>);
      const prior = portfolio(90, "rig-sentry");
      prior.instances[0]!.moduleState = {
        kind: "coverage",
        phase: "install_answer",
        gap: { gapId: "rig-sentry", requiredRole: "breaker_sentry" },
      };
      prior.pendingRunnerCostPenaltySupportOrigin = {
        rootPlanInstanceId: prior.rootForegroundInstanceId!,
        executorInstanceId: prior.executorInstanceId!,
        sourceStepId: `${prior.executorInstanceId}:install:${variant === "wrong_step" ? "breaker_code_gate" : "breaker_sentry"}`,
        originalActionId:
          variant === "wrong_action" ? "other" : action.actionId,
        selectedAtStateVersion: 90,
      };
      expect(currentBoundRunnerCoveragePaymentInstall(current, prior)).toEqual(
        variant === "current"
          ? { actionId: action.actionId, gapId: "rig-sentry" }
          : undefined,
      );
    },
  );
  it.each(["current", "different_fort_step", "action_not_owned"] as const)(
    "pins a payable pressure installation to its exact original pressure line: %s",
    (variant) => {
      const action: LegalAction = {
        ...continuedPaymentAction(91, "runner.install"),
        type: "install_card",
      };
      const current = input(91, [action, supportAction(91, action.actionId)]);
      current.eventTail = [
        {
          eventId: 91,
          type: "install_card",
          stateVersionBefore: 90,
          stateVersionAfter: 91,
          publicPayload: {
            actor: "runner",
            runnerCostPenaltySupportWindowOpened: true,
            runnerCostPenaltySupportWindowId: 91,
            runnerCostPenaltySupportOriginalActionId: action.actionId,
          },
        },
      ] as NonNullable<AiDecisionInput["eventTail"]>;
      const prior = portfolio(90, "rig-pressure");
      prior.instances[0]!.moduleId = "runner.pressure_central";
      prior.instances[0]!.moduleState = {
        kind: "central_pressure",
        signal: {
          pressureId: "payoff:rd",
          serverId: "rd",
          routePreparation: "develop_payoff",
          reachable: true,
          marginalValue: 80,
          preparationActionIds:
            variant === "action_not_owned" ? ["other"] : [action.actionId],
        },
      };
      prior.pendingRunnerCostPenaltySupportOrigin = {
        rootPlanInstanceId: prior.rootForegroundInstanceId!,
        executorInstanceId: prior.executorInstanceId!,
        sourceStepId: `${prior.executorInstanceId}:pressure:${variant === "different_fort_step" ? "hq" : "rd"}`,
        originalActionId: action.actionId,
        selectedAtStateVersion: 90,
      };
      expect(currentBoundRunnerCentralPaymentInstall(current, prior)).toEqual(
        variant === "current"
          ? { actionId: action.actionId, pressureId: "payoff:rd" }
          : undefined,
      );
      expect(reconcileBoundCentralPaymentPressure([], current, prior)).toEqual(
        variant === "current"
          ? [
              expect.objectContaining({
                pressureId: "payoff:rd",
                preparationActionIds: [action.actionId],
              }),
            ]
          : [],
      );
    },
  );

  it.each([
    "current",
    "missing_event",
    "wrong_step",
    "target_missing",
    "different_window",
  ] as const)(
    "rebinds only the exact existing Coverage liquidity preparation: %s",
    (variant) => {
      const action = continuedPaymentAction(91, "runner.play.original");
      action.payload = { ...action.payload, effectKind: "gain_credits" };
      const current = input(91, [action, supportAction(91, action.actionId)]);
      current.playerView.own.gripOrHq = [
        { instanceId: action.source, known: true, type: "event" },
        ...(variant === "target_missing"
          ? []
          : [
              {
                instanceId: "actual-breaker",
                known: true,
                type: "program",
                definitionId: 223,
              },
            ]),
      ] as AiDecisionInput["playerView"]["own"]["gripOrHq"];
      current.eventTail =
        variant === "missing_event"
          ? []
          : ([
              {
                eventId: 91,
                type: "play_event",
                stateVersionBefore: 90,
                stateVersionAfter: 91,
                publicPayload: {
                  actor: "runner",
                  runnerCostPenaltySupportWindowOpened: true,
                  runnerCostPenaltySupportWindowId:
                    variant === "different_window" ? 92 : 91,
                  runnerCostPenaltySupportOriginalActionId: action.actionId,
                },
              },
            ] as NonNullable<AiDecisionInput["eventTail"]>);
      const prior = portfolio(90, "rig-fracter");
      prior.instances[0]!.moduleState = {
        kind: "coverage",
        phase: "prepare_coverage",
        gap: {
          gapId: "rig-fracter",
          requiredRole: "breaker_wall",
          handAnswerDefinitionId: 223,
          answerInHand: true,
          deckHasAnswer: true,
          evidenceCode: "bound_income",
          priorityClass: "P4",
          fundingActionIds: ["other-income"],
          directSearchActionIds: [],
          searchEngineSetupActionIds: [],
          drawForAnswerActionIds: [],
          installActionIds: ["previous-install"],
          rejectedSearchActionIds: ["rejected-in-main-window"],
          programInstallMemoryRejectedActionIds: ["old-memory-choice"],
          preparationActionIds: [action.actionId],
          preInstallIncome: {
            actionId: action.actionId,
            sourceCardInstanceId: action.source,
            targetCardInstanceId: "actual-breaker",
            targetDefinitionId: 223,
            netLiquidCreditGain: 4,
            stateVersion: 90,
          },
        },
      };
      prior.pendingRunnerCostPenaltySupportOrigin = {
        rootPlanInstanceId: prior.rootForegroundInstanceId!,
        executorInstanceId: prior.executorInstanceId!,
        sourceStepId: `${prior.executorInstanceId}:prepare:${variant === "wrong_step" ? "breaker_sentry" : "breaker_wall"}`,
        originalActionId: action.actionId,
        selectedAtStateVersion: 90,
      };
      const claimed = currentBoundRunnerCoveragePaymentPreparation(
        current,
        prior,
      );
      if (variant !== "current") {
        expect(claimed).toBeUndefined();
        return;
      }
      // The scheduler may classify only the payment window's current
      // offers. The ordinary main-phase rejections are not candidates.
      expect(claimed).not.toHaveProperty("rejectedSearchActionIds");
      expect(claimed).not.toHaveProperty("programInstallMemoryRejectedActionIds");
      expect(claimed).not.toHaveProperty("installActionIds");
      expect(claimed).toMatchObject({
        fundingActionIds: [],
        handAnswerDefinitionId: 223,
        answerInHand: true,
        gapId: "rig-fracter",
        preparationActionIds: [action.actionId],
        preInstallIncome: {
          stateVersion: 91,
          netLiquidCreditGain: 4,
          targetCardInstanceId: "actual-breaker",
        },
      });
    },
  );

  it.each(["exact", "development", "foreign_step", "foreign_parent"] as const)(
    "retains only the run-funding Economy child that opened its payment window: %s",
    (variant) => {
      const current = continuedPaymentAction(91, "runner.play.original");
      const support = supportAction(91, current.actionId);
      const prior = portfolio(90, "economy-run-support");
      const previousChild = prior.instances[0]!;
      const needId =
        variant === "development"
          ? "development-support:c261"
          : "run-support:remote:r1";
      const parent = {
        ...previousChild,
        instanceId: remoteRootId,
        moduleId:
          variant === "development"
            ? ("runner.develop_board_and_hand" as const)
            : ("runner.contest_remote" as const),
        executionState: "idle" as const,
      };
      previousChild.parentInstanceId = remoteRootId;
      previousChild.parentNeedId = needId;
      previousChild.moduleState = {
        kind: "economy",
        need: {
          kind: "parent_plan_support",
          needId,
          parentPlanInstanceId:
            variant === "foreign_parent" ? hqRootId : remoteRootId,
          driver:
            variant === "development"
              ? { kind: "development", targetId: "c261" }
              : { kind: "contest", targetId: "r1" },
          routeActionIds: [current.actionId],
          revalidation: { stateVersion: 90, status: "material_parent_open" },
        },
      };
      prior.instances.push(parent);
      prior.rootForegroundInstanceId = remoteRootId;
      prior.pendingRunnerCostPenaltySupportOrigin = {
        rootPlanInstanceId: remoteRootId,
        executorInstanceId: previousChild.instanceId,
        sourceStepId: `${previousChild.instanceId}:fund:${variant === "foreign_step" ? "another-need" : needId}`,
        originalActionId: current.actionId,
        selectedAtStateVersion: 90,
      };
      const paid = planResult(91, support.actionId, "economy-optional-source");
      paid.portfolio.instances.push(structuredClone(parent));
      reconcileSelectedRunnerCostPenaltySupportOrigin(
        input(91, [current, support]),
        paid,
        prior,
      );
      const next = {
        input: input(92, [continuedPaymentAction(92, current.actionId)]),
        actionCandidates: [],
        turnKey: "runner:0",
        domain: {},
      };
      if (variant === "foreign_parent" || variant === "foreign_step") {
        expect(() =>
          resolvePlanBoundRunnerCostPenaltyContinuation(next, paid.portfolio),
        ).toThrow("window_origin_missing");
        return;
      }
      expect(paid.portfolio.instances).toContainEqual(
        expect.objectContaining({
          instanceId: previousChild.instanceId,
          parentInstanceId: remoteRootId,
          parentNeedId: needId,
          executionState: "preempted",
        }),
      );
      expect(
        resolvePlanBoundRunnerCostPenaltyContinuation(next, paid.portfolio),
      ).toMatchObject({
        actionId: current.actionId,
        origin: {
          rootPlanInstanceId: remoteRootId,
          leafPlanInstanceId: previousChild.instanceId,
        },
      });
    },
  );

  it.each([
    "current",
    "wrong_step",
    "wrong_window",
    "wrong_role",
    "source_missing",
    "stale_offer",
    "not_draw",
    "not_bound",
    "missing_open_event",
  ] as const)(
    "reoffers only the exact payable Coverage draw before fresh Development discovery: %s",
    (variant) => {
      const action = continuedPaymentAction(91, "runner.play.original");
      action.payload = {
        ...action.payload,
        effectKind: "gain_credits",
        runnerCostPenaltySupportWindowId: variant === "wrong_window" ? 92 : 91,
        runnerDrawProjectionSchemaVersion: "runner-draw-projection-v1",
        projectedGrossDrawCount: variant === "not_draw" ? 0 : 2,
        projectedPostDrawDispositionCount: 0,
        projectedNetHandDelta: variant === "not_draw" ? 0 : 2,
        visibleDrawTaxSourceCount: 0,
      };
      if (variant === "stale_offer") action.expiresAtStateVersion = 90;
      const current = input(91, [action, supportAction(91, action.actionId)]);
      const offeredActionIds = current.legalActions
        .map((offer) => offer.actionId)
        .sort();
      current.playerView.own.gripOrHq =
        variant === "source_missing"
          ? []
          : ([
              { instanceId: action.source, known: true, type: "event" },
            ] as AiDecisionInput["playerView"]["own"]["gripOrHq"]);
      current.eventTail =
        variant === "missing_open_event"
          ? []
          : ([
              {
                eventId: 91,
                type: "play_event",
                stateVersionBefore: 90,
                stateVersionAfter: 91,
                publicPayload: {
                  actor: "runner",
                  runnerCostPenaltySupportWindowOpened: true,
                  runnerCostPenaltySupportWindowId: 91,
                  runnerCostPenaltySupportOriginalActionId: action.actionId,
                },
              },
            ] as NonNullable<AiDecisionInput["eventTail"]>);
      const prior = portfolio(90, "rig-gate");
      const executor = prior.executorInstanceId!;
      prior.instances[0]!.moduleState = {
        kind: "coverage",
        phase: "draw_for_answer",
        gap: {
          gapId: "rig-gate",
          requiredRole:
            variant === "wrong_role" ? "breaker_wall" : "breaker_code_gate",
          priorityClass: "P4",
          evidenceCode: "witnessed_known_path_to_central",
          deckHasAnswer: true,
          answerInHand: false,
          targetServerId: "rd",
          targetRunActionId: "stale-run",
          rejectedSearchActionIds: ["stale-search"],
          drawForAnswerActionIds:
            variant === "not_bound"
              ? ["other-draw"]
              : ["other-draw", action.actionId],
        },
      };
      prior.pendingRunnerCostPenaltySupportOrigin = {
        rootPlanInstanceId: executor,
        executorInstanceId: executor,
        sourceStepId: `${executor}:${variant === "wrong_step" ? "prepare" : "find"}:breaker_code_gate`,
        originalActionId: action.actionId,
        selectedAtStateVersion: 90,
      };
      const untouched = structuredClone(prior);
      const continued = currentBoundRunnerCoveragePaymentDraw(current, prior);
      expect(prior).toEqual(untouched);
      if (variant !== "current") {
        expect(continued).toBeUndefined();
        return;
      }
      expect(continued).toMatchObject({
        requiredRole: "breaker_code_gate",
        targetServerId: "rd",
        drawForAnswerActionIds: [action.actionId],
      });
      expect(continued?.rejectedSearchActionIds).toBeUndefined();
      expect(continued?.targetRunActionId).toBeUndefined();
      expect(runnerCoverageOwnedActionIds(current, [], [continued!])).toEqual(
        new Set([action.actionId]),
      );
      expect(
        current.legalActions.map((offer) => offer.actionId).sort(),
      ).toEqual(offeredActionIds);
    },
  );

  it("keeps a witnessed payable Economy event out of fresh Development candidates", () => {
    const action = continuedPaymentAction(91, "runner.play.original");
    const support = supportAction(91, action.actionId);
    const current = input(91, [action, support]);
    current.eventTail = [
      {
        eventId: 91,
        type: "play_event",
        stateVersionBefore: 90,
        stateVersionAfter: 91,
        publicPayload: {
          actor: "runner",
          runnerCostPenaltySupportWindowOpened: true,
          runnerCostPenaltySupportWindowId: 91,
          runnerCostPenaltySupportOriginalActionId: action.actionId,
        },
      },
    ] as NonNullable<AiDecisionInput["eventTail"]>;
    const prior = portfolio(90, "economy-root");
    prior.pendingRunnerCostPenaltySupportOrigin = {
      rootPlanInstanceId: prior.rootForegroundInstanceId!,
      executorInstanceId: prior.executorInstanceId!,
      sourceStepId: "economy:fund",
      originalActionId: action.actionId,
      selectedAtStateVersion: 90,
    };
    expect(currentBoundRunnerEconomyPaymentContinuation(current, prior)).toBe(
      action,
    );
    expect(
      currentBoundRunnerEconomyPaymentContinuation(
        { ...current, eventTail: [] },
        prior,
      ),
    ).toBeUndefined();
    expect(
      currentBoundRunnerEconomyPaymentContinuation(current, {
        ...prior,
        pendingRunnerCostPenaltySupportOrigin: {
          ...prior.pendingRunnerCostPenaltySupportOrigin,
          originalActionId: "unrelated.event",
        },
      }),
    ).toBeUndefined();
    const wrongOwner = {
      ...prior,
      instances: [
        { ...prior.instances[0]!, moduleId: "runner.develop_board_and_hand" },
      ],
    } satisfies ResidentPlanPortfolio;
    expect(
      currentBoundRunnerEconomyPaymentContinuation(current, wrongOwner),
    ).toBeUndefined();
  });

  it.each([
    "support",
    "continue",
    "gap",
    "wrong_server",
    "wrong_run",
    "wrong_window",
    "wrong_timing",
    "wrong_original",
    "intervening_runner",
    "missing_entry_target",
  ] as const)(
    "binds encounter payment across only the exact Corp rez sequence: %s",
    (variant) => {
      const previous = runPortfolio(90);
      previous.pendingRunnerCostPenaltySupportOrigin = {
        rootPlanInstanceId: previous.rootForegroundInstanceId!,
        executorInstanceId: previous.executorInstanceId!,
        sourceStepId: "211:convert",
        originalActionId: "r5",
        selectedAtStateVersion: 90,
      };
      const action =
        variant === "continue"
          ? continuedPaymentAction(93, "r5")
          : supportAction(93, "r5");
      const windowId = Number(
        action.payload![
          variant === "continue"
            ? "runnerCostPenaltySupportWindowId"
            : "costPenaltySupportWindowId"
        ],
      );
      const next = traceBidInput(93, [action]);
      delete next.playerView.pendingChoice;
      delete next.playerView.trace;
      next.playerView.timingPoint = "run.approach_ice";
      action.timingPoint =
        variant === "wrong_timing" ? "run.encounter_ice" : "run.approach_ice";
      next.eventTail = [
        {
          eventId: 92,
          type: "continue_run",
          stateVersionBefore: 90,
          stateVersionAfter: 91,
          publicPayload: {
            actor: "runner",
            actionType: "continue_run",
            serverId: "hq",
          },
        },
        {
          eventId: 93,
          type: "decline_rez",
          stateVersionBefore: 91,
          stateVersionAfter: 92,
          publicPayload: {
            actor: "corp",
            actionType: "decline_rez",
            runRootRezPass: true,
          },
        },
        {
          eventId: 94,
          type: "decline_rez",
          stateVersionBefore: 92,
          stateVersionAfter: 93,
          publicPayload: {
            actor: "corp",
            actionType: "decline_rez",
            runnerCostPenaltySupportWindowOpened: true,
            runnerCostPenaltySupportWindowId: windowId,
            runnerCostPenaltySupportOriginalActionId: "r5",
            targetIceDefinitionId: 449,
          },
        },
      ] as never;
      if (variant === "gap") next.eventTail.splice(1, 1);
      if (variant === "wrong_server")
        next.eventTail[0]!.publicPayload.serverId = "rd";
      if (variant === "wrong_run") next.playerView.run!.runId = 212;
      if (variant === "wrong_window")
        next.eventTail[2]!.publicPayload.runnerCostPenaltySupportWindowId =
          windowId + 1;
      if (variant === "wrong_original")
        next.eventTail[2]!.publicPayload.runnerCostPenaltySupportOriginalActionId =
          "different";
      if (variant === "intervening_runner")
        next.eventTail[1]!.publicPayload.actor = "runner";
      if (variant === "missing_entry_target")
        delete next.eventTail[2]!.publicPayload.targetIceDefinitionId;
      const resolve = () =>
        resolvePlanBoundRunnerCostPenaltyContinuation(
          { input: next, actionCandidates: [], turnKey: "runner:turn:14" },
          previous,
        );
      if (variant !== "support" && variant !== "continue") {
        expect(resolve).toThrow();
        return;
      }
      const result = resolve()!;
      expect(result.actionId).toBe(action.actionId);
      expect(result.origin.rootPlanInstanceId).toBe(
        previous.rootForegroundInstanceId,
      );
      expect(result.origin.leafPlanInstanceId).toBe(
        previous.executorInstanceId,
      );
    },
  );
  it("preserves the run owner when a zero-cost movement starts an encounter-tax payment", () => {
    const action = {
      ...paymentAction(90),
      actionId: "r5",
      type: "continue_run",
      source: "game_rule",
      costs: [],
      payload: {},
      timingPoint: "run.jack_out_window",
    } as LegalAction;
    const before = traceBidInput(90, [action]);
    delete before.playerView.pendingChoice;
    delete before.playerView.trace;
    before.playerView.timingPoint = "run.jack_out_window";
    before.playerView.run!.phase = "movement";
    const selected = planResult(90, action.actionId, "rig-root");
    selected.portfolio = runPortfolio(90);
    selected.route = {
      ...selected.route,
      planInstanceId: selected.portfolio.executorInstanceId!,
      head: { ...selected.route.head, actionType: "continue_run" },
      step: { ...selected.route.step, stepId: "211:convert" },
    };
    reconcileSelectedRunnerCostPenaltySupportOrigin(
      before,
      selected,
      runPortfolio(89),
    );
    expect(selected.portfolio.pendingRunnerCostPenaltySupportOrigin).toEqual({
      rootPlanInstanceId: selected.portfolio.rootForegroundInstanceId,
      executorInstanceId: selected.portfolio.executorInstanceId,
      sourceStepId: "211:convert",
      originalActionId: action.actionId,
      selectedAtStateVersion: 90,
    });
    const support = supportAction(91, action.actionId);
    const next = traceBidInput(91, [support]);
    delete next.playerView.pendingChoice;
    delete next.playerView.trace;
    next.playerView.timingPoint = "run.movement_rez_window";
    support.timingPoint = "run.movement_rez_window";
    const resolution = resolvePlanBoundRunnerCostPenaltyContinuation(
      { input: next, actionCandidates: [], turnKey: "runner:turn:14" },
      selected.portfolio,
    );
    expect(resolution?.actionId).toBe(support.actionId);
    expect(resolution?.origin.rootPlanInstanceId).toBe(
      selected.portfolio.rootForegroundInstanceId,
    );
    expect(resolution?.origin.leafPlanInstanceId).toBe(
      selected.portfolio.executorInstanceId,
    );
    next.playerView.stateVersion = 93;
    expect(() =>
      resolvePlanBoundRunnerCostPenaltyContinuation(
        { input: next, actionCandidates: [], turnKey: "runner:turn:14" },
        selected.portfolio,
      ),
    ).toThrow();
  });
  it.each(["current", "wrong_step", "source_missing", "not_draw"] as const)(
    "retains only the suspended Defense hand buffer behind Economy: %s",
    (variant) => {
      const currentVersion = 91;
      const continuation = continuedPaymentAction(
        currentVersion,
        "runner.play.original",
      );
      continuation.payload = {
        ...continuation.payload,
        runnerDrawProjectionSchemaVersion: "runner-draw-projection-v1",
        projectedGrossDrawCount: variant === "not_draw" ? 0 : 2,
        projectedPostDrawDispositionCount: 0,
        projectedNetHandDelta: variant === "not_draw" ? 0 : 2,
        visibleDrawTaxSourceCount: 0,
      };
      const support = supportAction(currentVersion, continuation.actionId);
      const current = input(currentVersion, [support, continuation]);
      current.playerView.own.gripOrHq =
        variant === "source_missing"
          ? []
          : ([
              { known: true, type: "event", instanceId: continuation.source },
            ] as AiDecisionInput["playerView"]["own"]["gripOrHq"]);
      const previous = portfolio(90, "defense-root");
      const ownerId = previous.executorInstanceId!;
      previous.instances[0]!.moduleId = "runner.defense_and_recovery";
      previous.instances[0]!.moduleState = {
        kind: "defense",
        phase: "build_hand_buffer",
        signals: { handBufferActionIds: [continuation.actionId] },
      };
      previous.pendingRunnerCostPenaltySupportOrigin = {
        rootPlanInstanceId: ownerId,
        executorInstanceId: ownerId,
        sourceStepId:
          ownerId +
          ":" +
          (variant === "wrong_step"
            ? "build_reaction_reserve"
            : "build_hand_buffer"),
        originalActionId: continuation.actionId,
        selectedAtStateVersion: 90,
      };
      const result = planResult(
        currentVersion,
        support.actionId,
        "economy-root",
      );
      const supportOwner = result.portfolio.executorInstanceId;
      reconcileSelectedRunnerCostPenaltySupportOrigin(
        current,
        result,
        previous,
      );
      expect(result.portfolio.executorInstanceId).toBe(supportOwner);
      const restored = result.portfolio.instances.find(
        (p) => p.instanceId === ownerId,
      );
      if (variant !== "current") {
        expect(restored).toBeUndefined();
        return;
      }
      expect(restored).toMatchObject({
        moduleId: "runner.defense_and_recovery",
        executionState: "preempted",
        portfolioRole: "background",
      });
      expect(previous.instances[0]?.executionState).toBe("executor");
      expect(
        resolvePlanBoundRunnerCostPenaltyContinuation(
          {
            input: input(92, [
              continuedPaymentAction(92, continuation.actionId),
            ]),
            actionCandidates: [],
            turnKey: "runner:turn:14",
          },
          result.portfolio,
        ),
      ).toMatchObject({
        actionId: continuation.actionId,
        origin: { rootPlanInstanceId: ownerId, leafPlanInstanceId: ownerId },
      });
    },
  );

  it.each([
    "current",
    "wrong_step",
    "wrong_target",
    "wrong_source",
    "stale_selection",
    "missing_open_event",
  ] as const)(
    "reoffers only the exact previously selected Coverage search: %s",
    (variant) => {
      const action = continuedPaymentAction(91, "runner.play.original");
      action.abilityRef = {
        sourceCardInstanceId: action.source,
        sourceAbilityId: 410,
      };
      const current = input(91, [action, supportAction(91, action.actionId)]);
      const offeredActionIds = current.legalActions
        .map((offer) => offer.actionId)
        .sort();
      current.playerView.own.gripOrHq = [
        {
          known: true,
          type: "event",
          instanceId: action.source,
          definitionId: 326,
        },
      ] as AiDecisionInput["playerView"]["own"]["gripOrHq"];
      current.eventTail =
        variant === "missing_open_event"
          ? []
          : ([
              {
                eventId: 91,
                type: "play_event",
                stateVersionBefore: 90,
                stateVersionAfter: 91,
                publicPayload: {
                  actor: "runner",
                  runnerCostPenaltySupportWindowOpened: true,
                  runnerCostPenaltySupportWindowId: 91,
                  runnerCostPenaltySupportOriginalActionId: action.actionId,
                },
              },
            ] as NonNullable<AiDecisionInput["eventTail"]>);
      const prior = portfolio(90, "rig-gate");
      const executor = prior.executorInstanceId!;
      const binding = {
        actionId: action.actionId,
        sourceCardInstanceId:
          variant === "wrong_source" ? "other-instance" : action.source,
        sourceDefinitionId: 326,
        targetDefinitionId: 35,
        ...(variant === "wrong_target"
          ? { targetCardInstanceId: "unbound-heap-target" }
          : {}),
      };
      prior.instances[0]!.moduleState = {
        kind: "coverage",
        phase: "search_answer",
        selectedSearchActionId: action.actionId,
        selectedSearchStateVersion: variant === "stale_selection" ? 89 : 90,
        gap: {
          gapId: "rig-gate",
          requiredRole: "breaker_sentry",
          priorityClass: "P4",
          evidenceCode: "witnessed_known_path_to_central",
          deckHasAnswer: true,
          answerInHand: false,
          targetServerId: "rd",
          targetRunActionId: "stale-run",
          directSearchActionIds: [action.actionId, "old-other-search"],
          directSearchChoiceBindings: [
            binding,
            { ...binding, actionId: "old-other-search" },
          ],
        },
      };
      prior.pendingRunnerCostPenaltySupportOrigin = {
        rootPlanInstanceId: executor,
        executorInstanceId: executor,
        sourceStepId:
          executor +
          ":" +
          (variant === "wrong_step" ? "prepare" : "find") +
          ":breaker_sentry",
        originalActionId: action.actionId,
        selectedAtStateVersion: 90,
      };
      const reoffered = currentBoundRunnerCoveragePaymentSearch(current, prior);
      if (variant !== "current") {
        expect(reoffered).toBeUndefined();
        return;
      }
      expect(reoffered?.directSearchActionIds).toEqual([action.actionId]);
      expect(reoffered?.directSearchChoiceBindings).toEqual([binding]);
      expect(reoffered?.targetRunActionId).toBeUndefined();
      expect(runnerCoverageOwnedActionIds(current, [], [reoffered!])).toEqual(
        new Set([action.actionId]),
      );
      expect(
        current.legalActions.map((offer) => offer.actionId).sort(),
      ).toEqual(offeredActionIds);
    },
  );

  it("preserves the original plan origin across a payment-support action", () => {
    const originalAction = paymentAction(90);
    const originalResult = planResult(90, originalAction.actionId, "rig-root");
    reconcileSelectedRunnerCostPenaltySupportOrigin(
      input(90, [originalAction], true),
      originalResult,
      undefined,
    );
    const originalPortfolio = originalResult.portfolio;
    expect(originalPortfolio.pendingRunnerCostPenaltySupportOrigin).toEqual({
      rootPlanInstanceId: coverageRootId,
      executorInstanceId: coverageRootId,
      sourceStepId: `${coverageRootId}:find`,
      originalActionId: originalAction.actionId,
      selectedAtStateVersion: 90,
    });

    const continuation = continuedPaymentAction(91, originalAction.actionId);
    const support = supportAction(91, originalAction.actionId);
    const supportResult = planResult(91, support.actionId, "economy-root");
    reconcileSelectedRunnerCostPenaltySupportOrigin(
      input(91, [continuation, support]),
      supportResult,
      originalPortfolio,
    );
    expect(
      supportResult.portfolio.pendingRunnerCostPenaltySupportOrigin,
    ).toEqual({
      ...originalPortfolio.pendingRunnerCostPenaltySupportOrigin,
      windowId: 91,
    });

    const finalContinuation = continuedPaymentAction(
      92,
      originalAction.actionId,
    );
    const resolution = resolvePlanBoundRunnerCostPenaltyContinuation(
      {
        input: input(92, [finalContinuation]),
        actionCandidates: [],
        turnKey: "runner:turn:14",
      },
      supportResult.portfolio,
    );
    expect(resolution).toEqual({
      actionId: originalAction.actionId,
      reasonCode: "plan_bound_runner_cost_penalty_support_continuation",
      origin: {
        rootPlanInstanceId: coverageRootId,
        leafPlanInstanceId: coverageRootId,
        side: "runner",
        windowKind: "optional_ability",
        windowId: "91",
        stateVersion: 92,
        timingPoint: "runner_action.main",
      },
    });
  });

  it("preserves an exact coverage-search binding while payment support preempts its executor", () => {
    const originalAction = paymentAction(90);
    const ownerId = coverageRootId;
    const targetCardId = "runner_rent_i_con_3";
    const previous = portfolio(90, "rig-root");
    previous.instances = [
      {
        instanceId: ownerId,
        side: "runner",
        moduleId: "runner.rig_and_coverage",
        executionState: "executor",
        moduleState: {
          kind: "coverage",
          phase: "search_answer",
          selectedSearchActionId: originalAction.actionId,
          selectedSearchStateVersion: 90,
          gap: {
            directSearchChoiceBindings: [
              {
                actionId: originalAction.actionId,
                sourceCardInstanceId: "sneak_preview_1",
                sourceDefinitionId: 322,
                targetCardInstanceId: targetCardId,
                targetDefinitionId: 35,
              },
            ],
          },
        },
      },
    ] as never;
    previous.pendingRunnerCostPenaltySupportOrigin = {
      rootPlanInstanceId: ownerId,
      executorInstanceId: ownerId,
      sourceStepId: `${ownerId}:find`,
      originalActionId: originalAction.actionId,
      selectedAtStateVersion: 90,
    };
    const continuation = continuedPaymentAction(91, originalAction.actionId);
    const support = supportAction(91, originalAction.actionId);
    const supportResult = planResult(91, support.actionId, "economy-root");
    supportResult.portfolio.instances = [];

    reconcileSelectedRunnerCostPenaltySupportOrigin(
      input(91, [continuation, support]),
      supportResult,
      previous,
    );

    expect(supportResult.portfolio.instances[0]?.moduleState).toMatchObject({
      kind: "coverage",
      phase: "search_answer",
      selectedSearchActionId: originalAction.actionId,
      selectedSearchStateVersion: 90,
      gap: {
        directSearchChoiceBindings: [
          {
            actionId: originalAction.actionId,
            targetCardInstanceId: targetCardId,
          },
        ],
      },
    });

    const mismatchedResult = planResult(91, support.actionId, "economy-root");
    mismatchedResult.portfolio.instances = structuredClone(
      supportResult.portfolio.instances,
    );
    const mismatchedState = mismatchedResult.portfolio.instances[0]
      ?.moduleState as {
      gap?: {
        requiredRole?: string;
        directSearchChoiceBindings?: Array<{ targetCardInstanceId?: string }>;
      };
    };
    mismatchedState.gap!.directSearchChoiceBindings![0]!.targetCardInstanceId =
      "runner_rent_i_con_2";
    expect(() =>
      reconcileSelectedRunnerCostPenaltySupportOrigin(
        input(91, [continuation, support]),
        mismatchedResult,
        previous,
      ),
    ).not.toThrow();
    expect(mismatchedResult.portfolio.instances[0]?.moduleState).toMatchObject({
      gap: {
        directSearchChoiceBindings: [{ targetCardInstanceId: targetCardId }],
      },
    });

    const wrongRoleResult = planResult(91, support.actionId, "economy-root");
    wrongRoleResult.portfolio.instances = structuredClone(
      supportResult.portfolio.instances,
    );
    const wrongRoleState = wrongRoleResult.portfolio.instances[0]
      ?.moduleState as { gap?: { requiredRole?: string } };
    wrongRoleState.gap!.requiredRole = "breaker_wall";
    expect(() =>
      reconcileSelectedRunnerCostPenaltySupportOrigin(
        input(91, [continuation, support]),
        wrongRoleResult,
        previous,
      ),
    ).toThrow(expect.objectContaining({ code: "invalid_support_graph" }));
  });

  it.each(["runner_targeted_bypass", "runner_targeted_ice_trash"] as const)(
    "preserves an exact %s binding while payment support preempts its executor",
    (family) => {
      const originalAction = paymentAction(90);
      const ownerId = hqRootId;
      const previous = portfolio(90, "central:hq");
      previous.rootForegroundInstanceId = ownerId;
      previous.executorInstanceId = ownerId;
      previous.instances = [
        {
          instanceId: ownerId,
          side: "runner",
          moduleId: "runner.pressure_central",
          dedupeKey: "central:hq",
          executionState: "executor",
          moduleState: {
            kind: "central_pressure",
            choiceContinuation: {
              family,
              kind:
                family === "runner_targeted_bypass"
                  ? "targeted_bypass_run"
                  : "targeted_ice_trash",
              sourceActionId: originalAction.actionId,
              selectedActionId: originalAction.actionId,
              sourceCardInstanceId: originalAction.source,
              sourceDefinitionId:
                family === "runner_targeted_bypass" ? 323 : 298,
              plannedAtStateVersion: 90,
              selectedAtStateVersion: 90,
              ownerModuleId: "runner.pressure_central",
              ownerDedupeKey: "central:hq",
              serverId: "hq",
              ...(family === "runner_targeted_bypass"
                ? {
                    icePosition: 0,
                    visibleIceInstanceId: "hq-wall",
                    intendedHiddenAmount: 2,
                    expectedCorpGuessAmount: 3,
                  }
                : {
                    targetIceState: "rez_or_trash",
                    targetIceInstanceId: "hhq.i0",
                    targetIcePosition: 0,
                    targetRezCost: 0,
                  }),
              evidenceCodes: [],
            },
          },
        },
      ] as never;
      previous.pendingRunnerCostPenaltySupportOrigin = {
        rootPlanInstanceId: ownerId,
        executorInstanceId: ownerId,
        sourceStepId: `${ownerId}:play-social`,
        originalActionId: originalAction.actionId,
        selectedAtStateVersion: 90,
      };
      const continuation = continuedPaymentAction(91, originalAction.actionId);
      const support = supportAction(91, originalAction.actionId);
      const supportResult = planResult(91, support.actionId, "economy-root");
      supportResult.portfolio.instances = [];

      reconcileSelectedRunnerCostPenaltySupportOrigin(
        input(91, [continuation, support]),
        supportResult,
        previous,
      );

      expect(supportResult.portfolio.instances).toHaveLength(1);
      expect(supportResult.portfolio.instances[0]).toMatchObject({
        instanceId: ownerId,
        executionState: "preempted",
        portfolioRole: "background",
        moduleState: {
          kind: "central_pressure",
          choiceContinuation: {
            family,
            selectedActionId: originalAction.actionId,
          },
        },
      });
    },
  );

  it.each([
    { phase: "install_answer", actionIdsField: "installActionIds" },
    { phase: "draw_for_answer", actionIdsField: "drawForAnswerActionIds" },
  ])(
    "preserves an exact coverage $phase binding while payment support preempts its executor",
    ({ phase, actionIdsField }) => {
      const originalAction = paymentAction(90);
      const ownerId = coverageRootId;
      const previous = portfolio(90, "rig-root");
      previous.instances = [
        {
          instanceId: ownerId,
          side: "runner",
          moduleId: "runner.rig_and_coverage",
          executionState: "executor",
          moduleState: {
            kind: "coverage",
            phase,
            gap: {
              requiredRole: "breaker_code_gate",
              targetServerId: "rd",
              targetRunActionId: "rs.rd",
              [actionIdsField]: [originalAction.actionId],
            },
          },
        },
      ] as never;
      previous.pendingRunnerCostPenaltySupportOrigin = {
        rootPlanInstanceId: ownerId,
        executorInstanceId: ownerId,
        sourceStepId: `${ownerId}:${phase === "install_answer" ? "install" : "find"}`,
        originalActionId: originalAction.actionId,
        selectedAtStateVersion: 90,
      };
      const continuation = continuedPaymentAction(91, originalAction.actionId);
      const support = supportAction(91, originalAction.actionId);
      const supportResult = planResult(91, support.actionId, "economy-root");
      supportResult.portfolio.instances = [
        {
          ...structuredClone(previous.instances[0]),
          executionState: "preempted",
          moduleState: {
            kind: "coverage",
            phase,
            gap: { requiredRole: "breaker_code_gate" },
          },
        },
      ] as never;

      expect(() =>
        reconcileSelectedRunnerCostPenaltySupportOrigin(
          input(91, [continuation, support]),
          supportResult,
          previous,
        ),
      ).not.toThrow();
      expect(supportResult.portfolio.instances[0]?.moduleState).toMatchObject({
        kind: "coverage",
        phase,
        gap: {
          requiredRole: "breaker_code_gate",
          targetServerId: "rd",
          targetRunActionId: "rs.rd",
          [actionIdsField]: [originalAction.actionId],
        },
      });

      const mismatchedResult = planResult(91, support.actionId, "economy-root");
      mismatchedResult.portfolio.instances = structuredClone(
        supportResult.portfolio.instances,
      );
      const mismatchedState = mismatchedResult.portfolio.instances[0]
        ?.moduleState as { gap?: { requiredRole?: string } };
      mismatchedState.gap!.requiredRole = "breaker_wall";
      expect(() =>
        reconcileSelectedRunnerCostPenaltySupportOrigin(
          input(91, [continuation, support]),
          mismatchedResult,
          previous,
        ),
      ).toThrow(expect.objectContaining({ code: "invalid_support_graph" }));

      const unboundPrevious = structuredClone(previous);
      const unboundState = unboundPrevious.instances[0]!.moduleState as {
        gap: Record<string, unknown>;
      };
      unboundState.gap[actionIdsField] = ["different-original-action"];
      expect(() =>
        reconcileSelectedRunnerCostPenaltySupportOrigin(
          input(91, [continuation, support]),
          structuredClone(supportResult),
          unboundPrevious,
        ),
      ).toThrow(expect.objectContaining({ code: "invalid_support_graph" }));
    },
  );

  it("preserves the origin when support is required before the continuation becomes legal", () => {
    const originalAction = paymentAction(90);
    const previous = portfolio(90, "rig-root");
    previous.pendingRunnerCostPenaltySupportOrigin = {
      rootPlanInstanceId: coverageRootId,
      executorInstanceId: coverageRootId,
      sourceStepId: `${coverageRootId}:find`,
      originalActionId: originalAction.actionId,
      selectedAtStateVersion: 90,
    };
    const support = supportAction(91, originalAction.actionId);
    const supportResult = planResult(91, support.actionId, "economy-root");

    expect(() =>
      reconcileSelectedRunnerCostPenaltySupportOrigin(
        input(91, [support]),
        supportResult,
        previous,
      ),
    ).not.toThrow();
    expect(
      supportResult.portfolio.pendingRunnerCostPenaltySupportOrigin,
    ).toEqual({
      ...previous.pendingRunnerCostPenaltySupportOrigin,
      windowId: 91,
    });
  });

  it("rebases a possible immediate draw choice when the paid action continues", () => {
    const originalAction = paymentAction(90);
    const previous = portfolio(90, "rig-root");
    previous.selectedActionOrigin = {
      rootPlanInstanceId: coverageRootId,
      executorInstanceId: coverageRootId,
      selectedActionId: originalAction.actionId,
      selectedAtStateVersion: 90,
      immediateChoicePolicy: "trash_lowest_visible_drawn_card",
    };
    previous.pendingRunnerCostPenaltySupportOrigin = {
      rootPlanInstanceId: coverageRootId,
      executorInstanceId: coverageRootId,
      sourceStepId: `${coverageRootId}:find`,
      originalActionId: originalAction.actionId,
      selectedAtStateVersion: 90,
      windowId: 91,
    };
    const continuation = continuedPaymentAction(91, originalAction.actionId);
    const resolution = resolvePlanBoundRunnerCostPenaltyContinuation(
      {
        input: input(91, [continuation]),
        actionCandidates: [],
        turnKey: "runner:turn:14",
      },
      previous,
    );
    const result: Extract<PlanSchedulerResult, { lane: "engine_window" }> = {
      lane: "engine_window",
      actionId: continuation.actionId,
      origin: resolution!.origin,
      portfolio: structuredClone(previous),
      diagnostics: [
        {
          stage: "window",
          code: "plan_bound_runner_cost_penalty_support_continuation",
        },
      ],
    };

    reconcileSelectedRunnerCostPenaltySupportOrigin(
      input(91, [continuation]),
      result,
      previous,
    );

    expect(result.portfolio?.stateVersion).toBe(91);
    expect(
      result.portfolio?.pendingRunnerCostPenaltySupportOrigin,
    ).toBeUndefined();
    expect(result.portfolio?.selectedActionOrigin).toEqual({
      ...previous.selectedActionOrigin,
      selectedAtStateVersion: 91,
    });
  });

  it("advances a run-start order origin through payment support without changing its owner", () => {
    const originalAction = paymentAction(90);
    const previous = directRunRootPortfolio(90);
    const rootPlanInstanceId = previous.rootForegroundInstanceId!;
    const executorInstanceId = previous.executorInstanceId!;
    previous.selectedActionOrigin = {
      rootPlanInstanceId,
      executorInstanceId,
      selectedActionId: originalAction.actionId,
      selectedAtStateVersion: 90,
      immediateChoicePolicy: "resolve_runner_run_start_order",
      continuedThroughStateVersion: 90,
      sourceStepId: `${rootPlanInstanceId}:contest`,
      sourceActionType: "play_event",
    };
    previous.pendingRunnerCostPenaltySupportOrigin = {
      rootPlanInstanceId,
      executorInstanceId,
      sourceStepId: `${rootPlanInstanceId}:contest`,
      originalActionId: originalAction.actionId,
      selectedAtStateVersion: 90,
    };
    const support = supportAction(91, originalAction.actionId);
    const result: Extract<PlanSchedulerResult, { lane: "engine_window" }> = {
      lane: "engine_window",
      actionId: support.actionId,
      origin: {
        rootPlanInstanceId,
        leafPlanInstanceId: executorInstanceId,
        side: "runner",
        windowKind: "optional_ability",
        windowId: "91",
        stateVersion: 91,
        timingPoint: "runner_action.main",
      },
      portfolio: structuredClone(previous),
      diagnostics: [
        {
          stage: "window",
          code: "plan_bound_runner_cost_penalty_support_action",
        },
      ],
    };

    reconcileSelectedRunnerCostPenaltySupportOrigin(
      input(91, [support]),
      result,
      previous,
    );

    expect(result.portfolio).toMatchObject({
      stateVersion: 91,
      rootForegroundInstanceId: rootPlanInstanceId,
      executorInstanceId,
      selectedActionOrigin: {
        rootPlanInstanceId,
        executorInstanceId,
        selectedActionId: originalAction.actionId,
        selectedAtStateVersion: 91,
        continuedThroughStateVersion: 91,
        immediateChoicePolicy: "resolve_runner_run_start_order",
        sourceStepId: `${rootPlanInstanceId}:contest`,
        sourceActionType: "play_event",
      },
    });
  });

  it.each(["trace", "damage"])(
    "preserves the run-plan owner when a %s/trace event opens payment support",
    (effectKind) => {
      const originalAction = traceBidAction(225);
      const previous = runPortfolio(223);
      const engineWindowResult: Extract<
        PlanSchedulerResult,
        { lane: "engine_window" }
      > = {
        lane: "engine_window",
        actionId: originalAction.actionId,
        origin: {
          rootPlanInstanceId: "run:211",
          leafPlanInstanceId: "rules.window_resolution",
          side: "runner",
          windowKind: "mandatory_choice",
          windowId: "run.encounter_ice:225",
          stateVersion: 225,
          timingPoint: "run.encounter_ice",
        },
        portfolio: structuredClone(previous),
        diagnostics: [],
      };

      const compoundInput = traceBidInput(225, [originalAction]);
      compoundInput.eventTail!.find(
        (event) => event.publicPayload.traceStarted === true,
      )!.publicPayload.effectKind = effectKind;
      reconcileSelectedRunnerCostPenaltySupportOrigin(
        compoundInput,
        engineWindowResult,
        previous,
      );
      expect(engineWindowResult.portfolio?.stateVersion).toBe(225);
      expect(
        engineWindowResult.portfolio?.pendingRunnerCostPenaltySupportOrigin,
      ).toEqual({
        rootPlanInstanceId: hqRootId,
        executorInstanceId: runExecutorId,
        sourceStepId: "run.encounter_ice:225",
        originalActionId: originalAction.actionId,
        selectedAtStateVersion: 225,
      });

      const support = supportAction(226, originalAction.actionId);
      const supportResult = planResult(226, support.actionId, "economy-root");
      expect(() =>
        reconcileSelectedRunnerCostPenaltySupportOrigin(
          input(226, [support]),
          supportResult,
          engineWindowResult.portfolio,
        ),
      ).not.toThrow();
      expect(
        supportResult.portfolio.pendingRunnerCostPenaltySupportOrigin,
      ).toEqual({
        ...engineWindowResult.portfolio?.pendingRunnerCostPenaltySupportOrigin,
        windowId: 91,
      });
    },
  );

  it.each(["without_pass", "native_pass", "wrong_actor", "foreign_fort"])(
    "binds a direct run-root trace across the exact rez prefix: %s",
    (variant) => {
      const withPass = variant !== "without_pass";
      const originalAction = traceBidAction(69);
      const choiceId = "68.runner.bid.69";
      originalAction.choiceRequirements![0]!.choiceId = choiceId;
      originalAction.payload = { choiceId, choiceKind: "bid_amount" };
      const previous = directRunRootPortfolio(withPass ? 64 : 65);
      previous.selectedActionOrigin = {
        rootPlanInstanceId: remoteRootId,
        executorInstanceId: remoteRootId,
        selectedActionId: "rs.r1",
        selectedAtStateVersion: withPass ? 64 : 65,
        immediateChoicePolicy: "resolve_runner_run_start_order",
        continuedThroughStateVersion: withPass ? 64 : 65,
        sourceStepId: `${expectedPlanId("runner.contest_remote", "remote:r1")}:contest`,
        sourceActionType: "start_run",
      };
      const traceInput = traceBidInput(69, [originalAction]);
      traceInput.playerView.run = {
        ...traceInput.playerView.run!,
        runId: withPass ? 65 : 66,
        attackedServerId: "r1",
        position: { kind: "ice", serverId: "r1", iceIndex: 0 },
      } as never;
      traceInput.playerView.trace = {
        ...traceInput.playerView.trace!,
        traceId: 68,
        sourceRunId: withPass ? 65 : 66,
        sourceDefinitionId: 433,
      };
      traceInput.playerView.pendingChoice = {
        ...traceInput.playerView.pendingChoice!,
        choiceId,
        source: "trace:68",
        stateVersion: 69,
      } as never;
      traceInput.eventTail = [
        {
          eventId: 66,
          type: "start_run",
          stateVersionBefore: withPass ? 64 : 65,
          stateVersionAfter: withPass ? 65 : 66,
          publicPayload: {
            actor: "runner",
            actionType: "start_run",
            effectKind: "run",
            serverId: "r1",
          },
        },
        {
          eventId: 67,
          type: "rez_ice",
          stateVersionBefore: withPass ? 65 : 66,
          stateVersionAfter: withPass ? 66 : 67,
          publicPayload: {
            actor: "corp",
            actionType: "rez_ice",
            serverId: "r1",
          },
        },
        ...(withPass
          ? [
              {
                eventId: 68,
                type: "decline_rez",
                stateVersionBefore: 66,
                stateVersionAfter: 67,
                publicPayload: {
                  actor: variant === "wrong_actor" ? "runner" : "corp",
                  actionType: "decline_rez",
                  ...(variant === "foreign_fort" ? { serverId: "rd" } : {}),
                },
              },
            ]
          : []),
        {
          eventId: 69,
          type: "continue_run",
          stateVersionBefore: 67,
          stateVersionAfter: 68,
          publicPayload: {
            actor: "runner",
            actionType: "continue_run",
            effectKind: "trace",
            traceStarted: true,
            traceId: 68,
            traceSourceRunId: withPass ? 65 : 66,
            serverId: "r1",
          },
        },
        {
          eventId: 70,
          type: "resolve_choice",
          stateVersionBefore: 68,
          stateVersionAfter: 69,
          publicPayload: {
            actor: "corp",
            actionType: "resolve_choice",
            effectKind: "trace",
            traceStep: "corp_bid",
          },
        },
      ] as never;
      const engineWindowResult: Extract<
        PlanSchedulerResult,
        { lane: "engine_window" }
      > = {
        lane: "engine_window",
        actionId: originalAction.actionId,
        origin: {
          rootPlanInstanceId: "run:66",
          leafPlanInstanceId: "rules.window_resolution",
          side: "runner",
          windowKind: "mandatory_choice",
          windowId: "run.encounter_ice:69",
          stateVersion: 69,
          timingPoint: "run.encounter_ice",
        },
        portfolio: structuredClone(previous),
        diagnostics: [],
      };

      reconcileSelectedRunnerCostPenaltySupportOrigin(
        traceInput,
        engineWindowResult,
        previous,
      );

      if (variant === "wrong_actor" || variant === "foreign_fort") {
        expect(
          engineWindowResult.portfolio?.pendingRunnerCostPenaltySupportOrigin,
        ).toBeUndefined();
        return;
      }
      expect(
        engineWindowResult.portfolio?.pendingRunnerCostPenaltySupportOrigin,
      ).toEqual({
        rootPlanInstanceId: remoteRootId,
        executorInstanceId: remoteRootId,
        sourceStepId: "run.encounter_ice:69",
        originalActionId: originalAction.actionId,
        selectedAtStateVersion: 69,
      });
      expect(
        engineWindowResult.portfolio?.selectedActionOrigin,
      ).toBeUndefined();
      const support = supportAction(70, originalAction.actionId);
      support.timingPoint = "run.encounter_ice";
      const paymentInput = input(70, [support]);
      paymentInput.playerView.timingPoint = "run.encounter_ice";
      expect(() =>
        reconcileSelectedRunnerCostPenaltySupportOrigin(
          paymentInput,
          planResult(70, support.actionId, "economy-root"),
          engineWindowResult.portfolio,
        ),
      ).not.toThrow();
    },
  );

  it("executes the sole exact payment-support action under the preserved trace owner", () => {
    const originalAction = traceBidAction(225);
    const previous = runPortfolio(223);
    const bidResult: Extract<PlanSchedulerResult, { lane: "engine_window" }> = {
      lane: "engine_window",
      actionId: originalAction.actionId,
      origin: {
        rootPlanInstanceId: "run:211",
        leafPlanInstanceId: "rules.window_resolution",
        side: "runner",
        windowKind: "mandatory_choice",
        windowId: "run.encounter_ice:225",
        stateVersion: 225,
        timingPoint: "run.encounter_ice",
      },
      portfolio: structuredClone(previous),
      diagnostics: [],
    };
    reconcileSelectedRunnerCostPenaltySupportOrigin(
      traceBidInput(225, [originalAction]),
      bidResult,
      previous,
    );

    const support = supportAction(226, originalAction.actionId);
    support.timingPoint = "run.encounter_ice";
    const supportInput = input(226, [support], true);
    supportInput.playerView.timingPoint = "run.encounter_ice";
    const resolution = resolvePlanBoundRunnerCostPenaltyContinuation(
      {
        input: supportInput,
        actionCandidates: [],
        turnKey: "runner:turn:22",
      },
      bidResult.portfolio,
    );
    expect(resolution).toEqual({
      actionId: support.actionId,
      reasonCode: "plan_bound_runner_cost_penalty_support_action",
      origin: {
        rootPlanInstanceId: hqRootId,
        leafPlanInstanceId: runExecutorId,
        side: "runner",
        windowKind: "optional_ability",
        windowId: "91",
        stateVersion: 226,
        timingPoint: "run.encounter_ice",
      },
    });

    const supportResult: Extract<
      PlanSchedulerResult,
      { lane: "engine_window" }
    > = {
      lane: "engine_window",
      actionId: support.actionId,
      origin: resolution!.origin,
      portfolio: structuredClone(bidResult.portfolio!),
      diagnostics: [
        {
          stage: "window",
          code: "plan_bound_runner_cost_penalty_support_action",
        },
      ],
    };
    reconcileSelectedRunnerCostPenaltySupportOrigin(
      supportInput,
      supportResult,
      bidResult.portfolio,
    );
    expect(supportResult.portfolio?.stateVersion).toBe(226);
    expect(
      supportResult.portfolio?.pendingRunnerCostPenaltySupportOrigin,
    ).toEqual({
      ...bidResult.portfolio?.pendingRunnerCostPenaltySupportOrigin,
      windowId: 91,
    });

    const continuation = continuedPaymentAction(227, originalAction.actionId);
    continuation.timingPoint = "run.encounter_ice";
    continuation.payload!.runnerCostPenaltySupportWindowId = 91;
    const continuationInput = input(227, [continuation]);
    continuationInput.playerView.timingPoint = "run.encounter_ice";
    const continuationResolution =
      resolvePlanBoundRunnerCostPenaltyContinuation(
        {
          input: continuationInput,
          actionCandidates: [],
          turnKey: "runner:turn:22",
        },
        supportResult.portfolio,
      );
    const continuationResult: Extract<
      PlanSchedulerResult,
      { lane: "engine_window" }
    > = {
      lane: "engine_window",
      actionId: continuation.actionId,
      origin: continuationResolution!.origin,
      portfolio: structuredClone(supportResult.portfolio!),
      diagnostics: [
        {
          stage: "window",
          code: "plan_bound_runner_cost_penalty_support_continuation",
        },
      ],
    };
    reconcileSelectedRunnerCostPenaltySupportOrigin(
      continuationInput,
      continuationResult,
      supportResult.portfolio,
    );
    expect(continuationResult.portfolio?.stateVersion).toBe(227);
    expect(
      continuationResult.portfolio?.pendingRunnerCostPenaltySupportOrigin,
    ).toBeUndefined();
  });

  it("fails closed when the Engine continuation does not match the bound action", () => {
    const continuation = continuedPaymentAction(92, "runner.play.other");
    const previous = portfolio(91, "economy-root");
    previous.pendingRunnerCostPenaltySupportOrigin = {
      rootPlanInstanceId: coverageRootId,
      executorInstanceId: coverageRootId,
      sourceStepId: `${coverageRootId}:find`,
      originalActionId: "runner.play.original",
      selectedAtStateVersion: 90,
      windowId: 91,
    };

    expect(() =>
      resolvePlanBoundRunnerCostPenaltyContinuation(
        {
          input: input(92, [continuation]),
          actionCandidates: [],
          turnKey: "runner:turn:14",
        },
        previous,
      ),
    ).toThrow(expect.objectContaining({ code: "window_origin_missing" }));
  });

  it("resumes the exact original action when every optional support action is explicitly rejected", () => {
    const continuation = continuedPaymentAction(91, "runner.play.original");
    const support = supportAction(91, "runner.play.original");
    const previous = portfolio(90, "rig-root");
    previous.pendingRunnerCostPenaltySupportOrigin = {
      rootPlanInstanceId: coverageRootId,
      executorInstanceId: coverageRootId,
      sourceStepId: `${coverageRootId}:find`,
      originalActionId: "runner.play.original",
      selectedAtStateVersion: 90,
    };

    const dispositions = [
      {
        actionId: support.actionId,
        disposition: "explicitly_nonproductive" as const,
        ownerModuleId: "runner.economy" as const,
        evidenceCode: "runner_payment_support_not_needed",
      },
      {
        actionId: continuation.actionId,
        disposition: "explicitly_nonproductive" as const,
        ownerModuleId: "runner.develop_board_and_hand" as const,
        evidenceCode: "stale_main_window_card_assessment",
      },
    ];
    const resolution = resolvePlanBoundRunnerCostPenaltyContinuation(
      {
        input: input(91, [continuation, support]),
        actionCandidates: [],
        actionDispositions: dispositions,
        turnKey: "runner:turn:14",
      },
      previous,
    );

    expect(resolution).toEqual({
      actionId: "runner.play.original",
      reasonCode: "plan_bound_runner_cost_penalty_support_continuation",
      origin: {
        rootPlanInstanceId: coverageRootId,
        leafPlanInstanceId: coverageRootId,
        side: "runner",
        windowKind: "optional_ability",
        windowId: "91",
        stateVersion: 91,
        timingPoint: "runner_action.main",
      },
    });
    expect(
      reconcileSelectedEngineWindowActionDispositions({
        dispositions,
        selectedActionId: resolution!.actionId,
        stateVersion: 91,
        origin: resolution!.origin,
        legalActions: [continuation, support],
      }),
    ).toEqual([dispositions[0]]);
  });

  it("leaves a productive support action to its plan instead of forcing the continuation", () => {
    const continuation = continuedPaymentAction(91, "runner.play.original");
    const support = supportAction(91, "runner.play.original");
    const previous = portfolio(90, "rig-root");
    previous.pendingRunnerCostPenaltySupportOrigin = {
      rootPlanInstanceId: coverageRootId,
      executorInstanceId: coverageRootId,
      sourceStepId: `${coverageRootId}:find`,
      originalActionId: "runner.play.original",
      selectedAtStateVersion: 90,
    };

    expect(
      resolvePlanBoundRunnerCostPenaltyContinuation(
        {
          input: input(91, [continuation, support]),
          actionCandidates: [],
          actionDispositions: [],
          turnKey: "runner:turn:14",
        },
        previous,
      ),
    ).toBeUndefined();
  });
});

function input(
  stateVersion: number,
  legalActions: LegalAction[],
  withPaymentSupport = false,
): AiDecisionInput {
  return {
    side: "runner",
    difficulty: "hard",
    seed: "payment-support-plan-continuation",
    decisionId: `payment-support:${stateVersion}`,
    actionNumber: stateVersion,
    profileId: "payment-support-test",
    legalActions,
    eventTail: [],
    playerView: {
      rulesFormatId: "unlimited",
      rulesFormatRevision: "classic-2026-12-06",
      stateVersion,
      activeSide: "runner",
      timingPoint: "runner_action.main",
      winner: null,
      own: {
        credits: 11,
        clicks: 2,
        agendaPoints: 2,
        gripOrHq: [],
        heapOrArchives: [],
        scoreArea: [],
        stackOrRdCount: 29,
        rig: withPaymentSupport
          ? [
              {
                instanceId: "swiss-bank",
                known: true,
                type: "resource",
                runnerPaymentSupportAbilities: [
                  {
                    sourceAbilityId: "swiss:gain",
                    capabilityKey: "gain",
                    timing: "runner_cost_penalty_support",
                    label: "Credits nehmen",
                    creditCost: 3,
                    gainCredits: 6,
                    trashesSource: true,
                  },
                ],
              },
            ]
          : [],
      },
      opponent: {
        credits: 9,
        clicks: 0,
        agendaPoints: 0,
        handCount: 4,
        deckCount: 33,
        discardCount: 2,
        scoreArea: [],
      },
      servers: [],
    },
  } as unknown as AiDecisionInput;
}

function paymentAction(stateVersion: number): LegalAction {
  return {
    actionId: "runner.play.original",
    type: "play_event",
    side: "runner",
    source: "event-card",
    timingPoint: "runner_action.main",
    costs: [{ clicks: 1, credits: 1 }],
    targetRequirements: [],
    visibility: "private_to_actor",
    expiresAtStateVersion: stateVersion,
    payload: { cardId: "event-card" },
  } as unknown as LegalAction;
}

function continuedPaymentAction(
  stateVersion: number,
  actionId: string,
): LegalAction {
  return {
    ...paymentAction(stateVersion),
    actionId,
    payload: {
      cardId: "event-card",
      runnerCostPenaltySupportContinuation: true,
      runnerCostPenaltySupportWindowId: 91,
    },
  } as unknown as LegalAction;
}

function traceBidAction(stateVersion: number): LegalAction {
  return {
    actionId: "rn",
    type: "resolve_choice",
    side: "runner",
    source: "game_rule",
    timingPoint: "run.encounter_ice",
    costs: [],
    targetRequirements: [],
    choiceRequirements: [
      {
        choiceId: "224.runner.bid.225",
        minSelections: 1,
        maxSelections: 1,
        optionIds: ["bid_0", "bid_1", "bid_2", "bid_3", "bid_4", "bid_5"],
      },
    ],
    visibility: "private_to_actor",
    expiresAtStateVersion: stateVersion,
    payload: {
      choiceId: "224.runner.bid.225",
      choiceKind: "bid_amount",
    },
  } as unknown as LegalAction;
}

function traceBidInput(
  stateVersion: number,
  legalActions: LegalAction[],
): AiDecisionInput {
  const value = input(stateVersion, legalActions, true);
  value.playerView.timingPoint = "run.encounter_ice";
  value.playerView.run = {
    runId: 211,
    attackedServerId: "hq",
    phase: "encounter_ice",
    position: { kind: "ice", serverId: "hq", iceIndex: 1 },
    badPublicityCredits: 0,
    successful: false,
  } as never;
  value.playerView.trace = {
    traceId: 224,
    sourceRunId: 211,
    sourceDefinitionId: 461,
    profile: "modern_open",
    phase: "runner_bid",
    printedTrace: 3,
    effectiveTraceLimit: 3,
    bidsRevealed: false,
    corpBidCommitted: true,
    runnerBidCommitted: false,
    visibleOpponentBidCapacity: 0,
  };
  value.playerView.pendingChoice = {
    choiceId: "224.runner.bid.225",
    side: "runner",
    source: "trace:224",
    prompt: "Runner Link-Payment wählen",
    presentationKey: "generic_bid_amount",
    kind: "bid_amount",
    options: [
      { id: "bid_0", label: "0 Gesamtbid", value: 0 },
      { id: "bid_1", label: "1 Gesamtbid", value: 1 },
      { id: "bid_2", label: "2 Gesamtbid", value: 2 },
      { id: "bid_3", label: "3 Gesamtbid", value: 3 },
      { id: "bid_4", label: "4 Gesamtbid", value: 4 },
      { id: "bid_5", label: "5 Gesamtbid", value: 5 },
    ],
    minSelections: 1,
    maxSelections: 1,
    stateVersion,
    visibility: "public",
  } as never;
  value.eventTail = [
    {
      eventId: 225,
      type: "continue_run",
      stateVersionBefore: 223,
      stateVersionAfter: 224,
      publicPayload: {
        actor: "runner",
        actionType: "continue_run",
        effectKind: "trace",
        traceStarted: true,
        traceId: 224,
        traceSourceRunId: 211,
        serverId: "hq",
      },
    },
    {
      eventId: 226,
      type: "resolve_choice",
      stateVersionBefore: 224,
      stateVersionAfter: 225,
      publicPayload: {
        actor: "corp",
        actionType: "resolve_choice",
        effectKind: "trace",
        traceStep: "corp_bid",
      },
    },
  ] as never;
  return value;
}

function supportAction(
  stateVersion: number,
  originalActionId: string,
): LegalAction {
  return {
    actionId: "runner.ability.swiss-bank",
    type: "activated_card_ability",
    side: "runner",
    source: "swiss-bank",
    timingPoint: "runner_action.main",
    costs: [{ credits: 3 }],
    targetRequirements: [],
    visibility: "private_to_actor",
    expiresAtStateVersion: stateVersion,
    payload: {
      costPenaltySupportWindowId: 91,
      costPenaltySupportOriginalActionId: originalActionId,
    },
  } as unknown as LegalAction;
}

function planResult(
  stateVersion: number,
  actionId: string,
  root: string,
): Extract<PlanSchedulerResult, { lane: "plan" }> {
  const instanceId = planInstanceIdForProposal({
    moduleId: root.startsWith("rig")
      ? "runner.rig_and_coverage"
      : "runner.economy",
    dedupeKey: root,
  });
  return {
    lane: "plan",
    route: {
      planInstanceId: instanceId,
      step: {
        stepId: `${instanceId}:${root.startsWith("rig") ? "find" : "fund"}`,
        capability: { capabilityId: "test", semanticActionTypes: [] },
        purpose: "test",
      },
      head: {
        actionId,
        actionType: root.startsWith("rig")
          ? "play_event"
          : "activated_card_ability",
      },
    } as never,
    selectedAssessment: {} as never,
    portfolio: portfolio(stateVersion, root),
    diagnostics: [],
  };
}

function portfolio(stateVersion: number, root: string): ResidentPlanPortfolio {
  const moduleId = root.startsWith("rig")
    ? "runner.rig_and_coverage"
    : "runner.economy";
  const instanceId = planInstanceIdForProposal({
    moduleId: moduleId,
    dedupeKey: root,
  });
  const instance = instantiatePlanProposal(
    {
      moduleId,
      moduleVersion: "1",
      dedupeKey: root,
      side: "runner",
      strategyLineIds: [],
      executionClass: "bounded_sequence",
      initialViability: "ready",
      persistencePolicy: "flexible_support",
      retentionPolicy: {
        blockedStateVersionTtl: 8,
        dormantStateVersionTtl: 4,
        completedHistoryStateVersionTtl: 2,
        abandonWhenTargetMissing: true,
        protectedWhileNeedOpen: true,
        protectedWhileCommitted: true,
      },
      phase: "draw_for_answer",
      milestone: "answer",
      moduleState:
        moduleId === "runner.rig_and_coverage"
          ? {
              kind: "coverage",
              phase: "draw_for_answer",
              gap: {
                requiredRole: "breaker_sentry",
                drawForAnswerActionIds: ["runner.play.original"],
              },
            }
          : {},
      blockers: [],
      resumeConditions: [],
      completionConditions: [],
      abandonmentConditions: [],
      evidenceRefs: [],
    },
    stateVersion,
  );
  instance.executionState = "executor";
  instance.portfolioRole = "foreground";
  return {
    schemaVersion: "resident-plan-portfolio-v2",
    side: "runner",
    stateVersion,
    rootForegroundInstanceId: instanceId,
    executorInstanceId: instanceId,
    instances: [instance],
    completionHistory: [],
    transitions: [],
  };
}

function runPortfolio(stateVersion: number): ResidentPlanPortfolio {
  const rootPlanInstanceId = hqRootId;
  const executorInstanceId = runExecutorId;
  return {
    schemaVersion: "resident-plan-portfolio-v2",
    side: "runner",
    stateVersion,
    rootForegroundInstanceId: rootPlanInstanceId,
    executorInstanceId,
    instances: [
      {
        instanceId: rootPlanInstanceId,
        side: "runner",
        moduleId: "runner.pressure_central",
        executionState: "idle",
        viability: "blocked",
      },
      {
        instanceId: executorInstanceId,
        side: "runner",
        moduleId: "runner.convert_run_window",
        parentInstanceId: rootPlanInstanceId,
        executionState: "executor",
        viability: "ready",
        moduleState: {
          kind: "run_window",
          signal: {
            windowId: "run:211",
            serverId: "hq",
          },
        },
      },
    ] as never,
    completionHistory: [],
    transitions: [],
  };
}

function directRunRootPortfolio(stateVersion: number): ResidentPlanPortfolio {
  const instanceId = remoteRootId;
  return {
    schemaVersion: "resident-plan-portfolio-v2",
    side: "runner",
    stateVersion,
    rootForegroundInstanceId: instanceId,
    executorInstanceId: instanceId,
    instances: [
      {
        instanceId,
        side: "runner",
        moduleId: "runner.contest_remote",
        executionState: "executor",
        viability: "ready",
      },
    ] as never,
    completionHistory: [],
    transitions: [],
  };
}
