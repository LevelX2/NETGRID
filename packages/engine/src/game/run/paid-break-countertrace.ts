import { corpOperationOrigin, corpOperationOriginPayload, scoredAgendaHostedOperationIds } from "../../mechanics/corp-operation-origin";
import { corpGeneralCreditAvailability } from "../payment/corp-general-credit-availability";
import { corpOperationSurcharge } from "../payment/corp-operation-surcharge";
import { spendCredits } from "../state/economy-mutation";
import {
  PAID_BREAK_COUNTERTRACE_SOURCE,
  type PaidBreakCountertraceChoiceQuote,
} from "@netgrid/shared";
import { effectiveIceRunSubroutines } from "../../mechanics/effective-ice-run-subroutines";
import { visibleRunnerMaximumPreRevealTraceStrength } from "../view/visible-runner-trace-support-quote";
import { traceRulesDefinitionForState } from "../trace/trace-rules-profile";
import {
  canonicalCapabilityId,
  engineCardByDefinitionId,
} from "@netgrid/cards/engine";
import type {
  CardDefinitionId,
  CardInstanceId,
  GameState,
  LegalAction,
  PlayerAction,
} from "@netgrid/shared";
import type { CurrentTrace } from "../trace/trace-state";
import { selectedChoiceIds } from "../choices/choice-validation";
import { definitionFor } from "../state/card-server-lookup";
import { currentEffectiveIceStrength } from "../state/current-effective-ice-strength";
import {
  moveCorpCardToArchivesFaceup,
  removeFromAllZones,
} from "../state/zone-mutation";
import { addCorpActionDebt } from "../turn/turn-basic-execution";
import { isCurrentTemporaryIceEncounter } from "../../mechanics/temporary-ice-encounter";
import { trashTemporaryEncounterIce } from "./successful-run-followups";

export const PAID_BREAK_COUNTERTRACE = PAID_BREAK_COUNTERTRACE_SOURCE;
const PASS = "decline";

type ResumePaidBreak = (action: LegalAction, preventedIndex?: number) => void;

function printedRule(definitionId: CardDefinitionId) {
  const card = engineCardByDefinitionId(definitionId);
  const rule = card?.engine.runEncounterInterventions?.find(
    (effect) => effect.kind === "paid_break_prevention_trace",
  );
  if (!rule) return undefined;
  const cost = card!.engine.characteristics.playCost;
  if (
    card!.side !== "corp" ||
    card!.cardType !== "operation" ||
    cost?.kind !== "fixed" ||
    ![
      cost.credits,
      rule.traceStrengthMultiplier,
      rule.retryAdditionalCreditCost,
      rule.corpActionDebt,
    ].every((amount) => Number.isSafeInteger(amount) && amount >= 0)
  )
    throw new Error("invalid_paid_break_countertrace_contract");
  return { rule, cost: cost.credits };
}

function optionsFor(state: GameState) {
  const run = state.run;
  if (!run?.encounteredIceId) return [];
  const surcharge = corpOperationSurcharge(state);
  const available = corpGeneralCreditAvailability(state);
  const hosted = scoredAgendaHostedOperationIds(state);
  return [...state.corp.hq,...hosted].flatMap((id, index) => {
    const card = state.cardInstances[id];
    const origin = corpOperationOrigin(state,id);
    if (!card || !origin) return [];
    const slot = origin.kind === "hq" ? index : hosted.indexOf(id);
    const contract = printedRule(card.definitionId);
    if (!contract || contract.cost + surcharge.amount > available) return [];
    const definition = definitionFor(state, id);
    if (run.paidBreakerTracePlayedTitles?.includes(definition.title)) return [];
    return [
      {
        id,
        index: slot,
        origin,
        definition,
        rule: contract.rule,
        cost: contract.cost + surcharge.amount,
        baseCost: contract.cost,
        surcharge,
      },
    ];
  });
}

function isPaidAbility(action: LegalAction) {
  return (
    action.side === "runner" &&
    action.type === "break_subroutine" &&
    typeof action.payload?.breakerId === "string" &&
    action.payload.nextSentryFreeBreak !== true &&
    action.costs.some(
      (cost) =>
        (cost.credits ?? 0) > 0 ||
        (cost.clicks ?? 0) > 0 ||
        !!(
          cost.trashInstalledCardId ||
          cost.derezCardId ||
          cost.maintenanceSourceCardId ||
          cost.returnProgramToGripCardId
        ),
    )
  );
}

export function openPaidBreakerCountertrace(
  state: GameState,
  action: LegalAction,
  indexes: readonly number[],
): boolean {
  const run = state.run;
  if (!isPaidAbility(action)) return false;
  if (
    !run?.encounteredIceId ||
    run.phase !== "encounter_ice" ||
    state.timingPoint !== "run.encounter_ice" ||
    state.activeSide !== "runner" ||
    state.pendingChoice ||
    state.trace ||
    run.paidBreakerTraceInterruption ||
    indexes.length === 0 ||
    indexes.some((index) => !Number.isSafeInteger(index) || index < 0)
  )
    throw new Error("invalid_paid_break_countertrace_window");
  const options = optionsFor(state);
  if (!options.length) return false;
  const iceId = run.encounteredIceId;
  const iceDefinition = definitionFor(state, iceId);
  const firstIndex = indexes[0]!;
  const selectedSubroutine = effectiveIceRunSubroutines(
    state,
    iceId,
    iceDefinition,
  )[firstIndex];
  if (!selectedSubroutine)
    throw new Error("paid_break_countertrace_missing_selected_subroutine");
  const rules = traceRulesDefinitionForState(state);
  const maximum = visibleRunnerMaximumPreRevealTraceStrength(state);
  const strength = Math.max(0, currentEffectiveIceStrength(state, iceId));
  const {
    actionId,
    label,
    source,
    timingPoint,
    costs,
    targetRequirements,
    choiceRequirements,
    abilityRef,
    effectRef,
    visibility,
    expiresAtStateVersion,
    encounterSubroutineIds,
    encounterRemainingSubroutineIds,
    subroutineIndexes,
  } = action;
  const payload: Record<string, string | number | boolean> = {};
  for (const [key, value] of Object.entries(action.payload ?? {})) {
    if (
      typeof value !== "string" &&
      typeof value !== "number" &&
      typeof value !== "boolean"
    )
      throw Error("non_scalar_paid_break_execution_payload");
    payload[key] = value;
  }
  const receipt = structuredClone({
    actionId,
    side: "runner" as const,
    type: "break_subroutine" as const,
    label,
    source,
    timingPoint,
    costs,
    targetRequirements,
    visibility,
    expiresAtStateVersion,
    payload,
    ...(choiceRequirements ? { choiceRequirements } : {}),
    ...(abilityRef ? { abilityRef } : {}),
    ...(effectRef ? { effectRef } : {}),
    ...(encounterSubroutineIds ? { encounterSubroutineIds } : {}),
    ...(encounterRemainingSubroutineIds
      ? { encounterRemainingSubroutineIds }
      : {}),
    ...(subroutineIndexes ? { subroutineIndexes } : {}),
  });
  run.paidBreakerTraceInterruption = {
    iceId: run.encounteredIceId,
    originalAction: receipt,
    indexes: [...indexes],
    openedAtStateVersion: state.stateVersion + 1,
  };
  state.pendingChoice = {
    choiceId: `${PAID_BREAK_COUNTERTRACE}.${run.runId}.${state.stateVersion + 1}`,
    source: PAID_BREAK_COUNTERTRACE,
    side: "corp",
    kind: "select_option",
    prompt: "Auf den bezahlten Icebreaker-Einsatz reagieren?",
    presentationKey: "paid_break_countertrace",
    options: [
      ...options.map(({ id, index, origin, definition, cost, rule }) => {
        const traceLimit = strength * rule.traceStrengthMultiplier;
        const traceBase =
          rules.corpBaseStrengthMode === "printed_trace" ? traceLimit : 0;
        const bid =
          maximum === undefined
            ? undefined
            : Math.max(
                0,
                maximum - traceBase + (rules.tieWinner === "runner" ? 1 : 0),
              );
        const pool = Math.max(0, corpGeneralCreditAvailability(state) - cost);
        const limit =
          rules.corpBidLimitMode === "payment_capacity"
            ? pool
            : Math.min(pool, traceLimit);
        const paidBreakCountertraceQuote: PaidBreakCountertraceChoiceQuote = {
          schemaVersion: "paid-break-countertrace-choice-v1",
          stateVersion: state.stateVersion + 1,
          runId: run.runId,
          iceId,
          iceDefinitionId: iceDefinition.id,
          sourceId: id,
          sourceDefinitionId: definition.id,
          ...(origin.kind === "scored_agenda_hosted" ? {
            hostedAgenda: { cardId:origin.agendaId, definitionId:origin.agendaDefinitionId },
          } : {}),
          traceProfile: rules.profile,
          traceLimit,
          firstIndex,
          firstSubroutineEndsRun: selectedSubroutine.type === "end_the_run",
          retryAdditionalCreditCost: rule.retryAdditionalCreditCost,
          actionDebt: rule.corpActionDebt,
          playCredits: cost,
          ...(bid !== undefined && bid <= limit
            ? { guaranteedBidCredits: bid }
            : {}),
        };
        return {
          id,
          value: id,
          label: `${definition.title} (${origin.kind === "hq" ? "HQ" : "Agenda"} ${index + 1}; ${cost} Credits)`,
          paidBreakCountertraceQuote,
          metadata: { amount: index + 1, creditCost: cost },
        };
      }),
      { id: PASS, value: PASS, label: "Nicht reagieren" },
    ],
    minSelections: 1,
    maxSelections: 1,
    stateVersion: state.stateVersion + 1,
    visibility: "private_to_side",
  };
  state.activeSide = "corp";
  action.payload = {
    ...action.payload,
    paidBreakerReactionWindow: true,
    hiddenZoneBarrier: true,
  };
  return true;
}

export function resolvePaidBreakerCountertraceChoice(
  state: GameState,
  action: LegalAction,
  player: PlayerAction,
  startTrace: (source: CardDefinitionId, base: number) => void,
  resume: ResumePaidBreak,
): void {
  const choice = state.pendingChoice;
  const run = state.run;
  const receipt = run?.paidBreakerTraceInterruption;
  const selections = selectedChoiceIds(player.selectedChoices);
  const id = selections[0];
  if (
    choice?.source !== PAID_BREAK_COUNTERTRACE ||
    !receipt ||
    receipt.playedSource ||
    choice.side !== "corp" ||
    action.side !== "corp" ||
    state.activeSide !== "corp" ||
    action.expiresAtStateVersion !== state.stateVersion ||
    choice.stateVersion !== state.stateVersion ||
    receipt.openedAtStateVersion !== state.stateVersion ||
    receipt.iceId !== run?.encounteredIceId ||
    selectorsInvalid(choice.options, selections) ||
    !id
  )
    throw new Error("invalid_paid_break_countertrace_choice");

  if (id === PASS) {
    delete state.pendingChoice;
    state.activeSide = "runner";
    action.payload = {
      ...action.payload,
      choiceVisibility: "private_to_side",
      paidBreakerReactionDeclined: true,
    };
    completePaidBreak(state, action, resume);
    return;
  }
  const picked = optionsFor(state).find((option) => option.id === id);
  const boundQuote = choice.options.find(o=>o.id===id)?.paidBreakCountertraceQuote;
  const quotedHost = boundQuote?.hostedAgenda;
  if (!picked || !boundQuote || boundQuote.sourceId !== id ||
      (picked.origin.kind === "scored_agenda_hosted"
        ? quotedHost?.cardId !== picked.origin.agendaId || quotedHost.definitionId !== picked.origin.agendaDefinitionId
        : quotedHost !== undefined))
    throw new Error("unbound_paid_break_countertrace_operation");
  const originPayload = corpOperationOriginPayload(state,picked.id);
  const ice = definitionFor(state, receipt.iceId);
  const traceBase =
    Math.max(0, currentEffectiveIceStrength(state, receipt.iceId)) *
    picked.rule.traceStrengthMultiplier;
  if (!Number.isSafeInteger(traceBase))
    throw new Error("invalid_paid_break_countertrace_strength");
  delete state.pendingChoice;
  state.activeSide = "runner"; // Trace return resumes the interrupted Runner action.
  spendCredits(state, "corp", picked.cost);
  if (picked.surcharge.amount > 0)
    action.payload = {
      ...action.payload,
      corpOperationSurchargeAmount: picked.surcharge.amount,
      corpOperationSurchargeBase: picked.baseCost,
      corpOperationSurchargeDefinitionIds:
        picked.surcharge.definitionIds.join(","),
    };
  moveCorpCardToArchivesFaceup(state, picked.id);
  run!.paidBreakerTracePlayedTitles = [
    ...(run!.paidBreakerTracePlayedTitles ?? []),
    picked.definition.title,
  ];
  receipt.playedSource = {
    cardId: picked.id,
    definitionId: picked.definition.id,
  };
  action.payload = {
    ...action.payload,
    choiceVisibility: "public",
    cardId: picked.id,
    publicRevealDefinitionId: picked.definition.id,
    paidBreakerCountertraceSourceDefinitionId: picked.definition.id,
    paidBreakerCountertracePlayed: true,
    ...originPayload,
    paidBreakerCountertraceCapabilityId: canonicalCapabilityId(
      picked.definition.id,
      picked.rule.capabilityKey,
    ),
    paidBreakerCountertracePlayCredits: picked.cost,
    paidBreakerCountertraceIceDefinitionId: ice.id,
    paidBreakerCountertraceIndex: receipt.indexes[0]!,
  };
  startTrace(picked.definition.id, traceBase);
  if (!state.trace) throw new Error("paid_break_countertrace_failed_to_start");
}

function selectorsInvalid(
  options: readonly { id: string }[],
  selections: readonly string[],
) {
  return (
    selections.length !== 1 ||
    !options.some((option) => option.id === selections[0])
  );
}

function completePaidBreak(
  state: GameState,
  action: LegalAction,
  resume: ResumePaidBreak,
  preventedIndex?: number,
): void {
  const run = state.run;
  const receipt = run?.paidBreakerTraceInterruption;
  if (
    !run ||
    !receipt ||
    state.pendingChoice ||
    state.trace ||
    state.activeSide !== "runner" ||
    state.timingPoint !== "run.encounter_ice" ||
    run.encounteredIceId !== receipt.iceId ||
    run.phase !== "encounter_ice" ||
    !isPaidAbility(receipt.originalAction)
  )
    throw new Error("invalid_paid_break_countertrace_resume");
  delete run.paidBreakerTraceInterruption;
  const paidAction: LegalAction = receipt.originalAction;
  resume(paidAction, preventedIndex);
  if (paidAction.resolvedEffects?.length)
    action.resolvedEffects = [
      ...(action.resolvedEffects ?? []),
      ...paidAction.resolvedEffects,
    ];
  action.payload = {
    ...action.payload,
    paidBreakerContinued: true,
    ...(state.run?.runId === run.runId
      ? {
          paidBreakerCompletedIndexes: receipt.indexes
            .filter((index) =>
              state.run!.brokenSubroutineIndexes.includes(index),
            )
            .join(","),
        }
      : {}),
  };
}

export function settlePaidBreakerCountertrace(
  state: GameState,
  trace: CurrentTrace,
  successful: boolean,
  action: LegalAction,
  resume: ResumePaidBreak,
): void {
  if (trace.successEffect.type !== "prevent_first_paid_break") return;
  const run = state.run;
  const receipt = run?.paidBreakerTraceInterruption;
  const source = receipt?.playedSource;
  const contract = source && printedRule(source.definitionId);
  const prevented = receipt?.indexes[0];
  if (
    !run ||
    !receipt ||
    !source ||
    !contract ||
    prevented === undefined ||
    trace.sourceCardInstanceId !== source.cardId ||
    trace.sourceDefinitionId !== source.definitionId ||
    trace.sourceRunId !== run.runId ||
    !state.corp.archives.includes(source.cardId)
  )
    throw new Error("unbound_paid_break_countertrace_result");
  if (successful) {
    run.paidBreakerTracePrevention = {
      iceId: receipt.iceId,
      preventedIndex: prevented,
      sourceCardId: source.cardId,
      sourceDefinitionId: source.definitionId,
      retryAdditionalCreditCost: contract.rule.retryAdditionalCreditCost,
      corpActionDebt: contract.rule.corpActionDebt,
    };
  }
  action.payload = {
    ...action.payload,
    paidBreakerCountertraceSettled: true,
    paidBreakerCountertraceSourceDefinitionId: source.definitionId,
    ...(successful
      ? {
          paidBreakerCountertracePreventedIndex: prevented,
          paidBreakerCountertraceRetryCredits:
            contract.rule.retryAdditionalCreditCost,
        }
      : {}),
    paidBreakerCountertraceIceDefinitionId: definitionFor(state, receipt.iceId)
      .id,
  };
  completePaidBreak(state, action, resume, successful ? prevented : undefined);
}

export function finishPaidBreakerCountertraceEncounter(
  state: GameState,
  action: LegalAction | undefined,
  trashInstalledIce?: (id: CardInstanceId) => void,
): void {
  const run = state.run;
  const receipt = run?.paidBreakerTracePrevention;
  if (!receipt) return;
  if (receipt.iceId !== run?.encounteredIceId)
    throw new Error("paid_break_countertrace_encounter_changed");
  delete run.paidBreakerTracePrevention;
  const { iceId } = receipt;
  const ice = state.cardInstances[iceId];
  if (!ice) throw new Error("paid_break_countertrace_missing_ice");
  const temporary = isCurrentTemporaryIceEncounter(state, iceId);
  let trashed = false;
  if (temporary) {
    trashed = trashTemporaryEncounterIce(
      {
        state,
        zones: { removeFromAllZones: (id) => removeFromAllZones(state, id) },
      },
      iceId,
      action,
    );
    if (!trashed)
      throw new Error("paid_break_countertrace_temporary_ice_not_trashed");
  } else if (ice.zone.side === "corp" && ice.zone.zone === "serverIce") {
    if (!trashInstalledIce)
      throw new Error("paid_break_countertrace_missing_trash_owner");
    trashInstalledIce(iceId); // Corp source: this trash does not enter a prevention window.
    trashed = true;
  }
  const debtAfter = addCorpActionDebt(state, {
    amount: receipt.corpActionDebt,
    reason: "paid_break_countertrace",
    source: `paid_break_countertrace:${receipt.sourceDefinitionId}`,
  });
  if (action)
    action.payload = {
      ...action.payload,
      paidBreakerCountertraceCleanupSourceDefinitionId:
        receipt.sourceDefinitionId,
      paidBreakerCountertraceCleanupIceDefinitionId: ice.definitionId,
      paidBreakerCountertraceTrashedIce: trashed,
      paidBreakerCountertraceCorpActionDebt: receipt.corpActionDebt,
      paidBreakerCountertraceCorpActionDebtAfter: debtAfter,
    };
}
