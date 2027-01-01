import { CARD_DEFINITIONS_BY_ID } from "../card-definitions";
import { cardImplementationForDefinitionId } from "../card-implementations/registry";
import type { CardScoredAgendaImplementation } from "./definition-types";
import { scoredAgendaPointBonus } from "./scored-agenda-point-bonus";

export type AgendaDefinitionScoreQuote =
  | {
      complete: false;
      reason:
        | "unknown_agenda_definition"
        | "invalid_score_projection"
        | "invalid_score_implementation";
    }
  | {
      complete: true;
      definitionId: number;
      advancementCounters: number;
      effectiveAdvancementRequirement: number;
      agendaPoints: number;
      bonusAgendaPoints: number;
      minimumAdvancementCountersForRequestedPoints: number | null;
    };

/** Quotes point value at scoring from public card identity and visible effective difficulty.
 * This is a rule payoff quote, not legality, affordability or a future-state certificate.
 */
export function quoteAgendaDefinitionScorePoints(
  definitionId: number,
  effectiveAdvancementRequirement: number,
  advancementCounters: number,
  requestedAgendaPoints: number,
): AgendaDefinitionScoreQuote {
  const definition = CARD_DEFINITIONS_BY_ID[definitionId];
  if (!definition || definition.type !== "agenda")
    return { complete: false, reason: "unknown_agenda_definition" };
  if (
    ![
      effectiveAdvancementRequirement,
      advancementCounters,
      requestedAgendaPoints,
    ].every(isNonNegativeInteger)
  )
    return { complete: false, reason: "invalid_score_projection" };
  const printedPoints = definition.agendaPoints;
  const scoredAgenda =
    cardImplementationForDefinitionId(definitionId)?.scoredAgenda;
  if (!isNonNegativeInteger(printedPoints) || !hasValidPointBonus(scoredAgenda))
    return { complete: false, reason: "invalid_score_implementation" };
  const bonusAt = (counters: number) =>
    scoredAgendaPointBonus(
      scoredAgenda,
      counters,
      effectiveAdvancementRequirement,
    );
  const bonusAgendaPoints = bonusAt(advancementCounters);
  const agendaPoints = printedPoints + bonusAgendaPoints;
  const missingPoints = Math.max(
    0,
    requestedAgendaPoints -
      printedPoints -
      bonusAt(effectiveAdvancementRequirement),
  );
  const minimumAdvancementCountersForRequestedPoints =
    missingPoints === 0
      ? effectiveAdvancementRequirement
      : scoredAgenda?.kind === "overadvance_bonus_agenda_points"
        ? effectiveAdvancementRequirement +
          missingPoints * scoredAgenda.perExcessAdvancementCounters
        : null;
  if (
    !Number.isSafeInteger(agendaPoints) ||
    (minimumAdvancementCountersForRequestedPoints !== null &&
      !Number.isSafeInteger(minimumAdvancementCountersForRequestedPoints))
  )
    return { complete: false, reason: "invalid_score_projection" };
  return {
    complete: true,
    definitionId,
    advancementCounters,
    effectiveAdvancementRequirement,
    agendaPoints,
    bonusAgendaPoints,
    minimumAdvancementCountersForRequestedPoints,
  };
}

function isNonNegativeInteger(value: unknown): value is number {
  return Number.isSafeInteger(value) && Number(value) >= 0;
}

function hasValidPointBonus(
  scoredAgenda: CardScoredAgendaImplementation | undefined,
): boolean {
  switch (scoredAgenda?.kind) {
    case "fixed_bonus_agenda_points_on_score":
      return isNonNegativeInteger(scoredAgenda.amount);
    case "overadvance_bonus_agenda_points":
      return (
        isNonNegativeInteger(scoredAgenda.perExcessAdvancementCounters) &&
        scoredAgenda.perExcessAdvancementCounters > 0
      );
    default:
      return true;
  }
}
