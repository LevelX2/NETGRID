import type { CardScoredAgendaImplementation } from "./definition-types";

/** Extra agenda points an agenda adds to its printed points when it is scored.
 * Shared by the actual scoring and every quote; reads no game state. */
export function scoredAgendaPointBonus(
  scoredAgenda: CardScoredAgendaImplementation | undefined,
  advancementCounters: number,
  effectiveAdvancementRequirement: number,
): number {
  switch (scoredAgenda?.kind) {
    case "fixed_bonus_agenda_points_on_score":
      return scoredAgenda.amount;
    case "overadvance_bonus_agenda_points":
      return Math.floor(
        Math.max(0, advancementCounters - effectiveAdvancementRequirement) /
          scoredAgenda.perExcessAdvancementCounters,
      );
    default:
      return 0;
  }
}
