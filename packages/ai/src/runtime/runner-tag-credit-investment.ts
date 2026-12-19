import { visibleInstalledRoot } from "./visible-server-cards";
import { actionClickCost, actionCreditCost } from "./action-cost";
import { engineQuoteContractFailure } from "../actions/engine-quote-contract-failure";
import { basicTagActionCosts } from "@netgrid/engine";
import type { AiDecisionInput } from "@netgrid/shared";
import { currentTagCreditExchangeQuote } from "../actions/runner-tag-credit-exchange-quote";
import { assessTagCreditExchange } from "../runner/run-window/tag-credit-exchange-assessment";
import type { RunnerHandDevelopmentEvaluation } from "../runner/hand-development/hand-development-evaluation";
import type { RunnerRunTargetEvaluation } from "../runner-run-target-evaluation";
import {
  assessKnownRezzedIcePath,
  visibleRunnerRunPathCreditBudgetForRig,
} from "../visible-run-analysis";

/** Existing Development owner; current setup/run/cleanup must be paid before
 * conditional amortisation. At most one receipt per source and own turn. */
export function assessRunnerTagCreditInvestment(
  input: AiDecisionInput,
  evaluation: RunnerHandDevelopmentEvaluation,
  targets: readonly RunnerRunTargetEvaluation[],
) {
  const action = input.legalActions.find(
    (a) => a.actionId === evaluation.legalActionId && a.type === "install_card",
  );
  const q = action ? currentTagCreditExchangeQuote(action) : undefined;
  if (action && !q)
    throw engineQuoteContractFailure(
      action,
      "Supply the current paid installation/receipt quote for the conditional income source.",
    );
  const deferred = (reason: string) => ({
    admitted: false,
    value: 0,
    evidenceCodes: [
      `runner_tag_credit_investment:${reason}`,
      "runner_tag_credit_future_income_not_spendable",
    ],
  });
  if (!q?.complete || !q.eligible || !evaluation.persistentInstallEvaluation)
    return deferred("source_or_first_success_unavailable");
  const installClicks = actionClickCost(action!);
  const cleanup = basicTagActionCosts().removeTag;
  const routes = targets.flatMap((target) => {
    const run = input.legalActions.find(
      (a) => a.type === "start_run" && a.actionId === target.actionId,
    );
    if (!run) return [];
    const creditsBeforePath = q.after.own.credits - actionCreditCost(run);
    const clicks =
      input.playerView.own.clicks - installClicks - actionClickCost(run);
    if (creditsBeforePath < 0 || clicks < 0) return [];
    const server = q.after.servers.find((s) => s.id === target.targetServerId);
    if (
      !["hq", "rd"].includes(target.accessTargetKind) ||
      target.knownAccessState === "known_no_current_payoff" ||
      !["run_now", "run_if_free"].includes(target.recommendation) ||
      !server ||
      !server.ice.every((c) => c.known && c.rezzed && c.effectiveRunQuote) ||
      target.score <= 0 ||
      target.accessPayoff === "score_threat" ||
      (target.futureClicksLost ?? 0) > 0
    )
      return [];
    const rig = q.after.own.rig ?? [];
    const path = assessKnownRezzedIcePath(
      server.ice,
      rig,
      {
        credits: creditsBeforePath,
        ...visibleRunnerRunPathCreditBudgetForRig(rig),
      },
      visibleInstalledRoot(server),
      q.after.corpCredits,
    );
    if (
      !path.canReachAccess ||
      (path.visibleIceRunHazards?.length ?? 0) > 0 ||
      path.maintenanceSourceIds?.length ||
      path.runEndTrashSourceIds?.length ||
      !path.creditBudgetAfterPath
    )
      return [];
    const outcome = assessTagCreditExchange(
      q,
      path.creditBudgetAfterPath.credits,
      clicks,
    );
    if (!outcome) return [];
    return [{ target, outcome, credits: path.creditBudgetAfterPath.credits }];
  });
  const best = routes.sort(
    (a, b) =>
      b.outcome.creditsAfter -
        b.credits -
        (a.outcome.creditsAfter - a.credits) ||
      a.target.actionId.localeCompare(b.target.actionId),
  )[0];
  if (!best) return deferred("no_funded_safe_first_run");
  const horizon = Math.min(
    4,
    input.playerView.own.stackOrRdCount,
    input.playerView.opponent.deckCount,
  );
  const netPerTurn =
    best.outcome.creditsAfter - best.credits - q.tagAmount * cleanup.credits;
  const projectedNet =
    horizon * (netPerTurn - q.tagAmount * cleanup.clicks) -
    evaluation.persistentInstallEvaluation.installCost -
    installClicks;
  const admitted = horizon >= 2 && projectedNet > 0;
  return {
    admitted,
    value: admitted ? Math.min(300, Math.round(projectedNet * 100)) : 0,
    evidenceCodes: [
      `runner_tag_credit_investment:${admitted ? "admitted" : "deferred"}`,
      `runner_tag_credit_trigger:${best.target.targetServerId}`,
      `runner_tag_credit_horizon_turns:${horizon}`,
      `runner_tag_credit_once_per_own_turn:true`,
      `runner_tag_credit_projected_net:${projectedNet}`,
      "runner_tag_credit_future_income_not_spendable",
    ],
  };
}
