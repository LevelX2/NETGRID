import { actionCreditCost } from "../../mechanics/action-cost";
import { returnActingSide } from "../../mechanics/acting-side";
import { canonicalCapabilityId } from "@netgrid/cards/engine";
import type {
  CardInstanceId,
  GameState,
  LegalAction,
  PublicCounterMutationScope,
} from "@netgrid/shared";
import { CARD_DEFINITIONS_BY_ID } from "../../card-definitions";
import { strengthTransferRule } from "../../ability-engine/strength-transfer-rule";
import { effectiveCardHasNormalizedSubtype } from "../../ability-engine/card-implementation-modifiers";
import { isInstalledRunnerCard } from "../../mechanics/maintenance-state";
import { isCurrentTemporaryIceEncounter } from "../../mechanics/temporary-ice-encounter";
import { setCardCounter } from "../state/turn-flags-counters";
import { addRunnerFutureActionDebt } from "../damage/damage-runtime-context";
import { runnerActionDebtPending } from "../turn/turn-basic-execution";
import { publicCounterMutation } from "../../mechanics/public-counter-mutations";
import {
  spendRunnerRunCredits,
  type RunnerRunCreditSpendResult,
} from "./run-duration-payment";

export type StrengthTransferReceipt = NonNullable<
  GameState["strengthCounterTransfer"]
>;

export function eligibleTransferTargets(
  state: GameState,
  receipt: StrengthTransferReceipt,
) {
  return receipt.usedBreakerIds
    .filter(
      (id) =>
        isInstalledRunnerCard(state, id) &&
        state.cardInstances[id]?.controller === "runner" &&
        state.cardInstances[id]?.faceup &&
        effectiveCardHasNormalizedSubtype(state, id, "icebreaker"),
    )
    .sort();
}

/** Capture the actual encounter before movement cleans it up. No successful-break requirement. */
export function captureStrengthCounterTransfer(
  state: GameState,
): StrengthTransferReceipt | undefined {
  const run = state.run;
  const id = run?.encounteredIceId ?? run?.approachedIceId;
  const card = id && state.cardInstances[id];
  const rule = card && strengthTransferRule(card.definitionId);
  if (
    !run ||
    !id ||
    !card ||
    !rule ||
    card.maintenance ||
    (!card.rezzed && !isCurrentTemporaryIceEncounter(state, id)) ||
    (card.counters?.[rule.counterType] ?? 0) === 0
  )
    return;
  if (run.position.kind !== "ice")
    throw Error("STRENGTH_TRANSFER_POSITION_MISSING");
  return {
    sourceCardInstanceId: id,
    sourceDefinitionId: card.definitionId,
    runId: run.runId,
    serverId: run.position.serverId,
    sourcePosition: run.position.iceIndex + 1,
    usedBreakerIds:
      run.phase === "encounter_ice" && run.encounteredIceId === id
        ? [...(run.usedIcebreakerIdsThisEncounter ?? [])]
        : [],
    returnActiveSide: state.activeSide,
  };
}

export function changeStrengthCounter(
  state: GameState,
  receipt: StrengthTransferReceipt,
  targetId: CardInstanceId,
  amount: number,
  action: LegalAction,
) {
  const rule = strengthTransferRule(receipt.sourceDefinitionId);
  const target = state.cardInstances[targetId];
  if (!rule || !target || !Number.isSafeInteger(amount) || amount === 0)
    throw Error("STRENGTH_COUNTER_MUTATION_INVALID");
  const before = target.counters?.[rule.counterType] ?? 0;
  const after = before + amount;
  if (
    !Number.isSafeInteger(before) ||
    before < 0 ||
    !Number.isSafeInteger(after) ||
    after < 0
  )
    throw Error("STRENGTH_COUNTER_AMOUNT_INVALID");
  const zone = target.zone;
  const scope: PublicCounterMutationScope =
    zone.side === "corp" && zone.zone === "serverIce"
      ? {
          kind: "installed_corp_card",
          serverId: zone.serverId,
          area: "ice",
          positionKey: `ice:${state.corp.servers.find((s) => s.id === zone.serverId)!.ice.indexOf(targetId)}`,
        }
      : {
          kind: "public_card",
          side: target.controller,
          cardInstanceId: targetId,
        };
  setCardCounter(state, targetId, rule.counterType, after);
  const source = CARD_DEFINITIONS_BY_ID[receipt.sourceDefinitionId]!;
  action.resolvedEffects = [
    ...(action.resolvedEffects ?? []),
    {
      effectId: `strength_counter.${action.resolvedEffects?.length ?? 0}`,
      kind: "counter_change",
      visibility: "public",
      side: target.controller,
      sourceDefinitionId: source.id,
      sourceTitle: source.title,
      cardDefinitionId: target.definitionId,
      cardTitle: CARD_DEFINITIONS_BY_ID[target.definitionId]!.title,
      counterType: rule.counterType,
      amount: Math.abs(amount),
      ...(amount > 0
        ? { addedCounterAmount: amount }
        : { removedCounterAmount: -amount }),
      remainingCounters: after,
      counterMutation: publicCounterMutation({
        operation: amount > 0 ? "add" : "remove",
        counterType: rule.counterType,
        scope,
        before,
        after,
      }),
      reason: "strength_counter_transfer",
    },
  ];
}

/** Movement has already established the next position; removing this ICE cannot shift it twice. */
export function openStrengthCounterTransfer(
  state: GameState,
  captured: StrengthTransferReceipt,
  action: LegalAction,
) {
  if (state.strengthCounterTransfer || state.pendingChoice)
    throw Error("STRENGTH_TRANSFER_WINDOW_OCCUPIED");
  const rule = strengthTransferRule(captured.sourceDefinitionId)!;
  const amount = Math.min(
    rule.removeAmount,
    state.cardInstances[captured.sourceCardInstanceId]!.counters?.[
      rule.counterType
    ] ?? 0,
  );
  if (amount > 0)
    changeStrengthCounter(
      state,
      captured,
      captured.sourceCardInstanceId,
      -amount,
      action,
    );
  const receipt = { ...captured, returnActiveSide: state.activeSide };
  receipt.usedBreakerIds = eligibleTransferTargets(state, receipt);
  action.payload = {
    ...action.payload,
    strengthCounterTransferStage: receipt.usedBreakerIds.length
      ? "opened"
      : "no_target",
    strengthCounterSourceDefinitionId: receipt.sourceDefinitionId,
    strengthCounterType: rule.counterType,
    strengthCounterAmount: rule.transferAmount,
    strengthCounterRemoved: amount,
  };
  if (!receipt.usedBreakerIds.length || state.winner) return;
  state.strengthCounterTransfer = receipt;
  state.activeSide = "corp";
}

export function transferActionPayload(
  state: GameState,
  targetId: string,
  decision: string,
) {
  const receipt = state.strengthCounterTransfer;
  if (!receipt) throw Error("STRENGTH_TRANSFER_RECEIPT_MISSING");
  const rule = strengthTransferRule(receipt.sourceDefinitionId);
  if (!rule) throw Error("STRENGTH_TRANSFER_RULE_MISSING");
  const target = state.cardInstances[targetId];
  if (!target || !eligibleTransferTargets(state, receipt).includes(targetId))
    throw Error("STRENGTH_TRANSFER_TARGET_MISSING");
  return {
    strengthCounterTransfer: true,
    cardId: receipt.sourceCardInstanceId,
    sourceCardId: receipt.sourceCardInstanceId,
    sourceDefinitionId: receipt.sourceDefinitionId,
    cardImplementationAbilityKey: rule.capabilityKey,
    cardImplementationAbilityId: canonicalCapabilityId(
      receipt.sourceDefinitionId,
      rule.capabilityKey,
    ),
    cardImplementationCapabilityBindingKind: "card_spec_capability_key",
    strengthCounterSourceDefinitionId: receipt.sourceDefinitionId,
    serverId: receipt.serverId,
    runId: receipt.runId,
    targetCardId: targetId,
    targetDefinitionId: target.definitionId,
    strengthCounterTargetDefinitionId: target.definitionId,
    strengthCounterType: rule.counterType,
    strengthCounterAmount: rule.transferAmount,
    paymentAmount: rule.alternatives.credits,
    decision,
  };
}

/** Shared native transition for offers' counterfactuals and paid continuations. */
export function applyStrengthCounterTransfer(
  state: GameState,
  action: LegalAction,
): RunnerRunCreditSpendResult | undefined {
  const receipt = state.strengthCounterTransfer;
  if (
    !receipt ||
    action.type !== "continue_run" ||
    action.payload?.strengthCounterTransfer !== true
  )
    throw Error("STRENGTH_TRANSFER_ACTION_INVALID");
  const targetId = action.payload.targetCardId;
  const decision = action.payload.decision;
  if (typeof targetId !== "string" || typeof decision !== "string")
    throw Error("STRENGTH_TRANSFER_SELECTION_INVALID");
  const expected = transferActionPayload(state, targetId, decision);
  if (
    Object.entries(expected).some(
      ([key, value]) => action.payload?.[key] !== value,
    ) ||
    action.expiresAtStateVersion !== state.stateVersion ||
    (state.run && state.run.runId !== receipt.runId)
  )
    throw Error("STRENGTH_TRANSFER_BINDING_CHANGED");
  const rule = strengthTransferRule(receipt.sourceDefinitionId)!;
  const price = actionCreditCost(action);
  if (price !== (decision === "pay" ? rule.alternatives.credits : 0))
    throw Error("STRENGTH_TRANSFER_PRICE_CHANGED");
  if (!receipt.targetId) {
    if (
      action.side !== "corp" ||
      state.activeSide !== "corp" ||
      decision !== "target"
    )
      throw Error("STRENGTH_TRANSFER_TARGET_SIDE_INVALID");
    receipt.targetId = targetId;
    state.activeSide = "runner";
    action.payload = {
      ...action.payload,
      strengthCounterTransferStage: "target",
    };
    return;
  }
  if (
    action.side !== "runner" ||
    state.activeSide !== "runner" ||
    receipt.targetId !== targetId ||
    !["accept", "pay", "forgo"].includes(decision)
  )
    throw Error("STRENGTH_TRANSFER_RESPONSE_INVALID");
  const payment: RunnerRunCreditSpendResult =
    decision === "pay"
      ? spendRunnerRunCredits(
          { state },
          rule.alternatives.credits,
          undefined,
          action,
        )
      : {
          handled: true,
          paid: true,
          amount: 0,
          normalCreditsSpent: 0,
          hostedCreditsSpent: 0,
          recurringCreditsSpent: 0,
          temporaryRunCreditsSpent: 0,
          badPublicityCreditsSpent: 0,
        };
  if (payment.paid !== true) return payment;
  if (decision === "accept")
    changeStrengthCounter(
      state,
      receipt,
      targetId,
      rule.transferAmount,
      action,
    );
  if (decision === "forgo") {
    const precedingActions = runnerActionDebtPending(state);
    addRunnerFutureActionDebt(state, 1);
    const flags = state.runnerTurnFlags!;
    (flags.futureActionDebtSources ??= []).push({
      sourceCardInstanceId: receipt.sourceCardInstanceId,
      sourceDefinitionId: receipt.sourceDefinitionId,
      amount: 1,
      precedingActions,
    });
  }
  action.payload = {
    ...action.payload,
    strengthCounterTransferStage: decision,
    paidCredits: decision === "pay" ? rule.alternatives.credits : 0,
    futureActionDebtAdded: decision === "forgo" ? 1 : 0,
  };
  delete state.strengthCounterTransfer;
  returnActingSide(state, receipt.returnActiveSide);
  return payment;
}
