import { type GameState, type Side } from "@netgrid/shared";
import {
  applyCreditGain,
  type CreditGainRequest,
  type CreditGainResult,
} from "../economy/credit-gain";
import { recordRunnerActionSpent, recordTurnActionsSpent } from "./turn-flags-counters";

export function credits(
  state: GameState,
  side: Side,
  amount: number,
  source: CreditGainRequest["source"] = {
    kind: "rule_effect",
    reason: "economy_mutation_credit_gain",
  },
): CreditGainResult {
  return applyCreditGain(state, { side, baseAmount: amount, source });
}

export function spendCredits(
  state: GameState,
  side: Side,
  amount: number,
): void {
  if (!Number.isSafeInteger(amount) || amount < 0)
    throw new Error("Credit amount ist ungueltig.");
  if (amount === 0) return;
  if (side === "corp") {
    if (state.corp.credits < amount)
      throw new Error("Die Korp kann die Kosten nicht bezahlen.");
    const traceCredits = state.trace?.corpTemporaryTraceCredits;
    if (traceCredits) {
      if (
        traceCredits.includedInCorpCreditPool !== true ||
        traceCredits.usableFor !== "unrestricted_during_current_trace"
      )
        throw new Error("Der temporäre Trace-Credit-Pool ist ungültig.");
      traceCredits.remaining = Math.max(
        0,
        traceCredits.remaining - Math.min(amount, traceCredits.remaining),
      );
    }
    state.corp.credits -= amount;
    return;
  }
  if (state.runner.credits < amount)
    throw new Error("Der Runner kann die Kosten nicht bezahlen.");
  state.runner.credits -= amount;
}

/** Mandatory credit loss consumes only the Runner's general pool. */
export function loseRunnerCredits(state: GameState, amount: number): void {
  if (!Number.isSafeInteger(amount) || amount < 0)
    throw new Error("Runner credit loss amount ist ungueltig.");
  state.runner.credits = Math.max(0, state.runner.credits - amount);
}

/** Immediate loss of remaining actions, not spending or a future-turn debt. */
export function loseRunnerActions(state: GameState, amount: number): number {
  if (
    !Number.isSafeInteger(amount) ||
    amount < 0 ||
    !Number.isSafeInteger(state.runner.clicks) ||
    state.runner.clicks < 0
  )
    throw new Error("runner_action_loss_invalid");
  const lost = Math.min(amount, state.runner.clicks);
  state.runner.clicks -= lost;
  return lost;
}

export function loseAllCorpCredits(state: GameState): number {
  const lost = state.corp.credits;
  if (!Number.isSafeInteger(lost) || lost < 0)
    throw new Error("Der Corp-Creditpool ist ungültig.");
  state.corp.credits = 0;
  delete state.corpTemporaryInstallRezCredits;
  if (state.run) delete state.run.corpRunTemporaryCredits;
  if (state.trace) delete state.trace.corpTemporaryTraceCredits;
  return lost;
}

export function spendClick(state: GameState, side: Side): void {
  if (side === "corp") {
    if (state.corp.clicks <= 0)
      throw new Error("Die Korp hat keine Clicks mehr.");
    state.corp.clicks -= 1;
    recordTurnActionsSpent(state, 1);
    return;
  }
  if (state.runner.clicks <= 0)
    throw new Error("Der Runner hat keine Clicks mehr.");
  state.runner.clicks -= 1;
  recordRunnerActionSpent(state, 1);
}

export function spendClicks(
  state: GameState,
  side: Side,
  amount: number,
): void {
  if (!Number.isInteger(amount) || amount < 0)
    throw new Error("Click amount ist ungueltig.");
  if (side === "corp") {
    if (state.corp.clicks < amount)
      throw new Error("Die Korp hat nicht genug Clicks.");
    state.corp.clicks -= amount;
    recordTurnActionsSpent(state, amount);
    return;
  }
  if (state.runner.clicks < amount)
    throw new Error("Der Runner hat nicht genug Clicks.");
  state.runner.clicks -= amount;
  recordRunnerActionSpent(state, amount);
}
