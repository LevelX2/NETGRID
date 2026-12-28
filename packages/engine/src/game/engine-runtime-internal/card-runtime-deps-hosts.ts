import { openPaidBreakerCountertrace } from "../run/paid-break-countertrace";
import { breakRestrictedByRunnerResources } from "../run/runner-trace-subroutine-restriction";
import {
  subroutineIsUnavailable,
  trodeSetIgnoresSubroutine,
} from "../run/trode-set";
import {
  type CardDefinition,
  type CardDefinitionId,
  type CardInstanceId,
  type GameState,
  type LegalAction,
  type ServerId,
  type Side,
} from "@netgrid/shared";
import {
  definitionFor,
  mustInstance,
  mustRun,
  mustServer,
  runnerInstalledCardIds,
} from "../state/card-server-lookup";
import { icebreakerStrengthMeetsRequirement } from "../../ability-engine/icebreaker-strength-requirement";
import { spendCredits } from "../state/economy-mutation";
import {
  assertBreakerSourceCost,
  payBreakerSourceCost,
} from "../run/breaker-source-cost";
import { resolveStealthLossPerSource } from "../run/stealth-loss-per-source";
import { publicIceRunSubroutineDerivation } from "../run/public-ice-run-derivation";
import { effectiveIceRunSubroutines } from "../run/effective-ice-run-subroutines";
import { cardCounter } from "../state/turn-flags-counters";
import { temporaryBreakerStrengthBonusUntilEndOfTurn } from "../state/temporary-breaker-strength";
import { buildLegalAction as action } from "../turn/action-builders";
import {
  availableRunnerAccessTrashCredits,
  runnerAccessTrashRecurringCreditSourceIds,
} from "../access/access-actions";
import {
  hostedPaymentCredits,
  runDurationPaymentHost,
  spendHostedPaymentCredits,
  spendRunnerRunCredits,
} from "../run/run-duration-payment";
import {
  breakAbilityMatchesIce,
  breakAbilityMatchesSubroutine,
} from "../run/encounter-actions";
import {
  applyPostBreakStealthLoss,
  shouldOpenAardvarkInterception,
  startAardvarkInterceptionChoice,
} from "../run/fort-run-side-families";
import { icebreakerStrengthModifier } from "../../ability-engine/icebreaker-strength-modifiers";
import {
  breakerStrengthAfterStrain,
  breakerStrain,
  icebreakerStrengthModifierFromDeclarativeCounters,
} from "../../ability-engine/effective-values";
import {
  icebreakerAbilityForLegalAction,
  icebreakerHasRunEndCounterAward,
  type RuntimeIcebreakerAbility,
} from "../../ability-engine/icebreaker-abilities";
import { cardImplementationForDefinitionId } from "../../card-implementations/registry";
import { pushActivatedCardImplementationActionsForTiming } from "../../ability-engine/card-implementation-runtime";
import type { ActivatedCardAbilityImplementation } from "../../ability-engine/definition-types";
import type { RuntimeDeps } from "./runtime-shared";
import {
  runStartCreditLossForServer as quoteRunStartCreditLoss,
  runStartTaxForCorpRootAssets as quoteRunStartTax,
} from "../run/run-start-cost-facts";

export function createCardRuntimeDepsHosts(
  deps: RuntimeDeps,
): Pick<
  import("./card-runtime-host-port").CardRuntimeHostPort,
  | "selectedServerIcebreakerStrengthCounterBonus"
  | "permanentIcebreakerStrengthCounterBonus"
  | "pumpAmountForLegalAction"
  | "pumpAbilityForLegalAction"
  | "breakAbilityForLegalAction"
  | "pumpDurationForLegalAction"
  | "assertCurrentSubroutineMatchesLegalAction"
  | "resolveMultiBreakSubroutinesAction"
  | "assertBreakSubroutineCostQuoteValid"
  | "subroutinesForCurrentEncounter"
  | "variableTraceSubroutineForCurrentEncounter"
  | "relativeDamageSubroutineForCurrentEncounter"
  | "relativeTraceSubroutinesForCurrentEncounter"
  | "runCardImplementationActionHost"
  | "runStartCreditLossForServer"
  | "runStartTaxForCorpRootAssets"
  | "spendRunnerAccessTrashCredits"
> {
  function selectedServerIcebreakerStrengthCounterBonus(
    state: GameState,
    breakerId: CardInstanceId,
  ): number {
    if (!icebreakerHasRunEndCounterAward(definitionFor(state, breakerId)))
      return 0;
    const selectedServerId = mustInstance(
      state.cardInstances,
      breakerId,
    ).selectedServerId;
    if (
      state.run &&
      selectedServerId &&
      selectedServerId !== state.run.attackedServerId
    )
      return 0;
    return cardCounter(state, breakerId, "power");
  }

  function currentRunIcebreakerBaseStrength(
    state: GameState,
    breakerId: CardInstanceId,
    breakerDefinition: CardDefinition,
  ): number {
    const run = state.run;
    const runStrength =
      run?.runStartRandomStrengthByBreaker?.[breakerId] ??
      (run?.runStartRandomStrengthSourceCardId === breakerId
        ? run.runStartRandomStrength
        : undefined);
    return typeof runStrength === "number"
      ? runStrength
      : (breakerDefinition.strength ?? 0);
  }

  function permanentIcebreakerStrengthCounterBonus(
    state: GameState,
    breakerId: CardInstanceId,
  ): number {
    const strength =
      cardCounter(state, breakerId, "breaker_strength_bonus") +
      cardCounter(state, breakerId, "hack");
    if (icebreakerHasRunEndCounterAward(definitionFor(state, breakerId)))
      return strength;
    return strength + cardCounter(state, breakerId, "power");
  }

  function pumpAmountForLegalAction(
    state: GameState,
    legalAction: LegalAction,
  ): number {
    const breakerId = String(
      legalAction.payload?.breakerId ?? "",
    ) as CardInstanceId;
    const definition = state.cardInstances[breakerId]
      ? definitionFor(state, breakerId)
      : undefined;
    if (!definition)
      throw new Error("Die Breaker-Definition existiert nicht mehr.");
    const ability = icebreakerAbilityForLegalAction(
      definition,
      breakerId,
      legalAction,
      "pump_strength",
    );
    const payloadAmount = Number(legalAction.payload?.pumpAmount);
    if (Number.isInteger(payloadAmount) && payloadAmount >= 0)
      return payloadAmount;
    const amount = ability?.amount ?? 1;
    return Number.isInteger(amount) ? amount : 1;
  }

  function pumpAbilityForLegalAction(
    state: GameState,
    legalAction: LegalAction,
  ): RuntimeIcebreakerAbility | undefined {
    const breakerId = String(
      legalAction.payload?.breakerId ?? "",
    ) as CardInstanceId;
    const definition = state.cardInstances[breakerId]
      ? definitionFor(state, breakerId)
      : undefined;
    if (!definition)
      throw new Error("Die Breaker-Definition existiert nicht mehr.");
    return icebreakerAbilityForLegalAction(
      definition,
      breakerId,
      legalAction,
      "pump_strength",
    );
  }

  function breakAbilityForLegalAction(
    state: GameState,
    legalAction: LegalAction,
  ): RuntimeIcebreakerAbility | undefined {
    if (legalAction.payload?.nextSentryFreeBreak === true) return undefined;
    const breakerId = String(
      legalAction.payload?.breakerId ?? "",
    ) as CardInstanceId;
    const definition = state.cardInstances[breakerId]
      ? definitionFor(state, breakerId)
      : undefined;
    if (!definition)
      throw new Error("Die Breaker-Definition existiert nicht mehr.");
    return icebreakerAbilityForLegalAction(
      definition,
      breakerId,
      legalAction,
      "break_subroutine",
    );
  }

  function pumpDurationForLegalAction(
    state: GameState,
    legalAction: LegalAction,
  ): "current_encounter" | "current_run" | "current_turn" {
    const breakerId = String(
      legalAction.payload?.breakerId ?? "",
    ) as CardInstanceId;
    const definition = state.cardInstances[breakerId]
      ? definitionFor(state, breakerId)
      : undefined;
    if (!definition)
      throw new Error("Die Breaker-Definition existiert nicht mehr.");
    const ability = icebreakerAbilityForLegalAction(
      definition,
      breakerId,
      legalAction,
      "pump_strength",
    );
    return ability?.strengthDuration ?? "current_encounter";
  }

  function assertCurrentSubroutineMatchesLegalAction(
    state: GameState,
    iceDefinition: CardDefinition,
    subroutineIndex: number,
    legalAction: LegalAction,
  ): NonNullable<CardDefinition["subroutines"]>[number] {
    const subroutine = subroutinesForCurrentEncounter(state, iceDefinition)[
      subroutineIndex
    ];
    if (!subroutine) throw new Error("Subroutine existiert nicht mehr.");
    if (breakRestrictedByRunnerResources(state, subroutine))
      throw new Error(
        "Eine Runner-Einschränkung verbietet es, diese Subroutine zu brechen.",
      );
    const expectedSubroutineId =
      typeof legalAction.payload?.subroutineId === "string"
        ? legalAction.payload.subroutineId
        : undefined;
    if (expectedSubroutineId && subroutine.id !== expectedSubroutineId)
      throw new Error("Subroutine-Ziel ist nicht mehr gueltig.");
    return subroutine;
  }

  function resolveMultiBreakSubroutinesAction(
    state: GameState,
    breakerId: CardInstanceId,
    legalAction: LegalAction,
    options: {
      costAlreadyPaid?: boolean;
      skipAardvarkInterception?: boolean;
      skipPaidBreakerCountertrace?: boolean;
      preventedSubroutineIndex?: number;
    } = {},
  ): { paid: boolean; resolved: boolean; suspended: boolean } {
    const run = mustRun(state);
    const iceId = String(legalAction.payload?.iceId ?? "");
    if (run.phase !== "encounter_ice" || !run.encounteredIceId)
      throw new Error("Multi-Break kann nur im ICE-Encounter genutzt werden.");
    if (run.encounteredIceId !== iceId)
      throw new Error("Multi-Break zielt nicht auf das encountered ICE.");
    if (run.noBreakSubroutinesActive)
      throw new Error(
        "Subroutinen koennen in diesem Encounter nicht gebrochen werden.",
      );
    if (
      !options.costAlreadyPaid &&
      !state.runner.rig.programs.includes(breakerId)
    )
      throw new Error("Der Icebreaker ist nicht installiert.");
    const breakerDefinition = definitionFor(state, breakerId);
    const iceDefinition = definitionFor(state, iceId);
    if (legalAction.payload?.targetIceDefinitionId !== iceDefinition.id)
      throw new Error("Multi-Break zielt auf die falsche ICE-Definition.");
    const ability = icebreakerAbilityForLegalAction(
      breakerDefinition,
      breakerId,
      legalAction,
      "break_subroutine",
    );
    if (
      !ability ||
      !breakAbilityMatchesIce(
        ability,
        deps.effectiveSubtypesForCard(
          state,
          iceId as CardInstanceId,
          iceDefinition,
        ),
        iceDefinition.id,
      )
    )
      throw new Error(
        "Der Icebreaker hat keine gueltige Multi-Break-Faehigkeit.",
      );
    if (
      ability.selectedIceSubtypeFromBreaker &&
      !deps
        .effectiveSubtypesForCard(state, iceId as CardInstanceId, iceDefinition)
        .includes(
          deps.normalizeSubtypeLabel(
            (options.costAlreadyPaid &&
            ability.additionalCost?.kind === "trash_source"
              ? String(legalAction.payload?.breakerPaidSelectedSubtype ?? "")
              : mustInstance(state.cardInstances, breakerId).selectedSubtype) ??
              "",
          ),
        )
    )
      throw new Error("Der gewählte Icebreaker-Typ passt nicht zum ICE.");
    const breakerStrength = breakerStrengthAfterStrain(
      currentRunIcebreakerBaseStrength(state, breakerId, breakerDefinition) +
        mustInstance(state.cardInstances, breakerId).strengthModifier +
        deps.hostedProgramStrengthModifier(state, breakerId) +
        deps.icebreakerEncounterStrengthBonus(state, breakerId, iceId) +
        icebreakerStrengthModifier(state, breakerId) +
        icebreakerStrengthModifierFromDeclarativeCounters(state, breakerId) +
        permanentIcebreakerStrengthCounterBonus(state, breakerId) +
        cardCounter(state, breakerId, "breaker_strength_penalty") * -1 +
        selectedServerIcebreakerStrengthCounterBonus(state, breakerId) +
        temporaryBreakerStrengthBonusUntilEndOfTurn(state, breakerId) +
        deps.runRemainderStrengthBonusForBreaker(run, breakerId),
      breakerStrain(mustInstance(state.cardInstances, breakerId)),
    );
    if (
      !options.costAlreadyPaid &&
      !icebreakerStrengthMeetsRequirement(
        breakerStrength,
        deps.iceStrengthFor(state, iceId),
        ability.strengthRequirement,
      )
    )
      throw new Error("Der Icebreaker ist nicht stark genug fuer dieses ICE.");
    const subroutineIndexes = legalAction.subroutineIndexes;
    if (!Array.isArray(subroutineIndexes))
      throw new Error("Multi-Break braucht Subroutine-Ziele.");
    const subroutines = subroutinesForCurrentEncounter(state, iceDefinition);
    const eligibleIndexes = subroutines
      .map((subroutine, index) => ({ subroutine, index }))
      .filter(
        ({ subroutine, index }) =>
          breakAbilityMatchesSubroutine(
            ability,
            subroutine,
            deps.effectiveSubtypesForCard(
              state,
              iceId as CardInstanceId,
              iceDefinition,
            ),
          ) &&
          !subroutineIsUnavailable(run, index) &&
          !trodeSetIgnoresSubroutine(state, iceDefinition, subroutine) &&
          !breakRestrictedByRunnerResources(state, subroutine),
      )
      .map(({ index }) => index);
    const maxSelectableCount = ability.breakAllMatchingSubroutines
      ? eligibleIndexes.length
      : Math.min(ability.count ?? 4, subroutines.length);
    if (
      subroutineIndexes.length < 1 ||
      subroutineIndexes.length > maxSelectableCount ||
      new Set(subroutineIndexes).size !== subroutineIndexes.length ||
      subroutineIndexes.some((index) => !Number.isInteger(index) || index < 0)
    ) {
      throw new Error("Multi-Break hat ungueltige Subroutine-Ziele.");
    }
    if (
      ability.breakAllMatchingSubroutines &&
      (subroutineIndexes.length !== eligibleIndexes.length ||
        eligibleIndexes.some((index) => !subroutineIndexes.includes(index)))
    ) {
      throw new Error("Dieser Break muss alle passenden Subroutinen brechen.");
    }
    for (const subroutineIndex of subroutineIndexes) {
      const subroutine = subroutines[subroutineIndex];
      if (!subroutine)
        throw new Error("Multi-Break zielt auf eine fehlende Subroutine.");
      if (
        !breakAbilityMatchesSubroutine(
          ability,
          subroutine,
          deps.effectiveSubtypesForCard(
            state,
            iceId as CardInstanceId,
            iceDefinition,
          ),
        )
      )
        throw new Error("Multi-Break kann diese Subroutine nicht brechen.");
      if (
        subroutineIsUnavailable(run, subroutineIndex) ||
        trodeSetIgnoresSubroutine(state, iceDefinition, subroutine) ||
        breakRestrictedByRunnerResources(state, subroutine)
      ) {
        throw new Error(
          "Multi-Break zielt auf eine bereits erledigte Subroutine.",
        );
      }
    }
    const costBreakdown = options.costAlreadyPaid
      ? undefined
      : deps.breakSubroutineCostBreakdown(
          state,
          ability.cost.credits,
          subroutineIndexes.length,
          breakerId,
          subroutineIndexes.map((index) => subroutines[index]!.type),
          subroutineIndexes,
        );
    const expectedCost =
      costBreakdown?.totalCost ?? legalAction.costs[0]!.credits!;
    if (
      !options.costAlreadyPaid &&
      (legalAction.costs[0]?.credits ?? 0) !== expectedCost
    )
      throw new Error("Multi-Break-Kosten sind nicht mehr gueltig.");
    assertBreakerSourceCost(
      state,
      breakerId,
      ability.additionalCost,
      legalAction,
      options.costAlreadyPaid,
    );
    if (!options.costAlreadyPaid) {
      const payment = spendRunnerRunCredits(
        runDurationPaymentHost(state),
        expectedCost,
        breakerId,
        legalAction,
      );
      if (payment.handled && payment.paid === false)
        return { paid: false, resolved: false, suspended: false };
      if (payment.paid && costBreakdown?.breakCostReceipt)
        legalAction.breakCostReceipt = costBreakdown.breakCostReceipt;
      payBreakerSourceCost(
        state,
        breakerId,
        ability.additionalCost,
        legalAction,
        (source, action) =>
          deps.trashRunnerInstalledCardToHeap(state, source, action),
      );
      if (ability.drainAllStealthOnUse) {
        const amount = resolveStealthLossPerSource(
          state,
          breakerId,
          breakerDefinition,
          "all",
          legalAction,
        );
        (legalAction.resolvedEffects ??= []).push({
          effectId: `breaker_stealth_drain:${breakerId}:${state.stateVersion + 1}`,
          kind: "runner_breaker_stealth_drain",
          visibility: "public",
          side: "runner",
          sourceCardInstanceId: breakerId,
          sourceDefinitionId: breakerDefinition.id,
          cardDefinitionId: iceDefinition.id,
          targetCardInstanceId: iceId,
          amount,
        });
      }
    }
    if (
      !options.skipAardvarkInterception &&
      shouldOpenAardvarkInterception(
        deps.fortRunSideFamiliesHostForState(state),
        breakerId,
      )
    ) {
      startAardvarkInterceptionChoice(
        deps.fortRunSideFamiliesHostForState(state),
        breakerId,
        "break_subroutine",
        legalAction,
      );
      return { paid: true, resolved: false, suspended: true };
    }
    if (
      !options.skipPaidBreakerCountertrace &&
      openPaidBreakerCountertrace(state, legalAction, subroutineIndexes)
    )
      return { paid: true, resolved: false, suspended: true };
    const completedIndexes = subroutineIndexes.filter(
      (index) => index !== options.preventedSubroutineIndex,
    );
    deps.executeEffectCommands(
      state,
      completedIndexes.map((subroutineIndex) => ({
        type: "break_subroutine",
        subroutineIndex,
      })),
    );
    legalAction.payload = {
      ...(legalAction.payload ?? {}),
      breakSubroutineCount: completedIndexes.length,
      breakSubroutineTotalCost: expectedCost,
      multiBreakSubroutines: true,
      ...(ability.breakAllMatchingSubroutines
        ? { breakAllMatchingSubroutines: true }
        : {}),
      ...(ability.onUseEndRun ? { breakerEndsRunAfterBreak: true } : {}),
      sourceDefinitionId: breakerDefinition.id,
    };
    if (completedIndexes.length)
      applyPostBreakStealthLoss(
        deps.fortRunSideFamiliesHostForState(state),
        breakerId,
        legalAction,
      );
    return { paid: true, resolved: true, suspended: false };
  }

  function assertBreakSubroutineCostQuoteValid(
    state: GameState,
    breakerId: CardInstanceId | undefined,
    legalAction: LegalAction,
    subroutine: NonNullable<CardDefinition["subroutines"]>[number],
  ): import("@netgrid/shared").PublicBreakCostReceipt | undefined {
    if (!breakerId) throw new Error("Break-Subroutine-Quelle fehlt.");
    const run = mustRun(state);
    if (run.phase !== "encounter_ice" || !run.encounteredIceId)
      throw new Error("Subroutine kann nur im ICE-Encounter gebrochen werden.");
    if (!state.runner.rig.programs.includes(breakerId))
      throw new Error("Breaker ist nicht installiert.");
    const breakerDefinition = definitionFor(state, breakerId);
    const iceDefinition = definitionFor(state, run.encounteredIceId);
    const ability = icebreakerAbilityForLegalAction(
      breakerDefinition,
      breakerId,
      legalAction,
      "break_subroutine",
    );
    if (
      !ability ||
      !breakAbilityMatchesIce(
        ability,
        deps.effectiveSubtypesForCard(
          state,
          run.encounteredIceId,
          iceDefinition,
        ),
        iceDefinition.id,
      )
    )
      throw new Error("Breaker hat keine gueltige Break-Faehigkeit.");
    if (
      ability.selectedIceSubtypeFromBreaker &&
      !deps
        .effectiveSubtypesForCard(state, run.encounteredIceId, iceDefinition)
        .includes(
          deps.normalizeSubtypeLabel(
            mustInstance(state.cardInstances, breakerId).selectedSubtype ?? "",
          ),
        )
    )
      throw new Error("Der gewählte Icebreaker-Typ passt nicht zum ICE.");
    if (
      !breakAbilityMatchesSubroutine(
        ability,
        subroutine,
        deps.effectiveSubtypesForCard(
          state,
          run.encounteredIceId,
          iceDefinition,
        ),
      )
    )
      throw new Error("Breaker kann diese Subroutine nicht brechen.");
    if (ability.breakAllMatchingSubroutines)
      throw new Error(
        "Diese Break-Faehigkeit muss als Multi-Break genutzt werden.",
      );
    const breakerStrength = breakerStrengthAfterStrain(
      currentRunIcebreakerBaseStrength(state, breakerId, breakerDefinition) +
        mustInstance(state.cardInstances, breakerId).strengthModifier +
        deps.hostedProgramStrengthModifier(state, breakerId) +
        deps.icebreakerEncounterStrengthBonus(
          state,
          breakerId,
          run.encounteredIceId,
        ) +
        icebreakerStrengthModifier(state, breakerId) +
        icebreakerStrengthModifierFromDeclarativeCounters(state, breakerId) +
        permanentIcebreakerStrengthCounterBonus(state, breakerId) +
        cardCounter(state, breakerId, "breaker_strength_penalty") * -1 +
        selectedServerIcebreakerStrengthCounterBonus(state, breakerId) +
        temporaryBreakerStrengthBonusUntilEndOfTurn(state, breakerId) +
        deps.runRemainderStrengthBonusForBreaker(run, breakerId),
      breakerStrain(mustInstance(state.cardInstances, breakerId)),
    );
    if (
      !icebreakerStrengthMeetsRequirement(
        breakerStrength,
        deps.iceStrengthFor(state, run.encounteredIceId),
        ability.strengthRequirement,
      )
    )
      throw new Error("Der Icebreaker ist nicht stark genug fuer dieses ICE.");
    const costBreakdown = deps.breakSubroutineCostBreakdown(
      state,
      ability.cost.credits,
      1,
      breakerId,
      [subroutine.type],
      [Number(legalAction.payload?.subroutineIndex)],
    );
    if ((legalAction.costs[0]?.credits ?? 0) !== costBreakdown.totalCost)
      throw new Error("Break-Subroutine-Kosten sind nicht mehr gueltig.");
    return costBreakdown.breakCostReceipt;
  }

  function subroutinesForCurrentEncounter(
    state: GameState,
    iceDefinition: CardDefinition,
  ): NonNullable<CardDefinition["subroutines"]> {
    const run = state.run;
    return run?.encounteredIceId
      ? effectiveIceRunSubroutines(state, run.encounteredIceId, iceDefinition)
      : [];
  }

  function variableTraceSubroutineForCurrentEncounter(
    state: GameState,
    iceId: CardInstanceId | undefined,
    subroutine: NonNullable<CardDefinition["subroutines"]>[number],
  ): NonNullable<CardDefinition["subroutines"]>[number] {
    if (!iceId || subroutine.type !== "initiate_trace") return subroutine;
    return publicIceRunSubroutineDerivation(state, iceId, [subroutine])
      .printedSubroutines[0] as NonNullable<
      CardDefinition["subroutines"]
    >[number];
  }

  function relativeDamageSubroutineForCurrentEncounter(
    state: GameState,
    iceId: CardInstanceId | undefined,
    subroutine: NonNullable<CardDefinition["subroutines"]>[number],
  ): NonNullable<CardDefinition["subroutines"]>[number] {
    if (!iceId || subroutine.type !== "do_damage") return subroutine;
    return publicIceRunSubroutineDerivation(state, iceId, [subroutine])
      .printedSubroutines[0] as NonNullable<
      CardDefinition["subroutines"]
    >[number];
  }

  function relativeTraceSubroutinesForCurrentEncounter(
    state: GameState,
    iceId: CardInstanceId,
  ): NonNullable<CardDefinition["subroutines"]> {
    return publicIceRunSubroutineDerivation(
      state,
      iceId,
      [],
    ).appendedSubroutines.filter(
      (subroutine) => subroutine.type === "initiate_trace",
    ) as NonNullable<CardDefinition["subroutines"]>;
  }

  function runCardImplementationActionHost(state: GameState) {
    return {
      state,
      cards: {
        cardInstanceFor: (cardId: CardInstanceId) =>
          state.cardInstances[cardId],
        definitionFor: (cardId: CardInstanceId) => definitionFor(state, cardId),
        runnerInstalledCardIds: () => runnerInstalledCardIds(state),
        cardImplementationForDefinitionId: (definitionId: number) =>
          cardImplementationForDefinitionId(definitionId as CardDefinitionId),
      },
      actions: {
        buildLegalAction: (
          type: LegalAction["type"],
          label: string,
          source: LegalAction["source"],
          costs?: LegalAction["costs"],
          payload?: LegalAction["payload"],
        ) => action(state, "runner", type, label, source, costs, payload),
      },
      runtime: {
        pushActivatedActionsForTiming: (
          actions: LegalAction[],
          side: Side,
          sourceCardId: CardInstanceId,
          definition: CardDefinition,
          timing:
            | ActivatedCardAbilityImplementation["timing"]
            | readonly ActivatedCardAbilityImplementation["timing"][],
        ) =>
          pushActivatedCardImplementationActionsForTiming(
            deps.cardImplementationRuntimeDeps,
            state,
            actions,
            side,
            sourceCardId,
            definition,
            timing,
          ),
      },
    };
  }

  function runStartCreditLossForServer(
    state: GameState,
    serverId: Exclude<ServerId, "new_remote">,
  ): {
    amount: number;
    sourceDefinitionIds: CardDefinitionId[];
  } {
    return quoteRunStartCreditLoss(state, serverId);
  }

  function runStartTaxForCorpRootAssets(state: GameState): {
    amount: number;
    sourceDefinitionIds: CardDefinitionId[];
  } {
    return quoteRunStartTax(state);
  }

  function spendRunnerAccessTrashCredits(
    state: GameState,
    amount: number,
    accessedCardId: CardInstanceId,
  ): { recurringSpent: number; runnerCreditsSpent: number } {
    if (amount <= 0) return { recurringSpent: 0, runnerCreditsSpent: 0 };
    const host = deps.runnerAccessActionHost(state);
    if (availableRunnerAccessTrashCredits(host, accessedCardId) < amount)
      throw new Error("Der Runner kann die Trashkosten nicht bezahlen.");
    let remaining = amount;
    let recurringSpent = 0;
    for (const cardId of runnerAccessTrashRecurringCreditSourceIds(
      host,
      accessedCardId,
    )) {
      if (remaining <= 0) break;
      const available = hostedPaymentCredits(state, cardId);
      const spent = Math.min(available, remaining);
      if (spent > 0) {
        spendHostedPaymentCredits(state, cardId, spent);
        recurringSpent += spent;
        remaining -= spent;
      }
    }
    spendCredits(state, "runner", remaining);
    return { recurringSpent, runnerCreditsSpent: remaining };
  }

  return {
    selectedServerIcebreakerStrengthCounterBonus,
    permanentIcebreakerStrengthCounterBonus,
    pumpAmountForLegalAction,
    pumpAbilityForLegalAction,
    breakAbilityForLegalAction,
    pumpDurationForLegalAction,
    assertCurrentSubroutineMatchesLegalAction,
    resolveMultiBreakSubroutinesAction,
    assertBreakSubroutineCostQuoteValid,
    subroutinesForCurrentEncounter,
    variableTraceSubroutineForCurrentEncounter,
    relativeDamageSubroutineForCurrentEncounter,
    relativeTraceSubroutinesForCurrentEncounter,
    runCardImplementationActionHost,
    runStartCreditLossForServer,
    runStartTaxForCorpRootAssets,
    spendRunnerAccessTrashCredits,
  };
}
