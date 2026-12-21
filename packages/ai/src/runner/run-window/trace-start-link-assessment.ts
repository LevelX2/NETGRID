import { visibleInstalledRoot } from "../../runtime/visible-server-cards";
import type {
  AiDecisionInput,
  VisibleTraceStartReactionQuote,
} from "@netgrid/shared";
import { visibleRunnerTraceSupport } from "../../run-analysis/visible-run-hazards";
import { assessKnownRezzedIcePath } from "../../visible-run-analysis";
import { currentRunRemainingIce } from "../../runtime/current-encounter";
import { currentRunPathContext } from "../../run-analysis/current-run-path-context";
import { runnerEncounterCreditBudgetForInput } from "../../runtime/runner-encounter-credit-budget";
import { runnerRunPathCreditBudgetAfterEncounter } from "../../run-analysis/visible-run-credit-budget";

/** Existing Trace/Run owner: source shutdown, jointly needed copies and the
 * minimum ordinary bid reserve are evaluated on the same fresh Engine board. */
export function selectTraceStartLinkPayment(
  input: AiDecisionInput,
  quote: VisibleTraceStartReactionQuote,
  requiredStrength: number,
): VisibleTraceStartReactionQuote["options"][number] | undefined {
  if (!quote.linkPayments.complete) return;
  const run = input.playerView.run;
  const immediateSurvival =
    quote.successOutcome.complete && quote.successOutcome.allOutcomesFlatline;
  return quote.linkPayments.options
    .filter((payment) => {
      const board = payment.after;
      if (!board.own.runnerTraceSupportQuote)
        throw Error("trace_link_payment_support_quote_missing");
      const projected: AiDecisionInput = {
        ...input,
        playerView: {
          ...input.playerView,
          servers: board.servers,
          own: { ...input.playerView.own, ...board.own },
        },
      };
      const support = visibleRunnerTraceSupport(
        board.own.runnerTraceSupportQuote,
        board.own.credits,
        (run?.runTraceLinkBonus ?? 0) + quote.paidLinkBonus + payment.linkBonus,
        {
          traceRulesProfile: input.playerView.trace!.profile,
          excludeStealthCredits:
            board.servers
              .find((s) => s.id === run?.attackedServerId)
              ?.statuses?.some(
                (s) =>
                  s.kind === "run_payment_restriction" &&
                  s.restriction === "runner_stealth_bit_payment_sources",
              ) === true,
        },
      );
      if (support.runnerTraceCapacity < requiredStrength) return false;
      // Restricted Link funds may cover the bid; only the ordinary remainder
      // is withheld from the shared breaker/path budget.
      projected.playerView.own.credits = Math.max(
        0,
        board.own.credits -
          Math.max(
            0,
            requiredStrength -
              (support.runnerTraceCapacity - board.own.credits),
          ),
      );
      if (!run) return true;
      const server = board.servers.find((s) => s.id === run.attackedServerId);
      if (!server) throw Error("trace_link_payment_server_missing");
      const current = server.ice.find(
        (c) => c.instanceId === run.encounteredIce?.instanceId,
      );
      const remaining = currentRunRemainingIce(projected);
      if (current?.effectiveRunQuote?.subroutines.length)
        remaining.push(current);
      if (!remaining.every((c) => c.known && c.rezzed && c.effectiveRunQuote))
        return immediateSurvival;
      if (immediateSurvival) return true;
      return assessKnownRezzedIcePath(
        remaining,
        board.own.rig ?? [],
        runnerRunPathCreditBudgetAfterEncounter(
          runnerEncounterCreditBudgetForInput(projected),
        ),
        visibleInstalledRoot(server),
        board.corpCredits,
        currentRunPathContext(projected),
      ).canReachAccess;
    })
    .sort(
      (a, b) =>
        a.optionIds.length - b.optionIds.length ||
        a.linkBonus - b.linkBonus ||
        a.optionIds.join().localeCompare(b.optionIds.join()),
    )
    .map((p) => quote.options.find((o) => o.optionId === p.optionIds[0]))[0];
}
