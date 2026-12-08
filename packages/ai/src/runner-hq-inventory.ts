import type { MatchEventId } from "@netgrid/shared";

export type HqDeparture = {
  count: number;
  definitionId?: number;
  accepts: (definitionId: number) => boolean;
  installed?: { eventId: MatchEventId };
};

export type HqObservation = {
  eventId: MatchEventId;
  before?: number;
  after?: number;
  arrival?: readonly number[];
  departure?: HqDeparture;
  look?: readonly number[];
  access?: { definitionId: number; minimum: number };
  reset?: boolean;
};

export type HqPositionCandidates = ReadonlyMap<
  MatchEventId,
  ReadonlySet<number>
>;

type Hand = readonly number[];
type Hypothesis = { hand: Hand; positions: HqPositionCandidates };
type Hypotheses = Map<string, Hypothesis>;

// An unidentified card can be any definition consistent with the observations.
export const UNKNOWN_HQ_DEFINITION = 0;

export function reconstructHqInventory(
  steps: readonly HqObservation[],
  handCount: number,
): {
  hands: readonly Hand[];
  positions: HqPositionCandidates;
  contradictions: readonly MatchEventId[];
  informativeAccessEvents: readonly MatchEventId[];
} {
  const hypotheses: Hypotheses = new Map();
  mergeHypothesis(
    hypotheses,
    unidentifiedHand(initialCount(steps, handCount)),
    new Map(),
  );
  let current = hypotheses;
  const contradictions: MatchEventId[] = [];
  const informativeAccessEvents: MatchEventId[] = [];
  for (const step of steps) {
    // A look or card access observes HQ without moving cards. Apply a size
    // observed at that point before recording the newly observed copies.
    const observedBefore =
      step.before ?? (step.look || step.access ? step.after : undefined);
    if (
      observedBefore !== undefined &&
      firstHandCount(current) !== observedBefore
    ) {
      contradictions.push(step.eventId);
      current = resize(current, observedBefore);
    }
    const before = current;
    if (step.look) current = observeHand(current, step.look);
    if (step.departure) current = depart(current, step.departure);
    if (step.arrival) {
      const arrival = step.arrival;
      current = mapHands(current, (hand) => [...hand, ...arrival]);
    }
    if (step.reset) {
      current = replaceHands(
        current,
        unidentifiedHand(step.after ?? firstHandCount(current)),
      );
    }
    if (step.access) {
      const updated = observeAccess(current, step.access);
      if (
        updated.size > 0 &&
        (updated.size !== current.size ||
          [...updated.keys()].some((hand) => !current.has(hand)))
      ) {
        informativeAccessEvents.push(step.eventId);
      }
      current = updated;
    }
    if (current.size === 0) {
      contradictions.push(step.eventId);
      const size =
        step.after ?? Math.max(0, firstHandCount(before) + nominalDelta(step));
      const observed =
        step.look ??
        (step.access
          ? Array<number>(Math.min(size, step.access.minimum)).fill(
              step.access.definitionId,
            )
          : []);
      current = replaceHands(before, [
        ...observed,
        ...unidentifiedHand(Math.max(0, size - observed.length)),
      ]);
    }
    if (step.after !== undefined && firstHandCount(current) !== step.after) {
      current = resize(current, step.after);
    }
  }
  if (firstHandCount(current) !== handCount)
    current = resize(current, handCount);
  return {
    hands: [...current.values()].map(({ hand }) => hand),
    positions: collectPositions(current),
    contradictions,
    informativeAccessEvents,
  };
}

function initialCount(
  steps: readonly HqObservation[],
  finalCount: number,
): number {
  let delta = 0;
  for (const step of steps) {
    if (step.before !== undefined) return Math.max(0, step.before - delta);
    delta += nominalDelta(step);
    if (step.after !== undefined) return Math.max(0, step.after - delta);
  }
  return Math.max(0, finalCount - delta);
}

function nominalDelta(step: HqObservation): number {
  return (step.arrival?.length ?? 0) - (step.departure?.count ?? 0);
}

function firstHandCount(hypotheses: Hypotheses): number {
  return hypotheses.values().next().value?.hand.length ?? 0;
}

function unidentifiedHand(size: number): number[] {
  return Array<number>(size).fill(UNKNOWN_HQ_DEFINITION);
}

function depart(hypotheses: Hypotheses, departure: HqDeparture): Hypotheses {
  let current = hypotheses;
  for (let removed = 0; removed < departure.count; removed += 1) {
    const next: Hypotheses = new Map();
    for (const { hand, positions } of current.values()) {
      for (let index = 0; index < hand.length; index += 1) {
        const definitionId = hand[index]!;
        if (index > 0 && hand[index - 1] === definitionId) continue;
        if (
          definitionId !== UNKNOWN_HQ_DEFINITION &&
          (departure.definitionId !== undefined
            ? definitionId !== departure.definitionId
            : !departure.accepts(definitionId))
        )
          continue;
        const remaining = [...hand.slice(0, index), ...hand.slice(index + 1)];
        if (!departure.installed) {
          mergeHypothesis(next, remaining, positions);
          continue;
        }
        const updated = new Map(positions);
        updated.set(departure.installed.eventId, new Set([definitionId]));
        mergeHypothesis(next, remaining, updated);
      }
    }
    current = next;
  }
  return current;
}

function observeHand(hypotheses: Hypotheses, observed: Hand): Hypotheses {
  if (observed.length >= firstHandCount(hypotheses))
    return observeFullHand(hypotheses, observed);
  const minimums = new Map<number, number>();
  for (const definitionId of observed) {
    minimums.set(definitionId, (minimums.get(definitionId) ?? 0) + 1);
  }
  let result = hypotheses;
  for (const [definitionId, minimum] of minimums) {
    result = observeAccess(result, { definitionId, minimum });
  }
  return result;
}

function observeFullHand(hypotheses: Hypotheses, observed: Hand): Hypotheses {
  const next: Hypotheses = new Map();
  const counts = new Map<number, number>();
  for (const card of observed) counts.set(card, (counts.get(card) ?? 0) + 1);
  for (const { hand, positions } of hypotheses.values()) {
    if (hand.length !== observed.length) continue;
    const available = new Map(counts);
    const consistent = hand.every((card) => {
      if (card === UNKNOWN_HQ_DEFINITION) return true;
      const copies = available.get(card) ?? 0;
      available.set(card, copies - 1);
      return copies > 0;
    });
    if (consistent) mergeHypothesis(next, observed, positions);
  }
  return next;
}

function observeAccess(
  hypotheses: Hypotheses,
  access: NonNullable<HqObservation["access"]>,
): Hypotheses {
  const next: Hypotheses = new Map();
  for (const { hand, positions } of hypotheses.values()) {
    const missing =
      access.minimum -
      hand.filter((value) => value === access.definitionId).length;
    if (missing <= 0) {
      mergeHypothesis(next, hand, positions);
      continue;
    }
    const unidentified = hand.filter(
      (value) => value === UNKNOWN_HQ_DEFINITION,
    ).length;
    if (missing > unidentified) continue;
    mergeHypothesis(
      next,
      [
        ...hand.slice(missing),
        ...Array<number>(missing).fill(access.definitionId),
      ],
      positions,
    );
  }
  return next;
}

function resize(hypotheses: Hypotheses, size: number): Hypotheses {
  const delta = size - firstHandCount(hypotheses);
  return delta < 0
    ? depart(hypotheses, { count: -delta, accepts: () => true })
    : mapHands(hypotheses, (hand) => [...hand, ...unidentifiedHand(delta)]);
}

function replaceHands(hypotheses: Hypotheses, hand: Hand): Hypotheses {
  const next: Hypotheses = new Map();
  mergeHypothesis(next, hand, collectPositions(hypotheses));
  return next;
}

function mapHands(
  hypotheses: Hypotheses,
  map: (hand: Hand) => Hand,
): Hypotheses {
  const next: Hypotheses = new Map();
  for (const { hand, positions } of hypotheses.values()) {
    mergeHypothesis(next, map(hand), positions);
  }
  return next;
}

/**
 * The future-relevant state is the HQ multiset. Reveals in this event prefix
 * are bound at the departure itself. Unrevealed installs only need their
 * marginal candidates conditional on that multiset for this projection.
 */
function mergeHypothesis(
  next: Hypotheses,
  hand: Hand,
  positions: HqPositionCandidates,
): void {
  const sorted = [...hand].sort((left, right) => left - right);
  const key = sorted.join(",");
  const previous = next.get(key);
  next.set(key, {
    hand: sorted,
    positions: previous
      ? mergePositions(previous.positions, positions)
      : positions,
  });
}

function collectPositions(hypotheses: Hypotheses): HqPositionCandidates {
  let positions: HqPositionCandidates = new Map();
  for (const hypothesis of hypotheses.values()) {
    positions = mergePositions(positions, hypothesis.positions);
  }
  return positions;
}

function mergePositions(
  left: HqPositionCandidates,
  right: HqPositionCandidates,
): HqPositionCandidates {
  if (left === right || right.size === 0) return left;
  const result = new Map(left);
  for (const [position, definitions] of right) {
    const previous = result.get(position);
    result.set(
      position,
      previous ? new Set([...previous, ...definitions]) : definitions,
    );
  }
  return result;
}
