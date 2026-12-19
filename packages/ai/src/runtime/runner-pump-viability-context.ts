import { visibleCorpPaidRunSubroutineCanResolve } from "../run-analysis/visible-subroutine-semantics";
import { isRemoteServerId } from "@netgrid/shared";
import { currentMaintenancePumpFacts } from "../actions/maintenance-break-facts";
import type {
  AiDecisionInput,
  LegalAction,
  VisibleCard,
} from "@netgrid/shared";

import {
  canVisibleBreakerBreakQuotedSubroutines,
  creditsToBreakVisibleSubroutinesWithBreaker,
  requireEffectiveRunQuoteForKnownRezzedIce,
  type RunnerRunPathCreditBudget,
  visibleDeflectorSubroutineCanResolve,
} from "../visible-run-analysis";
import {
  currentEncounteredIceCard,
  currentEncounterRequiresFullBreak,
  currentEncounterUnbrokenSubroutineIndexes,
} from "./current-encounter";
import { currentEncounterRequiresDamagePreservingBreak } from "./current-encounter-damage";
import {
  currentEncounterMitigationForAction,
  encounterMitigationEvidence,
} from "./runner-encounter-mitigation";
import { cheaperSafeCurrentTracePayment } from "./runner-encounter-trace-payment";
import { runnerRigAfterPumpAndEncounter } from "./runner-rig-after-encounter";
import {
  afterFullBreakWear,
  fixedFullBreakWear,
} from "../run-analysis/breaker-wear";
import {
  breakerIdForEncounterAction,
  pumpStrengthAmountForAction,
} from "./encounter-action";
import {
  isEndRunSubroutine,
  isUnacceptableImmediateSafetyThreatSubroutine,
  type VisibleEncounterSubroutine,
} from "./encounter-subroutine";
import {
  isVisibleDirectDamageSubroutine,
  isVisibleHardEndRunSubroutine,
  isVisibleTrashUnlessRunnerPaysSubroutine,
} from "../run-analysis/visible-subroutine-semantics";
import type { EncounterRunRemainderEffectAssessment } from "./runner-run-remainder-effect-assessment";
import type {
  RunnerEncounterActionConstraint,
  RunnerEncounterViabilityAssessment,
} from "./runner-encounter-action-exclusion";
import { PlanResolutionFailure } from "../plans/plan-resolution-failure";
import { runnerRunPathCreditBudgetAfterEncounter } from "../run-analysis/visible-run-credit-budget";
import {
  runnerEncounterCreditBudgetForInput,
  spendRunnerEncounterBreakerCost,
} from "./runner-encounter-credit-budget";

type VisibleServer = AiDecisionInput["playerView"]["servers"][number];
export type RunnerPumpViabilityContextDependencies = {
  findVisibleCard: (
    input: AiDecisionInput,
    instanceId: string,
  ) => VisibleCard | undefined;
  encounterRunRemainderEffectAssessment: (
    input: AiDecisionInput,
    action?: LegalAction,
    projectedSubroutineIndexes?: readonly number[],
  ) => EncounterRunRemainderEffectAssessment;
  encounterHasImmediateUnbrokenThreat: (input: AiDecisionInput) => boolean;
  actionCreditCost: (action: LegalAction) => number;
  encounterFuturePathAfterPumpBreakAssessment: (
    input: AiDecisionInput,
    server: VisibleServer,
    creditBudgetAfterPumpAndBreak: number | RunnerRunPathCreditBudget,
    remainingCurrentSubroutines?: VisibleEncounterSubroutine[],
    requiredHandFloor?: number,
  ) => { blocksPump: boolean; creditsAfterPath: number; evidence: string[] };
  encounterRemotePayoffAfterBreakAssessment: (
    input: AiDecisionInput,
    server: VisibleServer,
    targetSubroutines: VisibleEncounterSubroutine[],
    creditsAfterAccessPath: number,
    remainingCurrentEndRunAfterBreak: number,
  ) => {
    blocksBreak: boolean;
    evidence: string[];
    constraint?: RunnerEncounterActionConstraint;
  };
  runnerCreditReserveTarget: (input: AiDecisionInput) => number;
};

export function createRunnerPumpViabilityContext(
  dependencies: RunnerPumpViabilityContextDependencies,
): {
  pumpViabilityAssessment: (
    input: AiDecisionInput,
    action: LegalAction,
    requiredHandFloor?: number,
  ) => RunnerEncounterViabilityAssessment;
} {
  const pumpViabilityAssessment = (
    input: AiDecisionInput,
    action: LegalAction,
    requiredHandFloor?: number,
  ): RunnerEncounterViabilityAssessment => {
    // The Engine is resuming the pump already admitted by this run owner.
    // Its payment window has no fresh encounter remainder to quote. The
    // continuation owner still validates the exact persisted action binding.
    if (action.payload?.runnerCostPenaltySupportContinuation === true) {
      return {
        canLeadToBreak: true,
        evidence: ["pump_bound_cost_continuation:true"],
      };
    }
    if (input.playerView.run?.noBreakSubroutinesActive)
      return {
        canLeadToBreak: false,
        evidence: ["pump_break_prohibited_this_encounter:true"],
      };
    const breaker = dependencies.findVisibleCard(input, action.source);
    const encounteredIce = input.playerView.run?.encounteredIce;
    if (!breaker?.definitionId || !encounteredIce?.definitionId)
      return { canLeadToBreak: true, evidence: [] };
    const currentQuote = requireEffectiveRunQuoteForKnownRezzedIce(
      currentEncounteredIceCard(input) ?? encounteredIce,
    );
    if (
      !currentQuote ||
      !canVisibleBreakerBreakQuotedSubroutines({
        breaker,
        ice: encounteredIce,
        subroutines: currentQuote.subroutines,
      })
    )
      return {
        canLeadToBreak: false,
        evidence: ["pump_cannot_break_encountered_ice:true"],
      };

    const breakerId = breakerIdForEncounterAction(action);
    const targetIceId =
      typeof action.payload?.iceId === "string"
        ? action.payload.iceId
        : undefined;
    const directBreakIsLegal = input.legalActions.some(
      (candidate) =>
        candidate.type === "break_subroutine" &&
        breakerIdForEncounterAction(candidate) === breakerId &&
        (!targetIceId || candidate.payload?.iceId === targetIceId) &&
        // A one-use source payment does not replace the ordinary break that
        // pumping can unlock. Keep the Engine's complete cost vector here.
        candidate.costs.every((cost) =>
          Object.keys(cost).every((key) => key === "credits"),
        ),
    );
    if (directBreakIsLegal)
      return {
        canLeadToBreak: false,
        evidence: ["pump_direct_break_already_legal:true"],
      };

    const encounterContinue = input.legalActions.find(
      (candidate) =>
        candidate.type === "continue_run" &&
        candidate.payload?.encounterContinue === true,
    );
    if (encounterContinue?.payload?.unbrokenSubroutineCount === 0)
      return {
        canLeadToBreak: false,
        evidence: ["pump_no_unbroken_subroutines:true"],
      };
    if (
      typeof breaker.strength === "number" &&
      typeof encounteredIce.strength === "number" &&
      breaker.strength === encounteredIce.strength
    )
      return {
        canLeadToBreak: false,
        evidence: ["pump_strength_already_sufficient:true"],
      };

    const currentIndexes = currentEncounterUnbrokenSubroutineIndexes(input);
    const currentSubroutines = currentQuote.subroutines.filter((_, index) =>
      currentIndexes.has(index),
    );
    const endTheRunCount = currentSubroutines.filter(
      isVisibleHardEndRunSubroutine,
    ).length;
    const deflectorContext = {
      visibleRemoteServerCount: input.playerView.servers.filter((candidate) =>
        isRemoteServerId(candidate.id),
      ).length,
      visibleCorpCredits: input.playerView.opponent.credits,
    };
    const accessRedirectCount = currentSubroutines.filter(
      (subroutine) =>
        visibleDeflectorSubroutineCanResolve(subroutine, deflectorContext) ||
        visibleCorpPaidRunSubroutineCanResolve(
          subroutine,
          deflectorContext.visibleCorpCredits,
        ),
    ).length;
    const runEffect = dependencies.encounterRunRemainderEffectAssessment(input);
    const hasUsefulRunRemainderEffect =
      runEffect.hasRunRemainderEffect &&
      (runEffect.mustBreak ||
        runEffect.futurePathBlocked ||
        runEffect.futureCostDelta > 0);
    const hasImmediateThreat =
      dependencies.encounterHasImmediateUnbrokenThreat(input);
    const programProtectionIndexes = new Set(
      currentQuote.subroutines.flatMap((subroutine, index) => {
        if (
          !currentIndexes.has(index) ||
          !isVisibleTrashUnlessRunnerPaysSubroutine(subroutine)
        )
          return [];
        if (
          !Number.isSafeInteger(subroutine.amount) ||
          subroutine.amount! < 0
        ) {
          throw new PlanResolutionFailure("missing_plan_module_coverage", {
            side: input.side,
            stateVersion: input.playerView.stateVersion,
            timingPoint: input.playerView.timingPoint,
            legalActionTypes: input.legalActions.map((a) => a.type),
            unresolvedActionIds: [action.actionId],
            owner: "action_semantics",
            removalCondition:
              "Provide the current Engine-quoted program-preservation payment amount before assessing a pump.",
          });
        }
        return subroutine.amount! > 0 ? [index] : [];
      }),
    );
    const hasProgramPreservationThreat =
      (input.playerView.own.rig ?? []).some(
        (card) => card.type === "program",
      ) && programProtectionIndexes.size > 0;
    if (
      endTheRunCount === 0 &&
      accessRedirectCount === 0 &&
      !hasUsefulRunRemainderEffect &&
      !hasImmediateThreat &&
      !hasProgramPreservationThreat
    ) {
      return {
        canLeadToBreak: false,
        evidence: [
          "pump_cannot_lead_to_useful_break:true",
          ...runEffect.evidence,
        ],
      };
    }

    const pumpCost = dependencies.actionCreditCost(action);
    const pumpAmount = pumpStrengthAmountForAction(action);
    if (pumpCost < 0 || pumpAmount === undefined || pumpAmount === 0)
      return {
        canLeadToBreak: false,
        evidence: ["pump_cannot_reach_break_strength:true"],
      };
    const requiredStrength = currentQuote.effectiveStrength;
    const missingStrength =
      requiredStrength -
      (breaker.strength ?? 0) +
      (requiredStrength === 0 ? 0 : (breaker.strengthDebt ?? 0));
    if (missingStrength * pumpAmount <= 0)
      return {
        canLeadToBreak: false,
        evidence: ["pump_moves_away_from_target_strength:true"],
      };
    const requiredPumps = Math.ceil(missingStrength / pumpAmount);
    const totalPumpCost = requiredPumps * pumpCost;
    const spend = (
      budget: ReturnType<typeof runnerEncounterCreditBudgetForInput>,
      cost: number,
    ) =>
      spendRunnerEncounterBreakerCost({
        input,
        breakerId: breaker.instanceId,
        budget,
        cost,
      });
    const pumpPayment = spend(
      runnerEncounterCreditBudgetForInput(input),
      totalPumpCost,
    );
    if (!pumpPayment.affordable)
      return {
        canLeadToBreak: false,
        evidence: [
          "pump_cannot_reach_break_strength:true",
          `pump_required_count:${requiredPumps}`,
        ],
      };

    const requiresFullBreak = currentEncounterRequiresFullBreak(input);
    const remainingIndexes = currentEncounterUnbrokenSubroutineIndexes(input);
    const fullBreakIndexes = requiresFullBreak
      ? currentEncounterUnbrokenSubroutineIndexes(input)
      : undefined;
    let requiredBreakSubroutines = currentQuote?.subroutines.filter(
      (subroutine, index) =>
        fullBreakIndexes
          ? fullBreakIndexes.has(index)
          : remainingIndexes.has(index) &&
            (isUnacceptableImmediateSafetyThreatSubroutine(
              input,
              subroutine,
              requiredHandFloor,
            ) ||
              (hasProgramPreservationThreat &&
                programProtectionIndexes.has(index)) ||
              (subroutine.unbrokenRunEffect !== undefined &&
                !isVisibleDirectDamageSubroutine(subroutine) &&
                dependencies.encounterRunRemainderEffectAssessment(
                  input,
                  undefined,
                  [index],
                ).mustBreak) ||
              visibleDeflectorSubroutineCanResolve(
                subroutine,
                deflectorContext,
              ) ||
              visibleCorpPaidRunSubroutineCanResolve(
                subroutine,
                deflectorContext.visibleCorpCredits,
              ) ||
              (encounterContinue?.payload?.encounterWillEndRun === true &&
                isEndRunSubroutine(subroutine))),
    );
    let estimatedBreakCost = requiredBreakSubroutines.length
      ? creditsToBreakVisibleSubroutinesWithBreaker(
          breaker,
          encounteredIce,
          requiredBreakSubroutines,
          (breaker.strength ?? 0) + requiredPumps * pumpAmount,
          currentQuote.breakSubroutineAdditionalCostPerSubroutine ?? 0,
        )?.cost
      : minimumRemainingBreakCost();

    function minimumRemainingBreakCost(): number | undefined {
      // Even an optional mitigation pump must leave enough to break at least
      // one current subroutine. Printed ability summaries do not contain the
      // Engine's effective breaker costs and cannot supply this quote.
      const unbroken = currentEncounterUnbrokenSubroutineIndexes(input);
      const costs = currentQuote!.subroutines.flatMap((subroutine, index) => {
        if (!unbroken.has(index)) return [];
        const quote = creditsToBreakVisibleSubroutinesWithBreaker(
          breaker!,
          encounteredIce!,
          [subroutine],
          (breaker!.strength ?? 0) + requiredPumps * pumpAmount!,
          currentQuote!.breakSubroutineAdditionalCostPerSubroutine ?? 0,
        );
        return quote ? [quote.cost] : [];
      });
      return costs.length > 0 ? Math.min(...costs) : undefined;
    }
    // Only a complete, one-use consuming quote can replace an unfunded
    // ordinary line. The inactive source must also cross the path boundary.
    const maintenance = currentMaintenancePumpFacts(input, action);
    const consumesSource =
      maintenance !== undefined &&
      (estimatedBreakCost === undefined ||
        !spend(pumpPayment.budget, estimatedBreakCost).affordable) &&
      spend(pumpPayment.budget, maintenance.breakCreditCost).affordable;
    if (consumesSource) {
      estimatedBreakCost = maintenance.breakCreditCost;
      requiredBreakSubroutines = currentQuote.subroutines.filter((_, index) =>
        maintenance.subroutineIndexes.includes(index),
      );
    }
    const partialMitigation =
      estimatedBreakCost === undefined ||
      !spend(pumpPayment.budget, estimatedBreakCost).affordable
        ? currentEncounterMitigationForAction(input, action, requiredHandFloor)
        : undefined;
    if (partialMitigation) estimatedBreakCost = partialMitigation.breakCost;
    if (
      estimatedBreakCost === undefined ||
      !spend(pumpPayment.budget, estimatedBreakCost).affordable
    )
      return {
        canLeadToBreak: false,
        evidence: [
          "pump_cannot_lead_to_useful_break:true",
          `pump_required_count:${requiredPumps}`,
        ],
      };

    const rigAfterBreak = (complete: boolean) => {
      const strain = complete
        ? fixedFullBreakWear(
            input,
            currentEncounteredIceCard(input),
            remainingIndexes,
            breaker.instanceId,
          )
        : {};
      return runnerRigAfterPumpAndEncounter(
        input.playerView.own.rig ?? [],
        breaker,
        currentEncounteredIceCard(input) ?? encounteredIce,
        pumpAmount,
        requiredPumps,
      ).map((card) =>
        consumesSource && card.instanceId === breaker.instanceId
          ? { ...card, maintenance: true as const }
          : strain[card.instanceId] !== undefined
            ? afterFullBreakWear(card, strain[card.instanceId]!)
            : card,
      );
    };
    const projectedRig = rigAfterBreak(
      !partialMitigation &&
        requiredBreakSubroutines.length === remainingIndexes.size,
    );
    let breakPayment = spend(pumpPayment.budget, estimatedBreakCost);
    let creditsAfterPumpAndBreak = breakPayment.budget.credits;
    const pumpAndBreakCost = totalPumpCost + estimatedBreakCost;
    const cheaperTraceCost = cheaperSafeCurrentTracePayment(
      input,
      breaker,
      currentEncounteredIceCard(input) ?? encounteredIce,
      input.playerView.own.credits - creditsAfterPumpAndBreak,
    );
    if (cheaperTraceCost !== undefined) {
      return {
        canLeadToBreak: false,
        evidence: [
          "pump_has_cheaper_safe_trace_payment:true",
          `safe_trace_payment_cost:${cheaperTraceCost}`,
          `pump_and_break_cost:${pumpAndBreakCost}`,
        ],
      };
    }
    if (
      runEffect.hasRunRemainderEffect &&
      !runEffect.mustBreak &&
      !runEffect.futurePathBlocked &&
      endTheRunCount === 0 &&
      accessRedirectCount === 0 &&
      !hasImmediateThreat &&
      !hasProgramPreservationThreat &&
      runEffect.futureCostDelta <= pumpAndBreakCost
    ) {
      return {
        canLeadToBreak: false,
        evidence: [
          "pump_break_cost_not_better_than_unbroken_effect:true",
          `pump_and_break_cost:${pumpAndBreakCost}`,
          `unbroken_effect_future_cost:${runEffect.futureCostDelta}`,
          `pump_required_count:${requiredPumps}`,
          ...runEffect.evidence,
        ],
      };
    }
    const run = input.playerView.run;
    const server =
      run?.position?.kind === "ice"
        ? input.playerView.servers.find(
            (candidate) => candidate.id === run.position?.serverId,
          )
        : undefined;
    if (server) {
      const hasImmediateSafetyThreat =
        currentEncounterRequiresDamagePreservingBreak(
          input,
          requiredHandFloor,
        ) ||
        (currentQuote?.subroutines.some((subroutine) =>
          isUnacceptableImmediateSafetyThreatSubroutine(
            input,
            subroutine,
            requiredHandFloor,
          ),
        ) ??
          false);
      let futurePath = hasImmediateSafetyThreat
        ? {
            blocksPump: false,
            creditsAfterPath: creditsAfterPumpAndBreak,
            evidence: [] as string[],
          }
        : dependencies.encounterFuturePathAfterPumpBreakAssessment(
            {
              ...input,
              playerView: {
                ...input.playerView,
                own: {
                  ...input.playerView.own,
                  rig: projectedRig,
                },
              },
            },
            server,
            runnerRunPathCreditBudgetAfterEncounter(breakPayment.budget),
            currentQuote.subroutines.filter(
              (subroutine, index) =>
                remainingIndexes.has(index) &&
                !requiredBreakSubroutines?.includes(subroutine),
            ),
            requiredHandFloor,
          );
      if (
        futurePath.blocksPump &&
        !requiresFullBreak &&
        currentQuote.subroutines.some(
          (subroutine, index) =>
            remainingIndexes.has(index) &&
            isVisibleDirectDamageSubroutine(subroutine) &&
            !requiredBreakSubroutines.includes(subroutine),
        )
      ) {
        // A cheap ETR-only line may be lethal cumulatively with inner ICE.
        // Quote the bounded full current mitigation before rejecting the pump;
        // each alternative still pays the Engine's effective breaker costs.
        const completeCurrentBreak = currentQuote.subroutines.filter(
          (_, index) => remainingIndexes.has(index),
        );
        const completeQuote = creditsToBreakVisibleSubroutinesWithBreaker(
          breaker,
          encounteredIce,
          completeCurrentBreak,
          (breaker.strength ?? 0) + requiredPumps * pumpAmount,
          currentQuote.breakSubroutineAdditionalCostPerSubroutine ?? 0,
        );
        const completePayment =
          completeQuote && spend(pumpPayment.budget, completeQuote.cost);
        if (completePayment?.affordable) {
          const completeFuture =
            dependencies.encounterFuturePathAfterPumpBreakAssessment(
              {
                ...input,
                playerView: {
                  ...input.playerView,
                  own: {
                    ...input.playerView.own,
                    rig: rigAfterBreak(true),
                  },
                },
              },
              server,
              runnerRunPathCreditBudgetAfterEncounter(completePayment.budget),
              [],
              requiredHandFloor,
            );
          if (!completeFuture.blocksPump) {
            requiredBreakSubroutines = completeCurrentBreak;
            estimatedBreakCost = completeQuote!.cost;
            breakPayment = completePayment;
            creditsAfterPumpAndBreak = completePayment.budget.credits;
            futurePath = {
              ...completeFuture,
              evidence: [
                "pump_complete_current_break_preserves_cumulative_damage_budget",
                ...completeFuture.evidence,
              ],
            };
          }
        }
      }
      if (futurePath.blocksPump) {
        const mitigation = currentEncounterMitigationForAction(
          input,
          action,
          requiredHandFloor,
        );
        if (mitigation?.supportsCurrentAction) {
          return {
            canLeadToBreak: true,
            evidence: [
              "pump_current_mitigation_before_run_termination:true",
              `pump_required_count:${requiredPumps}`,
              ...encounterMitigationEvidence(mitigation, mitigation.pumpCost),
            ],
          };
        }
        return {
          canLeadToBreak: false,
          evidence: [
            ...futurePath.evidence,
            `pump_credits_after_break:${creditsAfterPumpAndBreak}`,
            `pump_required_count:${requiredPumps}`,
          ],
        };
      }
      const remotePayoff =
        dependencies.encounterRemotePayoffAfterBreakAssessment(
          input,
          server,
          currentQuote?.subroutines ?? [],
          futurePath.creditsAfterPath,
          0,
        );
      if (remotePayoff.blocksBreak)
        return {
          canLeadToBreak: false,
          evidence: [
            ...remotePayoff.evidence,
            `pump_credits_after_break:${creditsAfterPumpAndBreak}`,
            `pump_required_count:${requiredPumps}`,
          ],
          ...(remotePayoff.constraint
            ? { constraint: remotePayoff.constraint }
            : {}),
        };
    }
    const reserveTarget = dependencies.runnerCreditReserveTarget(input);
    if (
      !runEffect.mustBreak &&
      accessRedirectCount === 0 &&
      !hasImmediateThreat &&
      creditsAfterPumpAndBreak < Math.max(2, reserveTarget - 1)
    ) {
      return {
        canLeadToBreak: false,
        evidence: [
          "pump_would_destroy_access_reserve:true",
          `pump_credits_after_break:${creditsAfterPumpAndBreak}`,
          `pump_reserve_target:${reserveTarget}`,
        ],
        constraint: "turn_reserve",
      };
    }

    return {
      canLeadToBreak: true,
      evidence: [
        "pump_can_reach_useful_break:true",
        ...(consumesSource
          ? ["pump_complete_break_enters_maintenance:true"]
          : []),
        `pump_required_count:${requiredPumps}`,
        `pump_restricted_credits_spent:${pumpPayment.restrictedSpent}`,
        `break_restricted_credits_spent:${breakPayment.restrictedSpent}`,
        ...(partialMitigation
          ? encounterMitigationEvidence(
              partialMitigation,
              partialMitigation.pumpCost,
            )
          : []),
        ...runEffect.evidence,
      ],
    };
  };

  return { pumpViabilityAssessment };
}
