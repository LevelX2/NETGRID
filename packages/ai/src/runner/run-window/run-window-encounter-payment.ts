import { visibleInstalledRoot } from "../../runtime/visible-server-cards";
import {
  inputAfterRunnerRunAction,
  requiresBreakerSourceQuote,
} from "../../actions/runner-run-action-quote";
import { currentRunnerBreakAbility } from "../../actions/runner-break-action-facts";
import {
  afterFullBreakWear,
  ownsPriorBreaks,
  sourceConsumptionCost,
} from "../../run-analysis/breaker-wear";
import {
  runnerRunPathCreditBudgetAfterEncounter,
  runnerGeneralCreditsAfterCompletedPath,
} from "../../run-analysis/visible-run-credit-budget";
import {
  currentMaintenanceBreakFacts,
  currentMaintenancePumpFacts,
} from "../../actions/maintenance-break-facts";
import { currentRunnerEncounterIceStrengthFacts } from "../../actions/runner-encounter-ice-strength-facts";
import type {
  AiDecisionInput,
  LegalAction,
  VisibleCard,
} from "@netgrid/shared";
import { planningCardByDefinitionId } from "@netgrid/cards/planning";
import { getStructuredBreakerProfileForCard } from "../../breaker-ontology-consumer";
import { nonNegativeActionCreditCost } from "../../runtime/action-cost";
import { runnerRunStrengthPumpSavingsForAction } from "./run-window-strength-preparation";
import {
  assessKnownRezzedIcePath,
  creditsToBreakVisibleSubroutinesWithBreaker,
} from "../../visible-run-analysis";
import { currentRunPathContext } from "../../run-analysis/current-run-path-context";
import {
  currentEncounteredIceCard,
  currentEncounterCompleteSubroutineIndexes,
  currentEncounterRequiresFullBreak,
  currentUnbrokenNetDamageEach,
  currentEncounterUnbrokenSubroutineIndexes,
  currentRunRemainingIce,
} from "../../runtime/current-encounter";
import {
  runnerEncounterCreditBudgetForInput,
  spendRunnerEncounterGeneralCost,
  spendRunnerEncounterActionCost,
  spendRunnerEncounterBreakerCost,
  runnerEncounterPaymentForAction,
  loseRunnerEncounterCredits,
} from "../../runtime/runner-encounter-credit-budget";
import { runnerRigAfterEncounter } from "../../runtime/runner-rig-after-encounter";
import {
  breakSubroutineIndexesForAction,
  parseSubroutineIndexes,
} from "../../runtime/subroutine-indexes";
import { PlanResolutionFailure } from "../../plans/plan-resolution-failure";
import {
  isVisibleTrashUnlessRunnerPaysSubroutine,
  isVisibleHardEndRunSubroutine,
  isVisibleRunnerCreditLossSubroutine,
  visibleRunnerCreditLossAmount,
} from "../../run-analysis/visible-subroutine-semantics";

export type CompleteEncounterPayment = {
  continuationInput?: AiDecisionInput;
  immediateConsumedSourceIds?: string[];
  cost: number;
  cashCost: number;
  liquidCreditsAfterPayment: number;
  carriesStrengthAcrossIce: boolean;
  rig: VisibleCard[];
  runEndTrashSourceIds: string[];
  budget: ReturnType<typeof runnerRunPathCreditBudgetAfterEncounter>;
};

function currentRunnerEncounterOffer(
  input: AiDecisionInput,
  action: LegalAction,
): boolean {
  return (
    input.side === "runner" &&
    action.side === "runner" &&
    action.expiresAtStateVersion === input.playerView.stateVersion &&
    input.legalActions.includes(action)
  );
}

/** Complete, general-credit payment for a pure program-preservation encounter. */
export function programProtectionEncounterPayment(
  input: AiDecisionInput,
  action: LegalAction,
): CompleteEncounterPayment | undefined {
  const payload = action.payload;
  const amount = payload?.payOrTrashProgramSubroutinePayment;
  if (
    input.playerView.run?.phase !== "encounter_ice" ||
    action.type !== "continue_run" ||
    !payload ||
    typeof amount !== "number" ||
    amount <= 0 ||
    currentEncounterRequiresFullBreak(input)
  )
    return undefined;
  const invalid = (): never => {
    throw new PlanResolutionFailure("missing_plan_module_coverage", {
      side: input.side,
      stateVersion: input.playerView.stateVersion,
      timingPoint: input.playerView.timingPoint,
      legalActionTypes: input.legalActions.map((a) => a.type),
      unresolvedActionIds: [action.actionId],
      owner: "plan_module",
      removalCondition:
        "Bind the current program-preservation payment to the exact Engine subroutines, indices and general-credit cost.",
    });
  };
  const ice = currentEncounteredIceCard(input);
  const remaining = currentEncounterCompleteSubroutineIndexes(input);
  if (!ice?.effectiveRunQuote || !remaining?.size) return invalid();
  if (ice.effectiveRunQuote.conditionalEncounterEffects?.length)
    return undefined;
  const subroutines = ice.effectiveRunQuote.subroutines.filter((_, i) =>
    remaining.has(i),
  );
  if (!subroutines.every(isVisibleTrashUnlessRunnerPaysSubroutine))
    return undefined;
  if (subroutines.some((s) => !Number.isSafeInteger(s.amount) || s.amount! < 0))
    return invalid();
  const next = currentEncounterUnbrokenSubroutineIndexes(input);
  const selected = parseSubroutineIndexes(
    action.payOrTrashProgramSubroutineIndexes,
  );
  const immediate = ice.effectiveRunQuote.subroutines.reduce(
    (sum, s, i) => sum + (next.has(i) ? s.amount! : 0),
    0,
  );
  if (
    !currentRunnerEncounterOffer(input, action) ||
    payload.sourceDefinitionId !== ice.definitionId ||
    payload.encounterContinue !== true ||
    payload.encounterWillEndRun !== false ||
    action.choiceRequirements?.length ||
    selected.size !== next.size ||
    [...next].some((i) => !selected.has(i)) ||
    amount !== immediate ||
    nonNegativeActionCreditCost(action) !== immediate ||
    payload.payOrEndRunSubroutinePayment !== 0
  )
    return invalid();
  const cost = subroutines.reduce((sum, s) => sum + s.amount!, 0);
  const payment = spendRunnerEncounterGeneralCost(
    runnerEncounterCreditBudgetForInput(input),
    cost,
  );
  if (!payment.affordable) return undefined;
  return {
    cost,
    cashCost: payment.cashCost,
    liquidCreditsAfterPayment: payment.budget.credits,
    carriesStrengthAcrossIce: false,
    rig: runnerRigAfterEncounter(input.playerView.own.rig ?? []),
    runEndTrashSourceIds: [],
    budget: runnerRunPathCreditBudgetAfterEncounter(payment.budget),
  };
}

/** A pure next-encounter marker can be passed before a free jack-out.
 * Its optional full break still has to preserve the existing root reserve. */
export function nextEncounterDamageMarkerPayment(
  input: AiDecisionInput,
  action: LegalAction,
): CompleteEncounterPayment | undefined {
  const run = input.playerView.run;
  if (
    !run ||
    run.phase !== "encounter_ice" ||
    (action.type !== "pump_breaker" && action.type !== "break_subroutine") ||
    action.payload?.runnerCostPenaltySupportContinuation === true ||
    !run.afterEncounterJackOut ||
    run.afterEncounterJackOut.locked ||
    run.afterEncounterJackOut.additionalCost !== 0 ||
    currentEncounterRequiresFullBreak(input)
  )
    return undefined;
  const ice = currentEncounteredIceCard(input);
  if (
    !ice?.effectiveRunQuote ||
    ice.effectiveRunQuote.conditionalEncounterEffects?.length
  )
    return undefined;
  const remaining = currentEncounterCompleteSubroutineIndexes(input);
  if (
    !remaining?.size ||
    ![...remaining].every(
      (index) =>
        ice.effectiveRunQuote!.subroutines[index]?.type ===
        "set_next_encounter_unless_fully_break_damage",
    )
  )
    return undefined;
  return completeEncounterBreakerPayment(input, action);
}

/** A pure future-strength effect has an exact post-pass cancellation route.
 * Quote that complete general-credit payment beside complete breaker payments;
 * the existing post-pass owner still revalidates the actual Engine actions. */
export function completeCancellableEncounterPayment(
  input: AiDecisionInput,
  action: LegalAction,
): CompleteEncounterPayment | undefined {
  if (
    input.playerView.run?.phase !== "encounter_ice" ||
    action.type !== "continue_run" ||
    action.payload?.encounterContinue !== true ||
    action.payload.encounterWillEndRun !== false ||
    !currentRunnerEncounterOffer(input, action) ||
    action.payload.encounterSourceWillTrashAtEndOfTurn !== false ||
    Number(action.payload.encounterFullBreakDamage ?? 0) !== 0 ||
    action.choiceRequirements?.length ||
    nonNegativeActionCreditCost(action) !== 0 ||
    currentEncounterRequiresFullBreak(input)
  )
    return undefined;
  const ice = currentEncounteredIceCard(input);
  if (
    !ice?.effectiveRunQuote ||
    ice.effectiveRunQuote.conditionalEncounterEffects?.length ||
    action.payload.sourceDefinitionId !== ice.definitionId
  )
    return undefined;
  const remaining = currentEncounterCompleteSubroutineIndexes(input);
  if (!remaining || remaining.size !== 1) return undefined;
  const subroutine = ice.effectiveRunQuote.subroutines.find((_, index) =>
    remaining.has(index),
  );
  const cost = subroutine?.runFutureStrengthCancelPaymentAmount;
  if (
    subroutine?.type !== "set_run_future_strength_bonus" ||
    typeof cost !== "number" ||
    !Number.isSafeInteger(cost) ||
    cost < 0
  )
    return undefined;
  const payment = spendRunnerEncounterGeneralCost(
    runnerEncounterCreditBudgetForInput(input),
    cost,
  );
  if (
    !payment.affordable ||
    (payment.budget.paymentSupportCreditsGained ?? 0) > 0
  )
    return undefined;
  return {
    cost,
    cashCost: payment.cashCost,
    liquidCreditsAfterPayment: payment.budget.credits,
    carriesStrengthAcrossIce: false,
    rig: runnerRigAfterEncounter(input.playerView.own.rig ?? []),
    runEndTrashSourceIds: [],
    budget: runnerRunPathCreditBudgetAfterEncounter(payment.budget),
  };
}

/** Complete current encounter payment facts. The Run Window owner alone
 * admits and ranks their route; this service never selects an action. */
export function completeEncounterBreakerPayment(
  input: AiDecisionInput,
  action: LegalAction,
): CompleteEncounterPayment | undefined {
  if (!currentRunnerEncounterOffer(input, action)) return undefined;
  if (requiresBreakerSourceQuote(input, action))
    return completeSourceConsumingBreakPayment(input, action);
  const reduction = currentRunnerEncounterIceStrengthFacts(input, action);
  if (reduction) {
    const preparation = spendRunnerEncounterActionCost({
      input,
      action,
      budget: runnerEncounterCreditBudgetForInput(input),
      cost: reduction.creditCost,
    });
    if (!preparation.affordable || preparation.restrictedSpent > 0) return;
    const projectedInput: AiDecisionInput = {
      ...input,
      playerView: {
        ...input.playerView,
        own: {
          ...input.playerView.own,
          credits: preparation.budget.credits,
          rig: reduction.projectedRig,
        },
        run: {
          ...input.playerView.run!,
          encounteredIce: reduction.projectedIce,
        },
      },
    };
    const originalIce = currentEncounteredIceCard(input);
    const indexes = currentEncounterCompleteSubroutineIndexes(input);
    if (!originalIce?.effectiveRunQuote || !indexes?.size) return;
    const remaining = originalIce.effectiveRunQuote.subroutines.filter((_, i) =>
      indexes.has(i),
    );
    const ordinaryCosts = (input.playerView.own.rig ?? []).flatMap(
      (breaker) => {
        const quote = creditsToBreakVisibleSubroutinesWithBreaker(
          breaker,
          {
            ...originalIce,
            strength: originalIce.effectiveRunQuote!.effectiveStrength,
          },
          remaining,
          breaker.strength,
          originalIce.effectiveRunQuote!
            .breakSubroutineAdditionalCostPerSubroutine ?? 0,
        );
        return quote &&
          !quote.conditionalRiskReason &&
          !quote.conditionalAccessReason &&
          !quote.futureClicksLost
          ? [quote.cost]
          : [];
      },
    );
    if (!ordinaryCosts.length) return;
    const ordinaryCost = Math.min(...ordinaryCosts);
    const payments = reduction.projectedRig
      .flatMap((breaker) => {
        const payment = completeEncounterPaymentForBreaker(
          projectedInput,
          breaker,
        );
        return payment && reduction.creditCost + payment.cost < ordinaryCost
          ? [payment]
          : [];
      })
      .sort((a, b) => a.cashCost - b.cashCost || a.cost - b.cost);
    const payment = payments[0];
    return payment
      ? {
          ...payment,
          cost: reduction.creditCost + payment.cost,
          cashCost: preparation.cashCost + payment.cashCost,
        }
      : undefined;
  }
  const strengthPreparation = runStrengthPreparation(input, action);
  if (
    input.playerView.run?.phase !== "encounter_ice" ||
    (action.type !== "pump_breaker" &&
      action.type !== "break_subroutine" &&
      !strengthPreparation) ||
    action.payload?.runnerCostPenaltySupportContinuation === true
  )
    return undefined;
  if (strengthPreparation) {
    const { source, breaker, amount } = strengthPreparation;
    const pump = input.legalActions.find(
      (entry) =>
        entry.type === "pump_breaker" &&
        entry.source === breaker.instanceId &&
        currentRunnerEncounterOffer(input, entry),
    );
    if (!pump) return undefined;
    const preparation = spendRunnerEncounterActionCost({
      input,
      action,
      budget: runnerEncounterCreditBudgetForInput(input),
      cost: nonNegativeActionCreditCost(action),
    });
    if (!preparation.affordable || preparation.restrictedSpent > 0)
      return undefined;
    const boundaryBreaker = runnerRigAfterEncounter(
      input.playerView.own.rig!,
    ).find((card) => card.instanceId === breaker.instanceId)!;
    const projectedRig = input.playerView.own
      .rig!.filter((card) => card.instanceId !== source.instanceId)
      .map((card) =>
        card.instanceId === breaker.instanceId
          ? {
              ...card,
              strength: card.strength! + amount,
              strengthAfterEncounter: boundaryBreaker.strength! + amount,
            }
          : card,
      );
    const payment = completeEncounterBreakerPayment(
      {
        ...input,
        playerView: {
          ...input.playerView,
          own: {
            ...input.playerView.own,
            credits: preparation.budget.credits,
            rig: projectedRig,
          },
        },
      },
      pump,
    );
    if (!payment) return undefined;
    return {
      ...payment,
      cost: nonNegativeActionCreditCost(action) + payment.cost,
      cashCost: preparation.cashCost + payment.cashCost,
      // The run boost is already in the projected boundary base. Keep the
      // ordinary pump's carry flag: a carry-pump still needs whole-path pricing,
      // while proven current savings need no speculative future boost benefit.
    };
  }
  const continuation = input.legalActions.find(
    (entry) =>
      entry.type === "continue_run" &&
      entry.payload?.encounterContinue === true &&
      currentRunnerEncounterOffer(input, entry),
  );
  if (
    !continuation ||
    Number(continuation.payload?.encounterFullBreakDamage ?? 0) > 0 ||
    !currentEncounteredIceCard(input)?.effectiveRunQuote
  )
    return undefined;
  const unbroken = currentEncounterCompleteSubroutineIndexes(input);
  if (!unbroken) return;
  if (action.type === "break_subroutine") {
    const targets = breakSubroutineIndexesForAction(action);
    if (!targets.size || [...targets].some((index) => !unbroken.has(index)))
      return;
  }
  const breaker = input.playerView.own.rig?.find(
    (c) => c.instanceId === action.source,
  );
  const maintenanceCost = action.costs.some(
    (cost) => cost.maintenanceSourceCardId !== undefined,
  );
  if (action.type === "break_subroutine") {
    const maintenance = maintenanceCost
      ? currentMaintenanceBreakFacts(input, action)
      : undefined;
    if (maintenanceCost && !maintenance) return;
    const targets = breakSubroutineIndexesForAction(action);
    const quote = currentEncounteredIceCard(input)!.effectiveRunQuote!;
    const remaining = quote.subroutines.filter(
      (_, i) => unbroken.has(i) && !targets.has(i),
    );
    const singleHardStop =
      targets.size === 1 &&
      isVisibleHardEndRunSubroutine(quote.subroutines[[...targets][0]!]!);
    if (
      remaining.some(isVisibleRunnerCreditLossSubroutine) &&
      (maintenance ||
        (singleHardStop &&
          remaining.every(isVisibleRunnerCreditLossSubroutine)))
    ) {
      // Every currently offered break is paid before subroutines resolve.
      // A clamped cash loss is not a payment and need not be broken as well.
      if (
        currentEncounterRequiresFullBreak(input) ||
        quote.conditionalEncounterEffects?.length ||
        !singleHardStop ||
        action.choiceRequirements?.length ||
        remaining.some(
          (s) =>
            !isVisibleRunnerCreditLossSubroutine(s) ||
            s.unbrokenRunEffect !== undefined,
        )
      )
        return undefined;
      if (!maintenance) {
        if (!breaker) return undefined;
        const selectedBreak = creditsToBreakVisibleSubroutinesWithBreaker(
          breaker,
          {
            ...currentEncounteredIceCard(input)!,
            strength: quote.effectiveStrength,
          },
          [...targets].map((index) => quote.subroutines[index]!),
          breaker.strength,
          quote.breakSubroutineAdditionalCostPerSubroutine ?? 0,
        );
        if (
          !selectedBreak ||
          selectedBreak.cost !== nonNegativeActionCreditCost(action) ||
          selectedBreak.sourceEntersMaintenance ||
          selectedBreak.runEndTrashSourceIfUsed ||
          selectedBreak.carriesStrengthAcrossIce ||
          selectedBreak.stateChangesAfterUse?.length ||
          selectedBreak.postBreakStealthLosses?.length ||
          selectedBreak.futureClicksLost ||
          selectedBreak.conditionalAccessReason ||
          selectedBreak.conditionalRiskReason
        )
          return undefined;
      }
      const payment = runnerEncounterPaymentForAction(input, action);
      if (!payment.affordable) return undefined;
      let budget = payment.budget;
      for (const subroutine of remaining)
        budget = loseRunnerEncounterCredits(
          budget,
          visibleRunnerCreditLossAmount(subroutine),
        );
      const loss = payment.budget.credits - budget.credits;
      const rig = runnerRigAfterEncounter(input.playerView.own.rig ?? [], {}, [
        ...(maintenance ? [maintenance.sourceCardInstanceId] : []),
      ]);
      const pathBudget = runnerRunPathCreditBudgetAfterEncounter(budget);
      const future = currentRunRemainingIce(input);
      if (future.length > 0) {
        if (
          future.some(
            (ice) => !ice.known || !ice.rezzed || !ice.effectiveRunQuote,
          )
        )
          return undefined;
        const server = input.playerView.servers.find(
          (s) => s.id === input.playerView.run?.attackedServerId,
        );
        if (
          !server ||
          !assessKnownRezzedIcePath(
            future,
            rig,
            pathBudget,
            visibleInstalledRoot(server),
            input.playerView.opponent.credits,
            currentRunPathContext(input),
          ).canReachAccess
        )
          return undefined;
      }
      return {
        cost: payment.totalCost + loss,
        cashCost: payment.cashCost + loss,
        liquidCreditsAfterPayment: budget.credits,
        carriesStrengthAcrossIce: false,
        rig,
        runEndTrashSourceIds: [],
        budget: pathBudget,
      };
    }
  }
  if (!breaker) return undefined;
  const ordinary = completeEncounterPaymentForBreaker(
    input,
    breaker,
    maintenanceCost ? "enter_maintenance" : "preserve_source",
  );
  if (!currentMaintenancePumpFacts(input, action)) return ordinary;
  const consuming = completeEncounterPaymentForBreaker(
    input,
    breaker,
    "enter_maintenance",
  );
  if (!consuming) return ordinary;
  const future = currentRunRemainingIce(input);
  if (future.length > 0) {
    const server = input.playerView.servers.find(
      (s) => s.id === input.playerView.run?.attackedServerId,
    );
    if (
      !server ||
      future.some(
        (card) => !card.known || !card.rezzed || !card.effectiveRunQuote,
      ) ||
      !assessKnownRezzedIcePath(
        future,
        consuming.rig,
        consuming.budget,
        visibleInstalledRoot(server),
        input.playerView.opponent.credits,
        currentRunPathContext(input),
      ).canReachAccess
    )
      return ordinary;
  }
  return !ordinary ||
    consuming.cashCost < ordinary.cashCost ||
    (consuming.cashCost === ordinary.cashCost && consuming.cost < ordinary.cost)
    ? consuming
    : ordinary;
}

/** Same complete payment owner for a current offered breaker action or the
 * Engine-certified rig/ICE result of a current preparation. No offer is made. */
export function completeEncounterPaymentForBreaker(
  input: AiDecisionInput,
  breaker: VisibleCard,
  sourceStateCost: "enter_maintenance" | "preserve_source" = "preserve_source",
): CompleteEncounterPayment | undefined {
  const continuation = input.legalActions.find(
    (entry) =>
      entry.type === "continue_run" &&
      entry.payload?.encounterContinue === true &&
      currentRunnerEncounterOffer(input, entry),
  );
  if (
    !continuation ||
    Number(continuation.payload?.encounterFullBreakDamage ?? 0) > 0
  )
    return undefined;
  const ice = currentEncounteredIceCard(input);
  if (!ice?.effectiveRunQuote) return undefined;
  const unbroken = currentEncounterCompleteSubroutineIndexes(input);
  if (!unbroken) return undefined;
  const subroutines = ice.effectiveRunQuote.subroutines.filter((_, i) =>
    unbroken.has(i),
  );
  if (subroutines.length === 0) return undefined;
  const quote = creditsToBreakVisibleSubroutinesWithBreaker(
    breaker,
    { ...ice, strength: ice.effectiveRunQuote.effectiveStrength },
    subroutines,
    breaker.strength,
    ice.effectiveRunQuote.breakSubroutineAdditionalCostPerSubroutine ?? 0,
    false,
    undefined,
    sourceStateCost,
  );
  // At the innermost ICE, this already-bound check is shared by every
  // complete payment. Using the same source again adds no random check.
  // Inner ICE still need a full retained/trashed continuation assessment.
  const alreadyBoundPostPassRisk =
    quote?.conditionalRiskReason === "visible_breaker_may_trash_after_pass" &&
    input.playerView.run?.position?.kind === "ice" &&
    input.playerView.run!.position!.iceIndex === 0 &&
    input.playerView.run?.postPassTrashCheckUsedBreakerIdsThisEncounter?.includes(
      breaker.instanceId,
    ) === true;
  if (
    !quote ||
    (quote.conditionalRiskReason && !alreadyBoundPostPassRisk) ||
    quote.conditionalAccessReason ||
    quote.futureClicksLost
  )
    return undefined;
  const payment = spendRunnerEncounterBreakerCost({
    input,
    breakerId: breaker.instanceId,
    budget: runnerEncounterCreditBudgetForInput(input),
    cost: quote.cost,
  });
  if (!payment.affordable) return undefined;
  // An optional loss from an empty Stealth ledger has no effect. Dropping
  // that otherwise complete quote would also drop its bound run-reserve
  // check. Real losses still require their separate continuation binding.
  if (
    quote.postBreakStealthLosses?.some(
      (loss) =>
        (loss.fullDrain || loss.amount > 0) &&
        loss.occurrences > 0 &&
        (!loss.optionalIfUnavailable ||
          Object.values(payment.budget.stealthCreditsBySourceId).some(
            (amount) => amount > 0,
          )),
    )
  )
    return undefined;
  const sourceWear =
    quote.wear &&
    ownsPriorBreaks(
      input,
      ice.effectiveRunQuote.subroutines.length,
      unbroken,
      breaker.instanceId,
    )
      ? quote.wear.amount
      : 0;
  const rig = runnerRigAfterEncounter(input.playerView.own.rig ?? []).map(
    (c) =>
      c.instanceId === breaker.instanceId && sourceWear
        ? afterFullBreakWear(c, sourceWear)
        : c.instanceId === breaker.instanceId && quote.sourceEntersMaintenance
          ? { ...c, maintenance: true as const }
          : c.instanceId === breaker.instanceId &&
              quote.carriesStrengthAcrossIce
            ? { ...c, strength: quote.endingStrength }
            : c,
  );
  return {
    cost: quote.cost,
    cashCost: payment.cashCost,
    liquidCreditsAfterPayment: payment.budget.credits,
    carriesStrengthAcrossIce: quote.carriesStrengthAcrossIce === true,
    rig,
    runEndTrashSourceIds: quote.runEndTrashSourceIfUsed
      ? [quote.breakerInstanceId]
      : [],
    budget: runnerRunPathCreditBudgetAfterEncounter(payment.budget),
  };
}

/** The current consuming break is projected by the Engine, including all hosts,
 * passive receivers and remaining subroutines. This owner values the remaining
 * encounter; a missing response result never becomes an invented price. */
function completeSourceConsumingBreakPayment(
  input: AiDecisionInput,
  action: LegalAction,
): CompleteEncounterPayment | undefined {
  const binding = currentRunnerBreakAbility(input, action);
  if (
    action.payload?.breakerReturnsToGripOnBreak === true
      ? !binding?.ability.onSuccessfulBreak?.some(
          (e) => e.kind === "return_source_to_grip",
        )
      : binding?.ability.additionalCost?.kind !== "trash_source"
  )
    return;
  const projected = inputAfterRunnerRunAction(input, action);
  if (!projected?.quote.complete || !projected.after) return;
  const { quote, after } = projected;
  const ice = currentEncounteredIceCard(after);
  if (
    !ice?.effectiveRunQuote ||
    !quote.encounterAfter ||
    quote.sourceDefinitionId !==
      input.playerView.own.rig?.find((c) => c.instanceId === action.source)
        ?.definitionId
  )
    return;
  const ids = new Set(quote.encounterAfter.remainingSubroutineIds);
  const remaining = ice.effectiveRunQuote.subroutines.filter((s) =>
    ids.has(s.id),
  );
  // A temporary ICE isn't installed. The installed path evaluator would
  // skip it, so only certify an empty or explicitly inert remainder here.
  if (
    quote.encounterAfter.temporaryIceRunQuote &&
    remaining.some(
      (s) =>
        s.type !== "end_the_run_if_runner_icebreaker_counter" ||
        s.runnerIcebreakerCounterConditionMet !== false,
    )
  )
    return;
  if (remaining.length && currentEncounterRequiresFullBreak(input)) {
    const each = currentUnbrokenNetDamageEach(input);
    // The projected rig decides whether the last marked breaker really left.
    // Count only the actual resulting grip, never a nominal return effect.
    if (
      !each ||
      remaining.some(
        (s) =>
          s.type !== "end_the_run_if_runner_icebreaker_counter" ||
          s.runnerIcebreakerCounterConditionMet !== false,
      ) ||
      remaining.length * each > quote.encounterAfter.gripSizeAfterBreak
    )
      return;
  }
  const path = assessKnownRezzedIcePath(
    [
      {
        ...ice,
        fullBreakRestrictedToSource: null,
        effectiveRunQuote: {
          ...ice.effectiveRunQuote,
          subroutines: remaining,
        },
      },
    ],
    after.playerView.own.rig ?? [],
    runnerRunPathCreditBudgetAfterEncounter(
      runnerEncounterCreditBudgetForInput(after),
    ),
    [],
    after.playerView.opponent.credits,
    currentRunPathContext(after),
  );
  if (
    path.blocked ||
    !path.canReachAccess ||
    path.conditionalAccessReasons?.length ||
    path.conditionalRiskReasons?.length ||
    path.futureClicksLost ||
    !path.creditBudgetAfterPath ||
    !path.carriedBreakerStrengthAfterPath
  )
    return;
  const rig = runnerRigAfterEncounter(
    after.playerView.own.rig ?? [],
    path.carriedBreakerStrengthAfterPath,
    path.maintenanceSourceIds,
  );
  return {
    cost: quote.price + (path.visibleBreakCost ?? 0),
    cashCost:
      input.playerView.own.credits -
      runnerGeneralCreditsAfterCompletedPath(path.creditBudgetAfterPath),
    liquidCreditsAfterPayment: runnerGeneralCreditsAfterCompletedPath(
      path.creditBudgetAfterPath,
    ),
    carriesStrengthAcrossIce:
      Object.keys(path.carriedBreakerStrengthAfterPath).length > 0,
    rig,
    runEndTrashSourceIds: path.runEndTrashSourceIds ?? [],
    immediateConsumedSourceIds: (input.playerView.own.rig ?? [])
      .filter(
        (c) => !quote.after.own.rig?.some((a) => a.instanceId === c.instanceId),
      )
      .map((c) => c.instanceId),
    continuationInput: after,
    budget: path.creditBudgetAfterPath,
  };
}

/** A currently offered, canonical self-consuming boost uses the same complete
 * payment comparison as its ordinary pump alternative. No action is invented. */
function runStrengthPreparation(input: AiDecisionInput, action: LegalAction) {
  if (
    action.type !== "trigger_ability" ||
    action.payload?.runnerAbility !== "boost_icebreaker_for_run"
  )
    return undefined;
  const source = input.playerView.own.rig?.find(
    (card) => card.known && card.instanceId === action.source,
  );
  const boost = source?.definitionId
    ? planningCardByDefinitionId(source.definitionId)?.engine
        .runnerRunStrengthBoost
    : undefined;
  const breaker = input.playerView.own.rig?.find(
    (card) => card.known && card.instanceId === action.payload?.targetCardId,
  );
  if (
    !source ||
    !boost?.cost.trashSelf ||
    boost.cost.tap === true ||
    boost.dieAlternative !== undefined ||
    boost.duration !== "current_run" ||
    !Number.isSafeInteger(boost.amount) ||
    boost.amount <= 0 ||
    !breaker ||
    !Number.isSafeInteger(breaker.strength) ||
    runnerRunStrengthPumpSavingsForAction(
      input,
      action,
      source.definitionId!,
    ) === undefined
  )
    return undefined;
  return { source, breaker, amount: boost.amount };
}

/** Coverage is a retained rig capability, not a guess about the next hidden ICE. */
export function encounterPaymentLosesUnknownIceCoverage(
  input: AiDecisionInput,
  payment: CompleteEncounterPayment,
): boolean {
  if (!currentRunRemainingIce(input).some((ice) => !ice.known || !ice.rezzed))
    return false;
  const coverage = (rig: readonly VisibleCard[]) =>
    new Set(
      rig.flatMap((card) => {
        if (!card.known || card.maintenance === true) return [];
        const kinds =
          getStructuredBreakerProfileForCard(card.definitionId)?.coverage ?? [];
        return kinds.includes("universal")
          ? ["wall", "code_gate", "sentry", "ap", "trace"]
          : kinds;
      }),
    );
  const before = coverage(input.playerView.own.rig ?? []);
  const after = coverage(payment.rig);
  return [...before].some((kind) => !after.has(kind));
}

/** Equivalent complete encounters are compared after admission and preservation
 * of the same root risk contract. Carrying strength needs whole-path economics. */
export function completeCurrentEncounterEconomics(
  input: AiDecisionInput,
  payment: NonNullable<ReturnType<typeof completeEncounterBreakerPayment>>,
) {
  const ice = currentEncounteredIceCard(input);
  if (
    !ice?.effectiveRunQuote ||
    (payment.carriesStrengthAcrossIce &&
      currentRunRemainingIce(input).length > 0) ||
    (payment.budget.paymentSupportCreditsGained ?? 0) > 0
  )
    return undefined;
  const alreadyBound = new Set(
    input.playerView.run?.runEndTrashUsedBreakerIdsThisRun ?? [],
  );
  const newRunEndTrashSourceCount = new Set([
    ...payment.runEndTrashSourceIds.filter((id) => !alreadyBound.has(id)),
    ...(payment.immediateConsumedSourceIds ?? []),
  ]).size;
  return {
    totalCost: payment.cost,
    cashCost: payment.cashCost,
    newRunEndTrashSourceCount,
    value:
      450 +
      payment.liquidCreditsAfterPayment * 10 +
      1 /
        (1 +
          payment.cost +
          sourceConsumptionCost(input, payment.rig, newRunEndTrashSourceCount)),
  };
}
