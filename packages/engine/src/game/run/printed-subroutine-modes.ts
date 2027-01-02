import type {
  CardInstanceId,
  ChoiceRequest,
  GameState,
  LegalAction,
  PlayerAction,
  SubroutineDefinition,
} from "@netgrid/shared";
import { CARD_DEFINITIONS_BY_ID } from "../../card-definitions";
import {
  canPayMaintenanceEntryCost,
  isInstalledCorpIce,
  payMaintenanceEntryCost,
} from "../../mechanics/maintenance-state";
import { isCurrentTemporaryIceEncounter } from "../../mechanics/temporary-ice-encounter";
import { effectiveIceRunSubroutines } from "./effective-ice-run-subroutines";
import {
  subroutineIsUnavailable,
  trodeSetIgnoresSubroutine,
} from "./trode-set";
import { appendResolvedSubroutineEffect } from "./encounter-resolution";
import {
  startTraceFromPrintedSubroutine,
  type EncounterPrintedEffectHost,
} from "./encounter-printed-effects";
import {
  resolveEncounterPrintedNonTraceEffect,
  type EncounterPrintedNonTraceHost,
} from "./encounter-printed-nontrace-effects";
import {
  availableRunnerRunCredits,
  runDurationPaymentHost,
  spendRunnerRunCredits,
} from "./run-duration-payment";
import { selectedChoiceIds } from "../choices/choice-validation";
import { cloneGameStateForAction } from "../apply-action-state";
import { traceAutoSuccessSource } from "../trace/trace-auto-success";
import { installedTraceStartFailureSources } from "../trace/trace-start-reaction";
import { printedSubroutineModeOutcomeQuote } from "./printed-subroutine-mode-quotes";
import {
  definitionFor,
  runnerInstalledCardIds,
} from "../state/card-server-lookup";

type Receipt = NonNullable<ChoiceRequest["printedSubroutineResolution"]>;
export type PrintedSubroutineModeHost = {
  state: GameState;
  printedEffectHost: (action: LegalAction) => EncounterPrintedEffectHost;
  printedNonTraceHost: (action: LegalAction) => EncounterPrintedNonTraceHost;
  finishRun: (successful: boolean, action: LegalAction) => void;
};

function definition(state: GameState, sourceId: CardInstanceId) {
  const source = state.cardInstances[sourceId];
  const result = source && CARD_DEFINITIONS_BY_ID[source.definitionId];
  if (!result || result.type !== "ice")
    throw Error("printed_mode_source_definition_missing");
  return result;
}
function receiptSource(
  state: GameState,
  receipt: Receipt,
  requireOperational: boolean,
): SubroutineDefinition {
  const run = state.run,
    source = state.cardInstances[receipt.sourceCardInstanceId];
  if (
    !run ||
    run.runId !== receipt.runId ||
    run.phase !== "encounter_ice" ||
    run.encounteredIceId !== receipt.sourceCardInstanceId ||
    !Number.isSafeInteger(receipt.subroutineIndex) ||
    receipt.subroutineIndex < 0
  )
    throw Error("printed_mode_encounter_binding_stale");
  const original = receipt.originalSubroutine;
  if (
    original.type !== "choose_mode" ||
    !original.modes ||
    !CARD_DEFINITIONS_BY_ID[receipt.sourceDefinitionId]
  )
    throw Error("printed_mode_receipt_invalid");
  if (requireOperational) {
    if (
      !source ||
      source.definitionId !== receipt.sourceDefinitionId ||
      source.controller !== "corp" ||
      source.owner !== "corp" ||
      source.maintenance ||
      !(
        (source.rezzed === true &&
          isInstalledCorpIce(state, receipt.sourceCardInstanceId)) ||
        isCurrentTemporaryIceEncounter(state, receipt.sourceCardInstanceId)
      ) ||
      run.brokenSubroutineIndexes.includes(receipt.subroutineIndex) ||
      run.resolvedSubroutineIndexes.includes(receipt.subroutineIndex)
    )
      throw Error("printed_mode_source_unavailable");
    const current = effectiveIceRunSubroutines(
      state,
      receipt.sourceCardInstanceId,
      definition(state, receipt.sourceCardInstanceId),
    )[receipt.subroutineIndex];
    if (JSON.stringify(current) !== JSON.stringify(original))
      throw Error("printed_mode_subroutine_binding_stale");
  } else if (!run.resolvedSubroutineIndexes.includes(receipt.subroutineIndex))
    throw Error("printed_mode_uncommitted_payment");
  return original;
}
function modeOptions(
  state: GameState,
  receipt: Receipt,
  choiceId: string,
): ChoiceRequest["options"] {
  const original = receiptSource(state, receipt, true);
  return original
    .modes!.filter(
      (mode) =>
        mode.costs.length === 0 ||
        canPayMaintenanceEntryCost(state, receipt.sourceCardInstanceId),
    )
    .map((mode) => ({
      id: mode.id,
      value: mode.id,
      label: mode.costs.length ? "Wartungsmodus" : "Grundmodus",
      subroutineModeQuote: {
        schemaVersion: 1,
        choiceId,
        optionId: mode.id,
        stateVersion: state.stateVersion + 1,
        runId: receipt.runId,
        sourceCardInstanceId: receipt.sourceCardInstanceId,
        sourceDefinitionId: receipt.sourceDefinitionId,
        subroutineIndex: receipt.subroutineIndex,
        costs: structuredClone(mode.costs),
        subroutine: structuredClone(mode.subroutine),
        outcomeQuote: printedSubroutineModeOutcomeQuote(
          state,
          receipt.sourceCardInstanceId,
          mode,
        ),
        ...publicModeOutcomeFacts(state, receipt.sourceCardInstanceId, mode),
      },
    }));
}
function publicModeOutcomeFacts(
  state: GameState,
  sourceId: CardInstanceId,
  mode: NonNullable<SubroutineDefinition["modes"]>[number],
): {
  runnerCanPay?: boolean;
  fixedTagsOnAutomaticSuccess?: number;
  runnerHasTraceStartFailureResponse?: boolean;
} {
  const effect = mode.subroutine;
  const publicRunnerIds = runnerInstalledCardIds(state).filter(
    (id) => state.cardInstances[id]?.faceup === true,
  );
  if (
    effect.type === "end_the_run_unless_runner_pays" &&
    publicRunnerIds.length === runnerInstalledCardIds(state).length &&
    Number.isSafeInteger(effect.amount) &&
    effect.amount! > 0
  ) {
    const projected = cloneGameStateForAction(state);
    for (const cost of mode.costs) {
      if (cost.kind !== "enter_maintenance" || cost.amount !== 1)
        throw Error("printed_mode_cost_invalid");
      payMaintenanceEntryCost(projected, sourceId);
    }
    return {
      runnerCanPay:
        availableRunnerRunCredits(runDurationPaymentHost(projected)) >=
        effect.amount!,
    };
  }
  if (effect.type === "initiate_trace") {
    const response =
      publicRunnerIds.length === runnerInstalledCardIds(state).length
        ? {
            runnerHasTraceStartFailureResponse:
              installedTraceStartFailureSources(state).length > 0,
          }
        : {};
    const automatic = traceAutoSuccessSource({
      runnerInstalledCardIds: () => publicRunnerIds,
      definitionFor: (id) => definitionFor(state, id),
    });
    const success = effect.traceSuccessEffect;
    if (
      automatic &&
      (success?.type === "add_tag" ||
        success?.type === "add_tags_and_lose_credits")
    ) {
      const tags =
        success.type === "add_tag" ? success.amount : success.tagAmount;
      if (!Number.isSafeInteger(tags) || tags <= 0)
        throw Error("printed_mode_trace_tag_amount_invalid");
      return {
        fixedTagsOnAutomaticSuccess: tags + automatic.additionalTagAmount,
        ...(publicRunnerIds.length === runnerInstalledCardIds(state).length
          ? {
              runnerHasTraceStartFailureResponse:
                installedTraceStartFailureSources(state).length > 0,
            }
          : {}),
      };
    }
    return response;
  }
  return {};
}
export function openPrintedSubroutineModeChoice(
  state: GameState,
  sourceId: CardInstanceId,
  subroutineIndex: number,
  subroutine: SubroutineDefinition,
  action?: LegalAction,
): void {
  const run = state.run;
  if (
    !run ||
    state.pendingChoice ||
    state.trace ||
    subroutine.type !== "choose_mode"
  )
    throw Error("printed_mode_timing_invalid");
  const receipt: Receipt = {
    phase: "mode",
    runId: run.runId,
    sourceCardInstanceId: sourceId,
    sourceDefinitionId: definition(state, sourceId).id,
    subroutineIndex,
    originalSubroutine: structuredClone(subroutine),
  };
  const choiceId = `subroutine_mode_${run.runId}_${subroutineIndex}_${state.stateVersion + 1}`;
  const options = modeOptions(state, receipt, choiceId);
  if (options.length === 0) throw Error("printed_mode_no_legal_option");
  state.pendingChoice = {
    choiceId,
    side: "corp",
    source: "printed_subroutine.mode",
    presentationKey: "printed_subroutine_mode",
    sourceCardInstanceId: sourceId,
    sourceCardDefinitionId: receipt.sourceDefinitionId,
    printedSubroutineResolution: receipt,
    prompt: "Modus der ungebrochenen Subroutine wählen",
    kind: "select_option",
    options,
    minSelections: 1,
    maxSelections: 1,
    stateVersion: state.stateVersion + 1,
    visibility: "public",
  };
  state.activeSide = "corp";
  if (action)
    action.payload = {
      ...action.payload,
      sourceDefinitionId: receipt.sourceDefinitionId,
      subroutineModeChoiceOpened: true,
      subroutineIndex,
    };
}
function openPaymentChoice(state: GameState, receipt: Receipt): void {
  const effect = receipt.committedSubroutine;
  if (
    !effect ||
    effect.type !== "end_the_run_unless_runner_pays" ||
    !Number.isSafeInteger(effect.amount) ||
    effect.amount! <= 0
  )
    throw Error("printed_mode_payment_effect_invalid");
  const amount = effect.amount!;
  const canPay =
    availableRunnerRunCredits(runDurationPaymentHost(state)) >= amount;
  const iceDefinition = definition(state, receipt.sourceCardInstanceId);
  const encounterRemainingSubroutineIds = effectiveIceRunSubroutines(
    state,
    receipt.sourceCardInstanceId,
    iceDefinition,
  )
    .filter(
      (subroutine, index) =>
        !subroutineIsUnavailable(state.run!, index) &&
        !trodeSetIgnoresSubroutine(state, iceDefinition, subroutine),
    )
    .map((subroutine) => subroutine.id);
  const choiceId = `subroutine_payment_${receipt.runId}_${receipt.subroutineIndex}_${state.stateVersion + 1}`;
  state.pendingChoice = {
    choiceId,
    side: "runner",
    source: "printed_subroutine.payment",
    presentationKey: "printed_subroutine_payment",
    sourceCardInstanceId: receipt.sourceCardInstanceId,
    sourceCardDefinitionId: receipt.sourceDefinitionId,
    printedSubroutineResolution: receipt,
    prompt: `${amount} Credits zahlen oder den Run beenden`,
    kind: "select_option",
    options: [
      {
        id: "pay",
        label: `${amount} Credits zahlen`,
        value: true,
        selectable: canPay,
        metadata: { creditCost: amount },
        subroutineModeQuote: {
          schemaVersion: 1,
          choiceId,
          optionId: "pay",
          stateVersion: state.stateVersion + 1,
          runId: receipt.runId,
          sourceCardInstanceId: receipt.sourceCardInstanceId,
          sourceDefinitionId: receipt.sourceDefinitionId,
          subroutineIndex: receipt.subroutineIndex,
          costs: [],
          subroutine: structuredClone(effect),
          runnerCanPay: canPay,
          encounterRemainingSubroutineIds,
        },
      },
      { id: "end_run", label: "Run beenden", value: false },
    ],
    minSelections: 1,
    maxSelections: 1,
    stateVersion: state.stateVersion + 1,
    visibility: "public",
  };
  state.activeSide = "runner";
}
/** Restore the paid receipt after an automatic credit-replacement interrupt. */
export function refreshPrintedSubroutinePaymentChoice(state: GameState): void {
  const choice = state.pendingChoice;
  const receipt = choice?.printedSubroutineResolution;
  if (
    choice?.source !== "printed_subroutine.payment" ||
    receipt?.phase !== "payment"
  )
    throw Error("printed_mode_payment_refresh_binding_invalid");
  receiptSource(state, receipt, false);
  openPaymentChoice(state, receipt);
  state.pendingChoice!.choiceId = choice.choiceId;
  for (const option of state.pendingChoice!.options)
    if (option.subroutineModeQuote)
      option.subroutineModeQuote.choiceId = choice.choiceId;
}

export function resolvePrintedSubroutineChoice(
  host: PrintedSubroutineModeHost,
  action: LegalAction,
  playerAction: PlayerAction,
): void {
  const { state } = host,
    choice = state.pendingChoice,
    receipt = choice?.printedSubroutineResolution;
  if (
    !choice ||
    !receipt ||
    action.payload?.choiceId !== choice.choiceId ||
    choice.stateVersion !== state.stateVersion ||
    playerAction.side !== choice.side
  )
    throw Error("printed_mode_choice_binding_invalid");
  const ids = selectedChoiceIds(playerAction.selectedChoices);
  if (ids.length !== 1) throw Error("printed_mode_choice_amount_invalid");
  const selected = choice.options.find((option) => option.id === ids[0]);
  if (!selected || selected.selectable === false)
    throw Error("printed_mode_option_invalid");
  const original = receiptSource(state, receipt, receipt.phase === "mode");
  if (receipt.phase === "payment") {
    const effect = receipt.committedSubroutine;
    const mode = original.modes!.find(
      (mode) => mode.id === receipt.selectedModeId,
    );
    if (
      !effect ||
      !mode ||
      JSON.stringify(mode.subroutine) !== JSON.stringify(effect) ||
      effect.type !== "end_the_run_unless_runner_pays" ||
      !Number.isSafeInteger(effect.amount) ||
      effect.amount! <= 0
    )
      throw Error("printed_mode_payment_binding_invalid");
    if (selected.id === "pay") {
      if (
        availableRunnerRunCredits(runDurationPaymentHost(state)) <
        effect.amount!
      )
        throw Error("printed_mode_payment_unaffordable");
      const payment = spendRunnerRunCredits(
        runDurationPaymentHost(state),
        effect.amount!,
        undefined,
        action,
        { action, purpose: "subroutine", sourceDefinitionId: receipt.sourceDefinitionId, subroutineIndexes: [receipt.subroutineIndex] },
      );
      if (payment.handled && payment.paid === false) return;
      delete state.pendingChoice;
      action.payload = {
        ...action.payload,
        sourceDefinitionId: receipt.sourceDefinitionId,
        subroutineIndex: receipt.subroutineIndex,
        payOrEndRunSubroutinePayment: effect.amount!,
        paidCredits: effect.amount!,
        endedRun: false,
      };
      state.activeSide = "runner";
      return;
    }
    if (selected.id !== "end_run")
      throw Error("printed_mode_payment_option_invalid");
    delete state.pendingChoice;
    action.payload = {
      ...action.payload,
      sourceDefinitionId: receipt.sourceDefinitionId,
      subroutineIndex: receipt.subroutineIndex,
      payOrEndRunSubroutinePayment: 0,
      paidCredits: 0,
      endedRun: true,
    };
    host.finishRun(false, action);
    return;
  }
  const mode = original.modes!.find((mode) => mode.id === selected.id);
  if (
    !mode ||
    !modeOptions(state, receipt, choice.choiceId).some(
      (option) => option.id === selected.id,
    )
  )
    throw Error("printed_mode_option_unavailable");
  const subroutine = structuredClone(mode.subroutine);
  for (const cost of mode.costs) {
    if (cost.kind !== "enter_maintenance" || cost.amount !== 1)
      throw Error("printed_mode_cost_invalid");
    payMaintenanceEntryCost(state, receipt.sourceCardInstanceId);
  }
  delete state.pendingChoice;
  state.run!.resolvedSubroutineIndexes.push(receipt.subroutineIndex);
  const sourceDefinition = CARD_DEFINITIONS_BY_ID[receipt.sourceDefinitionId]!;
  action.payload = {
    ...action.payload,
    sourceDefinitionId: receipt.sourceDefinitionId,
    subroutineModeSelected: mode.id,
    ...(mode.costs.length ? { enteredMaintenance: true } : {}),
    subroutineIndex: receipt.subroutineIndex,
  };
  appendResolvedSubroutineEffect(
    action,
    sourceDefinition,
    receipt.subroutineIndex,
    subroutine,
  );
  if (subroutine.type === "initiate_trace") {
    startTraceFromPrintedSubroutine(host.printedEffectHost(action), {
      sourceCardInstanceId: receipt.sourceCardInstanceId,
      subroutineIndex: receipt.subroutineIndex,
      subroutine,
      legalAction: action,
    });
    return;
  }
  if (subroutine.type === "end_the_run_unless_runner_pays") {
    action.payload.subroutinePaymentRequired = subroutine.amount!;
    openPaymentChoice(state, {
      ...receipt,
      phase: "payment",
      selectedModeId: mode.id,
      committedSubroutine: subroutine,
    });
    return;
  }
  const runnerCreditsBefore = state.runner.credits;
  const result = resolveEncounterPrintedNonTraceEffect(
    host.printedNonTraceHost(action),
    {
      definition: sourceDefinition,
      subroutine,
      subroutineIndex: receipt.subroutineIndex,
      legalAction: action,
    },
  );
  if (!result.handled) throw Error("printed_mode_effect_unsupported");
  if (result.runShouldEnd) {
    host.finishRun(false, action);
    return;
  }
  if (subroutine.type === "runner_lose_credits")
    appendResolvedSubroutineEffect(
      action,
      sourceDefinition,
      receipt.subroutineIndex,
      subroutine,
      undefined,
      { amount: runnerCreditsBefore - state.runner.credits },
    );
  if (!state.pendingChoice && !state.trace) state.activeSide = "runner";
}
