import { openTraceStartReaction } from "../trace/trace-start-reaction";
import type { RandomPurpose } from "@netgrid/shared";
import {
  type CardDefinition,
  type CardInstanceId,
  type ChoiceRequest,
  type CounterType,
  type DamageType,
  type DamageRandomSource,
  type GameState,
  type ImminentEvent,
  type LegalAction,
  type SubroutineDefinition,
  type TraceId,
  type TraceHardwareOrigin,
  type TraceSuccessEffect,
  type ServerId,
} from "@netgrid/shared";
import { cardImplementationForDefinitionId } from "../../card-implementations/registry";
import { describeTraceResultFromTrace } from "../trace/trace-result";
import { traceRulesDefinitionForState } from "../trace/trace-rules-profile";
import { validatedEncounterTemporaryTraceCreditRemainder } from "../trace/encounter-temporary-trace-credits";
import { returnUnusedCorpTraceWindowCredits } from "../trace/temporary-trace-credit-lifecycle";
import { credits, spendCredits } from "../state/economy-mutation";
import {
  appendResolvedSubroutineEffect,
  type DamageSummary,
} from "./encounter-resolution";
import { requireSubroutineProvenance } from "../../ability-engine/subroutine-provenance";

type ActiveRun = NonNullable<GameState["run"]>;
type CurrentTrace = NonNullable<GameState["trace"]>;

export type EncounterPrintedEffectHost = {
  state: GameState;
  callbacks: {
    settlePaidBreakerCountertrace?: (
      trace: CurrentTrace,
      successful: boolean,
      action: LegalAction,
    ) => void;
    addCardCounter: (
      cardId: CardInstanceId,
      counterType: CounterType,
      amount: number,
    ) => void;
    addCorpTraceCounterPoolCounters: () => number;
    addRunnerTagsWithPrevention: (
      legalAction: LegalAction,
      amount: number,
      source: string,
    ) => boolean;
    calculateRunnerLink: () => number;
    cardCounter: (cardId: CardInstanceId, counterType: CounterType) => number;
    createDamageImminentEvent: (request: {
      damageId: string;
      damageType: DamageType;
      amount: number;
      source: string;
      randomSource: DamageRandomSource;
    }) => ImminentEvent;
    definitionFor: (cardId: CardInstanceId) => CardDefinition;
    ensureRunnerTurnFlags: () => NonNullable<GameState["runnerTurnFlags"]>;
    finishRun: (successful: boolean, legalAction: LegalAction) => void;
    corpTraceCounterPoolTotal: () => number;
    recurringTraceCreditPoolTotal: () => number;
    openEventModificationWindow: (
      event: ImminentEvent,
      legalAction: LegalAction,
    ) => boolean;
    openReplacementWindow: (
      event: ImminentEvent,
      legalAction: LegalAction,
    ) => boolean;
    openDamageResolutionWindow: (
      event: ImminentEvent,
      legalAction: LegalAction,
    ) => boolean;
    fortTraceBitPoolSource: () =>
      | { cardId: CardInstanceId; serverId: Exclude<ServerId, "new_remote"> }
      | undefined;
    rabbitTraceLimitReductionForIceTrace: () => number;
    resolveDamageImminentEvent: (event: ImminentEvent) => DamageSummary;
    resolveTraceHardwareWreckerSuccess: (
      origin: TraceHardwareOrigin,
      sourceCardInstanceId: CardInstanceId,
      legalAction: LegalAction,
    ) => { payload: Record<string, unknown>; suspended: boolean };
    resolveTraceTrashRunnerResourceSuccess: (
      sourceDefinitionId: number,
      sourceCardInstanceId: CardInstanceId,
      traceId: TraceId,
      targetCardId: CardInstanceId,
    ) => Record<string, unknown>;
    resolveTraceSuccessTrashProgramSubroutine: (
      trace: CurrentTrace,
      legalAction: LegalAction,
    ) => { suspended: boolean };
    rollDie?: (purpose: RandomPurpose) => number;
    setDamagePayload: (summary: DamageSummary) => void;
    supportsTraceSuccessEffect: (effect: TraceSuccessEffect) => boolean;
    traceBidChoice: (
      side: "corp" | "runner",
      traceId: TraceId,
      prompt: string,
      maxBid: number,
    ) => ChoiceRequest;
  };
};

export type EncounterPrintedEffectResult = {
  handled: boolean;
  suspended?: boolean;
  stateChanged?: boolean;
};

export type PrintedDamageResult = EncounterPrintedEffectResult & {
  damageSummary?: DamageSummary;
  damageType?: DamageType;
  damageAmount?: number;
  dieRoll?: number;
};

export type PrintedTraceStartResult = EncounterPrintedEffectResult & {
  traceId?: TraceId;
  traceLimit?: number;
  corpBidMax?: number;
};

export type TraceSuccessFollowupResult = EncounterPrintedEffectResult & {
  traceSuccessful?: boolean;
  tagsAdded?: number;
  hackerTrackerCountersAdded?: number;
  runnerRunEnded?: boolean;
  runnerRunLockCreditCost?: number;
  payload: Record<string, unknown>;
};

export function encounterPrintedEffectHost(
  state: GameState,
  callbacks: EncounterPrintedEffectHost["callbacks"],
): EncounterPrintedEffectHost {
  return { state, callbacks };
}

export function resolvePrintedDamageSubroutine(
  host: EncounterPrintedEffectHost,
  options: {
    definition: CardDefinition;
    subroutine: SubroutineDefinition;
    subroutineIndex: number;
    damageSummaries: DamageSummary[];
    legalAction?: LegalAction | undefined;
  },
): PrintedDamageResult {
  if (options.subroutine.type !== "do_damage") return { handled: false };
  const state = host.state;
  const run = mustRun(state);
  const { definition, subroutine, subroutineIndex, legalAction } = options;
  const damageType = subroutine.damageType ?? "net";
  const preventable = subroutine.preventable !== false;
  if (
    subroutine.derivedAmount?.kind === "relative_ice_dynamic_damage" &&
    subroutine.amount === undefined
  )
    throw new Error("runtime_unresolved_derived_damage_subroutine");
  if (subroutine.damagePerRunnerIcebreakerCounter !== undefined)
    throw Error("runtime_unresolved_counter_scaled_damage_subroutine");
  const printedAmount = subroutine.amount ?? 1;
  const apNetDamageReducerSourceDefinitionId =
    runnerApNetDamageReducerSourceDefinitionId(host);
  const microtechApNetReduction =
    preventable &&
    damageType === "net" &&
    printedAmount > 1 &&
    cardHasSubtype(definition, "ap") &&
    apNetDamageReducerSourceDefinitionId !== undefined;
  const damageAmount = microtechApNetReduction ? 1 : printedAmount;
  if (damageAmount <= 0) {
    if (!run.resolvedSubroutineIndexes.includes(subroutineIndex))
      run.resolvedSubroutineIndexes.push(subroutineIndex);
    return {
      handled: true,
      damageType,
      damageAmount: 0,
      stateChanged: true,
    };
  }
  const event = host.callbacks.createDamageImminentEvent({
    damageId: `${run.runId}.${run.encounteredIceId}.${subroutineIndex}`,
    damageType,
    amount: damageAmount,
    source: `subroutine:${definition.id}:${subroutine.id}`,
    randomSource: [
      "s",
      run.runId,
      run.encounteredIceId!,
      requireSubroutineProvenance(subroutine),
    ],
  });
  if (!preventable) event.payload.cannotBePrevented = true;
  if (microtechApNetReduction && legalAction) {
    legalAction.payload = {
      ...(legalAction.payload ?? {}),
      runnerHardwareAbility: "runner_hardware_ap_net_damage_reduction",
      sourceDefinitionId: apNetDamageReducerSourceDefinitionId,
      printedDamageAmount: printedAmount,
      damageAmount,
    };
  }
  if (
    preventable &&
    legalAction &&
    host.callbacks.openDamageResolutionWindow(event, legalAction)
  ) {
    if (!run.resolvedSubroutineIndexes.includes(subroutineIndex))
      run.resolvedSubroutineIndexes.push(subroutineIndex);
    return {
      handled: true,
      suspended: true,
      damageType,
      damageAmount,
      stateChanged: true,
    };
  }
  const summary = host.callbacks.resolveDamageImminentEvent(event);
  options.damageSummaries.push(summary);
  appendResolvedSubroutineEffect(
    legalAction,
    definition,
    subroutineIndex,
    subroutine,
    summary,
  );
  if (legalAction)
    host.callbacks.setDamagePayload(
      aggregateDamageSummaries(options.damageSummaries),
    );
  // Damage has resolved before a later subroutine can suspend the encounter
  // (for example a following printed trace). Record that immediately so the
  // continuation cannot resolve the same damage subroutine a second time.
  if (!run.resolvedSubroutineIndexes.includes(subroutineIndex))
    run.resolvedSubroutineIndexes.push(subroutineIndex);
  return {
    handled: true,
    damageSummary: summary,
    suspended: !!host.state.pendingChoice,
    damageType,
    damageAmount,
    stateChanged: true,
  };
}

function runnerApNetDamageReducerSourceDefinitionId(
  host: EncounterPrintedEffectHost,
): number | undefined {
  return host.state.runner.rig.hardware
    .map((cardId) => host.callbacks.definitionFor(cardId))
    .find(
      (definition) =>
        cardImplementationForDefinitionId(definition.id)?.runnerUtilityLongtail
          ?.kind === "access_point_subroutine_modifier",
    )?.id;
}

export function resolvePrintedRandomDamageSubroutine(
  host: EncounterPrintedEffectHost,
  options: {
    definition: CardDefinition;
    subroutine: SubroutineDefinition;
    subroutineIndex: number;
    damageSummaries: DamageSummary[];
    legalAction?: LegalAction | undefined;
  },
): PrintedDamageResult {
  if (options.subroutine.type !== "random_damage") return { handled: false };
  const state = host.state;
  const run = mustRun(state);
  const { definition, subroutine, subroutineIndex, legalAction } = options;
  const dieFaces = subroutine.dieFaces ?? 6;
  if (dieFaces !== 6)
    throw new Error("Gedruckter Zufallsschaden unterstützt nur W6.");
  const dieRoll = rollDie(host, [
    16,
    run.runId,
    run.encounteredIceId!,
    subroutineIndex,
  ]);
  const damageOnResults = subroutine.damageOnResults ?? [1];
  const damageApplies = damageOnResults.includes(dieRoll);
  legalActionPayload(legalAction, {
    printedRandomDamageDieRoll: dieRoll,
    printedRandomDamageApplies: damageApplies,
    printedRandomDamageResults: damageOnResults.join(","),
  });
  if (!damageApplies) {
    if (!run.resolvedSubroutineIndexes.includes(subroutineIndex))
      run.resolvedSubroutineIndexes.push(subroutineIndex);
    appendResolvedSubroutineEffect(
      legalAction,
      definition,
      subroutineIndex,
      subroutine,
      undefined,
      { dieRoll, randomDamageApplied: false },
    );
    const gainOnOtherResults = subroutine.corpCreditsOnOtherResults;
    if (gainOnOtherResults !== undefined) {
      if (!Number.isSafeInteger(gainOnOtherResults) || gainOnOtherResults < 0)
        throw Error("printed_random_damage_credit_amount_invalid");
      const sourceCardId = run.encounteredIceId!;
      const gain = credits(state, "corp", gainOnOtherResults, {
        kind: "subroutine",
        sourceCardId,
        sourceDefinitionId: definition.id,
        reason: "printed_die_credit_or_damage",
      });
      if (legalAction && !state.pendingCorpCreditGainReplacement)
        (legalAction.resolvedEffects ??= []).push({
          effectId: `die-credit:${run.runId}:${subroutineIndex}:${sourceCardId}`,
          kind: "gain_credits",
          visibility: "public",
          side: "corp",
          amount: gain.creditedAmount,
          sourceCardInstanceId: sourceCardId,
          sourceDefinitionId: definition.id,
        });
    }
    return {
      handled: true,
      ...(state.pendingChoice ? { suspended: true } : {}),
      dieRoll,
      damageType: subroutine.damageType ?? "net",
      damageAmount: 0,
      stateChanged: true,
    };
  }

  const damageType = subroutine.damageType ?? "net";
  const damageAmount = Math.max(0, Math.floor(subroutine.amount ?? 1));
  if (damageAmount <= 0) {
    if (!run.resolvedSubroutineIndexes.includes(subroutineIndex))
      run.resolvedSubroutineIndexes.push(subroutineIndex);
    return {
      handled: true,
      dieRoll,
      damageType,
      damageAmount: 0,
      stateChanged: true,
    };
  }
  const event = host.callbacks.createDamageImminentEvent({
    damageId: `${run.runId}.${run.encounteredIceId}.${subroutineIndex}.random_damage`,
    damageType,
    amount: damageAmount,
    source: `subroutine:${definition.id}:${subroutine.id}:random_damage`,
    randomSource: [
      "s",
      run.runId,
      run.encounteredIceId!,
      requireSubroutineProvenance(subroutine),
    ],
  });
  if (
    legalAction &&
    host.callbacks.openDamageResolutionWindow(event, legalAction)
  ) {
    if (!run.resolvedSubroutineIndexes.includes(subroutineIndex))
      run.resolvedSubroutineIndexes.push(subroutineIndex);
    return {
      handled: true,
      suspended: true,
      dieRoll,
      damageType,
      damageAmount,
      stateChanged: true,
    };
  }
  const summary = host.callbacks.resolveDamageImminentEvent(event);
  options.damageSummaries.push(summary);
  appendResolvedSubroutineEffect(
    legalAction,
    definition,
    subroutineIndex,
    subroutine,
    summary,
    { dieRoll, randomDamageApplied: true },
  );
  if (legalAction)
    host.callbacks.setDamagePayload(
      aggregateDamageSummaries(options.damageSummaries),
    );
  if (!run.resolvedSubroutineIndexes.includes(subroutineIndex))
    run.resolvedSubroutineIndexes.push(subroutineIndex);
  return {
    handled: true,
    damageSummary: summary,
    suspended: !!host.state.pendingChoice,
    dieRoll,
    damageType,
    damageAmount,
    stateChanged: true,
  };
}

export function startTraceFromPrintedSubroutine(
  host: EncounterPrintedEffectHost,
  options: {
    sourceCardInstanceId: CardInstanceId;
    subroutineIndex: number;
    subroutine: SubroutineDefinition;
    legalAction?: LegalAction | undefined;
  },
): PrintedTraceStartResult {
  const { state } = host;
  const { sourceCardInstanceId, subroutineIndex, subroutine, legalAction } =
    options;
  if (subroutine.type !== "initiate_trace") return { handled: false };
  if (state.trace || state.pendingChoice)
    throw new Error("Es ist bereits ein Trace oder eine Choice offen.");
  const traceLimit = subroutine.traceLimit;
  if (
    typeof traceLimit !== "number" ||
    !Number.isInteger(traceLimit) ||
    traceLimit < 0
  )
    throw new Error("Trace-Limit ist ungueltig.");
  const successEffect = subroutine.traceSuccessEffect;
  if (
    !successEffect ||
    !host.callbacks.supportsTraceSuccessEffect(successEffect)
  )
    throw new Error("Dieser Trace-Effekt ist nicht freigegeben.");

  const run = mustRun(state);
  const matchingEncounterTemporaryTraceCreditGrant =
    run.encounterTemporaryTraceCredits?.sourceIceId === sourceCardInstanceId
      ? run.encounterTemporaryTraceCredits
      : undefined;
  const encounterTemporaryTraceCredits =
    matchingEncounterTemporaryTraceCreditGrant === undefined
      ? 0
      : validatedEncounterTemporaryTraceCreditRemainder(
          matchingEncounterTemporaryTraceCreditGrant,
        );
  run.traceAttemptedThisRun = true;
  if (!run.resolvedSubroutineIndexes.includes(subroutineIndex))
    run.resolvedSubroutineIndexes.push(subroutineIndex);
  const sourceDefinition = host.callbacks.definitionFor(sourceCardInstanceId);
  const traceId = state.stateVersion + 1;
  const fortTraceBitPoolSource = host.callbacks.fortTraceBitPoolSource();
  const fortTraceBits = fortTraceBitPoolSource
    ? host.callbacks.cardCounter(fortTraceBitPoolSource.cardId, "bit")
    : 0;
  const baseCorpBidMax =
    state.corp.credits +
    encounterTemporaryTraceCredits +
    host.callbacks.corpTraceCounterPoolTotal() +
    host.callbacks.recurringTraceCreditPoolTotal() +
    fortTraceBits;
  const rabbitTraceLimitReduction =
    host.callbacks.rabbitTraceLimitReductionForIceTrace();
  const effectiveBaseTraceLimit = Math.max(
    0,
    traceLimit - rabbitTraceLimitReduction,
  );
  const corpTraceCounterPool = host.callbacks.corpTraceCounterPoolTotal();
  const rules = traceRulesDefinitionForState(state);
  const corpBidMax =
    rules.corpBidLimitMode === "payment_capacity"
      ? baseCorpBidMax
      : Math.min(
          baseCorpBidMax,
          effectiveBaseTraceLimit + corpTraceCounterPool,
        );
  state.trace = {
    traceId,
    sourceRunId: run.runId,
    sourceCardInstanceId,
    sourceDefinitionId: sourceDefinition.id,
    traceRulesProfile: rules.profile,
    subroutineIndex,
    traceLimit,
    effectiveTraceLimit: effectiveBaseTraceLimit,
    corpBidMax,
    ...(rabbitTraceLimitReduction > 0 ? { rabbitTraceLimitReduction } : {}),
    ...(fortTraceBitPoolSource
      ? {
          fortTraceBitPoolSourceCardInstanceId: fortTraceBitPoolSource.cardId,
          fortTraceBitPoolServerId: fortTraceBitPoolSource.serverId,
        }
      : {}),
    ...(encounterTemporaryTraceCredits > 0
      ? {
          encounterTemporaryTraceCreditSourceIceId: sourceCardInstanceId,
          encounterTemporaryTraceCreditSourceDefinitionId: sourceDefinition.id,
        }
      : {}),
    status: "corp_bid",
    successEffect,
  };
  if (!openTraceStartReaction(state, legalAction)) {
    state.pendingChoice = {
      ...host.callbacks.traceBidChoice(
        "corp",
        traceId,
        rules.resolutionMode === "hidden_commit_reveal"
          ? `Verdecktes Korp-Gebot wählen (Trace-Limit ${effectiveBaseTraceLimit})`
          : `Offenes Korp-Payment wählen (Basisstärke ${traceLimit})`,
        corpBidMax,
      ),
      visibility:
        rules.resolutionMode === "hidden_commit_reveal"
          ? "hidden_info_barrier"
          : "public",
    };
    state.activeSide = "corp";
    state.timingPoint = "run.encounter_ice";
  }
  if (legalAction) {
    legalAction.payload = {
      ...(legalAction.payload ?? {}),
      traceStarted: true,
      traceStartReactionOpened: state.trace?.status === "start_reaction",
      traceId,
      traceSourceRunId: run.runId,
      sourceCardId: sourceCardInstanceId,
      sourceDefinitionId: sourceDefinition.id,
      traceLimit,
      effectiveTraceLimit: effectiveBaseTraceLimit,
      traceRulesProfile: rules.profile,
      corpBidMax,
      ...(rabbitTraceLimitReduction > 0 ? { rabbitTraceLimitReduction } : {}),
      ...(fortTraceBitPoolSource
        ? {
            fortTraceBitPoolAvailable: fortTraceBits,
            fortTraceBitPoolServerId: fortTraceBitPoolSource.serverId,
            sourceDefinitionId: sourceDefinition.id,
          }
        : {}),
      ...(encounterTemporaryTraceCredits > 0
        ? {
            temporaryTraceCreditsAvailable: encounterTemporaryTraceCredits,
            temporaryTraceCreditsSourceDefinitionId: sourceDefinition.id,
          }
        : {}),
    };
  }
  return {
    handled: true,
    suspended: true,
    traceId,
    traceLimit,
    corpBidMax,
    stateChanged: true,
  };
}

export function applyPrintedTraceSuccessFollowups(
  host: EncounterPrintedEffectHost,
  options: {
    trace: CurrentTrace;
    traceStep: "start_reaction" | "runner_bid" | "post_bid_link";
    legalAction: LegalAction;
    runnerLinkFallback?: number;
    extraPayload?: Record<string, unknown> | undefined;
    effectCancelled?: boolean;
    additionalTagAmount?: number | undefined;
    deletePendingChoice?: boolean | undefined;
    programTrashChoiceResolved?: boolean | undefined;
  },
): TraceSuccessFollowupResult {
  const { state } = host;
  const { trace, traceStep, legalAction } = options;
  const runOrigin =
    trace.sourceRunId === undefined
      ? {}
      : { traceSourceRunId: trace.sourceRunId };
  const beforePayments = traceStep === "start_reaction";
  if (beforePayments && trace.successful !== false)
    throw new Error(
      "Trace begin completion requires its explicit unsuccessful final result.",
    );
  // This outcome never selected a Link source or made a payment. Do not query
  // private, unselected Link data or manufacture a numeric payment descriptor.
  const result = beforePayments
    ? undefined
    : describeTraceResultFromTrace(trace, {
        runnerLinkFallback:
          options.runnerLinkFallback ?? host.callbacks.calculateRunnerLink(),
      });
  const successful = beforePayments ? false : result!.successful;
  const traceOrigin = {
    traceId: trace.traceId,
    ...runOrigin,
    sourceDefinitionId: trace.sourceDefinitionId,
    traceSuccessful: successful,
  };
  // Publish the settlement with the action that paid, even if an effect pauses.
  const traceOutcome = {
    ...traceOrigin,
    traceStep,
    traceLimit: trace.traceLimit,
    ...(result
      ? {
          corpBid: result.corpBid,
          traceValue: result.traceValue,
          runnerLink: result.runnerLink,
          runnerBid: result.runnerBid,
          runnerStrength: result.runnerStrength,
        }
      : {}),
    ...(options.extraPayload ?? {}),
    ...(traceStep === "post_bid_link"
      ? { postBidTraceLinkBonus: trace.postBidLinkBonus ?? 0 }
      : {}),
  };
  if (
    successful &&
    trace.successEffect.type === "end_run_trash_program_and_run_lock" &&
    !options.programTrashChoiceResolved
  ) {
    state.trace = { ...trace, status: "trace_success_program_trash" };
    if (options.deletePendingChoice) delete state.pendingChoice;
    if (state.run) host.callbacks.finishRun(false, legalAction);
    const trashChoice =
      host.callbacks.resolveTraceSuccessTrashProgramSubroutine(
        trace,
        legalAction,
      );
    if (trashChoice.suspended) {
      legalAction.payload = { ...legalAction.payload, ...traceOutcome };
      state.pendingTraceProgramTrashContinuation = {
        traceId: trace.traceId,
        traceStep,
        ...(options.additionalTagAmount !== undefined
          ? { additionalTagAmount: options.additionalTagAmount }
          : {}),
      };
      return {
        handled: true,
        suspended: true,
        traceSuccessful: true,
        tagsAdded: 0,
        hackerTrackerCountersAdded: 0,
        runnerRunEnded: true,
        runnerRunLockCreditCost: 0,
        payload: legalAction.payload,
        stateChanged: true,
      };
    }
  }
  const tagAmount =
    traceSuccessTagAmount(trace.successEffect, successful, result) +
    (successful ? Math.max(0, options.additionalTagAmount ?? 0) : 0);
  const hackerTrackerCountersAdded =
    host.callbacks.addCorpTraceCounterPoolCounters();
  const trackerGain =
    hackerTrackerCountersAdded > 0
      ? {
          hackerTrackerCountersAdded,
          traceHostedCreditsAdded: hackerTrackerCountersAdded,
        }
      : {};
  const traceAvoidReward = successful
    ? { amount: 0, sourceDefinitionIds: [] as CardDefinition["id"][] }
    : applyTraceAvoidRewards(host, trace);
  let runnerRunLockCreditCost = 0;
  let runnerRunEnded = false;
  let traceDamagePayload: Record<string, unknown> = {};
  let temporaryTraceCreditReturnPayload: Record<
    string,
    string | number | boolean
  > = {};
  let traceHardwareWreckerPayload: Record<string, unknown> = {};
  let traceResourceTrashPayload: Record<string, unknown> = {};
  let traceCounterPayload: Record<string, string | number> = {};
  if (successful && trace.successEffect.type === "add_counter")
    traceCounterPayload = applyTraceCounterSuccess(host, trace.successEffect);
  if (
    successful &&
    trace.successEffect.type === "trash_runner_resource_and_add_tag"
  ) {
    traceResourceTrashPayload =
      host.callbacks.resolveTraceTrashRunnerResourceSuccess(
        trace.sourceDefinitionId,
        trace.sourceCardInstanceId,
        trace.traceId,
        trace.successEffect.targetCardInstanceId,
      );
  }
  if (
    successful &&
    (trace.successEffect.type === "end_run_and_run_lock" ||
      trace.successEffect.type === "end_run_trash_program_and_run_lock")
  ) {
    runnerRunLockCreditCost = trace.successEffect.amount;
    host.callbacks.ensureRunnerTurnFlags().runnerRunLockCreditCost =
      runnerRunLockCreditCost;
    runnerRunEnded = true;
  }
  if (successful && trace.successEffect.type === "net_damage") {
    const damageAmount = Math.max(0, Math.floor(trace.successEffect.amount));
    const event = host.callbacks.createDamageImminentEvent({
      damageId: `${trace.traceId}.success.net_damage`,
      damageType: "net",
      amount: damageAmount,
      source: `trace:${trace.sourceDefinitionId}:${trace.traceId}`,
      randomSource: ["c", trace.sourceDefinitionId, trace.sourceCardInstanceId],
    });
    if (options.deletePendingChoice) delete state.pendingChoice;
    temporaryTraceCreditReturnPayload =
      returnUnusedCorpTraceWindowCredits(state);
    delete state.trace;
    if (host.callbacks.openDamageResolutionWindow(event, legalAction)) {
      legalAction.payload = {
        ...(legalAction.payload ?? {}),
        ...traceOutcome,
        ...trackerGain,
        traceNetDamageAmount: damageAmount,
        damagePreventionWindowOpened: true,
        ...temporaryTraceCreditReturnPayload,
      };
      return {
        handled: true,
        suspended: true,
        traceSuccessful: true,
        tagsAdded: 0,
        hackerTrackerCountersAdded,
        runnerRunEnded,
        runnerRunLockCreditCost,
        payload: legalAction.payload,
        stateChanged: true,
      };
    }
    const summary = host.callbacks.resolveDamageImminentEvent(event);
    host.callbacks.setDamagePayload(summary);
    traceDamagePayload = {
      traceNetDamageAmount: damageAmount,
      damageType: summary.damageType,
      damageAmount: summary.amount,
      cardsTrashed: summary.cardsTrashed,
      flatline: summary.flatline,
      ...(summary.coreDamageAfter !== undefined
        ? { coreDamageAfter: summary.coreDamageAfter }
        : {}),
      ...(summary.runnerMaxHandSizeAfter !== undefined
        ? { runnerMaxHandSizeAfter: summary.runnerMaxHandSizeAfter }
        : {}),
    };
  }
  if (options.deletePendingChoice) delete state.pendingChoice;
  if (state.trace)
    temporaryTraceCreditReturnPayload =
      returnUnusedCorpTraceWindowCredits(state);
  delete state.trace;
  if (state.run) {
    if (trace.subroutineIndex !== undefined) {
      state.run.traceSuccessBySubroutineIndex = {
        ...(state.run.traceSuccessBySubroutineIndex ?? {}),
        [trace.subroutineIndex]: successful,
      };
    }
    if (
      successful &&
      trace.successEffect.type ===
        "end_run_trash_hardware_and_unpreventable_meat_damage"
    ) {
      if (
        trace.sourceRunId !== state.run.runId ||
        trace.subroutineIndex === undefined
      )
        throw new Error(
          "Trace-Hardware-Auswahl benötigt ihre genaue Encounter-Herkunft.",
        );
      const origin: TraceHardwareOrigin = {
        traceId: trace.traceId,
        runId: trace.sourceRunId,
        serverId: state.run.attackedServerId,
        subroutineIndex: trace.subroutineIndex,
        sourceDefinitionId: trace.sourceDefinitionId,
        printedDamageAmount: trace.successEffect.amount,
      };
      if (!state.winner && state.run)
        host.callbacks.finishRun(false, legalAction);
      const hardwareWrecker = host.callbacks.resolveTraceHardwareWreckerSuccess(
        origin,
        trace.sourceCardInstanceId,
        legalAction,
      );
      traceHardwareWreckerPayload = hardwareWrecker.payload;
      if (hardwareWrecker.suspended) {
        legalAction.payload = {
          ...(legalAction.payload ?? {}),
          ...traceOutcome,
          ...trackerGain,
          ...temporaryTraceCreditReturnPayload,
          traceSourceCardInstanceId: trace.sourceCardInstanceId,
          traceSourceSubroutineIndex: trace.subroutineIndex,
          tagsAdded: 0,
          ...traceHardwareWreckerPayload,
        };
        return {
          handled: true,
          suspended: true,
          traceSuccessful: true,
          tagsAdded: 0,
          hackerTrackerCountersAdded,
          runnerRunEnded: true,
          runnerRunLockCreditCost,
          payload: legalAction.payload,
          stateChanged: true,
        };
      }
    } else if (runnerRunEnded) {
      host.callbacks.finishRun(false, legalAction);
    } else if (
      trace.returnTimingPoint &&
      trace.returnActiveSide &&
      trace.returnPhase
    ) {
      state.timingPoint = trace.returnTimingPoint;
      state.activeSide = trace.returnActiveSide;
      state.phase = trace.returnPhase;
    } else {
      state.timingPoint = "run.encounter_ice";
      state.activeSide = "runner";
    }
  } else if (
    trace.returnTimingPoint &&
    trace.returnActiveSide &&
    trace.returnPhase
  ) {
    state.timingPoint = trace.returnTimingPoint;
    state.activeSide = trace.returnActiveSide;
    state.phase = trace.returnPhase;
  }
  const payload = {
    // Program trash resumes the effect of an already revealed trace.
    ...(options.programTrashChoiceResolved
      ? {
          ...traceOrigin,
          traceStep: "program_trash",
          // The run host requires this index before opening the program choice.
          traceSourceSubroutineIndex: trace.subroutineIndex!,
        }
      : traceOutcome),
    tagsAdded: 0,
    ...temporaryTraceCreditReturnPayload,
    ...traceCounterPayload,
    ...trackerGain,
    ...(traceAvoidReward.amount > 0
      ? {
          traceAvoidRewardCredits: traceAvoidReward.amount,
          gainedCredits: traceAvoidReward.amount,
          runnerCreditsAfter: state.runner.credits,
          traceAvoidRewardSourceDefinitionIds:
            traceAvoidReward.sourceDefinitionIds
              .sort((left, right) => left - right)
              .join(","),
        }
      : {}),
    ...(runnerRunEnded
      ? {
          fangRunEnded: true,
          runnerRunEnded: true,
          runnerRunLockCreditCost,
        }
      : {}),
    ...traceHardwareWreckerPayload,
    ...traceResourceTrashPayload,
    ...traceDamagePayload,
  };
  legalAction.payload = {
    ...(legalAction.payload ?? {}),
    ...payload,
  };
  if (trace.successEffect.type === "prevent_first_paid_break") {
    if (!host.callbacks.settlePaidBreakerCountertrace)
      throw new Error("paid_break_countertrace_runtime_host_missing");
    host.callbacks.settlePaidBreakerCountertrace(
      trace,
      successful && !options.effectCancelled,
      legalAction,
    );
  }
  if (
    successful &&
    trace.successEffect.type === "add_tag_and_counter" &&
    tagAmount > 0
  ) {
    state.pendingAddTagContinuation = {
      kind: "trace_add_counter",
      sourceDefinitionId: trace.sourceDefinitionId,
      counterType: trace.successEffect.counterType,
      counterAmount: trace.successEffect.amount,
    };
  }
  if (successful && trace.successEffect.type === "add_tags_and_lose_credits") {
    state.pendingAddTagContinuation = {
      kind: "trace_lose_credits",
      sourceDefinitionId: trace.sourceDefinitionId,
      amount: trace.successEffect.creditAmount,
    };
  }
  const tagPreventionWindowOpened =
    tagAmount > 0
      ? host.callbacks.addRunnerTagsWithPrevention(
          legalAction,
          tagAmount,
          `trace:${trace.sourceDefinitionId}:${trace.traceId}`,
        )
      : false;
  if (
    !state.winner &&
    successful &&
    trace.successEffect.type === "add_tag_and_counter" &&
    !tagPreventionWindowOpened
  ) {
    delete state.pendingAddTagContinuation;
    traceCounterPayload = applyTraceCounterSuccess(host, trace.successEffect);
    legalAction.payload = {
      ...(legalAction.payload ?? {}),
      ...traceCounterPayload,
    };
  }
  if (
    !state.winner &&
    successful &&
    trace.successEffect.type === "add_tags_and_lose_credits" &&
    !tagPreventionWindowOpened
  ) {
    delete state.pendingAddTagContinuation;
    applyPrintedTraceCreditLoss(
      state,
      trace.sourceDefinitionId,
      trace.successEffect.creditAmount,
      legalAction,
    );
  }
  const tagsAdded = Number(legalAction.payload?.tagsAdded ?? 0);
  const finalPayload = legalAction.payload ?? payload;
  return {
    handled: true,
    ...(tagPreventionWindowOpened ? { suspended: true } : {}),
    traceSuccessful: successful,
    tagsAdded,
    hackerTrackerCountersAdded,
    runnerRunEnded,
    runnerRunLockCreditCost,
    payload: finalPayload,
    stateChanged: true,
  };
}

function applyTraceAvoidRewards(
  host: EncounterPrintedEffectHost,
  trace: CurrentTrace,
): { amount: number; sourceDefinitionIds: CardDefinition["id"][] } {
  let amount = 0;
  const sourceDefinitionIds: CardDefinition["id"][] = [];
  for (const reward of trace.traceAvoidRewardUsages ?? []) {
    if (!Number.isInteger(reward.amount) || reward.amount <= 0) continue;
    amount += reward.amount;
    sourceDefinitionIds.push(reward.sourceDefinitionId);
  }
  if (amount > 0)
    credits(host.state, "runner", amount, {
      kind: "trace_effect",
      sourceDefinitionIds,
      reason: "trace_avoid_rewards",
    });
  return { amount, sourceDefinitionIds };
}

function traceSuccessTagAmount(
  successEffect: TraceSuccessEffect,
  successful: boolean,
  result: ReturnType<typeof describeTraceResultFromTrace> | undefined,
): number {
  if (!successful) return 0;
  if (!result)
    throw new Error(
      "Trace success requires its actual payment result descriptor.",
    );
  if (successEffect.type === "add_tag_and_counter")
    return successEffect.tagAmount;
  if (successEffect.type === "add_tags_and_lose_credits")
    return successEffect.tagAmount;
  if (successEffect.type === "add_tag") return successEffect.amount;
  if (successEffect.type === "add_tags_by_trace_margin_over_runner_link")
    return Math.max(0, result.traceValue - result.runnerStrength);
  if (successEffect.type === "trash_runner_resource_and_add_tag") return 1;
  return 0;
}

/** Success continuation after any ordinary tag-avoidance window; no extra payment. */
export function applyPrintedTraceCreditLoss(
  state: GameState,
  sourceDefinitionId: CardDefinition["id"],
  amount: number,
  action: LegalAction,
): void {
  if (!Number.isSafeInteger(amount) || amount <= 0)
    throw Error("trace_credit_loss_amount_invalid");
  const lost = Math.min(state.runner.credits, amount);
  spendCredits(state, "runner", lost);
  action.payload = {
    ...action.payload,
    runnerCreditsLost: lost,
    runnerCreditsAfter: state.runner.credits,
  };
  action.resolvedEffects = [
    ...(action.resolvedEffects ?? []),
    {
      effectId: `trace_success_credit_loss:${sourceDefinitionId}`,
      kind: "lose_credits",
      visibility: "public",
      side: "runner",
      sourceDefinitionId,
      amount: lost,
    },
  ];
}

function applyTraceCounterSuccess(
  host: EncounterPrintedEffectHost,
  successEffect: TraceSuccessEffect,
): Record<string, string | number> {
  if (
    successEffect.type !== "add_counter" &&
    successEffect.type !== "add_tag_and_counter"
  )
    return {};
  host.callbacks.addCardCounter(
    host.state.runner.identity,
    successEffect.counterType,
    successEffect.amount,
  );
  return {
    addedCounterAmount: successEffect.amount,
    counterType: successEffect.counterType,
    remainingCounters: host.callbacks.cardCounter(
      host.state.runner.identity,
      successEffect.counterType,
    ),
  };
}

function mustRun(state: GameState): ActiveRun {
  if (!state.run) throw new Error("Es gibt keinen aktiven Run.");
  return state.run;
}

function rollDie(
  host: EncounterPrintedEffectHost,
  purpose: RandomPurpose,
): number {
  const die = host.callbacks.rollDie?.(purpose) ?? 1;
  if (!Number.isInteger(die) || die < 1 || die > 6)
    throw new Error("Gedruckter Zufallsschaden hat einen ungültigen W6-Wurf.");
  return die;
}

function legalActionPayload(
  legalAction: LegalAction | undefined,
  payload: NonNullable<LegalAction["payload"]>,
): void {
  if (!legalAction) return;
  legalAction.payload = {
    ...(legalAction.payload ?? {}),
    ...payload,
  };
}

function aggregateDamageSummaries(summaries: DamageSummary[]): DamageSummary {
  return summaries.reduce<DamageSummary>(
    (aggregate, summary) => ({
      damageType: summary.damageType,
      amount: aggregate.amount + summary.amount,
      cardsTrashed: aggregate.cardsTrashed + summary.cardsTrashed,
      flatline: aggregate.flatline || summary.flatline,
      ...(aggregate.runnerGripBefore !== undefined
        ? { runnerGripBefore: aggregate.runnerGripBefore }
        : summary.runnerGripBefore !== undefined
          ? { runnerGripBefore: summary.runnerGripBefore }
          : {}),
      ...(summary.runnerGripAfter !== undefined
        ? { runnerGripAfter: summary.runnerGripAfter }
        : aggregate.runnerGripAfter !== undefined
          ? { runnerGripAfter: aggregate.runnerGripAfter }
          : {}),
      ...(summary.coreDamageAfter !== undefined
        ? { coreDamageAfter: summary.coreDamageAfter }
        : {}),
      ...(summary.runnerMaxHandSizeAfter !== undefined
        ? { runnerMaxHandSizeAfter: summary.runnerMaxHandSizeAfter }
        : {}),
    }),
    {
      damageType: summaries[0]?.damageType ?? "net",
      amount: 0,
      cardsTrashed: 0,
      flatline: false,
    },
  );
}

function cardHasSubtype(definition: CardDefinition, subtype: string): boolean {
  return (definition.subtypes ?? []).includes(subtype);
}
