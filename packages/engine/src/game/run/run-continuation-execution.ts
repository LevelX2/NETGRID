import { applyEncounterCompletionIceCounters } from "./encounter-completion-ice-counters";
import { startAccessedIceInstallation } from "../access/accessed-ice-installation";
import { openCorpPaidRunSubroutine } from "./corp-paid-run-subroutine";
import { openPrintedFortAdvance } from "./printed-fort-advance";
import { applyRunUnbrokenSubroutineDamage } from "./run-unbroken-subroutine-damage";
import { dieEndRunSuccessCount } from "./public-ice-run-derivation";
import { markUsedIcebreakersAfterEncounter } from "../../mechanics/encounter-icebreaker-counter";
import type { RandomPurpose } from "@netgrid/shared";
import {
  resolvePrintedDieReward,
  resolvePrintedOptionalDraw,
} from "./printed-die-reward";
import { openPrintedSubroutineModeChoice } from "./printed-subroutine-modes";
import type { CardDefinitionId } from "@netgrid/shared";
import type {
  CardDefinition,
  CardInstanceId,
  GameState,
  LegalAction,
  SubroutineDefinition,
} from "@netgrid/shared";
import type { DamageSummary as CoreDamageSummary } from "../damage/damage-core";
import {
  aggregateDamageSummaries,
  appendResolvedSubroutineEffect,
  encounterSubroutineIndexesForNextContinue,
  appendUnpaidPayOrEndRunEffects,
  cleanupEncounterDurationMarkers,
  preparePayOrEndRunSubroutinePayment,
  resolvePostEncounterNetDamage,
  resolvedEndingDamageSubroutineIndex,
  type DamageSummary,
  type EncounterResolutionHost,
} from "./encounter-resolution";
import {
  resolvePrintedDamageSubroutine,
  resolvePrintedRandomDamageSubroutine,
  startTraceFromPrintedSubroutine,
  type EncounterPrintedEffectHost,
} from "./encounter-printed-effects";
import {
  resolveEncounterPrintedNonTraceEffect,
  type EncounterPrintedNonTraceHost,
} from "./encounter-printed-nontrace-effects";
import {
  resolveEncounterSpecialWindowSubroutine,
  type EncounterSpecialWindowHost,
} from "./encounter-special-windows";
import {
  subroutineIsUnavailable,
  trodeSetIgnoresSubroutine,
} from "./trode-set";
import {
  movePastCurrentIce,
  movePastRemovedEncounterIce,
  type RunMovementHost,
} from "./run-movement";
import {
  finalizeDelayedSuccessfulRunAfterPassedIce,
  type SuccessfulRunInterventionHost,
} from "./successful-run-interventions";

type ActiveRun = NonNullable<GameState["run"]>;

export type RunContinuationExecutionHost = {
  state: GameState;
  cards: {
    definitionFor: (cardId: CardInstanceId) => CardDefinition;
  };
  encounter: {
    currentSubroutines: (
      iceDefinition: CardDefinition,
    ) => readonly SubroutineDefinition[];
    resolutionHost: () => EncounterResolutionHost;
    printedEffectHost: (
      legalAction?: LegalAction,
    ) => EncounterPrintedEffectHost;
    printedNonTraceHost: (
      legalAction?: LegalAction,
    ) => EncounterPrintedNonTraceHost;
    specialWindowHost: () => EncounterSpecialWindowHost;
    successfulRunInterventionHost: () => SuccessfulRunInterventionHost;
  };
  movement: {
    host: () => RunMovementHost;
  };
  damage: {
    createDamageImminentEvent: EncounterPrintedEffectHost["callbacks"]["createDamageImminentEvent"];
    openDamageResolutionWindow: EncounterPrintedEffectHost["callbacks"]["openDamageResolutionWindow"];
    resolveDamageImminentEvent: EncounterPrintedEffectHost["callbacks"]["resolveDamageImminentEvent"];
    setDamagePayload: (
      legalAction: LegalAction,
      summary: CoreDamageSummary,
    ) => void;
  };
  cleanup: {
    resetBreakerStrength: () => void;
  };
  callbacks: {
    finishRun: (successful: boolean, legalAction?: LegalAction) => void;
    icebreakerSpecialSourceDefinitionId: (
      breakerId: CardInstanceId,
      special: "bartmoss_post_encounter_self_trash_check",
    ) => CardDefinitionId | undefined;
    rollDeterministicDie: (purpose: RandomPurpose) => number;
    trashRunnerInstalledProgram: (breakerId: CardInstanceId) => void;
  };
};

export function continueRun(
  host: RunContinuationExecutionHost,
  legalAction?: LegalAction,
  resumePrintedCorpChoice = false,
): void {
  assertRequiredHostGroups(host);
  const { state } = host;
  const run = mustRun(state);
  if (
    legalAction?.side === "corp" &&
    !resumePrintedCorpChoice &&
    state.timingPoint === "run.encounter_ice"
  ) {
    if (
      legalAction.type !== "continue_run" ||
      legalAction.source !== "game_rule" ||
      legalAction.payload?.serverId !== run.attackedServerId ||
      run.phase !== "encounter_ice" ||
      !run.encounteredIceId
    ) {
      throw new Error(
        "Die Corp-Fortsetzung ist nicht an das Encounter-Fenster gebunden.",
      );
    }
    run.corpEncounterPassStateVersion = state.stateVersion + 1;
    delete run.encounterStartSources;
    return;
  }
  if (run.phase !== "encounter_ice" || !run.encounteredIceId) {
    if (run.phase === "access") {
      if (startAccessedIceInstallation(state)) return;
      host.callbacks.finishRun(true, legalAction);
      return;
    }
    throw new Error("Run kann in diesem Schritt nicht fortgesetzt werden.");
  }
  if (legalAction?.payload?.removedEncounteredIceId !== undefined) {
    const target = run.encounteredIceId;
    if (
      legalAction.type !== "trigger_ability" ||
      legalAction.payload.removedEncounteredIceId !== target ||
      !state.corp.archives.includes(target)
    )
      throw Error("removed_encounter_continuation_unbound");
    cleanupEncounterDurationMarkers(
      host.encounter.resolutionHost(),
      legalAction,
    );
    host.cleanup.resetBreakerStrength();
    applyBartmossPostEncounterTrigger(host, run, legalAction);
    // Actual earlier breaker uses still happened; removal itself isn't a use.
    markUsedIcebreakersAfterEncounter(state, legalAction);
    const movement = movePastRemovedEncounterIce(
      host.movement.host(),
      legalAction,
    );
    if (!movement.runEnded && state.run?.delayedSuccessfulRun)
      finalizeDelayedSuccessfulRunAfterPassedIce(
        host.encounter.successfulRunInterventionHost(),
        target,
        legalAction,
      );
    return;
  }
  const definition = host.cards.definitionFor(run.encounteredIceId);
  let ended = false;
  const damageSummaries: DamageSummary[] = [];
  const subroutines = host.encounter.currentSubroutines(definition);
  // The damage owner marks a started subroutine before suspension. Once the
  // encounter can continue after that response, its bound run-end still fires.
  const resumedEndingDamageIndex = resolvedEndingDamageSubroutineIndex(
    run,
    subroutines,
  );
  if (resumedEndingDamageIndex !== undefined) {
    const subroutine = subroutines[resumedEndingDamageIndex]!;
    appendResolvedSubroutineEffect(
      legalAction,
      definition,
      resumedEndingDamageIndex,
      { id: subroutine.id, type: "end_the_run" },
    );
    cleanupEncounterDurationMarkers(
      host.encounter.resolutionHost(),
      legalAction,
    );
    host.cleanup.resetBreakerStrength();
    host.callbacks.finishRun(false, legalAction);
    return;
  }
  const applyBeforeUnbroken = (index: number) =>
    applyRunUnbrokenSubroutineDamage(host, {
      definition,
      subroutine: subroutines[index]!,
      index,
      legalAction,
      onDamage(summary) {
        damageSummaries.push(summary);
        if (legalAction)
          host.damage.setDamagePayload(
            legalAction,
            aggregateDamageSummaries(damageSummaries),
          );
      },
    });
  // An explicit pay-or-consequence offer is always first. Its damage has to
  // happen before spending, so a prevention suspension cannot charge twice.
  if (run.runUnbrokenSubroutineDamageSources?.length) {
    const [first] = encounterSubroutineIndexesForNextContinue(
      state,
      definition,
      run,
      subroutines,
    );
    if (first !== undefined && applyBeforeUnbroken(first)) return;
  }
  const payOrEndRunPayment = preparePayOrEndRunSubroutinePayment(
    host.encounter.resolutionHost(),
    subroutines,
    legalAction,
  );
  if (state.runnerCostPenaltySupportWindow) return;
  const payOrEndRunIndexesForThisContinue =
    payOrEndRunPayment.payOrEndRunIndexesForThisContinue ?? new Set<number>();
  const subroutineIndexesForThisContinue =
    payOrEndRunPayment.subroutineIndexesForThisContinue ?? new Set<number>();
  const paidPayOrEndRunIndexes =
    payOrEndRunPayment.paidPayOrEndRunIndexes ?? new Set<number>();
  const paidPayOrTrashProgramIndexes =
    payOrEndRunPayment.paidPayOrTrashProgramIndexes ?? new Set<number>();
  const payOrDecisionSubroutineIndex =
    payOrEndRunPayment.payOrDecisionSubroutineIndex;
  const printedNonTraceHost = host.encounter.printedNonTraceHost(legalAction);
  for (let index = 0; index < subroutines.length; index += 1) {
    const subroutine = subroutines[index];
    if (
      !subroutine ||
      state.winner ||
      subroutineIsUnavailable(run, index) ||
      ended
    )
      continue;
    if (trodeSetIgnoresSubroutine(state, definition, subroutine)) {
      run.ignoredSubroutineIndexes = [
        ...new Set([...(run.ignoredSubroutineIndexes ?? []), index]),
      ];
      if (legalAction)
        legalAction.payload = {
          ...(legalAction.payload ?? {}),
          runnerHardwareIgnoredApSubroutine: true,
          ignoredSubroutineIndexes: run.ignoredSubroutineIndexes.join(","),
          ...(run.ignoreApSubroutinesAndNetCoreDamage
            ? {
                protectedRunSourceDefinitionId:
                  run.successfulRunSourceDefinitionId,
                protectedRunIgnoredApSubroutines:
                  run.ignoredSubroutineIndexes.length,
              }
            : {}),
        };
      continue;
    }
    if (!subroutineIndexesForThisContinue.has(index)) continue;
    const runnerForgoneActionOrdinal =
      subroutine.type === "set_runner_forgo_next_action" ||
      subroutine.type === "end_the_run_and_runner_forgoes_next_action"
        ? currentRunnerForgoneActionOrdinal(state)
        : undefined;
    if (subroutine.requiresSuccessfulTraceSubroutineIndex !== undefined) {
      const traceIndex = subroutine.requiresSuccessfulTraceSubroutineIndex;
      if (run.traceSuccessBySubroutineIndex?.[traceIndex] !== true) {
        if (!run.resolvedSubroutineIndexes.includes(index))
          run.resolvedSubroutineIndexes.push(index);
        continue;
      }
    }
    if (applyBeforeUnbroken(index)) return;
    run.executedSubroutineCountThisEncounter =
      (run.executedSubroutineCountThisEncounter ?? 0) + 1;
    if (subroutine.type === "choose_mode") {
      openPrintedSubroutineModeChoice(
        state,
        run.encounteredIceId,
        index,
        subroutine,
        legalAction,
      );
      return;
    }
    appendResolvedSubroutineEffect(
      legalAction,
      definition,
      index,
      subroutine,
      undefined,
      subroutine.amount !== undefined ? { amount: subroutine.amount } : {},
    );
    if (runnerForgoneActionOrdinal !== undefined && legalAction) {
      const resolvedEffect = legalAction.resolvedEffects?.find(
        (effect) =>
          effect.kind === "resolve_subroutine" &&
          effect.sourceDefinitionId === definition.id &&
          effect.subroutineIndex === index,
      );
      if (resolvedEffect)
        resolvedEffect.runnerForgoneActionOrdinal = runnerForgoneActionOrdinal;
    }
    if (
      subroutine.type === "corp_pay_to_end_run" ||
      subroutine.type === "corp_pay_to_redirect_or_jack_out"
    ) {
      if (!legalAction) throw Error("corp_paid_run_subroutine_action_missing");
      if (openCorpPaidRunSubroutine(state, subroutine, index, legalAction))
        return;
    }
    if (subroutine.type === "corp_optional_paid_same_fort_advancement") {
      if (!legalAction) throw Error("printed_fort_advance_action_missing");
      if (openPrintedFortAdvance(state, subroutine, index, legalAction)) return;
    }
    if (subroutine.type === "corp_optional_draw") {
      if (!legalAction) throw Error("printed_optional_draw_action_missing");
      resolvePrintedOptionalDraw(state, subroutine, index, legalAction);
      return;
    }
    if (subroutine.type === "roll_below_runner_icebreaker_counter_to_end_run") {
      const successCount = dieEndRunSuccessCount(subroutine);
      const dieRoll = host.callbacks.rollDeterministicDie([
        66,
        run.runId,
        run.encounteredIceId,
        index,
      ]);
      const endedRun = dieRoll <= successCount;
      appendResolvedSubroutineEffect(
        legalAction,
        definition,
        index,
        subroutine,
        undefined,
        { dieRoll, endedRun },
      );
      if (!run.resolvedSubroutineIndexes.includes(index))
        run.resolvedSubroutineIndexes.push(index);
      if (endedRun) {
        ended = true;
        break;
      }
      continue;
    }
    if (subroutine.type === "roll_die_credit_or_optional_draw") {
      if (!legalAction) throw Error("printed_die_reward_action_missing");
      if (resolvePrintedDieReward(state, subroutine, index, legalAction))
        return;
      if (state.pendingChoice || state.winner) return;
    }
    if (subroutine.type === "initiate_trace") {
      startTraceFromPrintedSubroutine(
        host.encounter.printedEffectHost(legalAction),
        {
          sourceCardInstanceId: run.encounteredIceId,
          subroutineIndex: index,
          subroutine,
          legalAction,
        },
      );
      return;
    }
    if (subroutine.type === "do_damage") {
      const damageResult = resolvePrintedDamageSubroutine(
        host.encounter.printedEffectHost(legalAction),
        {
          definition,
          subroutine,
          subroutineIndex: index,
          damageSummaries,
          legalAction,
        },
      );
      if (damageResult.suspended) return;
      if (state.winner) return;
      if (subroutine.endRunAfterDamage === true) {
        appendResolvedSubroutineEffect(
          legalAction,
          definition,
          index,
          subroutine,
          undefined,
          { endedRun: true },
        );
        ended = true;
        break;
      }
    }
    if (subroutine.type === "random_damage") {
      const damageResult = resolvePrintedRandomDamageSubroutine(
        host.encounter.printedEffectHost(legalAction),
        {
          definition,
          subroutine,
          subroutineIndex: index,
          damageSummaries,
          legalAction,
        },
      );
      if (damageResult.suspended) return;
      if (state.winner) return;
    }
    const nonTraceResult = resolveEncounterPrintedNonTraceEffect(
      printedNonTraceHost,
      {
        definition,
        subroutine,
        subroutineIndex: index,
        legalAction,
        paidPayOrEndRunIndexes,
        paidPayOrTrashProgramIndexes,
      },
    );
    if (nonTraceResult.suspended) return;
    if (nonTraceResult.runRedirected) return;
    if (!state.run) return;
    if (nonTraceResult.runShouldEnd) ended = true;
    const specialWindow = resolveEncounterSpecialWindowSubroutine(
      host.encounter.specialWindowHost(),
      { definition, subroutine, subroutineIndex: index, legalAction },
    );
    const specialWindowDieRoll =
      "dieRoll" in specialWindow && typeof specialWindow.dieRoll === "number"
        ? specialWindow.dieRoll
        : undefined;
    if (specialWindow.handled && specialWindowDieRoll !== undefined) {
      appendResolvedSubroutineEffect(
        legalAction,
        definition,
        index,
        subroutine,
        undefined,
        { dieRoll: specialWindowDieRoll },
      );
    }
    if (specialWindow.suspended) return;
    if (!run.resolvedSubroutineIndexes.includes(index))
      run.resolvedSubroutineIndexes.push(index);
    if (index === payOrDecisionSubroutineIndex) break;
  }
  ended = appendUnpaidPayOrEndRunEffects({
    definition,
    subroutines,
    legalAction,
    payOrEndRunIndexesForThisContinue,
    paidPayOrEndRunIndexes,
    ended,
  }).ended;
  if (state.winner) return;
  if (
    !ended &&
    subroutines.some(
      (candidate, candidateIndex) =>
        !subroutineIsUnavailable(run, candidateIndex) &&
        !trodeSetIgnoresSubroutine(state, definition, candidate),
    )
  )
    return;
  const encounteredIceId = run.encounteredIceId;
  const postEncounterDamage = resolvePostEncounterNetDamage(
    host.encounter.resolutionHost(),
    {
      subroutines,
      damageSummaries,
      legalAction,
      createDamageImminentEvent: (input) =>
        host.damage.createDamageImminentEvent(input),
      openDamageResolutionWindow: (event, action) =>
        host.damage.openDamageResolutionWindow(event, action),
      resolveDamageImminentEvent: (event) =>
        host.damage.resolveDamageImminentEvent(event),
      setDamagePayload: (summary) => {
        if (legalAction) host.damage.setDamagePayload(legalAction, summary);
      },
    },
  );
  if (postEncounterDamage.suspended) return;
  if (state.winner) return;
  applyEncounterCompletionIceCounters(state, subroutines, legalAction);
  cleanupEncounterDurationMarkers(host.encounter.resolutionHost(), legalAction);
  host.cleanup.resetBreakerStrength();
  if (ended) {
    host.callbacks.finishRun(false, legalAction);
    return;
  }
  applyBartmossPostEncounterTrigger(host, run, legalAction);
  markUsedIcebreakersAfterEncounter(state, legalAction);
  movePastCurrentIce(host.movement.host(), legalAction);
  if (
    encounteredIceId &&
    !state.run?.corpPostPassIceReturnToHq &&
    !state.strengthCounterTransfer
  )
    finalizeDelayedSuccessfulRunAfterPassedIce(
      host.encounter.successfulRunInterventionHost(),
      encounteredIceId,
      legalAction,
    );
}

function currentRunnerForgoneActionOrdinal(
  state: GameState,
): number | undefined {
  const clicksBefore = Math.max(0, Math.floor(state.runner.clicks));
  if (clicksBefore <= 0) return undefined;
  const baseActionCount = Math.max(
    0,
    Math.floor(state.runnerActionsPerTurnOverride ?? 4),
  );
  const turnActionCapacity = Math.max(baseActionCount, clicksBefore);
  return turnActionCapacity - clicksBefore + 1;
}

function applyBartmossPostEncounterTrigger(
  host: RunContinuationExecutionHost,
  run: ActiveRun,
  legalAction?: LegalAction,
): void {
  const usedBreakerIds = run.bartmossUsedBreakerIdsThisEncounter?.slice() ?? [];
  if (usedBreakerIds.length === 0) return;
  const encounteredIceId = run.encounteredIceId ?? "unknown_ice";
  const outcomes: Array<{
    breakerId: CardInstanceId;
    die: number;
    trashed: boolean;
  }> = [];
  for (const breakerId of usedBreakerIds) {
    if (!host.state.runner.rig.programs.includes(breakerId)) continue;
    const sourceDefinitionId =
      host.callbacks.icebreakerSpecialSourceDefinitionId(
        breakerId,
        "bartmoss_post_encounter_self_trash_check",
      );
    if (!sourceDefinitionId) continue;
    const die = host.callbacks.rollDeterministicDie([
      19,
      sourceDefinitionId,
      run.runId,
      encounteredIceId,
      breakerId,
    ]);
    const trashed = die === 1;
    if (trashed) host.callbacks.trashRunnerInstalledProgram(breakerId);
    outcomes.push({ breakerId, die, trashed });
  }
  if (legalAction && outcomes.length > 0) {
    legalAction.payload = {
      ...(legalAction.payload ?? {}),
      bartmossPostEncounterChecked: true,
      bartmossPostEncounterOutcomes: outcomes
        .map(
          (outcome) =>
            `${outcome.breakerId}:${outcome.die}:${outcome.trashed ? "trashed" : "survived"}`,
        )
        .join(","),
    };
  }
}

function assertRequiredHostGroups(host: RunContinuationExecutionHost): void {
  for (const group of [
    "state",
    "cards",
    "encounter",
    "movement",
    "damage",
    "cleanup",
    "callbacks",
  ] as const) {
    if (!host[group])
      throw new Error(`RunContinuationExecutionHost missing group: ${group}`);
  }
}

function mustRun(state: GameState): ActiveRun {
  if (!state.run) throw new Error("Es läuft kein Run.");
  return state.run;
}
