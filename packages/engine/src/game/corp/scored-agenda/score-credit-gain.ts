import type { CardInstanceId, GameState } from "@netgrid/shared";
import type { CardScoredAgendaImplementation } from "../../../ability-engine/definition-types";
import { agendaPointsForScoredCard } from "../../win-conditions";

/** Shared with execution before/after moving the source into the score area. */
export function directScoreCreditGain(
  state: Pick<GameState, "corp" | "cardInstances">,
  sourceId: CardInstanceId,
  profile: CardScoredAgendaImplementation | undefined,
): number | undefined {
  let amount: number;
  if (profile?.kind === "gain_credits_on_score") amount = profile.amount;
  else if (profile?.kind === "gain_credits_per_scored_agenda_point_on_score") {
    if (
      !Number.isSafeInteger(profile.creditPerPoint) ||
      profile.creditPerPoint < 0
    )
      throw Error("score_credit_per_point_invalid");
    const scoredIds = new Set([...state.corp.scoreArea, sourceId]);
    amount =
      profile.creditPerPoint *
      [...scoredIds].reduce(
        (sum, id) => sum + agendaPointsForScoredCard(state, id),
        0,
      );
  } else return undefined;
  if (!Number.isSafeInteger(amount) || amount < 0)
    throw Error("score_credit_gain_invalid");
  return amount;
}
