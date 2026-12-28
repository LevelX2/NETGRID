import { runnerAssessedCandidates } from "../../plans/runner-assessed-candidates";
import { currentLegalActionsById } from "../../actions/current-legal-action";
import type {
  PlanMaterialization,
  PlanModule,
  PlanSchedulerContext,
} from "../../plans/plan-scheduler";
import {
  runnerTacticalAssessment as assessment,
  domain,
  exactRunnerParentSupportResourceGaps,
  runnerTacticalAvailableCandidates,
  matchesRunnerRoute,
  runnerPreparationCandidates,
  runnerTacticalProposal as proposal,
  state,
} from "../../plans/runner-tactical-module-support";
import { RunnerRemoteContestSignal } from "../../plans/runner-tactical-plan-contracts";
import type { RemoteExposeChoiceBinding } from "./remote-expose-choice";
import { currentCorpDeckRecoveryImpact } from "../../access/corp-deck-recovery-impact";
type RemoteState = {
  kind: "remote_contest";
  signal: RunnerRemoteContestSignal;
  remoteExposeChoice?: RemoteExposeChoiceBinding;
};

const routes = runnerAssessedCandidates(remoteCandidates);

export function remoteContestModule(): PlanModule {
  return {
    moduleId: "runner.contest_remote",
    side: "runner",
    discover: (context) =>
      domain(context).remoteContests.map((signal) => {
        const candidates = remoteCandidates(context, signal);
        return proposal(
          "runner.contest_remote",
          signal.contestId,
          { kind: "remote_contest", signal } satisfies RemoteState,
          remotePriority(signal),
          [],
          { kind: "server", id: signal.serverId },
          (signal.supportNeedId !== undefined ||
            (signal.reachable && candidates.length > 0)) &&
            signal.marginalValue > 0,
          signal.evidenceCode,
        );
      }),
    assess: (instance, context, portfolio) => {
      const current = state<RemoteState>(instance);
      const priorityClass = remotePriority(current.signal);
      const routeExists =
        current.signal.reachable &&
        current.signal.marginalValue > 0 &&
        routes.hasRoute(context, current.signal);
      const resourceGaps = exactRunnerParentSupportResourceGaps(
        context,
        instance,
        current.signal.supportNeedId,
        routeExists,
      );
      const result = assessment(
        instance,
        priorityClass,
        routeExists,
        current.signal.marginalValue,
        portfolio.executorInstanceId,
        current.signal.knownAgendaThreat || current.signal.terminalPatternThreat
          ? "score_threat"
          : undefined,
        current.signal.certifiedAgendaSubtypeVictory
          ? "rules_proven"
          : current.signal.routePreparation === "targeted_bypass"
            ? "belief_supported"
            : current.signal.terminalPatternThreat
              ? "robust_but_reactive"
              : "visible_state_forced",
        resourceGaps,
      );
      if (priorityClass === "P4") {
        const commitment = current.signal.accessCommitment;
        const deckRecoveryDenial =
          commitment?.intendedAction === "trash" &&
          context.input.playerView.servers
            .find((s) => s.id === current.signal.serverId)
            ?.root.some(
              (card) =>
                card.definitionId !== undefined &&
                commitment.knownTargetDefinitionIds.includes(
                  card.definitionId,
                ) &&
                currentCorpDeckRecoveryImpact(context.input, card) !==
                  undefined,
            ) === true;
        result.intentFit = deckRecoveryDenial ? "aligned" : "tactical_override";
        if (deckRecoveryDenial)
          result.evidenceCodes = [
            ...result.evidenceCodes,
            "runner_remote_current_deck_recovery_denial_aligns_win_condition",
          ];
      }
      if (!routeExists && current.signal.supportNeedId) {
        result.blockers = [
          {
            code: "waiting_for_bound_funding_support",
            owner: "plan_module",
            removable: true,
            resumeCondition: { code: current.signal.supportNeedId },
          },
        ];
      }
      return result;
    },
    materialize: (instance, _assessment, context) => {
      const current = state<RemoteState>(instance);
      const candidates = routes.materialize(context, current.signal);
      if (current.signal.remoteExposePreparation) {
        current.remoteExposeChoice = {
          ...current.signal.remoteExposePreparation,
          family: "runner_remote_expose",
          serverId: current.signal.serverId,
        };
      }
      return {
        step: {
          stepId: `${instance.instanceId}:contest`,
          capability: {
            capabilityId: "contest_remote",
            semanticActionTypes: [
              ...new Set(
                candidates.map(
                  (candidate) => candidate.candidate.semanticActionType,
                ),
              ),
            ],
          },
          ...(current.signal.routePreparation
            ? {}
            : {
                target: {
                  kind: "server" as const,
                  id: current.signal.serverId,
                },
              }),
          purpose: current.signal.accessCommitment?.fortIceTrashObjective
            ? `Resolve successful-run ICE removal on ${current.signal.serverId}.`
            : `Contest visible remote ${current.signal.serverId}.`,
        },
        candidates,
      };
    },
  };
}

function remotePriority(
  signal: RunnerRemoteContestSignal,
): "P1" | "P2" | "P3" | "P4" | "P6" {
  if (signal.certifiedAgendaSubtypeVictory) return "P1";
  if (
    (signal.knownAgendaThreat || signal.terminalPatternThreat) &&
    signal.routePreparation !== "targeted_bypass"
  )
    return "P2";
  if (signal.expiringAgendaAccessPayoff) return "P3";
  return signal.constrainedActionCapacity ? "P6" : "P4";
}

function remoteCandidates(
  context: PlanSchedulerContext,
  signal: RunnerRemoteContestSignal,
): PlanMaterialization["candidates"] {
  if (signal.routePreparation && signal.routePreparation !== "release_run_lock")
    return runnerPreparationCandidates(
      context,
      signal.preparationActionIds,
      signal.marginalValue,
    );
  if (!signal.reachable || signal.marginalValue <= 0) return [];
  const actions = currentLegalActionsById(context.input);
  const target =
    signal.routePreparation === "release_run_lock"
      ? undefined
      : signal.serverId;
  return runnerTacticalAvailableCandidates(context).flatMap((candidate) => {
    const route = signal.runActionAssessments[candidate.actionId];
    if (
      route?.verdict !== "executable" ||
      !matchesRunnerRoute(actions.get(candidate.actionId), candidate, target)
    )
      return [];
    return [{ candidate, stepValue: route.stepValue }];
  });
}
