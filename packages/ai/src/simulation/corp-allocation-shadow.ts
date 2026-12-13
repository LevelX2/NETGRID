import {
  evaluateCorpAllocation,
  ordinaryProtectionReference,
  type CorpAllocationInput,
  type CorpAllocationValues,
} from "../plans/corp-allocation-evaluation";

// Experimental score in arbitrary units. No fitting and no authority
// over an action. Each value is the benefit of preserving that direction.
// An opportunity cost belongs to the OTHER line and is subtracted once.
function contributions({
  central: z,
  score: w,
  tools,
  situation: s,
}: CorpAllocationInput) {
  const ratio = (q: { numerator: number; denominator: number }) =>
    q.numerator / q.denominator;
  const pair = (central: number, score: number) => ({ central, score });
  if (w.advanceClicks === null || w.scoreCredits === null)
    throw Error("corp_allocation:missing_cost");
  const ready = w.scoreCredits <= w.creditsLeft;
  return {
    danger: pair(ratio(z.expectedAgendaLoss), 0),
    window: pair(0, w.closeout ? 2 : ready ? 1 : 0),
    tools: pair(0, tools.agendas.inHand / Math.max(1, tools.agendas.inDeck)),
    runner: pair(
      z.fort === "hq" ? s.hqPressure : s.rdPressure,
      s.remotePressure,
    ),
    time: pair(
      -z.installClicks,
      -w.installClicks - Math.max(0, w.advanceClicks - w.clicksLeft),
    ),
    foregone: pair(-(1 - ratio(w.accessAfter)), -(1 - ratio(z.accessAfter))),
  };
}

function sum(terms: ReturnType<typeof contributions>): CorpAllocationValues {
  return Object.values(terms).reduce(
    (a, b) => ({ central: a.central + b.central, score: a.score + b.score }),
    { central: 0, score: 0 },
  );
}

export function observeAllocationValues(input: CorpAllocationInput) {
  const reference = evaluateCorpAllocation(input, ordinaryProtectionReference);
  if (input.score.advanceClicks === null || input.score.scoreCredits === null)
    return {
      schema: "corp-allocation-shadow-v1" as const,
      reference,
      contributions: null,
      proposed: null,
      preference: "unknown",
    };
  const terms = contributions(input);
  const proposed = evaluateCorpAllocation(input, () => sum(terms));
  return {
    schema: "corp-allocation-shadow-v1" as const,
    reference,
    contributions: terms,
    proposed,
    preference:
      proposed.central === proposed.score
        ? "tie"
        : proposed.central > proposed.score
          ? "central"
          : "score",
  };
}
