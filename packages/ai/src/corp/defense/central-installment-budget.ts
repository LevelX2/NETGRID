import type { AiDecisionInput } from "@netgrid/shared";
import { quoteCorpTermPayment } from "@netgrid/engine";
import {
  currentCorpPlaybook,
  scoredIncomeAvailable,
  termBudget,
  activeTerms,
} from "../../corp-deck-playbook";
import { assessCorpScoreProtection } from "../../runtime/corp-score-protection-assessment";
import { scoreProtectionRunnerFacts } from "./score-protection-runner-facts";

// The access inventory can contain winning points even behind an active
// stop. Include the runner's public preparations before discounting danger.
export function hasActiveCentralStop(input: AiDecisionInput, serverId: string) {
  const view = input.playerView;
  const server = view.servers.find((s) => s.id === serverId);
  if (
    !server?.ice.some((c) => c.rezzed) ||
    !view.opponent.rig ||
    view.opponent.rig.some((c) => !c.known) ||
    view.runnerNextTurnCreditClicks === undefined
  )
    return false;
  const path = assessCorpScoreProtection({
    ...scoreProtectionRunnerFacts(input),
    serverIce: server.ice,
    maximumRunnerAccessSuccessProbability: { numerator: 0, denominator: 1 },
  });
  return (
    path.knowledge === "known" &&
    path.runnerAccessSuccessProbability.numerator === 0
  );
}

// A ceiling for the basic/scored-income saving route only. Each turn starts
// with its own payment. Never borrow next turn's clicks for the first bill.
export function installmentHorizon(
  input: AiDecisionInput,
  available: number,
  additionalTerm?: number,
) {
  const own = input.playerView.own;
  const terms = activeTerms(input, additionalTerm);
  const budget = termBudget(input, available, additionalTerm);
  const future = own.corpFutureFlexibleClicks;
  if (!future || !budget.covered) return;
  let debt = own.corpCreditGainDebt ?? 0;
  const income = (clicks: number) => {
    const gross =
      clicks + (scoredIncomeAvailable(input) ? Math.floor(clicks / 2) : 0);
    const intercepted = Math.min(debt, gross);
    debt -= intercepted;
    return gross - intercepted;
  };
  const firstIncome = income(future[0]);
  // Only for the fully paid path. A missed installment extends the
  // contract, so an uncovered payment cannot certify later headroom.
  let nextDue = 0,
    laterDue = 0;
  for (const term of terms) {
    const next = quoteCorpTermPayment(available, term).termAfter;
    if (next <= 0) continue;
    const second = quoteCorpTermPayment(available, next);
    nextDue += second.due;
    if (second.termAfter > 0)
      laterDue += quoteCorpTermPayment(available, second.termAfter).due;
  }
  const secondIncome = income(future[1]);
  return { budget, firstIncome, nextDue, secondIncome, laterDue };
}

export function additionalLeaseFits(
  input: AiDecisionInput,
  serverId: string,
  available: number,
  duration: number,
  terminal: boolean,
) {
  const budget = termBudget(input, available, duration);
  if (budget.contracts <= 1) return true;
  if (terminal && !hasActiveCentralStop(input, serverId)) return true;
  const horizon = installmentHorizon(input, available, duration);
  if (
    !horizon ||
    horizon.firstIncome < horizon.nextDue ||
    horizon.firstIncome + horizon.secondIncome <
      horizon.nextDue + horizon.laterDue
  )
    return false;
  if (!currentCorpPlaybook(input)?.reuseFinancedFort) return true;
  // A second layer on a closed path needs spare income after the bills.
  return (
    horizon.firstIncome + horizon.secondIncome >
      horizon.nextDue + horizon.laterDue ||
    !hasActiveCentralStop(input, serverId)
  );
}

// If the first bill is already uncovered, credits can oscillate as only
// whole installments are collected. All contracts here survive two payments
// even if paid. Their order and possible extensions cannot change the pool.
function unpaidSavingCeiling(input: AiDecisionInput) {
  const { own } = input.playerView;
  const future = own.corpFutureFlexibleClicks;
  if (
    !future ||
    own.corpCreditGainDebt ||
    own.installRezOnlyCredits ||
    !currentCorpPlaybook(input)?.reuseFinancedFort ||
    scoredIncomeAvailable(input)
  )
    return;
  const terms = activeTerms(input);
  if (
    terms.length < 2 ||
    terms.some((term) => term <= 2) ||
    termBudget(input, own.credits).covered
  )
    return;

  const now = own.credits + own.clicks;
  const next = termBudget(input, now).creditsAfter + future[0];
  const later = termBudget(input, next).creditsAfter + future[1];
  if (later <= now && next <= termBudget(input, now).due)
    return Math.max(now, next);
}

export function spareSearchBeforeInstallments(input: AiDecisionInput) {
  const { own } = input.playerView;
  if (own.clicks < 3 || unpaidSavingCeiling(input) === undefined) return false;
  const full = own.credits + own.clicks;
  const saved = termBudget(input, full);
  return (
    full > saved.creditsAfter &&
    termBudget(input, full - 1).creditsAfter === saved.creditsAfter - 1
  );
}

export function stalledCentralSaving(input: AiDecisionInput, gap: number) {
  const { own } = input.playerView;
  if (!currentCorpPlaybook(input)?.reuseFinancedFort) return false;
  const gross =
    own.clicks +
    (scoredIncomeAvailable(input) ? Math.floor(own.clicks / 2) : 0);
  if (gap <= gross) return false;
  const ceiling = unpaidSavingCeiling(input);
  if (ceiling !== undefined) return own.credits + gap > ceiling;
  const horizon = installmentHorizon(input, own.credits);
  return (
    !!horizon &&
    horizon.budget.contracts > 1 &&
    horizon.firstIncome <= horizon.budget.due &&
    horizon.secondIncome <= horizon.nextDue &&
    horizon.laterDue >= horizon.secondIncome
  );
}
