import { visibleInstalledRoot } from "../../runtime/visible-server-cards";
import { assessKnownRezzedIcePath } from "../../visible-run-analysis";
import { currentRunRemainingIce } from "../../runtime/current-encounter";
import { runnerRunWindowCreditBudget } from "../../runtime/runner-fort-pass-toll";
import { currentRunPathContext } from "../../run-analysis/current-run-path-context";
import type { AiDecisionInput, LegalAction } from "@netgrid/shared";
import { currentProgramPreservationQuote } from "../../actions/runner-program-preservation-quote";
import { runnerKnownRemoteAccessPayoff } from "../../runtime/runner-known-access-payoff-context";
import { engineQuoteContractFailure } from "../../actions/engine-quote-contract-failure";

/** Current Run owner compares the real payment with every supported opponent
 * removal. A retained program cannot outrank an otherwise available known goal. */
export function programPreservationAssessment(
  input: AiDecisionInput,
  action: LegalAction,
) {
  const q = currentProgramPreservationQuote(input, action);
  if (!q?.complete) return;
  const compare = (candidate: LegalAction) => {
    const quote = currentProgramPreservationQuote(input, candidate);
    if (!quote?.complete) return;
    const assessments = quote.outcomes.map((outcome) => {
      const {
        encounteredIce: _previousEncounter,
        approachedIce: _previousApproach,
        runnerRunTemporaryCredits: _previousTemporaryCredits,
        ...unchangedRun
      } = input.playerView.run!;
      const { timingPoint, ...runAfter } = outcome.runAfter;
      const projected: AiDecisionInput = {
        ...input,
        // Native continuation facts certify the completed packet, not future
        // offers. Do not retain the old Continue's unresolved subroutine IDs.
        legalActions: [],
        playerView: {
          ...input.playerView,
          legalActions: [],
          timingPoint,
          run: { ...unchangedRun, ...runAfter },
          own: { ...input.playerView.own, ...outcome.after.own },
          opponent: {
            ...input.playerView.opponent,
            credits: outcome.after.corpCredits,
          },
          servers: outcome.after.servers,
        },
      };
      const remaining = currentRunRemainingIce(projected),
        server = projected.playerView.servers.find(
          (s) => s.id === projected.playerView.run!.attackedServerId,
        );
      if (!server)
        throw engineQuoteContractFailure(
          action,
          "Retain the attacked server in every native program-preservation board.",
        );
      const path = assessKnownRezzedIcePath(
        remaining,
        projected.playerView.own.rig ?? [],
        runnerRunWindowCreditBudget(projected),
        visibleInstalledRoot(server),
        projected.playerView.opponent.credits,
        currentRunPathContext(projected),
      );
      // The fresh native position and pools let the shared payoff owner price
      // only the remaining path, including every still-unpaid inner layer.
      const payoff = runnerKnownRemoteAccessPayoff(projected, server.id);
      const knownPath =
        remaining.every((c) => c.known && c.rezzed && c.effectiveRunQuote) &&
        !path.conditionalRiskReasons?.length &&
        !path.conditionalAccessReasons?.length;
      return {
        payoff,
        knownPath,
        reachesAccess: path.canReachAccess,
        lost: outcome.lostProgramInstanceIds.length,
      };
    });
    return {
      known: assessments.every(
        (a) =>
          a.knownPath &&
          a.payoff.payoff !== "unknown" &&
          a.payoff.payoff !== "changed",
      ),
      reachesGoal: assessments.every(
        (a) => a.reachesAccess && a.payoff.contestable,
      ),
      retainsPrograms: assessments.every((a) => a.lost === 0),
    };
  };
  const current = compare(action);
  if (!current) return;
  const others = input.legalActions.filter(
    (a) => a !== action && a.runnerProgramPreservationQuote,
  );
  if (
    current.known &&
    !current.reachesGoal &&
    others.some((a) => {
      const other = compare(a);
      return other?.known && other.reachesGoal;
    })
  )
    return {
      admissible: false as const,
      evidenceCodes: ["runner_program_preservation_payment_loses_known_goal"],
    };
  // Prefer proven retention only when it does not sacrifice a better known goal.
  if (
    !current.retainsPrograms &&
    others.some((a) => {
      const other = compare(a);
      return (
        other?.retainsPrograms &&
        ((!current.known && !other.known) ||
          (other.known && (!current.reachesGoal || other.reachesGoal)))
      );
    })
  )
    return {
      admissible: false as const,
      evidenceCodes: [
        "runner_program_preservation_retention_without_known_goal_loss",
      ],
    };
  return {
    admissible: true as const,
    evidenceCodes: ["runner_program_preservation_native_outcomes_compared"],
  };
}
