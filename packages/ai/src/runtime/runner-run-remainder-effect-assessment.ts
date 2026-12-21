import { visibleInstalledRoot } from "./visible-server-cards";
import { isRemoteServerId } from "@netgrid/shared";
import { currentRunPathContext } from "../run-analysis/current-run-path-context";
import type {
  AiDecisionInput,
  LegalAction,
  VisibleCard,
  VisibleEffectiveSubroutine,
} from "@netgrid/shared";

import {
  currentEncounteredIceCard,
  currentEncounterNextOnlySubroutineHasNoTarget,
  currentEncounterRequiresFullBreak,
  currentEncounterUnbrokenSubroutineIndexes,
  currentRunRemainingIce,
} from "./current-encounter";
import { isTrashUnlessRunnerPaysSubroutine } from "./encounter-subroutine";
import { currentRunFuturePathAssessment } from "./runner-future-path-assessment";
import { runnerHasInstalledPrograms } from "./runner-installed-program";
import {
  breakSubroutineIndexesForAction,
  parseSubroutineIndexes,
} from "./subroutine-indexes";
import { visibleRunnerRunOnlyCredits } from "../run-analysis/visible-run-credit-budget";
import { serverBlocksStealthBitPayments } from "./server-target";
import {
  assessKnownRezzedIcePath,
  runnerRunPathCreditBudgetWithVisiblePools,
} from "../visible-run-analysis";

type RunRemainderEffectEntry = {
  index: number;
  effect: NonNullable<
    NonNullable<
      VisibleCard["effectiveRunQuote"]
    >["subroutines"][number]["unbrokenRunEffect"]
  >;
  subroutineType: VisibleEffectiveSubroutine["type"];
};

export type EncounterRunRemainderEffectAssessment = {
  hasRunRemainderEffect: boolean;
  mustBreak: boolean;
  futurePathBlocked: boolean;
  futureCostDelta: number;
  ignoredBecauseNoRemainingIce: boolean;
  remainingIceCount: number;
  remainingVisibleIceCount: number;
  paidConditionalPaymentRemediatesEffect: boolean;
  paidConditionalPaymentWithoutBeneficialEffect: boolean;
  evidence: string[];
  deferredFullBreakSubroutineIndexes?: number[];
};

export function encounterRunRemainderEffectAssessment(
  input: AiDecisionInput,
  action?: LegalAction,
  projectedSubroutineIndexes?: readonly number[],
): EncounterRunRemainderEffectAssessment {
  const quote = currentEncounteredIceCard(input)?.effectiveRunQuote;
  const explicitBreakIndexes =
    action?.type === "break_subroutine"
      ? [...breakSubroutineIndexesForAction(action)]
      : undefined;
  const remainingIndexes =
    quote?.subroutines.some((subroutine) => subroutine.unbrokenRunEffect) &&
    explicitBreakIndexes === undefined &&
    !projectedSubroutineIndexes
      ? currentEncounterUnbrokenSubroutineIndexes(input)
      : undefined;
  const targetIndexes =
    projectedSubroutineIndexes ??
    explicitBreakIndexes ??
    quote?.subroutines.flatMap((subroutine, index) =>
      subroutine.unbrokenRunEffect && remainingIndexes?.has(index)
        ? [index]
        : [],
    ) ??
    [];
  const effects: RunRemainderEffectEntry[] = targetIndexes.flatMap((index) => {
    const subroutine = quote?.subroutines[index];
    if (!subroutine?.unbrokenRunEffect) return [];
    const effect = subroutine.unbrokenRunEffect;
    const subroutineType = subroutine.type;
    if (currentEncounterNextOnlySubroutineHasNoTarget(input, subroutineType))
      return [];
    return [{ index, effect, subroutineType }];
  });
  if (!quote || effects.length === 0) {
    return {
      hasRunRemainderEffect: false,
      mustBreak: false,
      futurePathBlocked: false,
      futureCostDelta: 0,
      ignoredBecauseNoRemainingIce: false,
      remainingIceCount: 0,
      remainingVisibleIceCount: 0,
      paidConditionalPaymentRemediatesEffect: false,
      paidConditionalPaymentWithoutBeneficialEffect: false,
      evidence: [],
    };
  }

  const payOrTrashProgramIndexes = parseSubroutineIndexes(
    action?.payOrTrashProgramSubroutineIndexes,
  );
  const payOrEndRunIndexes = parseSubroutineIndexes(
    action?.payOrEndRunSubroutineIndexes,
  );
  const payOrTrashProgramPayment = Number(
    action?.payload?.payOrTrashProgramSubroutinePayment ?? 0,
  );
  const payOrEndRunPayment = Number(
    action?.payload?.payOrEndRunSubroutinePayment ?? 0,
  );
  const hasInstalledPrograms = runnerHasInstalledPrograms(input);
  const deferredFullBreakSubroutineIndexes = deferredFullBreakIndexes(input);
  const actionableEffects = effects.filter(
    (entry) =>
      !deferredFullBreakSubroutineIndexes.includes(entry.index) &&
      !(
        isTrashUnlessRunnerPaysSubroutine(entry.subroutineType) &&
        !hasInstalledPrograms
      ),
  );
  const remainingEffects = actionableEffects.filter((entry) => {
    if (
      isTrashUnlessRunnerPaysSubroutine(entry.subroutineType) &&
      Number.isFinite(payOrTrashProgramPayment) &&
      payOrTrashProgramPayment > 0 &&
      hasInstalledPrograms &&
      payOrTrashProgramIndexes.has(entry.index)
    )
      return false;
    if (
      entry.subroutineType === "end_the_run_unless_runner_pays" &&
      Number.isFinite(payOrEndRunPayment) &&
      payOrEndRunPayment > 0 &&
      payOrEndRunIndexes.has(entry.index)
    )
      return false;
    return true;
  });
  const paidConditionalPaymentRequested =
    (Number.isFinite(payOrTrashProgramPayment) &&
      payOrTrashProgramPayment > 0 &&
      payOrTrashProgramIndexes.size > 0) ||
    (Number.isFinite(payOrEndRunPayment) &&
      payOrEndRunPayment > 0 &&
      payOrEndRunIndexes.size > 0);
  const paidConditionalPaymentRemediatesEffect =
    paidConditionalPaymentRequested &&
    remainingEffects.length < actionableEffects.length;
  const paidConditionalPaymentWithoutBeneficialEffect =
    paidConditionalPaymentRequested && !paidConditionalPaymentRemediatesEffect;

  const remainingIce = currentRunRemainingIce(input);
  const remainingIceCount = remainingIce.length;
  const remainingVisibleIceCount = remainingIce.filter(
    (ice) => ice.known && ice.rezzed === true,
  ).length;
  const seriousNonCostRiskAfterAction = remainingEffects.some(
    ({ effect }) =>
      effect.causesDamageOrProgramTrash === true ||
      effect.preventsJackOut === true ||
      (effect.createsRunLockOrActionTax ?? 0) > 0,
  );
  const ignoredBecauseNoRemainingIce =
    remainingIceCount === 0 && !seriousNonCostRiskAfterAction;
  const basePath = currentRunFuturePathAssessment(input);
  const projectedPath = currentRunFuturePathAssessment(input, remainingEffects);
  const futureCostDelta = Math.max(
    0,
    (projectedPath.visibleBreakCost ?? 0) - (basePath.visibleBreakCost ?? 0),
  );
  const mustBreak =
    (!ignoredBecauseNoRemainingIce && projectedPath.blocked) ||
    (seriousNonCostRiskAfterAction && !basePath.blocked);
  const evidence = [
    ...deferredFullBreakSubroutineIndexes.map(
      (index) => `current_subroutine_deferred_to_payable_full_break:${index}`,
    ),
    "run_remainder_subroutine_effect:true",
    `run_remainder_effect_subroutines:${effects.map(({ index }) => index).join(",")}`,
    `future_effect_remaining_ice:${remainingIceCount}`,
    `future_effect_remaining_visible_ice:${remainingVisibleIceCount}`,
    `future_path_blocked_if_unbroken:${projectedPath.blocked}`,
    `future_path_cost_delta_if_unbroken:${futureCostDelta}`,
    ...(ignoredBecauseNoRemainingIce
      ? ["unbroken_run_effect_ignored_because_no_remaining_ice:true"]
      : []),
    ...(!ignoredBecauseNoRemainingIce && remainingIceCount > 0
      ? ["unbroken_run_effect_applied_to_remaining_path:true"]
      : []),
    ...(remainingEffects.some(
      ({ effect }) => (effect.addsFutureEndTheRunSubroutines ?? 0) > 0,
    )
      ? ["adds_future_end_the_run_subroutines:true"]
      : []),
    ...(remainingEffects.some(
      ({ effect }) => (effect.increasesFutureBreakCostPerSubroutine ?? 0) > 0,
    )
      ? ["increases_future_break_cost:true"]
      : []),
    ...(remainingEffects.some(
      ({ effect }) => (effect.increasesFutureIceStrength ?? 0) > 0,
    )
      ? ["increases_future_ice_strength:true"]
      : []),
    ...(mustBreak ? ["run_remainder_effect_must_break:true"] : []),
  ];
  return {
    hasRunRemainderEffect:
      remainingEffects.length > 0 && !ignoredBecauseNoRemainingIce,
    paidConditionalPaymentRemediatesEffect,
    paidConditionalPaymentWithoutBeneficialEffect,
    mustBreak,
    futurePathBlocked: projectedPath.blocked,
    futureCostDelta,
    ignoredBecauseNoRemainingIce,
    remainingIceCount,
    remainingVisibleIceCount,
    evidence,
    deferredFullBreakSubroutineIndexes,
  };
}

function deferredFullBreakIndexes(input: AiDecisionInput): number[] {
  const current = currentEncounteredIceCard(input);
  const indexes =
    current?.effectiveRunQuote?.subroutines.flatMap((subroutine, index) =>
      subroutine.type === "set_next_encounter_unless_fully_break_damage"
        ? [index]
        : [],
    ) ?? [];
  const run = input.playerView.run;
  if (
    !current ||
    indexes.length === 0 ||
    run?.phase !== "encounter_ice" ||
    run.noBreakSubroutinesActive ||
    run.nextEncounterNoBreakSubroutines ||
    currentEncounterRequiresFullBreak(input)
  )
    return [];
  const remaining = currentRunRemainingIce(input);
  const next = remaining.at(-1);
  if (!next) return [];
  const rig = input.playerView.own.rig ?? [];
  const server = input.playerView.servers.find(
    ({ id }) => id === run.attackedServerId,
  );
  if (!server) return [];
  const liquidCredits = input.playerView.own.credits;
  const path = assessKnownRezzedIcePath(
    [...remaining, current],
    rig,
    runnerRunPathCreditBudgetWithVisiblePools(
      liquidCredits + visibleRunnerRunOnlyCredits(run),
      rig,
      {
        liquidCredits,
        excludeStealthCredits: serverBlocksStealthBitPayments(server),
      },
    ),
    visibleInstalledRoot(server),
    input.playerView.opponent.credits,
    {
      ...currentRunPathContext(input),
      visibleRemoteServerCount: input.playerView.servers.filter((server) =>
        isRemoteServerId(server.id),
      ).length,
    },
  );
  return path.canReachAccess &&
    !path.blocked &&
    !path.preRunPreparation &&
    !path.conditionalRiskReasons?.length &&
    path.fullyBrokenIceInstanceIds?.includes(next.instanceId)
    ? indexes
    : [];
}
