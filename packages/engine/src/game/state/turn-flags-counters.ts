import {
  type CardInstance,
  type CardInstanceId,
  type CounterType,
  type GameState,
} from "@netgrid/shared";
import { mustInstance } from "./card-server-lookup";

export function cardCounter(
  state: GameState,
  cardId: CardInstanceId,
  counterType: CounterType,
): number {
  return mustInstance(state.cardInstances, cardId).counters?.[counterType] ?? 0;
}

export function setCardCounter(
  state: GameState,
  cardId: CardInstanceId,
  counterType: CounterType,
  amount: number,
): void {
  if (!Number.isInteger(amount) || amount < 0)
    throw new Error("Counter amount ist ungueltig.");
  const instance = mustInstance(state.cardInstances, cardId);
  const counters = { ...(instance.counters ?? {}) };
  if (amount === 0) delete counters[counterType];
  else counters[counterType] = amount;
  const { counters: _counters, ...withoutCounters } = instance;
  void _counters;
  state.cardInstances[cardId] =
    Object.keys(counters).length > 0
      ? { ...withoutCounters, counters }
      : withoutCounters;
}

export function cardInstanceWithoutCounters(
  instance: CardInstance,
): CardInstance {
  const { counters: _counters, ...withoutCounters } = instance;
  void _counters;
  return { ...withoutCounters, advancementCounters: 0 };
}

export function clearCardCounters(
  state: GameState,
  cardId: CardInstanceId,
): void {
  const instance = mustInstance(state.cardInstances, cardId);
  state.cardInstances[cardId] = cardInstanceWithoutCounters(instance);
}

export function addCardCounter(
  state: GameState,
  cardId: CardInstanceId,
  counterType: CounterType,
  amount: number,
): void {
  if (!Number.isInteger(amount) || amount < 0)
    throw new Error("Counter amount ist ungueltig.");
  setCardCounter(
    state,
    cardId,
    counterType,
    cardCounter(state, cardId, counterType) + amount,
  );
}

export function spendCardCounter(
  state: GameState,
  cardId: CardInstanceId,
  counterType: CounterType,
  amount: number,
): void {
  if (!Number.isInteger(amount) || amount < 0)
    throw new Error("Counter amount ist ungueltig.");
  const current = cardCounter(state, cardId, counterType);
  if (current < amount) throw new Error("Nicht genug Counter vorhanden.");
  setCardCounter(state, cardId, counterType, current - amount);
}

export function ensureRunnerTurnFlags(
  state: GameState,
): NonNullable<GameState["runnerTurnFlags"]> {
  const flags = (state.runnerTurnFlags ??= {
    stoleAgendaThisTurn: false,
    stoleAgendaLastTurn: false,
    stolenAgendaIdsThisTurn: [],
    stolenAgendaAdvancementCountersThisTurn: 0,
    stolenAgendaAdvancementCountersLastTurn: 0,
    runnerReceivedTagThisTurn: false,
    stoleResearchAgendaThisTurn: false,
    stoleGrayOpsAgendaThisTurn: false,
    stoleBlackOpsAgendaThisTurn: false,
    runAttemptsThisTurn: 0,
    runAttemptsLastTurn: 0,
    runAttemptsThisGame: 0,
    trashedNodeThisTurn: false,
    trashedNodeLastTurn: false,
    trashedAdvertisementThisTurn: false,
    trashedTransactionsThisTurn: false,
    installedResourceIdsThisTurn: [],
    installedResourceIdsLastTurn: [],
    successfulHqRunThisTurn: false,
    successfulRunThisTurn: false,
    damagePreventionUsage: {},
    runnerActionOrdinal: 0,
    abilityUsedSourceIdsByLimitKey: {},
    startOfTurnFloatingCreditsApplied: false,
    bonusRunPending: false,
    forgoNextActionPending: false,
    forgoNextActionsPending: 0,
    runLockActionsPending: 0,
    runnerRunLockCreditCost: 0,
    valuPakProgramInstallActionsRemaining: 0,
    valuPakTemporaryProgramInstallCredits: 0,
    delayedInstallStartTurnResolvedSourceIds: [],
    successfulRunExtraRunPending: false,
    successfulRunExtraRunUsedThisTurn: false,
  });
  flags.stolenAgendaIdsThisTurn ??= [];
  flags.stolenAgendaAdvancementCountersThisTurn ??= 0;
  flags.stolenAgendaAdvancementCountersLastTurn ??= 0;
  flags.runnerReceivedTagThisTurn ??= false;
  flags.stoleResearchAgendaThisTurn ??= false;
  flags.stoleGrayOpsAgendaThisTurn ??= false;
  flags.stoleBlackOpsAgendaThisTurn ??= false;
  flags.runAttemptsThisTurn ??= 0;
  flags.runAttemptsLastTurn ??= 0;
  flags.runAttemptsThisGame ??= 0;
  flags.trashedNodeThisTurn ??= false;
  flags.trashedNodeLastTurn ??= false;
  flags.trashedAdvertisementThisTurn ??= false;
  flags.trashedTransactionsThisTurn ??= false;
  flags.installedResourceIdsThisTurn ??= [];
  flags.installedResourceIdsLastTurn ??= [];
  flags.successfulHqRunThisTurn ??= false;
  flags.successfulRunThisTurn ??= false;
  flags.damagePreventionUsage ??= {};
  flags.runnerActionOrdinal ??= 0;
  flags.abilityUsedSourceIdsByLimitKey ??= {};
  flags.startOfTurnFloatingCreditsApplied ??= false;
  flags.bonusRunPending ??= false;
  flags.forgoNextActionPending ??= false;
  flags.forgoNextActionsPending ??= 0;
  flags.runLockActionsPending ??= 0;
  flags.runnerRunLockCreditCost ??= 0;
  flags.valuPakProgramInstallActionsRemaining ??= 0;
  flags.valuPakTemporaryProgramInstallCredits ??= 0;
  flags.delayedInstallStartTurnResolvedSourceIds ??= [];
  flags.successfulRunExtraRunPending ??= false;
  flags.successfulRunExtraRunUsedThisTurn ??= false;
  flags.delayedEndTurnEffects ??= [];
  flags.corpRezzedIceThisTurn ??= 0;
  return flags;
}

/** Pure capacity lookup shared by damage runtime and PlayerView projection. */
export function damagePreventionUsedThisTurn(
  state: GameState,
  cardId: CardInstanceId,
): number {
  return Math.max(
    0,
    Math.floor(state.runnerTurnFlags?.damagePreventionUsage?.[cardId] ?? 0),
  );
}

export function recordRunnerActionSpent(
  state: GameState,
  amount: number,
): void {
  recordRunnerActionCapacityConsumed(state, amount);
}

export function recordRunnerActionCapacityConsumed(
  state: GameState,
  amount: number,
): void {
  if (!Number.isInteger(amount) || amount <= 0) return;
  const flags = ensureRunnerTurnFlags(state);
  flags.runnerActionOrdinal =
    Math.max(0, Math.floor(flags.runnerActionOrdinal ?? 0)) + amount;
  flags.currentRunnerActionOrdinal = flags.runnerActionOrdinal;
  flags.runLockActionsPending = Math.max(
    0,
    Math.floor(flags.runLockActionsPending ?? 0) - amount,
  );
}

export function hasSuccessfulHqRunThisTurn(state: GameState): boolean {
  return state.runnerTurnFlags?.successfulHqRunThisTurn === true;
}

export function hasSuccessfulRunThisTurn(state: GameState): boolean {
  return state.runnerTurnFlags?.successfulRunThisTurn === true;
}

export function ensureCorpTurnFlags(
  state: GameState,
): NonNullable<GameState["corpTurnFlags"]> {
  const flags = (state.corpTurnFlags ??= {
    installedIceThisTurn: false,
    installedIceLastTurn: false,
    scoredBlackOpsAgendaThisTurn: false,
    scoredBlackOpsAgendaLastTurn: false,
  });
  flags.scoredBlackOpsAgendaThisTurn ??= false;
  flags.scoredBlackOpsAgendaLastTurn ??= false;
  flags.edgerunnerTempsInstallActionsRemaining ??= 0;
  flags.counterPreventionUsedSourceIdsThisTurn ??= [];
  flags.scoredAgendaStartDrawChoiceResolvedSourceIds ??= [];
  flags.scoredAgendaStartDrawChoiceSelectedSourceIds ??= [];
  flags.fortActivityServerIdsSinceCorpTurnStart ??= [];
  return flags;
}
