import { settleCorpCreditGainDebt } from "@netgrid/engine";
import type {
  AiPlayerView,
  PlayerView,
  VisibleCorpScoreContinuationQuote,
} from "@netgrid/shared";

// The projected gross draw is paid before any potential scoring action.
// The second term is conditional on the same public draw obligations.
export function scoringTurns(
  view: Pick<PlayerView, "own" | "corpMandatoryGrossDrawCount">,
) {
  const count = view.corpMandatoryGrossDrawCount;
  if (count === undefined || !Number.isSafeInteger(count) || count < 1) return;
  return Math.floor(view.own.stackOrRdCount / count);
}

/**
 * Minimum cash at the same handover as the Engine's one-turn quote.
 * Only basic actions, with no change in mandates, protection or difficulty.
 * Count intercepted income once across both turns.
 */
export function secondTurnScoreReserve(
  view: AiPlayerView,
  quote: Extract<VisibleCorpScoreContinuationQuote, { complete: true }>,
) {
  const turns = view.own.corpFutureFlexibleClicks;
  const draws = scoringTurns(view);
  if (
    !view.run ||
    view.phase !== "run" ||
    view.own.corpEndTurnCreditObligation ||
    !turns ||
    turns[0] !== quote.nextCorpTurnGuaranteedFlexibleClicks ||
    draws === undefined ||
    draws < 2 ||
    view.own.installRezOnlyCredits
  )
    return;
  const spare = quote.freeCreditClicksAfterAdvancement + turns[1];
  if (!Number.isSafeInteger(spare) || spare < 0) return;
  const { poolGain } = settleCorpCreditGainDebt(
    spare,
    view.own.corpCreditGainDebt ?? 0,
  );
  return Math.max(0, quote.remainingAdvancementCounters - poolGain);
}

// A timing and funding quote for one copy after defense. A negative
// balance is the unpaid part of advancement plus the post-score reserve.
// No decision about safety, project priority or the value of waiting.
export function scoreFundingWindow({
  advance,
  placement,
  balance,
  clicks,
  draws,
  gainDebt,
}: {
  advance: number;
  placement: "installed" | "from_hq" | "from_hq_delayed";
  balance: number;
  clicks: readonly number[];
  draws: number;
  gainDebt: number;
}) {
  if (
    clicks.length !== 2 ||
    !Number.isSafeInteger(balance) ||
    ![advance, ...clicks, draws].every(
      (n) => Number.isSafeInteger(n) && n >= 0,
    )
  )
    throw Error("corp_agenda:invalid_schedule");
  const gap = Math.max(0, -balance);
  if (
    !Number.isSafeInteger(gainDebt) ||
    gainDebt < 0 ||
    !Number.isSafeInteger(gap + gainDebt)
  )
    throw Error("corp_agenda:invalid_funding");
  // Forfeits affect only future gains. Existing money can bypass the debt.
  const funding = gap === 0 ? 0 : gap + gainDebt;
  const work = advance + Number(placement !== "installed");
  const effort = work + funding;
  const delayed = placement === "from_hq_delayed";
  const first = clicks[0]!;
  const available = draws >= 2 ? first + clicks[1]! : draws === 1 ? first : 0;
  const fits =
    draws > 0 && (!delayed || (first > 0 && draws >= 2)) && work <= available;
  const kind =
    !fits || effort > available
      ? ("none" as const)
      : !delayed && effort <= first
        ? ("next" as const)
        : ("second" as const);
  // null means that no cash amount can buy the missing actions or turn.
  const creditShortfall = !fits
    ? null
    : kind !== "none"
      ? 0
      : gap - settleCorpCreditGainDebt(available - work, gainDebt).poolGain;
  return { kind, effort, funding, creditShortfall };
}

export function scoreSchedule(
  advance: number,
  floor: number,
  free: number,
  clicks: readonly number[],
  draws: number,
  gainDebt = 0,
) {
  if (![advance, floor, free].every((n) => Number.isSafeInteger(n) && n >= 0))
    throw Error("corp_agenda:invalid_schedule");
  const { kind, funding, effort, creditShortfall } = scoreFundingWindow({
    advance,
    placement: "installed",
    balance: free - advance - floor,
    clicks,
    draws,
    gainDebt,
  });
  // Basic income first is one feasible allocation, not an instruction.
  // Never move a payment to before the Runner window that enables it.
  let cash = free,
    left = advance,
    needed = funding,
    debt = gainDebt;
  const turns = clicks
    .slice(0, Math.min(draws, kind === "next" ? 1 : 2))
    .map((budget) => {
      const money = Math.min(needed, budget);
      const { intercepted, poolGain, remainingDebt } = settleCorpCreditGainDebt(
        money,
        debt,
      );
      debt = remainingDebt;
      const counters = Math.min(budget - money, left, cash + poolGain);
      needed -= money;
      left -= counters;
      cash += poolGain - counters;
      return { budget, money, intercepted, counters, cash, remaining: left };
    });
  return {
    kind,
    advance,
    floor,
    free,
    gainDebt,
    funding,
    effort,
    draws,
    turns,
    shortfall: left + needed,
    creditShortfall,
    reason:
      kind !== "none"
        ? ("reachable" as const)
        : draws < 2 && effort <= clicks[0]! + clicks[1]!
          ? ("mandatory_draw" as const)
          : ("outside_horizon" as const),
  };
}
