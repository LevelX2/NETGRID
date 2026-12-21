import { planningCardByDefinitionId } from "@netgrid/cards/planning";
import type { AiDecisionInput } from "@netgrid/shared";

/** A public draw replacement rules out a proof; it does not predict the
 * Corp's choice, grant a future action, or value an ordinary end turn. */
export function runnerCanForceEmptyCorpDraw(input: AiDecisionInput): boolean {
  const { opponent } = input.playerView;
  return (
    input.side === "runner" &&
    opponent.deckCount === 0 &&
    opponent.scoreArea.every((card) => {
      if (!card.known || card.definitionId === undefined) return false;
      const scored = planningCardByDefinitionId(card.definitionId)?.engine
        .scoredAgenda;
      return (
        scored?.kind !== "corp_start_turn_spend_counter_to_skip_base_draw" ||
        (card.counters?.[scored.counterType] ?? 0) <= 0
      );
    })
  );
}
