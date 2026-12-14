import {
  evaluateCorpAllocation,
  ordinaryProtectionReference,
  type CorpAllocationInput,
  type CorpAllocationValues,
} from "../plans/corp-allocation-evaluation";

// Reservations refer to the same score project. Check the floor and
// the complete price independently instead of charging the same bill twice.
export function scoreWindow(w: CorpAllocationInput["score"]) {
  const t = w.timing;
  if (!t || w.advanceClicks === null || w.scoreCredits === null) return null;
  const left = w.clicksLeft - t.agendaClicks;
  const now = Math.min(t.maximumNow, Math.max(0, left));
  const next = t.guaranteedNext;
  const missing =
    Math.max(0, -left) + Math.max(0, w.advanceClicks - now - next);
  const reserved =
    w.creditsLeft >= w.reserveCredits && w.clicksLeft >= w.reserveClicks;
  const funded = reserved && w.scoreCredits + t.agendaCredits <= w.creditsLeft;
  const status = !funded
    ? "shortfall"
    : missing
      ? "late"
      : w.advanceClicks <= now
        ? "current_turn"
        : "next_turn";
  return { status, now, next, missing, funded, reserved };
}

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
  const window = scoreWindow(w);
  if (!window) throw Error("corp_allocation:missing_cost");
  return {
    danger: pair(ratio(z.expectedAgendaLoss), 0),
    window: pair(
      0,
      window.status === "current_turn"
        ? 2
        : window.status === "next_turn"
          ? 1
          : 0,
    ),
    tools: pair(0, tools.agendas.inHand / Math.max(1, tools.agendas.inDeck)),
    runner: pair(
      z.fort === "hq" ? s.hqPressure : s.rdPressure,
      s.remotePressure,
    ),
    time: pair(-z.installClicks, -w.installClicks - window.missing),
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
  const window = scoreWindow(input.score);
  if (!window)
    return {
      schema: "corp-allocation-shadow-v2" as const,
      window,
      reference,
      contributions: null,
      proposed: null,
      preference: "unknown",
    };
  const terms = contributions(input);
  const proposed = evaluateCorpAllocation(input, () => sum(terms));
  return {
    schema: "corp-allocation-shadow-v2" as const,
    window,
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
