import type { AiDecisionInput, LegalAction } from "@netgrid/shared";
import type { ActionSemanticCandidate } from "../../action-semantic-candidate-types";
import type { RunnerRunWindowActionAssessment } from "../../plans/runner-tactical-plan-contracts";
import { actionMatchesCurrentDecision } from "../../actions/current-legal-action";
import { archivesIsKnownWithoutAgenda } from "../../runtime/visible-server-agenda-facts";

/** The existing run owner compares a whole-breach information replacement
 * with the current access route, using only visible information. */
export function runnerPrivateLookReplacement(
  input: AiDecisionInput,
  candidate: ActionSemanticCandidate,
): LegalAction | undefined {
  const run = input.playerView.run;
  const action = input.legalActions.find(
    (a) => a.actionId === candidate.actionId,
  );
  if (
    !run ||
    input.side !== "runner" ||
    !action ||
    !actionMatchesCurrentDecision(input, action) ||
    action.type !== "activated_card_ability" ||
    candidate.abilityBindingMethod !== "canonical_capability_id" ||
    action.source !== candidate.sourceCardInstanceId ||
    action.payload?.cardImplementationAbilityTiming !== "access_start" ||
    action.payload.cardImplementationAbilityId !== candidate.abilityId ||
    !candidate.functionalEffects?.some(
      (e) =>
        e.kind === "access_replacement" &&
        e.target === "private_look" &&
        e.scope === run.attackedServerId,
    ) ||
    !candidate.functionalEffects.some(
      (e) => e.kind === "hq_info" && e.scope === "hq",
    ) ||
    !input.playerView.own.rig?.some(
      (c) => c.instanceId === action.source && c.maintenance !== true,
    )
  )
    return undefined;
  return action;
}

export function runnerPrivateLookReplacementAssessment(
  input: AiDecisionInput,
  candidate: ActionSemanticCandidate,
): RunnerRunWindowActionAssessment | undefined {
  const action = runnerPrivateLookReplacement(input, candidate);
  if (!action) return undefined;
  // A free look is useful when Archives have no known agenda and no installed
  // root target. Unknown discarded cards retain their ordinary access route.
  const archives = input.playerView.servers.find((s) => s.id === "archives");
  const noRootTarget =
    archives?.root.length === input.playerView.opponent.discardCount;
  const preferInformation =
    input.playerView.opponent.handCount > 0 &&
    input.playerView.run?.attackedServerId === "archives" &&
    archivesIsKnownWithoutAgenda(input) &&
    noRootTarget &&
    action.costs.every((c) => (c.credits ?? 0) === 0 && (c.clicks ?? 0) === 0);
  return {
    admissible: preferInformation,
    binding: "current_window",
    value: preferInformation ? 500 : 0,
    evidenceCodes: [
      preferInformation
        ? "runner_private_look_replaces_empty_archives_payoff"
        : "runner_private_look_preserves_access_or_has_no_information",
      "runner_private_look_current_capability_bound",
    ],
  };
}
