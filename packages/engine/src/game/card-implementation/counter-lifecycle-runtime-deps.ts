import { lastCorpTurnScoring } from "../../mechanics/recent-corp-agenda-score";
import { grantRunnerTagAvoidance } from "../damage/runner-tag-avoidance";
import type { CardImplementationRuntimeDependencies } from "../../ability-engine/card-implementation-runtime";
import { runnerCardImplementationAbilityLimitHost } from "../../ability-engine/card-implementation-ability-limits";

export type CounterLifecycleRuntimeDepsKey =
  | "cardCounter"
  | "runnerRunAttemptsLastTurn"
  | "runnerRunAttemptsThisGame"
  | "runnerTrashedNodeLastTurn"
  | "runnerTrashedAdvertisementThisTurn"
  | "runnerTrashedTransactionsThisTurn"
  | "runnerInstalledResourceLastTurn"
  | "runnerMadeSuccessfulRunOnServerThisTurn"
  | "runnerLiberatedAgendaSubtypeThisTurn"
  | "corpScoredAgendaSubtypeLastTurn"
  | "addCounterToAllInstalledRunnerIcebreakers"
  | "removeRunnerTags"
  | "avoidNextTag"
  | "abilityLimits";

export type CounterLifecycleCardImplementationRuntimeDeps = Pick<
  CardImplementationRuntimeDependencies,
  CounterLifecycleRuntimeDepsKey
>;

type RuntimeState = Parameters<
  CounterLifecycleCardImplementationRuntimeDeps["cardCounter"]
>[0];

export type CounterLifecycleRuntimeDepsHost = {
  counters: {
    cardCounter: CounterLifecycleCardImplementationRuntimeDeps["cardCounter"];
    addCounterToAllInstalledRunnerIcebreakers: CounterLifecycleCardImplementationRuntimeDeps["addCounterToAllInstalledRunnerIcebreakers"];
  };
  lifecycle: {
    hasSuccessfulHqRunThisTurn: (state: RuntimeState) => boolean;
    runnerLiberatedAgendaSubtypeThisTurn: CounterLifecycleCardImplementationRuntimeDeps["runnerLiberatedAgendaSubtypeThisTurn"];
    corpScoredBlackOpsAgendaLastTurn: (state: RuntimeState) => boolean;
  };
};

export function createCounterLifecycleCardImplementationRuntimeDeps(
  host: CounterLifecycleRuntimeDepsHost,
): CounterLifecycleCardImplementationRuntimeDeps {
  return {
    cardCounter: (state, cardId, counterType) =>
      host.counters.cardCounter(state, cardId, counterType),
    runnerRunAttemptsLastTurn,
    runnerRunAttemptsThisGame,
    runnerTrashedNodeLastTurn,
    runnerTrashedAdvertisementThisTurn: (state) =>
      state.runnerTurnFlags?.trashedAdvertisementThisTurn === true,
    runnerTrashedTransactionsThisTurn: (state) =>
      state.runnerTurnFlags?.trashedTransactionsThisTurn === true,
    runnerInstalledResourceLastTurn,
    runnerMadeSuccessfulRunOnServerThisTurn: (state, server) => {
      switch (server) {
        case "hq":
          return host.lifecycle.hasSuccessfulHqRunThisTurn(state);
        case "rd":
          return state.runnerTurnFlags?.successfulRdRunThisTurn === true;
        case "archives":
          return (
            state.runnerTurnRunHistory?.current?.includes("archives") === true
          );
        case "any_data_fort":
          return state.runnerTurnFlags?.successfulRunThisTurn === true;
      }
    },
    runnerLiberatedAgendaSubtypeThisTurn: (state, subtype) =>
      host.lifecycle.runnerLiberatedAgendaSubtypeThisTurn(state, subtype),
    corpScoredAgendaSubtypeLastTurn: (state, subtype) =>
      subtype === "asset"
        ? lastCorpTurnScoring(state).scoredAsset
        : host.lifecycle.corpScoredBlackOpsAgendaLastTurn(state),
    addCounterToAllInstalledRunnerIcebreakers: (state, counterType, amount) =>
      host.counters.addCounterToAllInstalledRunnerIcebreakers(
        state,
        counterType,
        amount,
      ),
    removeRunnerTags,
    avoidNextTag,
    abilityLimits: runnerCardImplementationAbilityLimitHost,
  };
}

function runnerRunAttemptsLastTurn(state: RuntimeState): number {
  return Math.max(
    0,
    Math.floor(state.runnerTurnFlags?.runAttemptsLastTurn ?? 0),
  );
}

function runnerRunAttemptsThisGame(state: RuntimeState): number {
  return Math.max(
    0,
    Math.floor(state.runnerTurnFlags?.runAttemptsThisGame ?? 0),
  );
}

function runnerTrashedNodeLastTurn(state: RuntimeState): boolean {
  return state.runnerTurnFlags?.trashedNodeLastTurn === true;
}

function runnerInstalledResourceLastTurn(state: RuntimeState): boolean {
  return (state.runnerTurnFlags?.installedResourceIdsLastTurn ?? []).some(
    (cardId) => state.runner.rig.resources.includes(cardId),
  );
}

function removeRunnerTags(
  state: RuntimeState,
  mode: Parameters<
    CounterLifecycleCardImplementationRuntimeDeps["removeRunnerTags"]
  >[1],
  amount?: Parameters<
    CounterLifecycleCardImplementationRuntimeDeps["removeRunnerTags"]
  >[2],
): ReturnType<
  CounterLifecycleCardImplementationRuntimeDeps["removeRunnerTags"]
> {
  const maxAmount =
    mode === "all" ? state.runner.tags : Math.max(0, Math.floor(amount ?? 0));
  const removedTags = Math.min(state.runner.tags, maxAmount);
  state.runner.tags = Math.max(0, state.runner.tags - removedTags);
  return {
    removedTags,
    runnerTagsAfter: state.runner.tags,
    publicPayload: {
      removedTags,
      runnerTagsAfter: state.runner.tags,
    },
  };
}

function avoidNextTag(
  state: RuntimeState,
  amount: Parameters<CounterLifecycleCardImplementationRuntimeDeps["avoidNextTag"]>[1],
  source: Parameters<CounterLifecycleCardImplementationRuntimeDeps["avoidNextTag"]>[2],
): ReturnType<CounterLifecycleCardImplementationRuntimeDeps["avoidNextTag"]> {
  return grantRunnerTagAvoidance(state, amount, source);
}
