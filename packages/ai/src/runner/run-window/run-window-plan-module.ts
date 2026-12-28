import { runnerAssessedCandidates } from "../../plans/runner-assessed-candidates";
import type { LegalAction } from "@netgrid/shared";
import { currentLegalActionsById } from "../../actions/current-legal-action";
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
  matchesRunnerRoute,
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

const routes = runnerAssessedCandidates(runWindowCandidates);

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
      const candidates = routes.assess(context, current.signal);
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
        candidates: routes.materialize(context, current.signal),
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
  const actions = currentLegalActionsById(context.input);
  const admitted = context.actionCandidates.filter(
    (candidate) =>
      signal.semanticActionTypes.includes(candidate.semanticActionType) &&
      signal.actionAssessments?.[candidate.actionId]?.admissible === true &&
      matchesRunnerRoute(actions.get(candidate.actionId), candidate) &&
      (!stepTarget ||
        candidate.runProjectionSummary?.serverId === stepTarget ||
        signal.actionAssessments?.[candidate.actionId]?.binding !== undefined ||
        candidate.semanticActionType.startsWith("access.")),
  );
  const commitment = signal.accessCommitment;
  // A declined or stale trash action cannot fund a commitment or penalize declining.
  const budget = commitment?.trashBudget;
  const committed =
    commitment?.intendedAction === "trash" && typeof budget === "number"
      ? admitted.filter((entry) => {
          if (
            entry.actionType !== "trash_accessed_card" ||
            entry.sourceDefinitionId === undefined ||
            !commitment.knownTargetDefinitionIds.includes(
              entry.sourceDefinitionId,
            )
          )
            return false;
          const offer = signal.actionAssessments?.[entry.actionId]?.accessTrash;
          return offer
            ? offer.recommendation === "trash" &&
                offer.generalCreditCost <= budget
            : actionCreditCost(entry) <= budget;
        })
      : [];
  return admitted.map((candidate) => ({
    candidate,
    stepValue: runWindowCandidateValue(
      context,
      candidate,
      actions.get(candidate.actionId)!,
      committed,
      commitment,
      signal.safetyIntent,
      signal.encounterIntent,
      signal.actionAssessments?.[candidate.actionId]?.value,
    ),
  }));
}

function runWindowCandidateValue(
  context: PlanSchedulerContext,
  candidate: ActionSemanticCandidate,
  action: LegalAction,
  committedTrashCandidates: readonly ActionSemanticCandidate[],
  commitment: RunnerRunAccessCommitmentSignal | undefined,
  safetyIntent?: RunnerRunWindowSignal["safetyIntent"],
  encounterIntent?: RunnerRunWindowSignal["encounterIntent"],
  assessedValue?: number,
): number {
  if (safetyIntent === "jack_out") {
    if (runnerRunExitAction(action)) return (assessedValue ?? 0) + 5_000;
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
    const score = unscorableAgendaTrashValue(context, action);
    if (score !== undefined) return score;
  }

  if (candidate.actionType === "decline_trash") {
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
  if (candidate.actionType === "decline_trash") {
    return committedTrashCandidates.length > 0
      ? (assessedValue ?? 0) - 200
      : (assessedValue ?? 100);
  }
  return committedTrashCandidates.includes(candidate)
    ? (assessedValue ?? 0) + 200
    : (assessedValue ?? 100);
}

function unscorableAgendaTrashValue(
  context: PlanSchedulerContext,
  action: LegalAction,
): number | undefined {
  const view = context.input.playerView;
  const p = action.payload;
  const agenda = view.run?.accessedCard;
  if (
    p?.agendaTrashProgramReason !== "steal_cost_unaffordable" ||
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
