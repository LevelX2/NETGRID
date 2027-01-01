import { actionCreditCost } from "../../mechanics/action-cost";
import { quoteRunStartHostedCredits } from "../payment/run-scoped-hosted-credits";
import { quoteInstalledRunnerCreditAdvances } from "./run-start-credit-advance";
import {
  canonicalCapabilityId,
  engineCardByDefinitionId,
} from "@netgrid/cards/engine";
import type {
  CardInstanceId,
  GameState,
  LegalAction,
  ServerId,
} from "@netgrid/shared";
import { addRunnerFutureActionDebt } from "../damage/damage-runtime-context";
import { definitionFor } from "../state/card-server-lookup";
import { spendCredits } from "../state/economy-mutation";
import { ensureRunnerTurnFlags } from "../state/turn-flags-counters";
import { buildLegalAction } from "../turn/action-builders";
import { runnerActionDebtPending } from "../turn/turn-basic-execution";
import {
  availableRunnerRunStartCredits,
  runDurationPaymentHost,
} from "./run-duration-payment";
import {
  runStartCreditLossForServer,
  runStartTaxForCorpRootAssets,
} from "./run-start-cost-facts";
import { evaluateRunStartEligibility } from "./run-start-eligibility";
import { scoredRunStartTagTollTotal } from "./scored-run-start-tag-toll";

type Pair = NonNullable<
  NonNullable<GameState["runnerTurnFlags"]>["runnerEndRunPair"]
>;
type Server = Exclude<ServerId, "new_remote">;
const family = "end_turn_consecutive_run_pair";

function rule(state: GameState, id: CardInstanceId) {
  const instance = state.cardInstances[id];
  if (!instance) return;
  const definition = definitionFor(state, id);
  const effect = engineCardByDefinitionId(definition.id)?.engine
    .runnerUtilityLongtail;
  if (effect?.kind !== family) return;
  return {
    definition,
    effect,
    sourceAbilityId: canonicalCapabilityId(definition.id, effect.capabilityKey),
  };
}

function activeSource(state: GameState, id: CardInstanceId) {
  const card = state.cardInstances[id];
  return (
    card?.controller === "runner" &&
    card.zone.side === "runner" &&
    card.zone.zone === "rig" &&
    card.faceup &&
    !card.maintenance &&
    state.runner.rig.resources.includes(id)
  );
}

function closingWindow(state: GameState) {
  return (
    state.phase === "runner_action_phase" &&
    state.timingPoint === "runner_action.main" &&
    state.activeSide === "runner" &&
    !state.pendingChoice &&
    !state.run &&
    !state.winner
  );
}

function targets(state: GameState, reserve = 0) {
  const tax = runStartTaxForCorpRootAssets(state);
  if (
    availableRunnerRunStartCredits(runDurationPaymentHost(state)) - reserve <
    tax.amount
  )
    return { tax, servers: [] };
  return {
    tax,
    servers: state.corp.servers.filter(
      (s) => evaluateRunStartEligibility(state, s.id).allowed,
    ),
  };
}

function canBegin(state: GameState, price: number) {
  const flags = state.runnerTurnFlags;
  return (
    closingWindow(state) &&
    Number.isSafeInteger(state.turnSerial) &&
    state.runner.credits >= price &&
    !flags?.runnerEndRunPair &&
    flags?.runnerEndRunPairUsedTurnSerial !== state.turnSerial &&
    !flags?.successfulRunExtraRunPending &&
    !flags?.bonusRunPending &&
    !flags?.requiredInstallRuns?.length &&
    !flags?.pendingSequences?.some((s) => s.pendingServerIds.length > 0) &&
    targets(state, price).servers.length > 0
  );
}

function receiptSource(pair: Pick<Pair, "sourceDefinitionId" | "sourceAbilityId">) {
  return {
    runnerEndRunPairSourceDefinitionId: pair.sourceDefinitionId,
    runnerEndRunPairSourceAbilityId: pair.sourceAbilityId,
  };
}

function binding(
  pair: Pick<Pair, "sourceCardId" | "sourceDefinitionId" | "sourceAbilityId">,
) {
  return {
    cardId: pair.sourceCardId,
    sourceDefinitionId: pair.sourceDefinitionId,
    ...receiptSource(pair),
  };
}

export function runnerEndRunPairActivationActions(
  state: GameState,
): LegalAction[] {
  return state.runner.rig.resources.flatMap((id) => {
    const source = activeSource(state, id) ? rule(state, id) : undefined;
    if (!source || !canBegin(state, source.effect.price)) return [];
    const { definition, effect, sourceAbilityId } = source;
    const quote = targets(state, effect.price);
    return [
      {
        ...buildLegalAction(
          state,
          "runner",
          "end_turn",
          `${definition.title}: Zwei Runs für ${effect.price} Credits`,
          id,
          [{ credits: effect.price }],
          {
            ...binding({
              sourceCardId: id,
              sourceDefinitionId: definition.id,
              sourceAbilityId,
            }),
            runnerEndRunPairAction: "begin",
            runnerEndRunPairEligibleServers: quote.servers
              .map((s) => s.id)
              .join(","),
            runnerEndRunPairRunStartTax: quote.tax.amount,
            cardImplementationCapabilityBindingKind: "card_spec_capability_key",
            cardImplementationAbilityId: sourceAbilityId,
            cardImplementationAbilityKey: effect.capabilityKey,
          },
        ),
        abilityRef: { sourceCardInstanceId: id, sourceAbilityId },
      },
    ];
  });
}

function requirePair(state: GameState): Pair {
  const pair = state.runnerTurnFlags?.runnerEndRunPair;
  const source = pair && rule(state, pair.sourceCardId);
  if (
    !pair ||
    pair.turnSerial !== state.turnSerial ||
    state.runnerTurnFlags?.runnerEndRunPairUsedTurnSerial !== pair.turnSerial ||
    !source ||
    source.definition.id !== pair.sourceDefinitionId ||
    source.sourceAbilityId !== pair.sourceAbilityId
  )
    throw Error("runner_end_run_pair_receipt_stale");
  return pair;
}

function requireActionBinding(
  action: LegalAction,
  state: GameState,
  pair: Pair,
) {
  if (
    action.side !== "runner" ||
    action.expiresAtStateVersion !== state.stateVersion ||
    action.source !== pair.sourceCardId ||
    Object.entries(binding(pair)).some(
      ([key, value]) => action.payload?.[key] !== value,
    )
  )
    throw Error("runner_end_run_pair_action_unbound");
}

export function runnerEndRunPairContinuationActions(
  state: GameState,
): LegalAction[] | undefined {
  if (!state.runnerTurnFlags?.runnerEndRunPair) return;
  const pair = requirePair(state);
  if (!closingWindow(state) || pair.activeRunId !== undefined)
    throw Error("runner_end_run_pair_continuation_window_invalid");
  const { tax, servers } = targets(state);
  if (pair.outcomes.length === 2 || !servers.length)
    return [
      buildLegalAction(
        state,
        "runner",
        "end_turn",
        "Aubrey: Zug abschließen",
        pair.sourceCardId,
        [],
        {
          ...binding(pair),
          runnerEndRunPairAction:
            pair.outcomes.length === 2 ? "finish" : "blocked",
          runnerEndRunPairOrdinal: pair.outcomes.length + 1,
        },
      ),
    ];
  const ordinal = pair.outcomes.length + 1;
  const toll = scoredRunStartTagTollTotal(state);
  const maxTollFunds =
    Math.max(
      0,
      availableRunnerRunStartCredits(runDurationPaymentHost(state)) -
        tax.amount,
    ) +
    Math.max(0, state.corp.badPublicity) +
    (quoteInstalledRunnerCreditAdvances(state)?.advance ?? 0) +
    [
      ...state.runner.rig.hardware,
      ...state.runner.rig.programs,
      ...state.runner.rig.resources,
    ].reduce(
      (sum, id) => sum + (quoteRunStartHostedCredits(state, id)?.amount ?? 0),
      0,
    );

  return servers.map((server) => {
    const loss = runStartCreditLossForServer(state, server.id);
    return buildLegalAction(
      state,
      "runner",
      "start_run",
      `Aubrey: Run ${ordinal}/2 auf ${server.label}`,
      pair.sourceCardId,
      tax.amount > 0 ? [{ credits: tax.amount }] : [],
      {
        ...binding(pair),
        runnerEndRunPairAction: "run",
        runnerEndRunPairOrdinal: ordinal,
        serverId: server.id,
        bonusRunNoClick: true,
        bonusRunSource: pair.sourceDefinitionId,
        restrictedActionGrantActionType: "start_run",
        restrictedActionGrantCostProfile: "no_click",
        restrictedActionGrantRemainingActions: 3 - ordinal,
        ...(tax.amount > 0
          ? {
              runStartTaxCredits: tax.amount,
              runStartTaxSourceDefinitionIds: tax.sourceDefinitionIds.join(","),
            }
          : {}),
        ...(loss.amount > 0
          ? {
              runStartLossCredits: loss.amount,
              runStartLossSourceDefinitionIds:
                loss.sourceDefinitionIds.join(","),
            }
          : {}),
        ...(toll > 0
          ? {
              scoredRunStartTollForecastCredits: toll,
              scoredRunStartTollForecastUnpayable: maxTollFunds < toll,
            }
          : {}),
      },
    );
  });
}

export function beginRunnerEndRunPair(
  state: GameState,
  action: LegalAction,
): boolean {
  if (action.payload?.runnerEndRunPairAction !== "begin") return false;
  const id = action.source;
  if (typeof id !== "string" || !activeSource(state, id))
    throw Error("runner_end_run_pair_source_inactive");
  const source = rule(state, id);
  if (!source || !canBegin(state, source.effect.price))
    throw Error("runner_end_run_pair_cannot_begin");
  const pair: Pair = {
    sourceCardId: id,
    sourceDefinitionId: source.definition.id,
    sourceAbilityId: source.sourceAbilityId,
    turnSerial: state.turnSerial!,
    outcomes: [],
  };
  requireActionBinding(action, state, pair);
  const quote = targets(state, source.effect.price);
  const quotedTargets = quote.servers.map((s) => s.id).join(",");
  if (
    action.type !== "end_turn" ||
    action.abilityRef?.sourceCardInstanceId !== id ||
    action.abilityRef.sourceAbilityId !== pair.sourceAbilityId ||
    action.payload?.cardImplementationCapabilityBindingKind !==
      "card_spec_capability_key" ||
    action.payload?.cardImplementationAbilityId !== pair.sourceAbilityId ||
    action.payload?.cardImplementationAbilityKey !==
      source.effect.capabilityKey ||
    action.costs.length !== 1 ||
    action.costs[0]?.credits !== source.effect.price ||
    action.payload?.runnerEndRunPairEligibleServers !== quotedTargets ||
    action.payload?.runnerEndRunPairRunStartTax !== quote.tax.amount
  )
    throw Error("runner_end_run_pair_price_or_targets_changed");
  spendCredits(state, "runner", source.effect.price);
  state.runner.clicks = 0;
  const flags = ensureRunnerTurnFlags(state);
  flags.runnerEndRunPair = pair;
  flags.runnerEndRunPairUsedTurnSerial = pair.turnSerial;
  action.payload = {
    ...action.payload,
    runnerEndRunPairReceipt: "paid",
    runnerEndRunPairPrice: source.effect.price,
  };
  return true;
}

/** Applies to production start_run, with live basic-run tax and fort revalidation. */
export function bindRunnerEndRunPairRun(
  state: GameState,
  action: LegalAction,
  serverId: Server,
): Pair | undefined {
  if (
    !state.runnerTurnFlags?.runnerEndRunPair &&
    action.payload?.runnerEndRunPairAction !== "run"
  )
    return;
  const pair = requirePair(state);
  requireActionBinding(action, state, pair);
  const { tax, servers } = targets(state);
  if (
    !closingWindow(state) ||
    pair.activeRunId !== undefined ||
    pair.outcomes.length >= 2 ||
    action.payload?.runnerEndRunPairAction !== "run" ||
    action.payload?.bonusRunNoClick !== true ||
    action.payload?.runnerEndRunPairOrdinal !== pair.outcomes.length + 1 ||
    !servers.some((s) => s.id === serverId) ||
    (action.payload?.runStartTaxCredits ?? 0) !== tax.amount ||
    actionCreditCost(action) !==
      tax.amount
  )
    throw Error("runner_end_run_pair_run_ineligible");
  return pair;
}

export function markRunnerEndRunPairRunStarted(
  state: GameState,
  pair: Pair,
  action: LegalAction,
) {
  // startRun allocates this exact ID before it can immediately end a run
  // (e.g. the Cyber-Psychosis die abort), while tax interruptions happen first.
  pair.activeRunId = state.stateVersion + 1;
  action.payload = {
    ...action.payload,
    runnerEndRunPairReceipt: "started",
    runnerEndRunPairStarted: true,
    runnerEndRunPairRunId: pair.activeRunId,
    runnerEndRunPairLaunchServerId: action.payload?.serverId!,
  };
}

export function recordRunnerEndRunPairResult(
  state: GameState,
  run: NonNullable<GameState["run"]>,
  successful: boolean,
  action?: LegalAction,
): boolean {
  if (!state.runnerTurnFlags?.runnerEndRunPair) return false;
  const pair = requirePair(state);
  if (!action || pair.activeRunId !== run.runId || pair.outcomes.length >= 2)
    throw Error("runner_end_run_pair_result_unbound");
  const prior = pair.outcomes;
  pair.outcomes = prior.length === 0 ? [successful] : [prior[0]!, successful];
  delete pair.activeRunId;
  action.payload = {
    ...action.payload,
    // The final action still owns its card (e.g. the stolen agenda).
    ...receiptSource(pair),
    runnerEndRunPairReceipt: "result",
    runnerEndRunPairOrdinal: pair.outcomes.length,
    runnerEndRunPairRunSuccessful: successful,
    runnerEndRunPairResultServerId: run.attackedServerId,
    runnerEndRunPairRunId: run.runId,
  };
  return true;
}

function applyDebt(
  state: GameState,
  pair: Pair,
  action: LegalAction,
  blocked: boolean,
) {
  const { effect } = rule(state, pair.sourceCardId)!;
  const both =
    !blocked && pair.outcomes.length === 2 && pair.outcomes.every(Boolean);
  const amount = both ? effect.debtIfBothSuccessful : effect.debtOtherwise;
  const precedingActions = runnerActionDebtPending(state);
  addRunnerFutureActionDebt(state, amount);
  const flags = ensureRunnerTurnFlags(state);
  (flags.futureActionDebtSources ??= []).push({
    sourceCardInstanceId: pair.sourceCardId,
    sourceDefinitionId: pair.sourceDefinitionId,
    amount,
    precedingActions,
  });
  action.payload = {
    ...action.payload,
    ...receiptSource(pair),
    runnerEndRunPairCompleted: true,
    runnerEndRunPairBlocked: blocked,
    runnerEndRunPairSuccessfulRuns: pair.outcomes.filter(Boolean).length,
    runnerEndRunPairDebtAdded: amount,
  };
  delete flags.runnerEndRunPair;
}

export function resolveRunnerEndRunPairCompletionAction(
  state: GameState,
  action: LegalAction,
): void {
  if (
    action.payload?.runnerEndRunPairAction !== "finish" &&
    action.payload?.runnerEndRunPairAction !== "blocked"
  )
    return;
  const pair = requirePair(state);
  requireActionBinding(action, state, pair);
  const blocked = action.payload.runnerEndRunPairAction === "blocked";
  if (
    !closingWindow(state) ||
    pair.activeRunId !== undefined ||
    (blocked
      ? pair.outcomes.length === 2 || targets(state).servers.length > 0
      : pair.outcomes.length !== 2)
  )
    throw Error("runner_end_run_pair_completion_unbound");
  applyDebt(state, pair, action, blocked);
}

export function finalizeRunnerEndRunPair(
  state: GameState,
  action: LegalAction,
  endTurn: () => void,
): boolean {
  if (!state.runnerTurnFlags?.runnerEndRunPair) return false;
  if (state.winner) {
    delete state.runnerTurnFlags.runnerEndRunPair;
    return false;
  }
  const pair = requirePair(state);
  if (
    pair.outcomes.length !== 2 ||
    pair.activeRunId !== undefined ||
    !closingWindow(state) ||
    state.imminentEvent ||
    state.eventModificationWindow ||
    state.replacementWindow ||
    state.pendingFirstDamageRewards ||
    state.pendingRunnerHackCounterDecay ||
    state.pendingAddTagContinuation ||
    state.pendingRunnerProgramSwap
  )
    return false;
  applyDebt(state, pair, action, false);
  endTurn();
  return true;
}
