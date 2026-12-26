import type { CorpDecisionExplanation as Window } from "../../packages/ai/src/simulation";

// The first score assessment precedes a possible trial. A later
// safekeeping comparison at the same fort cannot complete it.
export function firstScoreReview(w: Window, p: Window["proposals"][number]) {
  const i = p.scoreOrigin!;
  const q = w.score[i]!;
  const heads = w.candidates.filter(
    (h) =>
      h.score?.origins.includes(i) &&
      (h.score.support || h.action === p.binding.actionId),
  );
  const prior = heads.find((h) => h.beforeScoreTrial)?.beforeScoreTrial;
  const first = prior ?? q;
  const check = w.observation.windowChecks.find(
    (c) =>
      c.purpose !== "safekeeping" &&
      c.origins.includes(i) &&
      c.action === p.binding.actionId,
  );
  return { heads, prior, first, check };
}
