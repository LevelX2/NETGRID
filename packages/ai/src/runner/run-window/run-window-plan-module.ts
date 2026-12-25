import { currentRedirectedAccessStart } from "./redirected-access-start";
import { voluntaryNonScoreAccessValue } from "./optional-agenda-steal-value";
import {
  canonicalCapabilityId,
  planningCardByDefinitionId,
} from "@netgrid/cards/planning";
import type { ActionSemanticCandidate } from "../../action-semantic-candidate-types";
import type {
  PlanMaterialization,
  PlanModule,
  PlanSchedulerContext,
} from "../../plans/plan-scheduler";
import {
  runnerTacticalAssessment as assessment,
  domain,
  runnerTacticalProposal as proposal,
  state,
} from "../../plans/runner-tactical-module-support";
import {
  RunnerRunAccessCommitmentSignal,
  RunnerRunWindowSignal,
} from "../../plans/runner-tactical-plan-contracts";

import { runnerRunExitAction } from "../../runtime/runner-fort-pass-toll";

type RunWindowState = {
  kind: "run_window";
  signal: RunnerRunWindowSignal;
};

export function runWindowModule(): PlanModule {
  return {
    moduleId: "runner.convert_run_window",
    side: "runner",
    discover: (context) =>
      domain(context).runWindows.map((signal) =>
        proposal(
          "runner.convert_run_window",
          signal.windowId,
          { kind: "run_window", signal } satisfies RunWindowState,
          "P3",
          [],
          signal.serverId &&
            (signal.purposeCode === "continue_engine_restricted_run_sequence" ||
              signal.spendDeclarationChoice !== undefined ||
              signal.purposeCode === "assess_private_rd_reorder" ||
              signal.purposeCode === "assess_optional_run_start_exposure")
            ? { kind: "server", id: signal.serverId }
            : { kind: "window", id: signal.windowId },
          runWindowCandidates(context, signal).length > 0,
          signal.evidenceCode,
          signal.rootPlanInstanceId === signal.leafPlanInstanceId
            ? undefined
            : signal.rootPlanInstanceId,
        ),
      ),
    assess: (instance, context, portfolio) => {
      const current = state<RunWindowState>(instance);
      const candidates = runWindowCandidates(context, current.signal);
      const value =
        current.signal.purposeCode === "continue_engine_restricted_run_sequence"
          ? candidates.length > 0
            ? Math.max(...candidates.map((entry) => entry.stepValue))
            : 0
          : 100;
      return assessment(
        instance,
        "P3",
        candidates.length > 0,
        value,
        portfolio.executorInstanceId,
      );
    },
    materialize: (instance, _assessment, context) => {
      const current = state<RunWindowState>(instance);
      const stepTarget = runWindowStepTarget(context, current.signal);
      return {
        step: {
          stepId: `${instance.instanceId}:convert`,
          capability: {
            capabilityId: current.signal.purposeCode,
            semanticActionTypes: current.signal.semanticActionTypes,
          },
          ...(stepTarget &&
          current.signal.spendDeclarationChoice === undefined &&
          current.signal.purposeCode !== "assess_private_rd_reorder" &&
          current.signal.purposeCode !== "assess_optional_run_start_exposure"
            ? {
                target: {
                  kind: "server" as const,
                  id: stepTarget,
                },
              }
            : {}),
          purpose: `Convert run window ${current.signal.windowId}.`,
        },
        candidates: runWindowCandidates(context, current.signal),
      };
    },
  };
}

function runWindowStepTarget(
  context: PlanSchedulerContext,
  signal: RunnerRunWindowSignal,
) {
  const run = context.input.playerView.run;
  return run &&
    signal.windowId === `run:${run.runId}` &&
    signal.serverId === run.attackedServerId
    ? (currentRedirectedAccessStart(context.input)?.serverId ?? signal.serverId)
    : signal.serverId;
}

function runWindowCandidates(
  context: PlanSchedulerContext,
  signal: RunnerRunWindowSignal,
): PlanMaterialization["candidates"] {
  const stepTarget = runWindowStepTarget(context, signal);
  return context.actionCandidates
    .filter(
      (candidate) =>
        signal.semanticActionTypes.includes(candidate.semanticActionType) &&
        signal.actionAssessments?.[candidate.actionId]?.admissible === true &&
        (!stepTarget ||
          candidate.runProjectionSummary?.serverId === stepTarget ||
          signal.actionAssessments?.[candidate.actionId]?.binding !==
            undefined ||
          candidate.semanticActionType.startsWith("access.")),
    )
    .map((candidate) => ({
      candidate,
      stepValue: runWindowCandidateValue(
        context,
        candidate,
        signal.accessCommitment,
        signal.safetyIntent,
        signal.encounterIntent,
        signal.actionAssessments?.[candidate.actionId]?.value,
      ),
    }));
}

function runWindowCandidateValue(
  context: PlanSchedulerContext,
  candidate: ActionSemanticCandidate,
  commitment: RunnerRunAccessCommitmentSignal | undefined,
  safetyIntent?: RunnerRunWindowSignal["safetyIntent"],
  encounterIntent?: RunnerRunWindowSignal["encounterIntent"],
  assessedValue?: number,
): number {
  if (safetyIntent === "jack_out") {
    const action = context.input.legalActions.find(
      (entry) => entry.actionId === candidate.actionId,
    );
    if (action && runnerRunExitAction(action))
      return (assessedValue ?? 0) + 5_000;
    if (candidate.actionType === "continue_run")
      return (assessedValue ?? 0) - 5_000;
  }
  if (encounterIntent === "mitigate_threat" && assessedValue === undefined) {
    if (candidate.semanticActionType === "breaker.break_subroutine") return 450;
    if (candidate.semanticActionType === "breaker.boost_strength") return 350;
    if (candidate.actionType === "continue_run") return 0;
  }
  if (candidate.actionType === "steal_agenda") return 400;
  if (candidate.actionType === "trash_accessed_card") {
    const score = unscorableAgendaTrashValue(context, candidate);
    if (score !== undefined) return score;
  }

  if (candidate.actionType === "decline_trash") {
    const action = context.input.legalActions.find(
      (entry) => entry.actionId === candidate.actionId,
    );
    const voluntary = voluntaryNonScoreAccessValue(context.input, action);
    if (voluntary !== undefined) return voluntary;
    const card = context.input.playerView.run?.accessedCard;
    const gain = action?.payload?.accessAgendaDeclineGainCredits;
    if (
      card?.known &&
      card.type === "agenda" &&
      action?.expiresAtStateVersion === context.input.playerView.stateVersion &&
      action?.payload?.accessAgendaDeclineDefinitionId === card.definitionId &&
      typeof gain === "number" &&
      Number.isSafeInteger(gain) &&
      gain >= 0
    )
      // Preserve the ordinary point advantage of a steal; the exact printed
      // alternative remains a useful scored access head when stealing is blocked.
      return Math.min(390, 100 + 30 * gain);
  }
  if (candidate.actionType === "start_run" && assessedValue !== undefined)
    return assessedValue;
  if (!commitment) return assessedValue ?? 100;
  if (commitment.intendedAction === "decline") {
    if (candidate.actionType === "decline_trash")
      return (assessedValue ?? 0) + 200;
    return candidate.actionType === "trash_accessed_card"
      ? (assessedValue ?? 0) - 200
      : (assessedValue ?? 100);
  }
  if (commitment.intendedAction !== "trash") return assessedValue ?? 100;
  const committedTrashCandidates = context.actionCandidates.filter(
    (entry) =>
      entry.actionType === "trash_accessed_card" &&
      entry.sourceDefinitionId !== undefined &&
      commitment.knownTargetDefinitionIds.includes(entry.sourceDefinitionId) &&
      typeof commitment.trashBudget === "number" &&
      actionCreditCost(entry) <= commitment.trashBudget,
  );
  if (candidate.actionType === "decline_trash") {
    return committedTrashCandidates.length > 0
      ? (assessedValue ?? 0) - 200
      : (assessedValue ?? 100);
  }
  return committedTrashCandidates.some(
    (entry) => entry.actionId === candidate.actionId,
  )
    ? (assessedValue ?? 0) + 200
    : (assessedValue ?? 100);
}

function unscorableAgendaTrashValue(
  context: PlanSchedulerContext,
  candidate: ActionSemanticCandidate,
): number | undefined {
  const input = context.input;
  const view = input.playerView;
  const action = input.legalActions.find(
    (offer) => offer.actionId === candidate.actionId,
  );
  const p = action?.payload;
  const agenda = view.run?.accessedCard;
  if (
    !action ||
    p?.agendaTrashProgramReason !== "steal_cost_unaffordable" ||
    action.expiresAtStateVersion !== view.stateVersion ||
    action.costs.length !== 0 ||
    agenda?.known !== true ||
    agenda.type !== "agenda" ||
    action.source !== agenda.instanceId
  )
    return undefined;
  const source = view.own.rig?.find(
    (card) =>
      card.known &&
      card.controller === "runner" &&
      !card.maintenance &&
      card.instanceId === p.agendaTrashProgramId &&
      card.definitionId === p.agendaTrashProgramDefinitionId,
  );
  const rule =
    source?.definitionId === undefined
      ? undefined
      : planningCardByDefinitionId(source.definitionId)?.engine
          .runnerUtilityLongtail;
  if (
    source?.definitionId === undefined ||
    rule?.kind !== "trash_accessed_unscorable_agenda" ||
    canonicalCapabilityId(source.definitionId, rule.capabilityKey) !==
      p.agendaTrashProgramCapabilityId
  )
    return undefined;
  const gain = p.accessAgendaDeclineGainCredits;
  const payout =
    p.accessAgendaDeclineDefinitionId === agenda.definitionId &&
    typeof gain === "number" &&
    Number.isSafeInteger(gain) &&
    gain >= 0
      ? gain
      : 0;
  // This paid-steal failure denies the Corp a visible agenda without giving
  // up the same exact non-score payout. Normal steals retain priority.
  return Math.min(
    399,
    105 + 30 * payout + 20 * Math.max(1, agenda.agendaPoints ?? 0),
  );
}

export function actionCreditCost(candidate: ActionSemanticCandidate): number {
  return Math.max(0, candidate.costProfile.creditCost ?? 0);
}
