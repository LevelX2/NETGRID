import type { AiDecisionInput } from "@netgrid/shared";
import type { ActionSemanticCandidate } from "../../action-semantic-candidate-types";
import type { PlanActionDisposition } from "../../plans/plan-scheduler";
import type { RunnerRunTargetEvaluation } from "../../runner-run-target-evaluation";
import type { RunnerPressureSignal } from "../../plans/runner-tactical-plan-contracts";
import {
  runnerMatchesExactDirectRunEvaluation,
  runnerUnboundCentralDirectRunDispositionEvidence,
} from "./central-pressure-signals";

export function runnerCentralRunDispositions(params: {
  input: AiDecisionInput;
  candidates: readonly ActionSemanticCandidate[];
  runTargets: readonly RunnerRunTargetEvaluation[];
  signals: readonly RunnerPressureSignal[];
  forgoUnsafeRunCapacity: boolean;
  independentlyOwnedActionIds: ReadonlySet<string>;
  existingDispositions: readonly PlanActionDisposition[];
}): PlanActionDisposition[] {
  const {
    input,
    candidates,
    runTargets,
    signals,
    forgoUnsafeRunCapacity,
    independentlyOwnedActionIds,
  } = params;
  const disposedActionIds = new Set(
    params.existingDispositions.map(({ actionId }) => actionId),
  );
  const result: PlanActionDisposition[] = [];
  const add = (actionId: string, evidenceCode: string) => {
    result.push(nonproductiveCentralRun(actionId, evidenceCode));
    disposedActionIds.add(actionId);
  };
  for (const evaluation of runTargets) {
    if (
      forgoUnsafeRunCapacity ||
      disposedActionIds.has(evaluation.actionId) ||
      independentlyOwnedActionIds.has(evaluation.actionId)
    ) {
      continue;
    }
    if (
      evaluation.targetServerId === "hq" ||
      evaluation.targetServerId === "rd" ||
      evaluation.targetServerId === "archives"
    ) {
      const matchingSignals = signals.filter(
        (signal) => signal.serverId === evaluation.targetServerId,
      );
      const executableRoute = matchingSignals.some(
        (signal) =>
          signal.routePreparation === undefined &&
          signal.reachable &&
          signal.marginalValue > 0 &&
          signal.runActionIds?.includes(evaluation.actionId) === true &&
          (signal.runActionExclusions?.[evaluation.actionId]?.length ?? 0) ===
            0,
      );
      if (executableRoute) continue;
      const redirectBlock =
        evaluation.pathPassability === "blocked_by_run_start_redirect"
          ? evaluation.evidence.find((code) =>
              code.startsWith("runner_run_start_redirect_blocked:"),
            )
          : undefined;
      if (redirectBlock) {
        add(evaluation.actionId, redirectBlock);
        continue;
      }
      const exactExclusion = matchingSignals
        .map((signal) => signal.runActionExclusions?.[evaluation.actionId]?.[0])
        .find((evidence) => evidence !== undefined);
      if (exactExclusion !== undefined) {
        add(evaluation.actionId, exactExclusion);
        continue;
      }
      const boundSignal = matchingSignals.find(
        (signal) =>
          signal.runActionIds?.includes(evaluation.actionId) === true ||
          signal.runActionExclusions?.[evaluation.actionId] !== undefined ||
          (signal.preparationActionIds?.length ?? 0) > 0,
      );
      if (!boundSignal) {
        const exactDirectRunDisposition =
          runnerUnboundCentralDirectRunDispositionEvidence(
            input,
            candidates,
            evaluation,
          );
        if (exactDirectRunDisposition) {
          add(evaluation.actionId, exactDirectRunDisposition);
        }
        continue;
      }
      add(
        evaluation.actionId,
        (boundSignal.preparationActionIds?.length ?? 0) > 0
          ? `runner_central_run_deferred_to_bound_preparation:${evaluation.targetServerId}`
          : boundSignal.evidenceCode,
      );
      continue;
    }
  }
  return result;
}

function nonproductiveCentralRun(
  actionId: string,
  evidenceCode: string,
): PlanActionDisposition {
  return {
    actionId,
    evidenceCode,
    ownerModuleId: "runner.pressure_central",
    disposition: "explicitly_nonproductive",
  };
}

export function runnerDirectCentralRunDispositions({
  legalActions,
  candidates,
  signals,
  runTargets,
  admissibleRunWindowActionIds,
  existingDispositions,
}: {
  legalActions: AiDecisionInput["legalActions"];
  candidates: readonly ActionSemanticCandidate[];
  signals: readonly RunnerPressureSignal[];
  runTargets: readonly RunnerRunTargetEvaluation[];
  admissibleRunWindowActionIds: ReadonlySet<string>;
  existingDispositions: readonly PlanActionDisposition[];
}) {
  const dispositions: PlanActionDisposition[] = [];
  const disposedActionIds = new Set(
    existingDispositions.map((entry) => entry.actionId),
  );
  const activeRunActionIds = new Set(
    signals
      .filter((signal) => signal.reachable && signal.marginalValue > 0)
      .flatMap((signal) =>
        (signal.runActionIds ?? []).filter(
          (actionId) =>
            (signal.runActionExclusions?.[actionId]?.length ?? 0) === 0,
        ),
      ),
  );
  for (const candidate of candidates) {
    if (
      (candidate.semanticActionType !== "run.start" &&
        candidate.semanticActionType !== "run.make_run") ||
      activeRunActionIds.has(candidate.actionId) ||
      admissibleRunWindowActionIds.has(candidate.actionId) ||
      disposedActionIds.has(candidate.actionId)
    ) {
      continue;
    }
    const serverId = candidate.runProjectionSummary?.serverId;
    if (serverId !== "hq" && serverId !== "rd" && serverId !== "archives") {
      continue;
    }
    const evaluation = runTargets
      .filter(
        (entry) =>
          entry.actionId === candidate.actionId &&
          entry.targetServerId === serverId,
      )
      .sort(
        (left, right) =>
          right.score - left.score ||
          left.targetServerId.localeCompare(right.targetServerId),
      )[0];
    if (
      candidate.semanticActionType === "run.make_run" &&
      (!evaluation ||
        !runnerMatchesExactDirectRunEvaluation(
          legalActions,
          candidates,
          evaluation,
        ))
    )
      continue;
    const pressureSignal = signals.find(
      (signal) => signal.serverId === serverId,
    );
    const exclusion = pressureSignal?.runActionExclusions?.[
      candidate.actionId
    ]?.find((evidenceCode) => evidenceCode.startsWith("recommendation:"));
    disposedActionIds.add(candidate.actionId);
    dispositions.push(
      nonproductiveCentralRun(
        candidate.actionId,
        evaluation
          ? `runner_central_run_not_active_pressure_route:${serverId}:${evaluation.pathPassability}:${evaluation.recommendation}:${exclusion ?? "no_executable_route"}`
          : `runner_central_run_missing_exact_target_projection:${serverId}`,
      ),
    );
  }
  for (const action of legalActions) {
    if (
      action.type !== "trigger_ability" ||
      (action.payload?.abilityId ?? action.payload?.runnerAbility) !==
        "decline_successful_run_extra_run"
    ) {
      continue;
    }
    dispositions.push(
      nonproductiveCentralRun(
        action.actionId,
        "runner_successful_run_extra_run_declined_by_central_pressure",
      ),
    );
  }
  return { activeRunActionIds, dispositions };
}

function runnerCandidateStartsBoundCentralRun(
  candidate: ActionSemanticCandidate,
): boolean {
  return (
    candidate.actionType === "play_event" &&
    candidate.functionalEffects?.some(
      (effect) =>
        effect.kind === "future_run_effect" &&
        effect.scope === "runner" &&
        effect.target === "make_hq_or_rnd_run" &&
        effect.timing === "action",
    ) === true
  );
}

export function runnerInactiveBoundCentralRunEvidence(
  candidate: ActionSemanticCandidate,
  activeRunActionIds: ReadonlySet<string>,
  runTargets: readonly RunnerRunTargetEvaluation[],
): string | undefined {
  if (
    !runnerCandidateStartsBoundCentralRun(candidate) ||
    activeRunActionIds.has(candidate.actionId)
  )
    return;
  const best = runTargets
    .filter((evaluation) => evaluation.actionId === candidate.actionId)
    .sort(
      (left, right) =>
        right.score - left.score ||
        left.targetServerId.localeCompare(right.targetServerId),
    )[0];
  return best
    ? `runner_bound_central_run_not_active_pressure_route:${best.targetServerId}:${best.pathPassability}:${best.recommendation}`
    : "runner_bound_central_run_missing_exact_target_projection";
}
