import type {
  StrategicIntentRevalidation,
  StrategicIntentState,
  StrategicStrategyPortfolio,
} from "../strategic-intent-state";

// Detached, scalar-only observation of the portfolio before memory changes
// activeStrategyId. Never passed to the scheduler or attached to the actor DTO.
export function observeCorpRanking(
  stateVersion: number,
  portfolio: StrategicStrategyPortfolio,
  previous: StrategicIntentState | undefined,
  revalidation: StrategicIntentRevalidation | undefined,
) {
  const ranked = portfolio.productiveCandidates.map((c) => ({
    strategy: c.strategyId,
    score: c.selectionScore,
    deckScore: c.score.final,
    reserveMet: c.reserve.satisfied,
  }));
  if (
    portfolio.activeStrategyId !== ranked[0]?.strategy ||
    ranked.some(
      (r, i) =>
        !Number.isFinite(r.score) ||
        !Number.isFinite(r.deckScore) ||
        (i > 0 && ranked[i - 1]!.score < r.score),
    )
  )
    throw Error("corp_strategy:invalid_ranking");
  return {
    stateVersion,
    previous: previous
      ? {
          strategy: previous.primaryStrategy.strategyId,
          decisions: previous.commitment.decisionsCommitted,
          minimum: previous.commitment.minCommitmentDecisions,
          margin: previous.commitment.switchMargin,
        }
      : null,
    trigger: revalidation?.reason ?? null,
    leader: portfolio.activeStrategyId ?? null,
    ranked,
    blocked: portfolio.blockedCandidates.map((c) => ({
      strategy: c.strategyId,
      status: c.runtimeStatus,
      reasons: [...c.runtimeBlockers],
    })),
  };
}
export type CorpRankingProbe = {
  before?: ReturnType<typeof observeCorpRanking>;
};
