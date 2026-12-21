import type { CardInstanceId, GameState } from "@netgrid/shared";
import { runnerInstalledCardIds } from "./runner-installed-cards";
import { definitionFor, mustInstance } from "../game/state/card-server-lookup";
import { cardCounter, setCardCounter } from "../game/state/turn-flags-counters";
import { restrictedHostedCreditSourceForDefinition } from "../game/run/run-duration-payment";
import { effectiveCardHasNormalizedSubtype } from "../ability-engine/card-implementation-modifiers";

type RunnerStartCreditRefreshEntry = {
  cardId: CardInstanceId;
  definitionId: number;
  title: string;
  counterType: "bit" | "recurring_credit";
  before: number;
  after: number;
  clearSpent: boolean;
};

export function quoteRunnerStartCreditRefresh(
  state: GameState,
  stealthOnly = false,
): RunnerStartCreditRefreshEntry[] {
  return runnerInstalledCardIds(state).flatMap(
    (cardId): RunnerStartCreditRefreshEntry[] => {
      const instance = state.cardInstances[cardId]!;
      if (
        stealthOnly &&
        (!instance.faceup ||
          instance.maintenance ||
          instance.controller !== "runner" ||
          !effectiveCardHasNormalizedSubtype(state, cardId, "stealth"))
      )
        return [];
      const definition = definitionFor(state, cardId);
      const restrictedSource =
        restrictedHostedCreditSourceForDefinition(definition);
      if (restrictedSource?.refresh?.timing === "run_start") return [];
      if (restrictedSource?.refresh) {
        if (
          restrictedSource.counterType !== "bit" ||
          restrictedSource.refresh.timing !== "start_of_runner_turn" ||
          !["refill_to_capacity_if_used", "replace_spent_credits"].includes(
            restrictedSource.refresh.mode,
          )
        )
          throw Error("Restricted hosted credit source is invalid.");
        const previous = cardCounter(state, cardId, "bit");
        const capacity =
          restrictedSource.refresh.mode === "replace_spent_credits"
            ? previous + (instance.hostedCreditsSpentSinceRefresh ?? 0)
            : Math.max(0, Math.floor(restrictedSource.capacity));
        return [
          {
            cardId,
            definitionId: definition.id,
            title: definition.title,
            counterType: "bit" as const,
            before: previous,
            after: Math.max(previous, capacity),
            clearSpent: true,
          },
        ];
      }
      const recurringCredits = definition.recurringCredits ?? 0;
      if (recurringCredits <= 0) return [];
      return [
        {
          cardId,
          definitionId: definition.id,
          title: definition.title,
          counterType: "recurring_credit" as const,
          before: cardCounter(state, cardId, "recurring_credit"),
          after: recurringCredits,
          clearSpent: false,
        },
      ];
    },
  );
}

export function applyRunnerStartCreditRefresh(
  state: GameState,
  entry: {
    cardId: CardInstanceId;
    counterType: "bit" | "recurring_credit";
    before: number;
    after: number;
    clearSpent: boolean;
  },
): void {
  const card = mustInstance(state.cardInstances, entry.cardId);
  if (entry.clearSpent) delete card.hostedCreditsSpentSinceRefresh;
  if (entry.before !== entry.after)
    setCardCounter(state, entry.cardId, entry.counterType, entry.after);
}
