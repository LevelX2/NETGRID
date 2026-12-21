import { visibleInstalledRoot } from "../../runtime/visible-server-cards";
import { visibleRunnerPathTraceContext } from "../../run-analysis/trace-rules-profile-planning";
import type { AiDecisionInput } from "@netgrid/shared";

import type { ActionSemanticCandidate } from "../../action-semantic-candidate-types";
import {
  assessKnownRezzedIcePath,
  runnerRunPathCreditBudgetWithVisiblePools,
} from "../../visible-run-analysis";
import { runnerActionRequiresTargetedIceTrashPlan } from "../../runtime/runner-targeted-ice-trash-plan";
import { runnerAgendaStealCreditRequirement } from "../../run-analysis/runner-agenda-steal-cost";

export const SOCIAL_ENGINEERING_DEFINITION_ID = 323;

export type RunnerTargetedBypassCommitment = {
  kind: "targeted_bypass_run";
  sourceActionId: string;
  sourceCardInstanceId: string;
  sourceDefinitionId: typeof SOCIAL_ENGINEERING_DEFINITION_ID;
  plannedAtStateVersion: number;
  ownerModuleId: "runner.pressure_central" | "runner.contest_remote";
  ownerDedupeKey: string;
  serverId: string;
  icePosition: number;
  visibleIceInstanceId: string;
  intendedHiddenAmount: number;
  guessOutcome: "opponent_choice_unobserved";
  evidenceCodes: string[];
};

export type RunnerTargetedBypassChoiceContinuation =
  RunnerTargetedBypassCommitment & {
    family: "runner_targeted_bypass";
    selectedActionId: string;
    selectedAtStateVersion: number;
  };

export type RunnerTargetedBypassPlanTarget = {
  ownerModuleId: RunnerTargetedBypassCommitment["ownerModuleId"];
  ownerDedupeKey: string;
  serverId: string;
  payoffValue: number;
  knownAgendaThreat?: boolean;
};

export function runnerActionRequiresTargetedBypassPlan(
  candidate: ActionSemanticCandidate,
): boolean {
  return (
    candidate.actorSide === "runner" &&
    candidate.semanticActionType === "play.runner_event" &&
    runnerDefinitionRequiresTargetedBypassPlan(candidate.sourceDefinitionId)
  );
}

export function runnerDefinitionRequiresTargetedBypassPlan(
  definitionId: number | undefined,
): boolean {
  return definitionId === SOCIAL_ENGINEERING_DEFINITION_ID;
}

export function runnerGenericDevelopmentMayOwnAction(
  candidate: ActionSemanticCandidate,
): boolean {
  return (
    !runnerActionRequiresTargetedBypassPlan(candidate) &&
    !runnerActionRequiresTargetedIceTrashPlan(candidate) &&
    !runnerCandidateStartsRun(candidate) &&
    candidate.tagEffectProfile?.acuteTagRemoval !== true &&
    !(
      candidate.actionType === "play_event" &&
      candidate.costProfile.additionalCosts.includes("trashInstalledCardId")
    )
  );
}

function runnerCandidateStartsRun(candidate: ActionSemanticCandidate): boolean {
  return (
    candidate.actorSide === "runner" &&
    candidate.semanticActionType === "play.runner_event" &&
    candidate.runProjectionSummary?.serverId !== undefined &&
    (candidate.functionalEffects ?? []).some(
      (effect) =>
        effect.kind === "future_run_effect" && effect.target === "make_run",
    )
  );
}

export function runnerTargetedBypassPlanCommitment(params: {
  input: AiDecisionInput;
  candidate: ActionSemanticCandidate;
  planTargets: readonly RunnerTargetedBypassPlanTarget[];
}): RunnerTargetedBypassCommitment | undefined {
  const { input, candidate } = params;
  if (
    input.side !== "runner" ||
    !runnerActionRequiresTargetedBypassPlan(candidate) ||
    !candidate.sourceCardInstanceId ||
    candidate.costProfile.creditCost === undefined
  ) {
    return undefined;
  }
  const eventCreditCost = candidate.costProfile.creditCost;
  const projectedCredits = Math.max(
    0,
    input.playerView.own.credits - Math.max(0, eventCreditCost),
  );
  // A sole legal hidden amount is trivially guessable. With several amounts
  // the opponent response remains unobserved; reserve the smallest full loss.
  if (projectedCredits < 3) return undefined;
  const intendedHiddenAmount = 2;
  const rig = input.playerView.own.rig ?? [];
  const routes = params.planTargets.flatMap((target) => {
    if (target.payoffValue < 120) return [];
    const server = input.playerView.servers.find(
      (candidateServer) => candidateServer.id === target.serverId,
    );
    if (!server || server.ice.length === 0) return [];
    if (
      target.ownerModuleId === "runner.contest_remote" &&
      target.knownAgendaThreat !== true &&
      server.root.length === 0
    ) {
      return [];
    }
    const originalPathFullyVisible = server.ice.every(
      (ice) => ice.known !== false && ice.rezzed === true,
    );
    const originalPath = assessKnownRezzedIcePath(
      server.ice,
      rig,
      runnerRunPathCreditBudgetWithVisiblePools(
        input.playerView.own.credits,
        rig,
      ),
      visibleInstalledRoot(server),
      input.playerView.opponent.credits,
      visibleRunnerPathTraceContext(input),
    );
    return server.ice.flatMap((ice, icePosition) => {
      const remainingIce = server.ice.filter(
        (_candidateIce, candidatePosition) => candidatePosition !== icePosition,
      );
      if (
        remainingIce.some(
          (remaining) => remaining.known === false || remaining.rezzed !== true,
        )
      ) {
        return [];
      }
      const remainingPath = assessKnownRezzedIcePath(
        remainingIce,
        rig,
        runnerRunPathCreditBudgetWithVisiblePools(projectedCredits, rig),
        visibleInstalledRoot(server),
        input.playerView.opponent.credits,
        visibleRunnerPathTraceContext(input),
      );
      if (
        !remainingPath.canReachAccess ||
        (remainingPath.unavoidableVisibleIceHazardCount ?? 0) > 0
      ) {
        return [];
      }
      if (
        target.ownerModuleId === "runner.contest_remote" &&
        target.knownAgendaThreat
      ) {
        const stealCost = runnerAgendaStealCreditRequirement(
          input,
          target.serverId,
        );
        if (
          stealCost === undefined ||
          remainingPath.creditsAfterPath < stealCost
        )
          return [];
      }
      const eventCost = Math.max(0, eventCreditCost);
      const originalPathProvenBlocked =
        originalPathFullyVisible && !originalPath.canReachAccess;
      const guaranteedVisibleBreakSavings = Math.max(
        0,
        (originalPath.visibleBreakCost ?? 0) -
          (remainingPath.visibleBreakCost ?? 0),
      );
      const minimumMaterialSavings = eventCost + intendedHiddenAmount + 2;
      if (!originalPathProvenBlocked) return [];
      const routeNetValue =
        target.payoffValue -
        (eventCost +
          intendedHiddenAmount +
          Math.max(0, remainingPath.visibleBreakCost ?? 0)) *
          10;
      if (routeNetValue <= 0) return [];
      return [
        {
          commitment: {
            kind: "targeted_bypass_run" as const,
            sourceActionId: candidate.actionId,
            sourceCardInstanceId: candidate.sourceCardInstanceId!,
            sourceDefinitionId:
              SOCIAL_ENGINEERING_DEFINITION_ID as typeof SOCIAL_ENGINEERING_DEFINITION_ID,
            plannedAtStateVersion: input.playerView.stateVersion,
            ownerModuleId: target.ownerModuleId,
            ownerDedupeKey: target.ownerDedupeKey,
            serverId: target.serverId,
            icePosition,
            visibleIceInstanceId: ice.instanceId,
            intendedHiddenAmount,
            guessOutcome: "opponent_choice_unobserved" as const,
            evidenceCodes: [
              "runner_targeted_bypass_preflight:complete",
              `runner_targeted_bypass_owner:${target.ownerModuleId}`,
              `runner_targeted_bypass_server:${target.serverId}`,
              `runner_targeted_bypass_ice_position:${icePosition}`,
              `runner_targeted_bypass_original_path_blocked:${originalPathProvenBlocked}`,
              `runner_targeted_bypass_guaranteed_savings:${guaranteedVisibleBreakSavings}`,
              `runner_targeted_bypass_required_savings:${minimumMaterialSavings}`,
              `runner_targeted_bypass_hidden_amount:${intendedHiddenAmount}`,
              "runner_targeted_bypass_guess_outcome:opponent_choice_unobserved",
              `runner_targeted_bypass_remaining_path_cost:${remainingPath.visibleBreakCost ?? 0}`,
              `runner_targeted_bypass_route_net_value:${routeNetValue}`,
            ],
          },
          score: routeNetValue - remainingIce.length,
        },
      ];
    });
  });
  return routes.sort(
    (left, right) =>
      right.score - left.score ||
      left.commitment.ownerModuleId.localeCompare(
        right.commitment.ownerModuleId,
      ) ||
      left.commitment.ownerDedupeKey.localeCompare(
        right.commitment.ownerDedupeKey,
      ) ||
      left.commitment.serverId.localeCompare(right.commitment.serverId) ||
      left.commitment.icePosition - right.commitment.icePosition,
  )[0]?.commitment;
}
