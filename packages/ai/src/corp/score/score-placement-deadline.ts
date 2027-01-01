import type { AiDecisionInput, VisibleCard } from "@netgrid/shared";
import { planningCardByDefinitionId } from "@netgrid/cards/planning";
import { scoringTurns } from "./score-funding-windows";
import { placementFrontier, singleTargetOperations } from "./score-placement";

// Only the first two future budgets are Engine observations. Beyond them
// the second rate and mandatory draw are explicitly conditional.
export function placementDeadline(
  input: AiDecisionInput,
  card: VisibleCard,
  hand: readonly VisibleCard[],
  advance: number,
  install: number,
  cash: number,
  now: number,
) {
  const view = input.playerView,
    future = view.own.corpFutureFlexibleClicks,
    draws = scoringTurns(view);
  if (
    !card.known ||
    !card.definitionId ||
    card.type !== "agenda" ||
    !future ||
    draws === undefined ||
    !Number.isSafeInteger(advance) ||
    advance < 1 ||
    cash < 0 ||
    view.own.installRezOnlyCredits ||
    view.own.corpEndTurnCreditObligation?.creditsDue ||
    planningCardByDefinitionId(card.definitionId)?.engine.scoreRestriction
  )
    return;
  const tools = singleTargetOperations(hand);
  if (!tools.length) return;
  const [best] = placementFrontier(advance, tools, cash);
  if (!best || !best.operations.length) return;
  const clicks = best.clicks + install;
  const capacity =
    now + (draws ? future[0] : 0) + Math.max(0, draws - 1) * future[1];
  const remaining = Math.max(0, clicks - now);
  const turns =
    remaining === 0
      ? 0
      : remaining <= future[0]
        ? 1
        : future[1]
          ? 1 + Math.ceil((remaining - future[0]) / future[1])
          : undefined;
  if (turns === undefined) return;
  return {
    clicks,
    credits: best.credits,
    operations: best.operations.length,
    markers: best.counters,
    basic: best.basic,
    turns,
    draws,
    conditional: turns > 2,
    slack: capacity - clicks,
    lastStart: now > 0 && capacity === clicks,
  };
}
