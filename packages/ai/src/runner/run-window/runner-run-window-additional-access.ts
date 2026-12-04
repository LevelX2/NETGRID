import type {
  RunnerPressureSignal,
  RunnerRemoteContestSignal,
  RunnerRunWindowActionAssessment,
} from "../../plans/runner-tactical-plan-contracts";
import type { ActionSemanticCandidate } from "../../action-semantic-candidate-types";

type RunnerRunOriginPurpose =
  | RunnerPressureSignal["purpose"]
  | RunnerRemoteContestSignal["purpose"];

export function runnerCandidateHasVisibleAdditionalAccessEffect(
  candidate: ActionSemanticCandidate,
): boolean {
  return (
    // A run-start ability carries its future access payoff into the new run.
    // It belongs to the run's initiating owner, not the current access window.
    !candidate.functionalEffects?.some(
      (effect) =>
        effect.kind === "future_run_effect" && effect.target === "make_run",
    ) &&
    candidate.sourceKind === "card" &&
    (candidate.actionType === "activated_card_ability" ||
      candidate.actionType === "trigger_ability") &&
    candidate.runAccessDecisionModel?.coverageStatus === "covered" &&
    candidate.runAccessDecisionModel.payoffs.includes("additional_access")
  );
}

export function assessRunnerAdditionalAccessRunWindowAction(params: {
  candidate: ActionSemanticCandidate;
  activeServerId: string | undefined;
  runOriginPurpose: RunnerRunOriginPurpose | undefined;
}): RunnerRunWindowActionAssessment | undefined {
  if (!runnerCandidateHasVisibleAdditionalAccessEffect(params.candidate)) {
    return undefined;
  }
  if (!params.activeServerId) {
    return {
      admissible: false,
      evidenceCodes: ["runner_additional_access_requires_visible_active_run"],
    };
  }
  const scopedServers = runnerAdditionalAccessEffectServerScopes(
    params.candidate,
  );
  if (scopedServers.length === 0) {
    return {
      admissible: false,
      evidenceCodes: ["runner_additional_access_effect_server_scope_unknown"],
    };
  }
  if (!scopedServers.includes(params.activeServerId)) {
    return {
      admissible: false,
      evidenceCodes: [
        `runner_additional_access_effect_server_mismatch:${params.activeServerId}`,
        `runner_additional_access_effect_scopes:${scopedServers.join(",")}`,
      ],
    };
  }
  const parentEvidence =
    params.runOriginPurpose === "multiaccess"
      ? ["runner_additional_access_parent_purpose:multiaccess"]
      : [
          "runner_additional_access_exact_engine_window_parent",
          `runner_additional_access_prior_parent_purpose:${params.runOriginPurpose ?? "unknown"}`,
        ];
  return {
    admissible: true,
    value: 500,
    evidenceCodes: [
      "runner_visible_additional_access_effect_plan_admissible",
      `runner_additional_access_effect_server:${params.activeServerId}`,
      ...parentEvidence,
      "runner_additional_access_current_engine_legal_route_funded",
      "runner_additional_access_positive_effect_preferred_over_continue",
    ],
  };
}

function runnerAdditionalAccessEffectServerScopes(
  candidate: ActionSemanticCandidate,
): string[] {
  const scopes = new Set<string>();
  const modelServerId = candidate.runAccessDecisionModel?.serverId;
  if (modelServerId) scopes.add(modelServerId);
  for (const target of candidate.effectTargets ?? []) {
    const match = /^access\.(hq|rnd|archives)(?:[._]|$)/u.exec(target);
    if (!match?.[1]) continue;
    scopes.add(match[1] === "rnd" ? "rd" : match[1]);
  }
  return [...scopes].sort();
}
