/**
 * Pure, fail-closed central-defense allocation contract.
 *
 * This module deliberately knows nothing about card costs, rez costs, or random
 * state.  Callers must provide the complete, engine-derived access facts.  Its
 * result is a deterministic priority and, for an exact tie, a canonical
 * candidate set that a later atomic Engine random decision may consume.
 */

export type CorpCentralDefenseServerId = "hq" | "rd";

export type CorpCentralDefenseThreat =
  | "none"
  | "material"
  | "acute"
  | "terminal";

export interface CorpCentralDefenseFraction {
  readonly numerator: number;
  readonly denominator: number;
}

export interface CorpCentralDefenseAccessFacts {
  /** Exact probability that the Runner completes this access. */
  readonly successfulAccessProbability: CorpCentralDefenseFraction;
  /** Every ordinary successful distinct-card access packet contains enough
   * agenda points. This is conditional on access, not a stolen-point promise. */
  readonly guaranteedTerminalSample?: boolean;
  /** Number of distinct cards the access can expose, before population capping. */
  readonly accessibleCardCount: number;
  /** Explicit so an omitted multiaccess fact cannot silently become false. */
  readonly isMultiaccess: boolean;
  /** Side-safe pressure history; the adapter owns the bounded recency window. */
  readonly recentRunOrAccessEvents: number;
  readonly recentSuccessfulAccessRunnerTurns: number;
  /** Every active server-bound access effect, identified by its Engine fact id. */
  readonly serverBoundEffectIds: readonly string[];
}

export interface CorpCentralDefenseCardFacts {
  /** Complete population from which this central access samples. */
  readonly populationCardCount: number;
  readonly agendaCardCount: number;
  readonly agendaPointValue: number;
  /** Strategically classified cards, never inferred from printed trash cost. */
  readonly importantTrashableCardCount: number;
}

export interface CorpCentralDefenseFacts {
  readonly serverId: CorpCentralDefenseServerId;
  readonly factsKnown: boolean;
  readonly threat: CorpCentralDefenseThreat;
  /** Current installed ICE depth, including unrezzed Corp-known ICE. */
  readonly installedIceCount: number;
  readonly access: CorpCentralDefenseAccessFacts;
  readonly cards: CorpCentralDefenseCardFacts;
}

/** Plan-memory cadence for the one-use HQ hold. */
export interface CorpCentralDefenseHqHoldCadence {
  readonly status: "available" | "consumed";
  readonly receiptId: string;
  readonly turnKey: string;
  readonly factsStateVersion: number;
}

export interface CorpCentralDefenseAllocationInput {
  readonly observedAtStateVersion: number;
  readonly turnKey: string;
  readonly hq: CorpCentralDefenseFacts;
  readonly rd: CorpCentralDefenseFacts;
  readonly hqHoldCadence?: CorpCentralDefenseHqHoldCadence;
}

export interface CorpCentralDefenseAllocationEvidence {
  readonly threat: CorpCentralDefenseThreat;
  readonly installedIceCount: number;
  readonly expectedAgendaLoss: CorpCentralDefenseFraction;
  /** True only when the current access is certain and its ordinary packet is terminal. */
  readonly guaranteedTerminalAccess?: boolean;
  readonly expectedTrashableLoss: CorpCentralDefenseFraction;
  readonly accessibleCardCount: number;
  readonly isMultiaccess: boolean;
  readonly recentRunOrAccessEvents: number;
  readonly recentSuccessfulAccessRunnerTurns: number;
  readonly serverBoundEffectIds: readonly string[];
}

export type CorpCentralDefenseAllocation =
  | {
      readonly status: "unknown";
      readonly reason: "incomplete_or_invalid_facts";
    }
  | {
      readonly status: "known";
      readonly selectedServerId: CorpCentralDefenseServerId;
      readonly evidence: Readonly<
        Record<CorpCentralDefenseServerId, CorpCentralDefenseAllocationEvidence>
      >;
      /** A later Engine random contract may choose only from this sorted set. */
      readonly canonicalNearTieCandidateServerIds: readonly CorpCentralDefenseServerId[];
      readonly hqHold:
        | {
            readonly status: "eligible_once";
            readonly receiptId: string;
          }
        | {
            readonly status: "consumed";
            readonly receiptId: string;
          }
        | {
            readonly status: "ineligible";
          };
    };

export function corpCentralDefenseHqAgendaExposureIsDeadline(
  allocation: CorpCentralDefenseAllocation | undefined,
): boolean {
  if (allocation?.status !== "known") return false;
  const hq = allocation.evidence.hq;
  return (
    hq.expectedAgendaLoss.numerator > 0 &&
    (hq.recentSuccessfulAccessRunnerTurns > 0 ||
      hq.recentRunOrAccessEvents >= 2)
  );
}

interface Fraction {
  readonly numerator: bigint;
  readonly denominator: bigint;
}

const SERVER_ORDER = Object.freeze(["hq", "rd"] as const);
const DEFENSE_THREATS = new Set<CorpCentralDefenseThreat>([
  "none",
  "material",
  "acute",
  "terminal",
]);

function isSafeWhole(value: number, minimum = 0): boolean {
  return Number.isSafeInteger(value) && value >= minimum;
}

function toFraction(value: CorpCentralDefenseFraction): Fraction | undefined {
  if (
    !isSafeWhole(value.numerator) ||
    !isSafeWhole(value.denominator, 1) ||
    value.numerator > value.denominator
  ) {
    return undefined;
  }
  return {
    numerator: BigInt(value.numerator),
    denominator: BigInt(value.denominator),
  };
}

function multiply(left: Fraction, right: Fraction): Fraction {
  return {
    numerator: left.numerator * right.numerator,
    denominator: left.denominator * right.denominator,
  };
}

function greatestCommonDivisor(left: bigint, right: bigint): bigint {
  let currentLeft = left < 0n ? -left : left;
  let currentRight = right < 0n ? -right : right;
  while (currentRight !== 0n) {
    const remainder = currentLeft % currentRight;
    currentLeft = currentRight;
    currentRight = remainder;
  }
  return currentLeft === 0n ? 1n : currentLeft;
}

function reduced(value: Fraction): Fraction {
  const divisor = greatestCommonDivisor(value.numerator, value.denominator);
  return {
    numerator: value.numerator / divisor,
    denominator: value.denominator / divisor,
  };
}

function compare(left: Fraction, right: Fraction): number {
  const difference =
    left.numerator * right.denominator - right.numerator * left.denominator;
  return difference === 0n ? 0 : difference > 0n ? 1 : -1;
}

function publicFraction(
  value: Fraction,
): CorpCentralDefenseFraction | undefined {
  const normalized = reduced(value);
  if (
    normalized.numerator > BigInt(Number.MAX_SAFE_INTEGER) ||
    normalized.denominator > BigInt(Number.MAX_SAFE_INTEGER)
  ) {
    return undefined;
  }
  return {
    numerator: Number(normalized.numerator),
    denominator: Number(normalized.denominator),
  };
}

function isValidFacts(facts: CorpCentralDefenseFacts): boolean {
  if (facts.factsKnown !== true || !SERVER_ORDER.includes(facts.serverId))
    return false;
  if (!DEFENSE_THREATS.has(facts.threat)) return false;
  if (!isSafeWhole(facts.installedIceCount)) return false;
  const { access, cards } = facts;
  if (!toFraction(access.successfulAccessProbability)) return false;
  if (
    access.guaranteedTerminalSample !== undefined &&
    (typeof access.guaranteedTerminalSample !== "boolean" ||
      (access.guaranteedTerminalSample && facts.threat !== "terminal"))
  )
    return false;
  if (
    !isSafeWhole(access.accessibleCardCount, 1) ||
    typeof access.isMultiaccess !== "boolean" ||
    !isSafeWhole(access.recentRunOrAccessEvents) ||
    !isSafeWhole(access.recentSuccessfulAccessRunnerTurns) ||
    access.recentSuccessfulAccessRunnerTurns > 3 ||
    !Array.isArray(access.serverBoundEffectIds) ||
    !access.serverBoundEffectIds.every(
      (effectId) => typeof effectId === "string" && effectId.length > 0,
    )
  )
    return false;
  if (
    !isSafeWhole(cards.populationCardCount) ||
    !isSafeWhole(cards.agendaCardCount) ||
    !isSafeWhole(cards.agendaPointValue) ||
    !isSafeWhole(cards.importantTrashableCardCount)
  )
    return false;
  if (cards.populationCardCount === 0) {
    return (
      facts.threat === "none" &&
      cards.agendaCardCount === 0 &&
      cards.agendaPointValue === 0 &&
      cards.importantTrashableCardCount === 0
    );
  }
  return (
    cards.agendaCardCount <= cards.populationCardCount &&
    cards.importantTrashableCardCount <=
      cards.populationCardCount - cards.agendaCardCount
  );
}

function conditionalLoss(
  population: number,
  accessible: number,
  lossValue: number,
): Fraction {
  if (population === 0) return { numerator: 0n, denominator: 1n };
  return {
    numerator: BigInt(Math.min(accessible, population)) * BigInt(lossValue),
    denominator: BigInt(population),
  };
}

function expectedLoss(
  facts: CorpCentralDefenseFacts,
  lossValue: number,
): Fraction {
  return multiply(
    toFraction(facts.access.successfulAccessProbability)!,
    conditionalLoss(
      facts.cards.populationCardCount,
      facts.access.accessibleCardCount,
      lossValue,
    ),
  );
}

/** A mathematical ceiling, not an estimate of an unquoted access probability. */
export function centralDefenseAgendaLossUpperBound(
  cards: CorpCentralDefenseCardFacts,
  accessibleCardCount: number,
): CorpCentralDefenseFraction | undefined {
  if (
    !isSafeWhole(cards.populationCardCount) ||
    !isSafeWhole(cards.agendaCardCount) ||
    !isSafeWhole(cards.agendaPointValue) ||
    !isSafeWhole(accessibleCardCount, 1) ||
    cards.agendaCardCount > cards.populationCardCount ||
    (cards.agendaCardCount === 0 && cards.agendaPointValue !== 0)
  )
    return undefined;
  return publicFraction(
    conditionalLoss(
      cards.populationCardCount,
      accessibleCardCount,
      cards.agendaPointValue,
    ),
  );
}

/** A bound free rez may concern just one of the two central servers. */
export function centralDefenseAgendaLoss(facts: CorpCentralDefenseFacts) {
  return isValidFacts(facts) ? evidenceFor(facts)?.expectedAgendaLoss : undefined;
}

function evidenceFor(
  facts: CorpCentralDefenseFacts,
): CorpCentralDefenseAllocationEvidence | undefined {
  const expectedAgendaLoss = publicFraction(
    expectedLoss(facts, facts.cards.agendaPointValue),
  );
  const expectedTrashableLoss = publicFraction(
    expectedLoss(facts, facts.cards.importantTrashableCardCount),
  );
  if (!expectedAgendaLoss || !expectedTrashableLoss) return undefined;
  return {
    threat: facts.threat,
    installedIceCount: facts.installedIceCount,
    expectedAgendaLoss,
    ...(facts.access.guaranteedTerminalSample !== undefined
      ? { guaranteedTerminalAccess: guaranteesTerminalAccess(facts) }
      : {}),
    expectedTrashableLoss,
    accessibleCardCount: Math.min(
      facts.access.accessibleCardCount,
      facts.cards.populationCardCount,
    ),
    isMultiaccess: facts.access.isMultiaccess,
    recentRunOrAccessEvents: facts.access.recentRunOrAccessEvents,
    recentSuccessfulAccessRunnerTurns:
      facts.access.recentSuccessfulAccessRunnerTurns,
    serverBoundEffectIds: [...facts.access.serverBoundEffectIds].sort(),
  };
}

function guaranteesTerminalAccess(facts: CorpCentralDefenseFacts): boolean {
  const access = facts.access;
  return (
    access.guaranteedTerminalSample === true &&
    access.successfulAccessProbability.numerator ===
      access.successfulAccessProbability.denominator
  );
}

function guaranteedTerminalComparison(
  left: CorpCentralDefenseFacts,
  right: CorpCentralDefenseFacts,
) {
  if (
    left.access.guaranteedTerminalSample === undefined ||
    right.access.guaranteedTerminalSample === undefined
  )
    return 0;
  return (
    Number(guaranteesTerminalAccess(left)) -
    Number(guaranteesTerminalAccess(right))
  );
}

function unblockedTerminalThreat(facts: CorpCentralDefenseFacts): boolean {
  return (
    facts.threat === "terminal" &&
    (facts.access.guaranteedTerminalSample === undefined ||
      facts.access.successfulAccessProbability.numerator > 0)
  );
}

function compareFacts(
  left: CorpCentralDefenseFacts,
  right: CorpCentralDefenseFacts,
): number {
  const terminal =
    Number(unblockedTerminalThreat(left)) -
    Number(unblockedTerminalThreat(right));
  if (terminal !== 0) return terminal > 0 ? 1 : -1;
  const guaranteed = guaranteedTerminalComparison(left, right);
  if (guaranteed) return guaranteed;
  const firstAgendaCoverage =
    Number(requiresFirstAgendaCoverageBeforeFurtherLayering(left, right)) -
    Number(requiresFirstAgendaCoverageBeforeFurtherLayering(right, left));
  if (firstAgendaCoverage !== 0) return firstAgendaCoverage > 0 ? 1 : -1;
  const agenda = compare(
    expectedLoss(left, left.cards.agendaPointValue),
    expectedLoss(right, right.cards.agendaPointValue),
  );
  if (agenda !== 0) return agenda;
  const trash = compare(
    expectedLoss(left, left.cards.importantTrashableCardCount),
    expectedLoss(right, right.cards.importantTrashableCardCount),
  );
  if (trash !== 0) return trash;
  const populated =
    Number(left.cards.populationCardCount > 0) -
    Number(right.cards.populationCardCount > 0);
  if (populated !== 0) return populated;
  if (left.access.isMultiaccess !== right.access.isMultiaccess)
    return left.access.isMultiaccess ? 1 : -1;
  const accessCount =
    Math.min(left.access.accessibleCardCount, left.cards.populationCardCount) -
    Math.min(right.access.accessibleCardCount, right.cards.populationCardCount);
  if (accessCount !== 0) return accessCount > 0 ? 1 : -1;
  const successfulTurns =
    left.access.recentSuccessfulAccessRunnerTurns -
    right.access.recentSuccessfulAccessRunnerTurns;
  if (successfulTurns !== 0) return successfulTurns > 0 ? 1 : -1;
  const recentPressure =
    left.access.recentRunOrAccessEvents - right.access.recentRunOrAccessEvents;
  if (recentPressure !== 0) return recentPressure > 0 ? 1 : -1;
  const serverEffects =
    left.access.serverBoundEffectIds.length -
    right.access.serverBoundEffectIds.length;
  return serverEffects === 0 ? 0 : serverEffects > 0 ? 1 : -1;
}

/**
 * A non-terminal central with known agenda exposure gets its first ICE before
 * the Corp adds another layer to the other central. This is deliberately
 * symmetric between HQ and R&D and does not claim that one ICE fully protects
 * a server; it preserves the larger marginal access reduction of first
 * coverage while terminal danger still remains authoritative.
 */
function requiresFirstAgendaCoverageBeforeFurtherLayering(
  candidate: CorpCentralDefenseFacts,
  other: CorpCentralDefenseFacts,
): boolean {
  return (
    candidate.installedIceCount === 0 &&
    other.installedIceCount > 0 &&
    expectedLoss(candidate, candidate.cards.agendaPointValue).numerator > 0n
  );
}

function lossesAreNear(left: Fraction, right: Fraction): boolean {
  const ordering = compare(left, right);
  if (ordering === 0) return true;
  const smaller = ordering < 0 ? left : right;
  const larger = ordering < 0 ? right : left;
  if (smaller.numerator === 0n || larger.numerator === 0n) return false;
  // Exact policy band: the weaker loss projection must be at least 80% of
  // the stronger one. This is a ratio contract, never an additive score.
  return (
    smaller.numerator * larger.denominator * 5n >=
    larger.numerator * smaller.denominator * 4n
  );
}

function areNearTieFacts(
  left: CorpCentralDefenseFacts,
  right: CorpCentralDefenseFacts,
): boolean {
  if (
    left.cards.populationCardCount === 0 ||
    right.cards.populationCardCount === 0 ||
    unblockedTerminalThreat(left) !== unblockedTerminalThreat(right) ||
    guaranteedTerminalComparison(left, right) !== 0 ||
    requiresFirstAgendaCoverageBeforeFurtherLayering(left, right) ||
    requiresFirstAgendaCoverageBeforeFurtherLayering(right, left) ||
    !lossesAreNear(
      expectedLoss(left, left.cards.agendaPointValue),
      expectedLoss(right, right.cards.agendaPointValue),
    ) ||
    !lossesAreNear(
      expectedLoss(left, left.cards.importantTrashableCardCount),
      expectedLoss(right, right.cards.importantTrashableCardCount),
    )
  ) {
    return false;
  }
  const leftAccessCount = Math.min(
    left.access.accessibleCardCount,
    left.cards.populationCardCount,
  );
  const rightAccessCount = Math.min(
    right.access.accessibleCardCount,
    right.cards.populationCardCount,
  );
  return (
    Math.abs(leftAccessCount - rightAccessCount) <= 1 &&
    Math.abs(
      left.access.recentSuccessfulAccessRunnerTurns -
        right.access.recentSuccessfulAccessRunnerTurns,
    ) <= 1 &&
    Math.abs(
      left.access.serverBoundEffectIds.length -
        right.access.serverBoundEffectIds.length,
    ) <= 1
  );
}

function allowsBoundedHqBluff(
  input: CorpCentralDefenseAllocationInput,
  hq: CorpCentralDefenseFacts,
  rd: CorpCentralDefenseFacts,
  comparison: number,
): boolean {
  const cadence = input.hqHoldCadence;
  if (
    !cadence ||
    cadence.status !== "available" ||
    cadence.receiptId.length === 0 ||
    cadence.turnKey !== input.turnKey ||
    cadence.factsStateVersion !== input.observedAtStateVersion
  )
    return false;
  const nonAgendas = hq.cards.populationCardCount - hq.cards.agendaCardCount;
  const rdFocus =
    rd.access.isMultiaccess ||
    rd.access.serverBoundEffectIds.length > 0 ||
    rd.access.recentSuccessfulAccessRunnerTurns >
      hq.access.recentSuccessfulAccessRunnerTurns;
  return (
    comparison < 0 &&
    rdFocus &&
    hq.cards.populationCardCount === 5 &&
    hq.cards.agendaCardCount === 1 &&
    nonAgendas === 4 &&
    hq.cards.importantTrashableCardCount === 0 &&
    (hq.threat === "none" || hq.threat === "material") &&
    !hq.access.isMultiaccess &&
    hq.access.serverBoundEffectIds.length === 0
  );
}

export function allocateCorpCentralDefense(
  input: CorpCentralDefenseAllocationInput,
): CorpCentralDefenseAllocation {
  const { hq, rd } = input;
  const cadence = input.hqHoldCadence;
  if (
    !isSafeWhole(input.observedAtStateVersion) ||
    typeof input.turnKey !== "string" ||
    input.turnKey.length === 0 ||
    !isValidFacts(hq) ||
    !isValidFacts(rd) ||
    hq.serverId !== "hq" ||
    rd.serverId !== "rd" ||
    (cadence !== undefined &&
      (!(cadence.status === "available" || cadence.status === "consumed") ||
        cadence.receiptId.length === 0 ||
        cadence.turnKey.length === 0 ||
        !isSafeWhole(cadence.factsStateVersion) ||
        cadence.factsStateVersion > input.observedAtStateVersion ||
        (cadence.status === "available" &&
          (cadence.turnKey !== input.turnKey ||
            cadence.factsStateVersion !== input.observedAtStateVersion))))
  ) {
    return { status: "unknown", reason: "incomplete_or_invalid_facts" };
  }

  const comparison = compareFacts(hq, rd);
  const selectedServerId: CorpCentralDefenseServerId =
    comparison >= 0 ? "hq" : "rd";
  const hqEvidence = evidenceFor(hq);
  const rdEvidence = evidenceFor(rd);
  if (!hqEvidence || !rdEvidence) {
    return { status: "unknown", reason: "incomplete_or_invalid_facts" };
  }
  const evidence = { hq: hqEvidence, rd: rdEvidence };
  const hqHold =
    cadence?.status === "consumed"
      ? { status: "consumed" as const, receiptId: cadence.receiptId }
      : allowsBoundedHqBluff(input, hq, rd, comparison) && cadence
        ? { status: "eligible_once" as const, receiptId: cadence.receiptId }
        : { status: "ineligible" as const };
  const canonicalNearTieCandidateServerIds: readonly CorpCentralDefenseServerId[] =
    areNearTieFacts(hq, rd) ? SERVER_ORDER : [];
  return {
    status: "known",
    selectedServerId,
    evidence,
    canonicalNearTieCandidateServerIds,
    hqHold,
  };
}
