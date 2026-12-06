import type { AiDecisionInput } from "@netgrid/shared";
import type { CorpScoreProjectSignal } from "../../plans/corp-score-contracts";
import type { PriorityClass } from "../../plans/plan-assessment";
import { PlanResolutionFailure } from "../../plans/plan-resolution-failure";

/** Current protection is a liquidity obligation, independently of future score
 * funding. Higher-priority work can preempt it through the existing planner. */
export function corpAgendaSafekeepingCreditReserve(
  input: AiDecisionInput,
  projects: readonly CorpScoreProjectSignal[],
  priority: PriorityClass,
): number | undefined {
  if (
    input.playerView.timingPoint !== "corp_action.main" ||
    priority === "P1" ||
    priority === "P2"
  )
    return undefined;
  const iceCredits = new Map<string, number>();
  let otherProtection = 0;
  let present = false;
  for (const project of projects) {
    const proof = project.safekeeping;
    if (!proof || project.phase !== "hold_safekept_agenda") continue;
    // An ordinary expiring conversion may preempt nonterminal custody, but
    // cannot spend the protection of an agenda that would end the match.
    if (
      priority === "P3" &&
      project.agendaPoints <
        input.playerView.agendaPointsToWin -
          input.playerView.opponent.agendaPoints
    )
      continue;
    if (proof.observedAtStateVersion !== input.playerView.stateVersion) {
      throw new PlanResolutionFailure("stale_or_future_action_reference", {
        side: input.side,
        stateVersion: input.playerView.stateVersion,
        timingPoint: input.playerView.timingPoint,
        legalActionTypes: [],
        owner: "resource_ledger",
        removalCondition:
          "Requote current agenda custody before reserving its protection money.",
      });
    }
    present = true;
    for (const cost of proof.protection.selectedRezCosts)
      iceCredits.set(cost.iceInstanceId, cost.credits);
    otherProtection = Math.max(
      otherProtection,
      proof.protection.totalScoreReserveCredits,
    );
  }
  return present
    ? otherProtection +
        [...iceCredits.values()].reduce((sum, credits) => sum + credits, 0)
    : undefined;
}
