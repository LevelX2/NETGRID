import type {
  CorpTurnCompletionQuote,
  GameState,
  LegalAction,
} from "@netgrid/shared";
import { getLegalActions } from "../legal-actions";
import { cardCounter } from "../state/turn-flags-counters";
import { runnerTraceCounterEffectDefinitions } from "../trace/runner-counter-effects";
import { activeEndTurnTagSourceIds } from "../turn/end-turn-tag-continuation";
import {
  applyProjectedAction,
  hiddenZonesUnchanged,
} from "./corp-projection-support";
import { visibleCorpRestrictedCreditBankQuote } from "./visible-corp-restricted-credit-bank-quote";

/** States how the turn ends and what the Corp still pays for it. */
export function quoteCorpTurnCompletion(
  state: GameState,
  action: LegalAction,
  payoutActionId?: string,
): CorpTurnCompletionQuote {
  const exit = projectTurnExit(state, action);
  if (!payoutActionId || exit.transition !== "runner_turn_start") return exit;
  const payoutOnly = projectPayoutsUntilExit(state, payoutActionId, exit);
  return payoutOnly ? { ...exit, payoutOnly } : exit;
}

// Temporary credits expire before the Runner start effects. Do not query
// any later Runner choice. A new option, even one first
// unlocked by a later counter, prevents this narrow statement.
function projectPayoutsUntilExit(
  state: GameState,
  payoutActionId: string,
  exit: Pick<CorpTurnCompletionQuote, "actionId"> & { creditsPaid: number },
): CorpTurnCompletionQuote["payoutOnly"] {
  const actions = getLegalActions(state, "corp");
  const head = actions.find((a) => a.actionId === payoutActionId);
  if (
    !head?.abilityRef ||
    actions.length !== 2 ||
    !actions.some(
      (a) => a.actionId === exit.actionId && a.type === "end_turn",
    ) ||
    !state.cardInstances[head.source]?.rezzed
  )
    return;
  const bank = visibleCorpRestrictedCreditBankQuote(state, head.source);
  if (!bank || !bank.advancementCounters) return;

  let current = state;
  let payout: LegalAction | undefined = head;
  for (let remaining = bank.advancementCounters; remaining > 0; remaining--) {
    if (
      payout?.type !== "activated_card_ability" ||
      payout.source !== head.source ||
      payout.abilityRef?.sourceAbilityId !== head.abilityRef.sourceAbilityId ||
      payout.payload?.restrictedCreditGainComplete !== true ||
      payout.payload.restrictedCreditGainAmount !== bank.creditsPerCounter ||
      payout.payload.cardImplementationAdvancementCounterCost !==
        bank.payoutCounterCost ||
      payout.targetRequirements.length ||
      payout.choiceRequirements?.length
    )
      return;
    const result = applyProjectedAction(current, payout);
    if (!result.ok)
      throw Error("native_restricted_payout_rejected:" + result.error.code);
    current = result.state;
    if (
      current.winner ||
      current.pendingChoice ||
      current.pendingCorpCreditGainReplacement ||
      current.activeSide !== "corp" ||
      current.timingPoint !== "corp_action.main" ||
      current.corp.clicks !== 0 ||
      current.cardInstances[head.source]?.advancementCounters !==
        remaining - 1 ||
      !hiddenZonesUnchanged(state, current)
    )
      return;
    const options = getLegalActions(current, "corp");
    const end = options.find(
      (a) => a.type === "end_turn" && a.source === "game_rule",
    );
    if (!end || options.length !== (remaining === 1 ? 1 : 2)) return;
    const projected = projectTurnExit(current, end);
    if (
      projected.transition !== "runner_turn_start" ||
      projected.creditsPaid !== exit.creditsPaid
    )
      return;
    payout = options.find((a) => a !== end);
  }
  return {
    actionId: head.actionId,
    source: head.source,
    ability: head.abilityRef.sourceAbilityId,
    counters: bank.advancementCounters,
    creditsPerCounter: bank.creditsPerCounter,
  };
}

/** Quote only the public exit and completed Corp payment, before further choices. */
function projectTurnExit(
  state: GameState,
  action: LegalAction,
): CorpTurnCompletionQuote {
  if (
    action.side !== "corp" ||
    action.type !== "end_turn" ||
    action.source !== "game_rule" ||
    action.timingPoint !== "corp_action.main" ||
    action.expiresAtStateVersion !== state.stateVersion ||
    state.corp.clicks !== 0
  ) {
    throw new Error("invalid_corp_turn_completion_quote_binding");
  }
  const binding = {
    actionId: action.actionId,
    stateVersion: state.stateVersion,
  };
  // Stop before any possible reaction. The quote must not reveal whether the
  // Runner actually has a prevention response.
  if (turnExitMayTriggerResponse(state)) {
    return { ...binding, transition: "engine_continuation" };
  }
  const result = applyProjectedAction(state, action);
  if (!result.ok) {
    throw new Error(
      `native_corp_turn_completion_rejected:${result.error.code}`,
    );
  }
  const after = result.state;
  const payment = result.event.publicPayload.obligationDebtPaymentPaid;
  const creditsPaid = typeof payment === "number" ? payment : 0;
  if (result.event.publicPayload.obligationDebtPaymentFailed === true)
    return { ...binding, transition: "obligation_debt_unpaid", creditsPaid };
  if (after.phase === "corp_discard_phase")
    return { ...binding, transition: "corp_discard", creditsPaid };
  if (
    after.activeSide === "runner" &&
    after.turnSerial !== state.turnSerial &&
    !after.corpTemporaryInstallRezCredits
  )
    return { ...binding, transition: "runner_turn_start", creditsPaid };
  return { ...binding, transition: "engine_continuation" };
}

/** Public triggers only: whether the Runner really has a response is hidden. */
export function turnExitMayTriggerResponse(state: GameState): boolean {
  return (
    !!state.deferredRunnerDamage?.debts.length ||
    (state.runnerTurnFlags?.runnerReceivedTagThisTurn === true &&
      activeEndTurnTagSourceIds(state).length > 0) ||
    runnerTraceCounterEffectDefinitions().some(
      (e) =>
        e.startOfRunnerTurn?.kind === "add_tags" &&
        cardCounter(state, state.runner.identity, e.counterType) > 0,
    )
  );
}
