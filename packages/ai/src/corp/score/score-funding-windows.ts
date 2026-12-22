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
