import { quotePreventedPaidBreakRetry } from "../../ability-engine/break-subroutine-cost-modifiers";
import { breakRestrictedByRunnerResources } from "./runner-trace-subroutine-restriction";
import { hiddenSubroutinePreventionActions } from "./hidden-subroutine-prevention";
import { visibleRezzedIceKeywordChoices } from "./visible-rezzed-ice-keyword-choice";
import { passedIceSubtypeConversionActions } from "./passed-ice-subtype-conversion";
import { licenseEncounterBreakFacts } from "./runner-license-encounter-break";
import { strengthBoundStealthTrashActions } from "./strength-bound-stealth-trash";
import { strengthBoundBypassActions } from "./strength-bound-bypass";
import { dieEndRunSuccessCount } from "./public-ice-run-derivation";
import { runnerIcebreakerCounterConditionMet } from "../../mechanics/encounter-icebreaker-counter";
import type {
  EncounterActionTargets,
  CardDefinition,
  CardInstance,
  CardInstanceId,
  GameState,
  LegalAction,
  RunState,
} from "@netgrid/shared";
import { icebreakerStrengthMeetsRequirement } from "../../ability-engine/icebreaker-strength-requirement";
import { dynamicSubroutineAttributionFor } from "../../ability-engine/additional-subroutine-modifiers";
import { normalizeSubtypeLabel } from "../../ability-engine/card-implementation-modifiers";
import {
  icebreakerAbilityBindingPayload,
  icebreakerAbilityHasSpecialEffect,
  icebreakerAbilitiesForDefinition,
  type RuntimeIcebreakerAbility,
} from "../../ability-engine/icebreaker-abilities";
import { cardImplementationForDefinitionId } from "../../card-implementations/registry";
import { icebreakerStrengthModifier } from "../../ability-engine/icebreaker-strength-modifiers";
import {
  breakerStrengthAfterStrain,
  breakerStrain,
  icebreakerStrengthModifierFromDeclarativeCounters,
} from "../../ability-engine/effective-values";
import { temporaryBreakerStrengthBonusUntilEndOfTurn } from "../state/temporary-breaker-strength";
import {
  encounterWasFullyBrokenByRunner,
  encounterSubroutinesForNextContinue,
  encounterSubroutineIndexesForNextContinue,
  resolvedEndingDamageSubroutineIndex,
} from "./encounter-resolution";
import { lastIcePassageResolved } from "./ice-passage-history";
import {
  breakerSourceCosts,
  canPayBreakerSourceCost,
} from "./breaker-source-cost";
import {
  subroutineIsUnavailable,
  trodeSetIgnoresSubroutine,
} from "./trode-set";

type ActiveRun = NonNullable<GameState["run"]>;
type Subroutine = NonNullable<CardDefinition["subroutines"]>[number];
type BreakSubroutineCostBreakdown = {
  baseCost: number;
  legacyRunAdditionalCost: number;
  runnerHardwareAdditionalCost: number;
  cardImplementationAdditionalCost: number;
  additionalCost: number;
  totalCost: number;
  publicPayload: NonNullable<LegalAction["payload"]>;
};

export type RunnerEncounterActionHost = {
  state: GameState;
  cards: {
    definitionFor: (cardId: CardInstanceId) => CardDefinition;
    cardInstanceFor: (cardId: CardInstanceId) => CardInstance;
    cardCounter: (cardId: CardInstanceId, counterType: string) => number;
    effectiveSubtypesForCard: (
      cardId: CardInstanceId,
      definition?: CardDefinition,
    ) => string[];
    hostedProgramStrengthModifier: (cardId: CardInstanceId) => number;
    publicServerLabel: (
      serverId: ActiveRun["attackedServerId"],
    ) => string | undefined;
    icebreakerEncounterStrengthBonus?: (
      breakerId: CardInstanceId,
      encounteredIceId: CardInstanceId,
    ) => number;
    permanentIcebreakerStrengthCounterBonus?: (
      breakerId: CardInstanceId,
    ) => number;
  };
  run: {
    currentRun: () => ActiveRun;
    currentEncounterSubroutines: (
      iceDefinition: CardDefinition,
    ) => NonNullable<CardDefinition["subroutines"]>;
    runnerDuringRunCardImplementationLegalActions: () => LegalAction[];
    runRemainderStrengthBonusForBreaker: (breakerId: CardInstanceId) => number;
    canUseBreakerOnCurrentFort: (breakerId: CardInstanceId) => boolean;
  };
  ice: {
    strengthForIce: (iceId: CardInstanceId) => number;
  };
  breaker: {
    selectedServerIcebreakerStrengthCounterBonus: (
      breakerId: CardInstanceId,
    ) => number;
  };
  payment: {
    availableRunnerRunCredits: (breakerId?: CardInstanceId) => number;
    runJackOutAdditionalCost: (run: ActiveRun) => number;
  };
  actions: {
    buildLegalAction: (
      type: LegalAction["type"],
      label: string,
      source: LegalAction["source"],
      costs?: LegalAction["costs"],
      payload?: LegalAction["payload"],
      metadata?: EncounterActionTargets &
        Partial<
          Pick<LegalAction, "abilityRef" | "effectRef" | "targetRequirements">
        >,
    ) => LegalAction;
    abilityMetadata: (
      sourceCardInstanceId: CardInstanceId,
      abilityId: number,
      encounteredIceId?: CardInstanceId,
    ) => Pick<LegalAction, "abilityRef" | "effectRef" | "targetRequirements">;
  };
  costs: {
    breakSubroutineCostBreakdown: (
      baseCost: number,
      subroutineCount?: number,
      breakerId?: CardInstanceId,
      subroutineTypes?: readonly import("@netgrid/shared").SubroutineType[],
      subroutineIndexes?: readonly number[],
    ) => BreakSubroutineCostBreakdown;
  };
  callbacks: {
    postPassSpecialWindowActions: () => LegalAction[];
  };
};

export function runnerCurrentEncounterBreakerStrength(
  host: RunnerEncounterActionHost,
  breakerId: CardInstanceId,
  encounteredIceId: CardInstanceId,
): number {
  const run = host.run.currentRun();
  const breaker = host.cards.definitionFor(breakerId);
  const storedRunStartStrength =
    run.runStartRandomStrengthByBreaker?.[breakerId] ??
    (run.runStartRandomStrengthSourceCardId === breakerId
      ? run.runStartRandomStrength
      : undefined);
  const breakerBaseStrength =
    typeof storedRunStartStrength === "number"
      ? storedRunStartStrength
      : (breaker.strength ?? 0);
  return breakerStrengthAfterStrain(
    breakerBaseStrength +
      host.cards.cardInstanceFor(breakerId).strengthModifier +
      host.cards.hostedProgramStrengthModifier(breakerId) +
      (host.cards.icebreakerEncounterStrengthBonus?.(
        breakerId,
        encounteredIceId,
      ) ?? 0) +
      icebreakerStrengthModifier(host.state, breakerId) +
      icebreakerStrengthModifierFromDeclarativeCounters(host.state, breakerId) +
      (host.cards.permanentIcebreakerStrengthCounterBonus?.(breakerId) ?? 0) +
      host.cards.cardCounter(breakerId, "breaker_strength_penalty") * -1 +
      host.breaker.selectedServerIcebreakerStrengthCounterBonus(breakerId) +
      temporaryBreakerStrengthBonusUntilEndOfTurn(host.state, breakerId) +
      host.run.runRemainderStrengthBonusForBreaker(breakerId),
    breakerStrain(host.cards.cardInstanceFor(breakerId)),
  );
}

export type RunnerEncounterActionBuildResult = {
  legalActions: LegalAction[];
  handled: boolean;
  encounterId?: string;
  iceId?: CardInstanceId;
};

export type RunnerMovementActionBuildResult = {
  legalActions: LegalAction[];
  handled: boolean;
};

export function buildRunnerEncounterActions(
  host: RunnerEncounterActionHost,
): RunnerEncounterActionBuildResult {
  const run = host.run.currentRun();
  if (!run.encounteredIceId) return { handled: true, legalActions: [] };
  const encounteredIceId = run.encounteredIceId;
  const iceDefinition = host.cards.definitionFor(run.encounteredIceId);
  const encounterSubroutines =
    host.run.currentEncounterSubroutines(iceDefinition);
  const encounteredIceSubtypes = host.cards.effectiveSubtypesForCard(
    encounteredIceId,
    iceDefinition,
  );
  const encounteredIceStrength = host.ice.strengthForIce(encounteredIceId);
  const actions: LegalAction[] = [];
  actions.push(...host.run.runnerDuringRunCardImplementationLegalActions());
  actions.push(...strengthBoundBypassActions(host.state));
  actions.push(...hiddenSubroutinePreventionActions(host.state));
  for (const id of host.state.runner.rig.resources) {
    const license = licenseEncounterBreakFacts(host.state, id);
    if (
      !license ||
      host.payment.availableRunnerRunCredits() < license.retryCredits
    )
      continue;
    actions.push(
      host.actions.buildLegalAction(
        "trigger_ability",
        license.retryCredits > 0
          ? `Alle Subroutinen brechen, ${license.retryCredits} Credits zahlen, auf die nächste Aktion verzichten`
          : "Alle Subroutinen brechen, auf die nächste Aktion verzichten",
        id,
        license.retryCredits > 0 ? [{ credits: license.retryCredits }] : [],
        {
          cardId: id,
          runnerAbility: "license_break_encounter",
          targetIceId: license.targetIceId,
          licenseBreakIndexes: license.indexes.join(","),
          licenseActionDebtCost: license.debt,
          ...(license.retryCredits
            ? { paidBreakRetryCredits: license.retryCredits }
            : {}),
        },
      ),
    );
  }
  for (const breakerId of host.state.runner.rig.programs) {
    const breaker = host.cards.definitionFor(breakerId);
    if (host.cards.cardInstanceFor(breakerId).maintenance === true) continue;
    if (run.prohibitNoisyIcebreakers && breaker.subtypes.includes("noisy"))
      continue;
    if (!host.run.canUseBreakerOnCurrentFort(breakerId)) continue;
    const subtypeChange = cardImplementationForDefinitionId(
      breaker.id,
    )?.icebreakerSubtypeChange;
    if (
      subtypeChange?.timing === "during_run" &&
      !(
        subtypeChange.limit === "once_until_selected" &&
        host.cards.cardInstanceFor(breakerId).selectedSubtype
      )
    ) {
      for (const subtype of subtypeChange.choices) {
        if (
          host.payment.availableRunnerRunCredits(breakerId) <
          subtypeChange.cost.credits
        )
          continue;
        actions.push(
          host.actions.buildLegalAction(
            "trigger_ability",
            `${breaker.title}: ${icebreakerSubtypeLabel(subtype)} wählen`,
            breakerId,
            subtypeChange.cost.credits > 0
              ? [{ credits: subtypeChange.cost.credits }]
              : [],
            {
              cardId: breakerId,
              runnerAbility: "change_icebreaker_subtype",
              selectedSubtype: subtype,
            },
          ),
        );
      }
    }
    if (subtypeChange?.timing === "runner_main_or_encounter")
      actions.push(...visibleRezzedIceKeywordChoices(host.state, breakerId));
    const breakerStrength = runnerCurrentEncounterBreakerStrength(
      host,
      breakerId,
      encounteredIceId,
    );
    actions.push(
      ...strengthBoundStealthTrashActions(
        host.state,
        breakerId,
        breakerStrength,
        encounteredIceStrength,
      ),
    );
    const breakerAbilities = icebreakerAbilitiesForDefinition(breaker);
    const breakAbilities = breakerAbilities.filter(
      (ability) =>
        ability.type === "break_subroutine" &&
        breakAbilityMatchesIce(
          ability,
          encounteredIceSubtypes,
          iceDefinition.id,
        ) &&
        selectedSubtypeAbilityMatchesBreaker(
          host.cards.cardInstanceFor(breakerId),
          ability,
          encounteredIceSubtypes,
        ),
    );
    const pumps = breakerAbilities.filter(
      (ability) => ability.type === "pump_strength",
    );
    actions.push(
      ...nextSentryFreeBreakActions(
        host,
        breakerId,
        breaker.title,
        encounteredIceId,
        iceDefinition,
        encounterSubroutines,
        encounteredIceSubtypes,
        breakerAbilities,
      ),
    );
    for (const pump of pumps) {
      if (host.payment.availableRunnerRunCredits(breakerId) < pump.cost.credits)
        continue;
      const variableStrength = pump.variableStrength;
      if (variableStrength) {
        const maxAmount = Math.max(
          0,
          Math.floor(host.payment.availableRunnerRunCredits(breakerId)),
        );
        for (
          let amount = Math.max(1, Math.floor(variableStrength.min));
          amount <= maxAmount;
          amount += 1
        ) {
          actions.push(
            host.actions.buildLegalAction(
              "pump_breaker",
              `${breaker.title}: Stärke +${amount}`,
              breakerId,
              [{ credits: amount }],
              {
                breakerId,
                iceId: encounteredIceId,
                pumpAmount: amount,
                futureActionDebtAdded: amount,
                ...icebreakerAbilityBindingPayload(pump, breakerId),
              },
              host.actions.abilityMetadata(
                breakerId,
                pump.id,
                encounteredIceId,
              ),
            ),
          );
        }
      } else {
        actions.push(
          host.actions.buildLegalAction(
            "pump_breaker",
            `${breaker.title}: Stärke ${pump.amount! > 0 ? "+" : ""}${pump.amount}`,
            breakerId,
            [{ credits: pump.cost.credits }],
            {
              breakerId,
              iceId: encounteredIceId,
              ...icebreakerAbilityBindingPayload(pump, breakerId),
            },
            host.actions.abilityMetadata(breakerId, pump.id, encounteredIceId),
          ),
        );
      }
    }
    const usableBreakAbilities = breakAbilities.filter((ability) => {
      if (
        !icebreakerStrengthMeetsRequirement(
          breakerStrength,
          encounteredIceStrength,
          ability.strengthRequirement,
        )
      )
        return false;
      if (
        !canPayBreakerSourceCost(host.state, breakerId, ability.additionalCost)
      )
        return false;
      const cost = host.costs.breakSubroutineCostBreakdown(
        ability.cost.credits,
        1,
        breakerId,
      );
      return (
        host.payment.availableRunnerRunCredits(breakerId) >= cost.totalCost
      );
    });
    if (!run.noBreakSubroutinesActive && usableBreakAbilities.length > 0) {
      const blinkUsedSubroutines =
        run.blinkUsedSubroutinesByBreakerThisEncounter?.[breakerId] ?? [];
      const subroutines = encounterSubroutines;
      for (const breakAbility of usableBreakAbilities) {
        if (
          breakAbility.breakAllMatchingSubroutines ||
          (breakAbility.count ?? 1) > 1
        ) {
          actions.push(
            ...multiBreakSubroutineActions(
              host,
              breakerId,
              breaker.title,
              encounteredIceId,
              iceDefinition,
              subroutines,
              breakAbility,
            ),
          );
          continue;
        }
        subroutines.forEach((subroutine, index) => {
          if (
            !breakAbilityMatchesSubroutine(
              breakAbility,
              subroutine,
              encounteredIceSubtypes,
            )
          )
            return;
          if (
            icebreakerAbilityHasSpecialEffect(
              breakAbility,
              "random_break_or_damage",
            ) &&
            blinkUsedSubroutines.includes(index)
          )
            return;
          const singleBreakCost = host.costs.breakSubroutineCostBreakdown(
            breakAbility.cost.credits,
            1,
            breakerId,
            [subroutine.type],
            [index],
          );
          if (
            host.payment.availableRunnerRunCredits(breakerId) <
            singleBreakCost.totalCost
          )
            return;
          if (
            !subroutineIsUnavailable(run, index) &&
            !breakRestrictedByRunnerResources(host.state, subroutine) &&
            !trodeSetIgnoresSubroutine(host.state, iceDefinition, subroutine)
          ) {
            const subroutineLabel =
              subroutines.length > 1
                ? `Subroutine ${index + 1} brechen`
                : "Subroutine brechen";
            actions.push(
              host.actions.buildLegalAction(
                "break_subroutine",
                `${breaker.title}: ${subroutineLabel}${breakAbility.additionalCost?.kind === "enter_maintenance" ? " (Wartung)" : breakAbility.additionalCost?.kind === "trash_source" ? " (Selbsttrash)" : ""}`,
                breakerId,
                [
                  { credits: singleBreakCost.totalCost },
                  ...breakerSourceCosts(breakAbility.additionalCost, breakerId),
                ],
                {
                  breakerId,
                  iceId: encounteredIceId,
                  subroutineIndex: index,
                  subroutineId: subroutine.id,
                  ...encounterBreakPurposePayload(
                    host,
                    subroutines,
                    [index],
                    breakAbility,
                  ),
                  targetIceDefinitionId: iceDefinition.id,
                  targetIceTitle: iceDefinition.title,
                  ...dynamicSubroutinePayload(subroutine),
                  ...(singleBreakCost?.publicPayload ?? {
                    breakSubroutineBaseCost: breakAbility.cost.credits,
                  }),
                  ...(breakAbility.returnsSourceToGripOnBreak
                    ? { breakerReturnsToGripOnBreak: true }
                    : {}),
                  ...icebreakerAbilityBindingPayload(breakAbility, breakerId),
                },
                host.actions.abilityMetadata(
                  breakerId,
                  breakAbility.id,
                  encounteredIceId,
                ),
              ),
            );
          }
        });
      }
    }
  }
  const nextSubroutines = encounterSubroutinesForNextContinue(
    host.state,
    iceDefinition,
    run,
    encounterSubroutines,
  );
  const nextSubroutineIndexes = encounterSubroutineIndexesForNextContinue(
    host.state,
    iceDefinition,
    run,
    encounterSubroutines,
  );
  const encounterSourceWillTrashAtEndOfTurn = nextSubroutines.some(
    (subroutine) =>
      subroutine.type === "end_the_run_and_trash_source_at_end_of_turn",
  );
  const conditionalEndRun = nextSubroutines.some(
    (subroutine) =>
      (subroutine.type === "end_the_run_if_last_passage_resolved" &&
        lastIcePassageResolved(host.state)) ||
      (subroutine.type === "end_the_run_if_runner_icebreaker_counter" &&
        runnerIcebreakerCounterConditionMet(host.state, subroutine)) ||
      (subroutine.type === "roll_below_runner_icebreaker_counter_to_end_run" &&
        dieEndRunSuccessCount(subroutine) === 6),
  );
  const endingDamageAlreadyStarted =
    resolvedEndingDamageSubroutineIndex(run, encounterSubroutines) !==
    undefined;
  const willEndRun =
    endingDamageAlreadyStarted ||
    conditionalEndRun ||
    nextSubroutines.some(
      (subroutine) =>
        subroutine.endRunAfterDamage === true ||
        subroutine.type === "end_the_run" ||
        subroutine.type === "end_the_run_unless_runner_pays" ||
        subroutine.type === "end_the_run_and_trash_source_at_end_of_turn" ||
        subroutine.type === "end_the_run_and_runner_forgoes_next_action",
    );
  const hardEndRun =
    endingDamageAlreadyStarted ||
    conditionalEndRun ||
    nextSubroutines.some(
      (subroutine) =>
        subroutine.endRunAfterDamage === true ||
        subroutine.type === "end_the_run" ||
        subroutine.type === "end_the_run_and_trash_source_at_end_of_turn" ||
        subroutine.type === "end_the_run_and_runner_forgoes_next_action",
    );
  const payOrEndRunEntries = nextSubroutineIndexes
    .map((index) => ({ index, subroutine: encounterSubroutines[index] }))
    .filter(
      (
        entry,
      ): entry is {
        index: number;
        subroutine: NonNullable<CardDefinition["subroutines"]>[number];
      } => entry.subroutine?.type === "end_the_run_unless_runner_pays",
    );
  const payOrEndRunAmount = payOrEndRunEntries.reduce(
    (sum, entry) => sum + Math.max(0, Math.floor(entry.subroutine.amount ?? 0)),
    0,
  );
  const payOrTrashProgramEntries = nextSubroutineIndexes
    .map((index) => ({ index, subroutine: encounterSubroutines[index] }))
    .filter(
      (
        entry,
      ): entry is {
        index: number;
        subroutine: NonNullable<CardDefinition["subroutines"]>[number];
      } =>
        entry.subroutine?.type === "trash_installed_program_unless_runner_pays",
    );
  const payOrTrashProgramAmount = payOrTrashProgramEntries.reduce(
    (sum, entry) => sum + Math.max(0, Math.floor(entry.subroutine.amount ?? 0)),
    0,
  );
  const encounterSubroutineIds = nextSubroutines.map(
    (subroutine) => subroutine.id,
  );
  const remainingSubroutines = encounterSubroutines.filter(
    (subroutine, index) =>
      !subroutineIsUnavailable(run, index) &&
      !trodeSetIgnoresSubroutine(host.state, iceDefinition, subroutine),
  );
  const encounterTargets = {
    encounterSubroutineIds,
    encounterRemainingSubroutineIds: remainingSubroutines.map(
      (subroutine) => subroutine.id,
    ),
  };
  const fatalEncounterDamage =
    run.fatalDamageActiveForEncounter &&
    !encounterWasFullyBrokenByRunner(run, encounterSubroutines)
      ? Math.max(0, Math.floor(run.fatalDamageAmountForEncounter ?? 0))
      : 0;
  const bonusSources = run.runUnbrokenSubroutineDamageSources ?? [];
  const bonusProgress = run.encounterUnbrokenSubroutineDamageProgress ?? {};
  let nextBonusDamage = 0;
  for (const index of nextSubroutineIndexes) {
    const subroutine = encounterSubroutines[index]!;
    const traceSource = subroutine.requiresSuccessfulTraceSubroutineIndex;
    if (
      traceSource !== undefined &&
      run.traceSuccessBySubroutineIndex?.[traceSource] !== true
    )
      continue;
    for (const source of bonusSources.slice(bonusProgress[index] ?? 0))
      nextBonusDamage += source.amount;
    if (
      subroutine.type === "end_the_run" ||
      subroutine.type === "end_the_run_and_trash_source_at_end_of_turn" ||
      subroutine.type === "end_the_run_and_runner_forgoes_next_action"
    )
      break;
  }
  const encounterFullBreakDamage = fatalEncounterDamage + nextBonusDamage;
  // A per-routine price in net damage is only uniform for a complete,
  // untouched group. A separate full-break obligation is indivisible.
  const damageEach = bonusSources.reduce(
    (sum, source) => sum + source.amount,
    0,
  );
  const divisibleDamage =
    fatalEncounterDamage === 0 &&
    damageEach > 0 &&
    nextSubroutineIndexes.length === remainingSubroutines.length &&
    nextSubroutineIndexes.length > 0 &&
    nextBonusDamage === damageEach * nextSubroutineIndexes.length
      ? { encounterUnbrokenNetDamageEach: damageEach }
      : {};
  const startedUnresolved = nextSubroutineIndexes.some(
    (index) => (bonusProgress[index] ?? 0) > 0,
  );
  const continueLabel = endingDamageAlreadyStarted
    ? "Run beenden"
    : nextSubroutines.length === 0
      ? "ICE passieren"
      : willEndRun
        ? "Subroutinen auslösen (Run endet)"
        : "Subroutinen auslösen";
  if (
    (payOrEndRunAmount > 0 || payOrTrashProgramAmount > 0) &&
    !hardEndRun &&
    host.payment.availableRunnerRunCredits() >=
      payOrEndRunAmount + payOrTrashProgramAmount
  ) {
    const totalPayment = payOrEndRunAmount + payOrTrashProgramAmount;
    actions.push(
      host.actions.buildLegalAction(
        "continue_run",
        `Subroutinen auslösen (Runner zahlt ${totalPayment} Credit)`,
        "game_rule",
        [{ credits: totalPayment }],
        {
          encounterContinue: true,
          sourceDefinitionId: iceDefinition.id,
          unbrokenSubroutineCount: nextSubroutines.length,
          encounterWillEndRun: false,
          encounterSourceWillTrashAtEndOfTurn,
          encounterRemainingSubroutineCount: remainingSubroutines.length,
          encounterFullBreakDamage,
          ...divisibleDamage,
          payOrEndRunSubroutinePayment: payOrEndRunAmount,
          payOrTrashProgramSubroutinePayment: payOrTrashProgramAmount,
        },
        {
          ...encounterTargets,
          payOrEndRunSubroutineIndexes: payOrEndRunEntries.map(
            (entry) => entry.index,
          ),
          payOrTrashProgramSubroutineIndexes: payOrTrashProgramEntries.map(
            (entry) => entry.index,
          ),
        },
      ),
    );
  }
  actions.push(
    host.actions.buildLegalAction(
      "continue_run",
      continueLabel,
      "game_rule",
      [],
      {
        encounterContinue: true,
        sourceDefinitionId: iceDefinition.id,
        unbrokenSubroutineCount: nextSubroutines.length,
        encounterWillEndRun: willEndRun,
        encounterSourceWillTrashAtEndOfTurn,
        encounterRemainingSubroutineCount: remainingSubroutines.length,
        encounterFullBreakDamage,
        ...divisibleDamage,
      },
      encounterTargets,
    ),
  );
  return {
    handled: true,
    legalActions: startedUnresolved
      ? actions.filter((action) => action.type === "continue_run")
      : actions,
    encounterId: String(run.runId),
    iceId: encounteredIceId,
  };
}

/** Exact mechanical certificate, not a recommendation or a legality filter.
 * Run-end source disposal cannot add a payoff to preventing zero damage. */
function encounterBreakPurposePayload(
  host: RunnerEncounterActionHost,
  subroutines: readonly Subroutine[],
  indexes: readonly number[],
  ability: RuntimeIcebreakerAbility,
): {
  breakSubroutinePurpose?:
    | "zero_damage_no_secondary_effect"
    | "unmet_end_run_no_secondary_effect";
} {
  if (indexes.length === 0 || !breakHasNoSecondaryPurpose(host, ability))
    return {};
  if (
    indexes.every(
      (index) =>
        subroutines[index]?.type === "do_damage" &&
        subroutines[index]?.amount === 0,
    )
  )
    return { breakSubroutinePurpose: "zero_damage_no_secondary_effect" };

  const run = host.run.currentRun();
  // Auditor's condition is frozen at encounter entry. Its unbroken
  // resolution still counts as a passage for a later ICE, so certify only
  // the last installed layer (not a provisional or temporary encounter).
  const finalInstalledLayer =
    run.position.kind === "ice" &&
    run.position.iceIndex === 0 &&
    run.position.serverId === run.attackedServerId &&
    !!run.encounteredIceId &&
    host.state.corp.servers.find(({ id }) => id === run.attackedServerId)?.ice[0] === run.encounteredIceId;
  const harmless = (subroutine: Subroutine) =>
    (subroutine.type === "end_the_run_if_runner_icebreaker_counter" &&
      !runnerIcebreakerCounterConditionMet(host.state, subroutine)) ||
    (subroutine.type === "end_the_run_if_last_passage_resolved" &&
      finalInstalledLayer &&
      !lastIcePassageResolved(host.state));
  // Only certify an entirely inert remainder; another unresolved routine
  // could alter the registered counter population before this one resolves.
  if (
    indexes.every(
      (index) => subroutines[index] && harmless(subroutines[index]!),
    ) &&
    subroutines.every(
      (subroutine, index) =>
        subroutineIsUnavailable(run, index) || harmless(subroutine),
    )
  )
    return { breakSubroutinePurpose: "unmet_end_run_no_secondary_effect" };
  return {};
}

function breakHasNoSecondaryPurpose(
  host: RunnerEncounterActionHost,
  ability: RuntimeIcebreakerAbility,
): boolean {
  if (
    (ability.special !== undefined &&
      ability.special !== "run_end_trash_source_if_used" &&
      ability.special !== "blink_random_break_or_net_damage") ||
    ability.specialEffects?.some(
      (effect) =>
        effect.kind !== "run_end_trash_source_if_used" &&
        effect.kind !== "random_break_or_damage",
    ) ||
    ability.onSuccessfulBreakEffects?.length ||
    ability.onUseEffects?.length ||
    ability.onUseEndRun ||
    ability.returnsSourceToGripOnBreak ||
    ability.postBreakStealthLossSourceMode
  )
    return false;
  const run = host.run.currentRun();
  if (
    run.fatalDamageActiveForEncounter ||
    run.runUnbrokenSubroutineDamageSources?.length ||
    (run.encounteredIceId &&
      cardImplementationForDefinitionId(
        host.cards.definitionFor(run.encounteredIceId).id,
      )?.encounterCompletionIceCounters !== undefined)
  )
    return false;
  const sources = [
    ...host.state.runner.rig.programs,
    ...(run.successfulRunSourceCardId ? [run.successfulRunSourceCardId] : []),
  ];
  return !sources.some((cardId) => {
    const implementation = cardImplementationForDefinitionId(
      host.cards.definitionFor(cardId).id,
    );
    const utility = implementation?.runnerUtilityLongtail;
    return (
      implementation?.encounterCompletionIceCounters !== undefined ||
      utility?.kind === "add_counters_to_fully_broken_passed_ice" ||
      utility?.kind === "trash_fully_broken_passed_ice" ||
      utility?.kind === "derez_fully_broken_passed_ice" ||
      utility?.kind === "derez_fully_broken_passed_ice_and_end_run" ||
      implementation?.virusCounter?.addOnSuccessfulRun?.counterScope.kind ===
        "chosen_fully_broken_ice"
    );
  });
}

function icebreakerSubtypeLabel(subtype: string): string {
  switch (subtype) {
    case "code_gate":
      return "Code Gate";
    case "sentry":
      return "Sentry";
    case "wall":
      return "Wall";
    default:
      return subtype;
  }
}

function nextSentryFreeBreakActions(
  host: RunnerEncounterActionHost,
  breakerId: CardInstanceId,
  breakerTitle: string,
  encounteredIceId: CardInstanceId,
  iceDefinition: CardDefinition,
  subroutines: NonNullable<CardDefinition["subroutines"]>,
  encounteredIceSubtypes: readonly string[],
  breakerAbilities: readonly RuntimeIcebreakerAbility[],
): LegalAction[] {
  const run = host.run.currentRun();
  const pending = run.breakerState?.pendingFreeBreaks.find(
    (entry) =>
      entry.sourceBreakerInstanceId === breakerId &&
      entry.iceSubtype === "sentry" &&
      entry.remainingUses > 0 &&
      entry.targetIceId === encounteredIceId,
  );
  if (!pending) return [];
  if (!encounteredIceSubtypes.includes("sentry")) return [];
  const sourceAbility = breakerAbilities.find(
    (ability) => ability.id === pending.sourceAbilityId,
  );
  if (!sourceAbility)
    throw new Error(
      "Die gespeicherte kostenlose Breaker-Fortsetzung ist nicht mehr an ihre Quellfähigkeit gebunden.",
    );
  return subroutines.flatMap((subroutine, index) => {
    if (
      subroutineIsUnavailable(run, index) ||
      breakRestrictedByRunnerResources(host.state, subroutine) ||
      trodeSetIgnoresSubroutine(host.state, iceDefinition, subroutine)
    )
      return [];
    const retry = quotePreventedPaidBreakRetry(host.state, encounteredIceId, [
      index,
    ]);
    const credits = retry?.amount ?? 0;
    if (credits > host.payment.availableRunnerRunCredits(breakerId)) return [];
    return [
      host.actions.buildLegalAction(
        "break_subroutine",
        credits > 0
          ? `${breakerTitle}: Sentry-Subroutine für ${credits} Credits erneut brechen`
          : `${breakerTitle}: nächste Sentry-Subroutine kostenlos brechen`,
        breakerId,
        [{ credits }],
        {
          breakerId,
          iceId: encounteredIceId,
          subroutineIndex: index,
          subroutineId: subroutine.id,
          targetIceDefinitionId: iceDefinition.id,
          targetIceTitle: iceDefinition.title,
          nextSentryFreeBreak: true,
          ...(retry ? { paidBreakRetryCredits: credits } : {}),
          ...icebreakerAbilityBindingPayload(sourceAbility, breakerId),
        },
        host.actions.abilityMetadata(
          breakerId,
          pending.sourceAbilityId,
          encounteredIceId,
        ),
      ),
    ];
  });
}

export function buildRunnerMovementActions(
  host: RunnerEncounterActionHost,
): RunnerMovementActionBuildResult {
  const run = host.run.currentRun();
  if (run.postPassPayOrEndRun)
    return {
      handled: true,
      legalActions: postPassPayOrEndRunActions(host, run),
    };
  const subtypeConversions = passedIceSubtypeConversionActions(host.state);
  if (
    run.jackOutLockedUntilEncounterEnds ||
    run.nextEncounterJackOutLock ||
    run.jackOutLockedForRun
  ) {
    return {
      handled: true,
      legalActions: [
        ...subtypeConversions,
        host.actions.buildLegalAction(
          "continue_run",
          "Run fortsetzen",
          "game_rule",
        ),
      ],
    };
  }
  const actions: LegalAction[] = [...subtypeConversions];
  actions.push(...host.run.runnerDuringRunCardImplementationLegalActions());
  actions.push(...host.callbacks.postPassSpecialWindowActions());
  actions.push(...buildRevealedStackProgramInstallRunActions(host, run));
  const jackOutAdditionalCost = host.payment.runJackOutAdditionalCost(run);
  if (host.payment.availableRunnerRunCredits() >= jackOutAdditionalCost) {
    actions.push(
      host.actions.buildLegalAction(
        "jack_out",
        jackOutAdditionalCost > 0
          ? `Run abbrechen (${jackOutAdditionalCost} ${jackOutAdditionalCost === 1 ? "Credit" : "Credits"})`
          : "Run abbrechen",
        "game_rule",
        jackOutAdditionalCost > 0 ? [{ credits: jackOutAdditionalCost }] : [],
        jackOutAdditionalCost > 0
          ? {
              v1922CorpIceAbility: "jack_out_tax_after_passed_rezzed_ice",
              jackOutAdditionalCost,
              ...(run.activeIceProgramTrashSourceIceId
                ? {
                    sourceDefinitionId: host.cards.definitionFor(
                      run.activeIceProgramTrashSourceIceId,
                    ).id,
                  }
                : {}),
            }
          : undefined,
      ),
    );
  }
  actions.push(
    host.actions.buildLegalAction(
      "continue_run",
      "Run fortsetzen",
      "game_rule",
    ),
  );
  return { handled: true, legalActions: actions };
}

function multiBreakSubroutineActions(
  host: RunnerEncounterActionHost,
  breakerId: CardInstanceId,
  breakerTitle: string,
  encounteredIceId: CardInstanceId,
  iceDefinition: CardDefinition,
  subroutines: NonNullable<CardDefinition["subroutines"]>,
  breakAbility: RuntimeIcebreakerAbility,
): LegalAction[] {
  const run = host.run.currentRun();
  const iceSubtypes = host.cards.effectiveSubtypesForCard(
    encounteredIceId,
    iceDefinition,
  );
  const eligibleIndexes = subroutines
    .map((subroutine, index) => ({ subroutine, index }))
    .filter(
      ({ subroutine, index }) =>
        breakAbilityMatchesSubroutine(breakAbility, subroutine, iceSubtypes) &&
        !subroutineIsUnavailable(run, index) &&
        !breakRestrictedByRunnerResources(host.state, subroutine) &&
        !trodeSetIgnoresSubroutine(host.state, iceDefinition, subroutine),
    )
    .map(({ index }) => index);
  if (breakAbility.breakAllMatchingSubroutines) {
    if (eligibleIndexes.length === 0) return [];
    const breakCost = host.costs.breakSubroutineCostBreakdown(
      breakAbility.cost.credits,
      eligibleIndexes.length,
      breakerId,
      eligibleIndexes.map((index) => subroutines[index]!.type),
      eligibleIndexes,
    );
    if (host.payment.availableRunnerRunCredits(breakerId) < breakCost.totalCost)
      return [];
    const label = breakAbility.onUseEndRun
      ? `${breakerTitle}: alle Subroutinen brechen und Run beenden`
      : `${breakerTitle}: alle Subroutinen brechen`;
    return [
      host.actions.buildLegalAction(
        "break_subroutine",
        label,
        breakerId,
        [
          { credits: breakCost.totalCost },
          ...breakerSourceCosts(breakAbility.additionalCost, breakerId),
        ],
        {
          breakerId,
          iceId: encounteredIceId,
          ...encounterBreakPurposePayload(
            host,
            subroutines,
            eligibleIndexes,
            breakAbility,
          ),
          breakSubroutineCount: eligibleIndexes.length,
          multiBreakSubroutines: true,
          breakAllMatchingSubroutines: true,
          ...(breakAbility.drainAllStealthOnUse
            ? { breakerDrainsAllStealthOnUse: true }
            : {}),
          ...(breakAbility.onUseEndRun
            ? { breakerEndsRunAfterBreak: true }
            : {}),
          targetIceDefinitionId: iceDefinition.id,
          targetIceTitle: iceDefinition.title,
          ...breakCost.publicPayload,
          ...icebreakerAbilityBindingPayload(breakAbility, breakerId),
        },
        {
          ...host.actions.abilityMetadata(
            breakerId,
            breakAbility.id,
            encounteredIceId,
          ),
          subroutineIndexes: eligibleIndexes,
        },
      ),
    ];
  }
  const maxCount = Math.min(breakAbility.count ?? 4, eligibleIndexes.length);
  const actions: LegalAction[] = [];
  const selected: number[] = [];
  const emittedEffectSelections = new Set<string>();
  const visit = (start: number): void => {
    if (selected.length > 0) {
      const subroutineIndexes = [...selected];
      const effectSelection = JSON.stringify(
        subroutineIndexes
          .map((index) => subroutineBreakEffectSignature(subroutines[index]!))
          .sort(),
      );
      if (
        breakAbility.breakAnyMatchingSubset ||
        !emittedEffectSelections.has(effectSelection)
      ) {
        emittedEffectSelections.add(effectSelection);
        const firstIndex = subroutineIndexes[0] ?? 0;
        const label =
          subroutineIndexes.length === 1
            ? `${breakerTitle}: Subroutine ${firstIndex + 1} brechen`
            : `${breakerTitle}: ${subroutineIndexes.length} Subroutinen brechen`;
        const breakCost = host.costs.breakSubroutineCostBreakdown(
          breakAbility.cost.credits,
          subroutineIndexes.length,
          breakerId,
          subroutineIndexes.map((index) => subroutines[index]!.type),
          subroutineIndexes,
        );
        if (
          host.payment.availableRunnerRunCredits(breakerId) <
          breakCost.totalCost
        )
          return;
        actions.push(
          host.actions.buildLegalAction(
            "break_subroutine",
            label,
            breakerId,
            [
              { credits: breakCost.totalCost },
              ...breakerSourceCosts(breakAbility.additionalCost, breakerId),
            ],
            {
              breakerId,
              iceId: encounteredIceId,
              ...encounterBreakPurposePayload(
                host,
                subroutines,
                subroutineIndexes,
                breakAbility,
              ),
              breakSubroutineCount: subroutineIndexes.length,
              multiBreakSubroutines: true,
              targetIceDefinitionId: iceDefinition.id,
              targetIceTitle: iceDefinition.title,
              ...breakCost.publicPayload,
              ...icebreakerAbilityBindingPayload(breakAbility, breakerId),
            },
            {
              ...host.actions.abilityMetadata(
                breakerId,
                breakAbility.id,
                encounteredIceId,
              ),
              subroutineIndexes,
            },
          ),
        );
      }
    }
    if (selected.length >= maxCount) return;
    for (let index = start; index < eligibleIndexes.length; index += 1) {
      selected.push(eligibleIndexes[index]!);
      visit(index + 1);
      selected.pop();
    }
  };
  visit(0);
  return actions;
}

function subroutineBreakEffectSignature(subroutine: Subroutine): string {
  const { id: _id, ...effect } = subroutine;
  return JSON.stringify(effect);
}

export function breakAbilityMatchesIce(
  ability: RuntimeIcebreakerAbility,
  iceSubtypes: readonly string[],
  iceDefinitionId?: number,
): boolean {
  if (ability.type !== "break_subroutine") return false;
  if (
    ability.iceDefinitionIds?.length &&
    (!iceDefinitionId || !ability.iceDefinitionIds.includes(iceDefinitionId))
  )
    return false;
  if (
    ability.iceSubtype &&
    !iceSubtypes.includes(normalizeSubtypeLabel(ability.iceSubtype))
  )
    return false;
  if (
    ability.iceSubtypes?.length &&
    !ability.iceSubtypes.some((subtype) =>
      iceSubtypes.includes(normalizeSubtypeLabel(subtype)),
    )
  )
    return false;
  return true;
}

function selectedSubtypeAbilityMatchesBreaker(
  breaker: CardInstance,
  ability: RuntimeIcebreakerAbility,
  iceSubtypes: readonly string[],
): boolean {
  if (!ability.selectedIceSubtypeFromBreaker) return true;
  const selectedSubtype =
    typeof breaker.selectedSubtype === "string"
      ? normalizeSubtypeLabel(breaker.selectedSubtype)
      : "";
  return selectedSubtype.length > 0 && iceSubtypes.includes(selectedSubtype);
}

export function breakAbilityMatchesSubroutine(
  ability: RuntimeIcebreakerAbility,
  subroutine: Subroutine,
  inheritedBreakTags: readonly string[] = [],
): boolean {
  const tags = ability.subroutineBreakTags ?? [];
  if (tags.length === 0) return true;
  if (tags.includes("trace") && subroutine.type === "initiate_trace")
    return true;
  const subroutineTags = subroutine.breakTags ?? [];
  if (
    tags.includes("ap") &&
    inheritedBreakTags.some((tag) => normalizeSubtypeLabel(tag) === "ap")
  )
    return true;
  return tags.some((tag) => subroutineTags.includes(tag));
}

function dynamicSubroutinePayload(
  subroutine: Subroutine,
): NonNullable<LegalAction["payload"]> {
  const attribution = dynamicSubroutineAttributionFor(subroutine);
  if (!attribution) return {};
  return {
    dynamicSourceDefinitionId: attribution.sourceDefinitionId,
    dynamicSourceTitle: attribution.sourceTitle,
    dynamicSourceKind: attribution.modifierKind,
    dynamicSubroutineKind: attribution.subroutineKind,
  };
}

function postPassPayOrEndRunActions(
  host: RunnerEncounterActionHost,
  run: ActiveRun,
): LegalAction[] {
  const pending = run.postPassPayOrEndRun;
  if (!pending) return [];
  const amount = Math.max(0, Math.floor(pending.amount));
  const serverLabel = host.cards.publicServerLabel(pending.serverId);
  const payload = {
    fortRunWindowAbility:
      "runner_pay_or_end_run_after_passing_ice_on_this_fort",
    ...(pending.sourceDefinitionIds[0]
      ? { sourceDefinitionId: pending.sourceDefinitionIds[0] }
      : {}),
    sourceDefinitionIds: pending.sourceDefinitionIds.join(","),
    sourceCardIds: pending.sourceCardInstanceIds.join(","),
    passedIceId: pending.passedIceId,
    passedIceDefinitionId: host.cards.definitionFor(pending.passedIceId).id,
    serverId: pending.serverId,
    ...(serverLabel ? { serverLabel } : {}),
    paymentAmount: amount,
  };
  const actions: LegalAction[] = [];
  if (host.payment.availableRunnerRunCredits() >= amount) {
    actions.push(
      host.actions.buildLegalAction(
        "continue_run",
        amount > 0
          ? `Fort-Pass-Kosten zahlen (${amount} Credit)`
          : "Fort-Pass-Kosten zahlen",
        "game_rule",
        amount > 0 ? [{ credits: amount }] : [],
        {
          ...payload,
          decision: "pay",
        },
      ),
    );
  }
  actions.push(
    host.actions.buildLegalAction(
      "continue_run",
      "Run beenden",
      "game_rule",
      [],
      {
        ...payload,
        decision: "end_run",
      },
    ),
  );
  return actions;
}

export function buildRevealedStackProgramInstallRunActions(
  host: RunnerEncounterActionHost,
  run: ActiveRun,
): LegalAction[] {
  const state = host.state;
  const used = new Set(run.successfulRunAbilityUsedSourceIds ?? []);
  if (state.runner.stack.length === 0) return [];
  return state.runner.rig.programs
    .slice()
    .sort()
    .filter((cardId) => !used.has(cardId))
    .filter((cardId) =>
      cardImplementationForDefinitionId(
        host.cards.definitionFor(cardId).id,
      )?.abilities?.some(
        (ability) =>
          ability.kind === "activated" &&
          ability.limit?.kind === "once_per_run_per_source" &&
          ability.limit.scope === "source" &&
          ability.effects?.some(
            (effect) =>
              effect.kind ===
              "look_top_stack_show_to_corp_then_install_matching",
          ),
      ),
    )
    .map((sourceCardId) => {
      const topCards = state.runner.stack.slice(0, 5);
      const programCount = topCards.filter(
        (cardId) => host.cards.definitionFor(cardId).type === "program",
      ).length;
      return host.actions.buildLegalAction(
        "trigger_ability",
        `${host.cards.definitionFor(sourceCardId).title}: Stack-Spitze pruefen`,
        sourceCardId,
        [],
        {
          cardId: sourceCardId,
          v1915RunnerProgramAbility: "top5_program_install",
          revealCount: topCards.length,
          revealedCardDefinitionIds: topCards
            .map((cardId) => host.cards.definitionFor(cardId).id)
            .join(","),
          revealedProgramCount: programCount,
          hiddenZoneBarrier: true,
          hiddenZoneAction: "revealed_stack_program_install_top5_reveal",
        },
      );
    });
}
