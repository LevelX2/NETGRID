import type {
  CardInstanceId,
  GameState,
  LegalAction,
  RunStartCreditPoolQuote,
} from "@netgrid/shared";
import { CARD_DEFINITIONS_BY_ID } from "../../card-definitions";
import { cardImplementationForDefinitionId } from "../../card-implementations/registry";
import { executeHostedCreditAddition } from "../../ability-engine/hosted-credit-addition";
import { addHostedCreditsForEffect } from "../../ability-engine/card-implementation-effect-adapters";
import { runnerInstalledCardIds } from "../state/card-server-lookup";
import {
  addCardCounter,
  cardCounter,
  spendCardCounter,
} from "../state/turn-flags-counters";

function runReserve(state: GameState, id: CardInstanceId) {
  const instance = state.cardInstances[id];
  if (
    !instance ||
    instance.controller !== "runner" ||
    !instance.faceup ||
    !runnerInstalledCardIds(state).includes(id)
  )
    return undefined;
  const source = cardImplementationForDefinitionId(
    instance.definitionId,
  )?.restrictedHostedCreditSource;
  if (source?.refresh?.timing !== "run_start") return undefined;
  if (
    source.refresh.mode !== "reset_to_capacity" ||
    !("expires" in source) ||
    source.expires !== "run_end" ||
    !Number.isSafeInteger(source.capacity) ||
    source.capacity <= 0
  )
    throw new Error("run_hosted_credit_source_invalid");
  return source;
}

/** Actual counter return; the common counter result also drives the Chronicle. */
function returnReserve(
  state: GameState,
  id: CardInstanceId,
  action?: LegalAction,
): void {
  const amount = cardCounter(state, id, "bit");
  if (!amount) return;
  const definition =
    CARD_DEFINITIONS_BY_ID[state.cardInstances[id]!.definitionId]!;
  spendCardCounter(state, id, "bit", amount);
  if (action)
    action.resolvedEffects = [
      ...(action.resolvedEffects ?? []),
      {
        effectId: `${state.stateVersion}.${id}.run_credit_return`,
        kind: "counter_change",
        visibility: "public",
        side: "runner",
        counterType: "bit",
        amount,
        removedCounterAmount: amount,
        remainingCounters: 0,
        reason: "run_end",
        sourceCardInstanceId: id,
        sourceDefinitionId: definition.id,
        sourceTitle: definition.title,
      },
    ];
}

/** Shared transition for real starts and the explicitly conditional view quote. */
function loadReserve(
  state: GameState,
  id: CardInstanceId,
  action?: LegalAction,
): void {
  const source = runReserve(state, id);
  if (!source || state.cardInstances[id]!.maintenance) return;
  returnReserve(state, id, action);
  const definition =
    CARD_DEFINITIONS_BY_ID[state.cardInstances[id]!.definitionId]!;
  const result = executeHostedCreditAddition(
    state,
    {
      sourceCardId: id,
      sourceDefinitionId: definition.id,
      sourceTitle: definition.title,
      controller: "runner",
      reason: "run_start",
      addHostedCredits: (cardId, amount) =>
        addHostedCreditsForEffect(
          { addCardCounter, cardCounter },
          state,
          cardId,
          amount,
        ),
    },
    {
      kind: "add_hosted_credits",
      target: "source",
      amount: source.capacity,
      visibility: "public",
    },
    0,
  );
  if (action)
    action.resolvedEffects = [
      ...(action.resolvedEffects ?? []),
      ...result.resolvedEffects.map((effect) => ({
        ...effect,
        sourceCardInstanceId: id,
      })),
    ];
}

export function loadRunScopedHostedCredits(
  state: GameState,
  action?: LegalAction,
): void {
  if (!state.run) throw new Error("run_hosted_credit_start_without_run");
  for (const id of runnerInstalledCardIds(state).slice().sort()) {
    if (!runReserve(state, id) || state.cardInstances[id]!.maintenance)
      continue;
    if (!action) throw new Error("run_hosted_credit_result_collector_missing");
    loadReserve(state, id, action);
  }
}

export function returnRunScopedHostedCredits(
  state: GameState,
  action?: LegalAction,
): void {
  for (const id of runnerInstalledCardIds(state).slice().sort()) {
    // Deactivation does not extend the reserve's lifetime.
    if (!runReserve(state, id) || !cardCounter(state, id, "bit")) continue;
    if (!action) throw new Error("run_hosted_credit_result_collector_missing");
    returnReserve(state, id, action);
  }
}

export function quoteRunStartHostedCredits(
  state: GameState,
  id: CardInstanceId,
): RunStartCreditPoolQuote | undefined {
  if (
    state.run ||
    !runReserve(state, id) ||
    state.cardInstances[id]!.maintenance ||
    state.cardInstances[id]!.hostedCreditsReserved
  )
    return undefined;
  // This owner changes only the source counter record. Other state is read-only.
  const projected = { ...state, cardInstances: { ...state.cardInstances } };
  loadReserve(projected, id);
  return {
    sourceCardInstanceId: id,
    sourceDefinitionId: state.cardInstances[id]!.definitionId,
    stateVersion: state.stateVersion,
    assumption: "next_run_starts_with_source_active",
    amount: cardCounter(projected, id, "bit"),
  };
}
