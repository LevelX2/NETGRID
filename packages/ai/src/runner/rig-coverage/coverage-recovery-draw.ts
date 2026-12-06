import type { AiDecisionInput } from "@netgrid/shared";
import type { DeckCapabilityProfile } from "../../deck-capabilities";
import type { RunnerCoverageGapSignal } from "../../plans/runner-coverage-contracts";
import type { RunnerRunTargetEvaluation } from "../../runner-run-target-evaluation";
import { runnerBreakerCapabilityCoversRole } from "./coverage-card-facts";

/** Funding admits a concrete answer draw; the owner still enforces turn cadence. */
export function runnerFundedKnownCoverageRecoveryDraw(
  input: AiDecisionInput,
  capabilities: DeckCapabilityProfile,
  requiredRole: RunnerCoverageGapSignal["requiredRole"],
  target: Pick<RunnerRunTargetEvaluation, "targetServerId" | "pathPassability">,
  minimumCreditFloor: number,
): boolean {
  if (
    target.pathPassability !== "blocked_missing_coverage" ||
    input.playerView.own.stackOrRdCount <= 0 ||
    input.playerView.own.clicks <= 0 ||
    !input.playerView.servers
      .find((server) => server.id === target.targetServerId)
      ?.ice.some((ice) => ice.known && ice.rezzed)
  )
    return false;
  const answers =
    capabilities.runner?.breakerInventory.filter((breaker) =>
      runnerBreakerCapabilityCoversRole(breaker, requiredRole),
    ) ?? [];
  if (
    input.playerView.own.gripOrHq.some((card) =>
      answers.some((answer) => answer.cardId === card.definitionId),
    )
  )
    return false;
  return answers.some(
    (answer) =>
      answer.installCost !== undefined &&
      input.playerView.own.credits >= answer.installCost + minimumCreditFloor,
  );
}
