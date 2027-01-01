import { actionCreditCost } from "../../mechanics/action-cost";
import { CARD_DEFINITIONS_BY_ID } from "../../card-definitions";
import { type GameState, type LegalAction } from "@netgrid/shared";
import {
  activatedAbilityBindingsForDefinition,
  type CardCapabilityAuthoritySources,
} from "../../ability-engine/card-capability-binding";
import { runnerInstalledCardIds } from "../state/card-server-lookup";

export type RunnerPaymentSupportContext = NonNullable<
  GameState["runnerCostPenaltySupportWindow"]
>["paymentContext"];

type RunnerCostPenaltySupportOpenOptions = {
  amount: number;
  availableWithoutSupport: number;
  kind?: "cost" | "penalty";
  context?: RunnerPaymentSupportContext;
};

function normalizedPaymentAmount(amount: number): number {
  return Math.max(0, Math.floor(amount));
}

type SupportOption = { cost: number; net: number };

function supportOptions(
  state: GameState,
  cardId: string,
  sources?: CardCapabilityAuthoritySources,
): SupportOption[] {
  const instance = state.cardInstances[cardId];
  if (!instance || instance.controller !== "runner" || instance.tapped === true)
    return [];
  const definition = CARD_DEFINITIONS_BY_ID[instance.definitionId];
  if (!definition) return [];
  const abilities = activatedAbilityBindingsForDefinition(definition, sources);
  const options: SupportOption[] = [];
  for (const binding of abilities) {
    const ability = binding.ability;
    if (ability.timing !== "runner_cost_penalty_support") continue;
    if (ability.costs.some((cost) => cost.kind === "action")) continue;
    const creditCost = ability.costs
      .filter((cost) => cost.kind === "credit")
      .reduce((sum, cost) => sum + cost.amount, 0);
    const creditGain = ability.effects.reduce((sum, effect) => {
      if (
        effect.kind !== "gain_credits" || effect.per !== undefined ||
        (effect.recipient !== "runner" && effect.recipient !== "controller")
      )
        return sum;
      return sum + effect.amount;
    }, 0);
    const net = creditGain - creditCost;
    if (net > 0) options.push({ cost: creditCost, net });
  }
  return options.sort((a, b) => b.net - a.net || a.cost - b.cost);
}

// A source paying its best net gain can always go first. If only a weaker
// variant is affordable, try each distinct way to unlock the next source.
function reachableCredits(credits: number, sources: SupportOption[][]): number {
  let index: number;
  while (
    (index = sources.findIndex((options) => options[0]!.cost <= credits)) >= 0
  ) {
    credits += sources.splice(index, 1)[0]![0]!.net;
  }
  if (!sources.length) return credits;
  let best = credits;
  const tried = new Set<string>();
  for (const [i, options] of sources.entries()) {
    const next = options.find((option) => option.cost <= credits);
    if (!next) continue;
    const key = JSON.stringify(options);
    if (tried.has(key)) continue;
    tried.add(key);
    best = Math.max(
      best,
      reachableCredits(
        credits + next.net,
        sources.filter((_, j) => i !== j),
      ),
    );
  }
  return best;
}

// A cheaper payout is still legal if the unpaid cost remains reachable.
// Consuming the source removes all its alternative abilities together.
export function paymentSupportCanFinish(state: GameState, action: LegalAction): boolean {
  const window = state.runnerCostPenaltySupportWindow;
  if (!window || action.payload?.cardImplementationTrashSourceCost !== true)
    return true;
  const cost = actionCreditCost(action);
  const gain = action.payload.gainCreditsAmount;
  if (typeof gain !== "number") throw Error("payment_support_gain_missing");
  if (cost > state.runner.credits) return false;
  const balance = state.runner.credits - cost + gain;
  const due = window.runnerCreditTarget ?? window.amountDue;
  if (balance >= due) return true;
  const remaining = runnerInstalledCardIds(state).filter((id) => id !== action.source);
  return reachableCredits(balance, availableSupportOptions(state, remaining)) >= due;
}

function availableSupportOptions(
  state: GameState,
  ids: readonly string[],
  sources?: CardCapabilityAuthoritySources,
): SupportOption[][] {
  return ids.map((id) => supportOptions(state, id, sources))
    .filter((options) => options.length > 0);
}

export function runnerCostPenaltySupportCreditCapacity(
  state: GameState,
  sources?: CardCapabilityAuthoritySources,
): number {
  const available = availableSupportOptions(
    state,
    runnerInstalledCardIds(state),
    sources,
  );
  return (
    reachableCredits(state.runner.credits, available) - state.runner.credits
  );
}

export function runnerCreditsRequiredAfterPaymentSupport(
  state: GameState,
  amount: number,
  availableWithoutSupport: number,
): number {
  const normalizedAmount = normalizedPaymentAmount(amount);
  const nonRunnerCredits = Math.max(
    0,
    Math.floor(availableWithoutSupport) - state.runner.credits,
  );
  return Math.max(0, normalizedAmount - nonRunnerCredits);
}

export function runnerCanPayWithCostPenaltySupport(
  state: GameState,
  amount: number,
  availableWithoutSupport: number,
): boolean {
  const normalizedAmount = normalizedPaymentAmount(amount);
  if (normalizedAmount <= 0) return true;
  const normalizedAvailable = Math.max(0, Math.floor(availableWithoutSupport));
  return (
    normalizedAvailable >= normalizedAmount ||
    normalizedAvailable + runnerCostPenaltySupportCreditCapacity(state) >=
      normalizedAmount
  );
}

export function runnerPoolCreditsWithCostPenaltySupport(
  state: GameState,
): number {
  return state.runner.credits + runnerCostPenaltySupportCreditCapacity(state);
}

export function quoteRunnerCostPenaltySupportOpening(
  state: GameState,
  legalAction: LegalAction,
  options: RunnerCostPenaltySupportOpenOptions,
): GameState["runnerCostPenaltySupportWindow"] {
  const amount = normalizedPaymentAmount(options.amount);
  if (
    legalAction.side !== "runner" ||
    amount <= 0 ||
    state.runnerCostPenaltySupportWindow !== undefined
  )
    return undefined;
  const availableWithoutSupport = Math.max(
    0,
    Math.floor(options.availableWithoutSupport),
  );
  const supportCapacity = runnerCostPenaltySupportCreditCapacity(state);
  if (
    supportCapacity <= 0 ||
    !(availableWithoutSupport + supportCapacity >= amount)
  )
    return undefined;
  return {
    windowId: state.stateVersion + 1,
    originalActionId: legalAction.actionId,
    amountDue: amount,
    kind: options.kind ?? "cost",
    createdAtStateVersion: state.stateVersion,
    runnerCreditTarget: runnerCreditsRequiredAfterPaymentSupport(
      state,
      amount,
      availableWithoutSupport,
    ),
    ...(options.context ? { paymentContext: options.context } : {}),
  };
}

export function openRunnerCostPenaltySupportWindow(
  state: GameState,
  legalAction: LegalAction,
  options: RunnerCostPenaltySupportOpenOptions,
): boolean {
  const opening = quoteRunnerCostPenaltySupportOpening(
    state,
    legalAction,
    options,
  );
  if (!opening) return false;
  state.runnerCostPenaltySupportWindow = opening;
  state.activeSide = "runner";
  legalAction.payload = {
    ...(legalAction.payload ?? {}),
    runnerCostPenaltySupportWindowOpened: true,
    runnerCostPenaltySupportWindowId:
      state.runnerCostPenaltySupportWindow.windowId,
  };
  return true;
}

export function closeRunnerCostPenaltySupportWindowForPayment(
  state: GameState,
  legalAction: LegalAction,
  amount: number,
): void {
  const window = state.runnerCostPenaltySupportWindow;
  if (!window) return;
  const normalizedAmount = normalizedPaymentAmount(amount);
  if (
    window.originalActionId !== legalAction.actionId ||
    window.kind !== "cost" ||
    window.amountDue !== normalizedAmount
  )
    throw new Error("Das Runner-Kostenfenster passt nicht zur Zahlung.");
  delete state.runnerCostPenaltySupportWindow;
  legalAction.payload = {
    ...(legalAction.payload ?? {}),
    runnerCostPenaltySupportWindowClosed: true,
  };
}

export function runnerCostPenaltySupportOriginalActionReady(
  state: GameState,
): boolean {
  const window = state.runnerCostPenaltySupportWindow;
  if (!window) return false;
  return (
    state.runner.credits >= (window.runnerCreditTarget ?? window.amountDue)
  );
}

export function syncPendingChoiceAfterRunnerCostPenaltySupport(
  state: GameState,
): void {
  if (!state.pendingChoice) return;
  state.pendingChoice = {
    ...state.pendingChoice,
    stateVersion: state.stateVersion + 1,
  };
}
