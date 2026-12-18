import { validateFortTrashDamage } from "../run/fort-trash-damage";
import { engineCardByDefinitionId } from "@netgrid/cards/engine";
import {
  isRunId,
  PAID_BREAK_COUNTERTRACE_SOURCE,
  isSubroutineProvenance,
  type GameState,
} from "@netgrid/shared";

import { validateMaintenanceAccessState } from "./maintenance-invariants";
import { isCurrentTemporaryIceEncounter } from "../../mechanics/temporary-ice-encounter";

export function validateRunState(errors: string[], state: GameState): void {
  validateMaintenanceAccessState(errors, state);
  if (!validateFortTrashDamage(state)) errors.push("fort_trash_damage_binding_invalid");
  const reserve = state.run?.encounterReserveDecay;
  if (reserve) {
    const source = state.cardInstances[reserve.sourceId];
    if (
      state.run?.phase !== "encounter_ice" ||
      state.run.encounteredIceId !== reserve.sourceId ||
      source?.definitionId !== reserve.definitionId ||
      engineCardByDefinitionId(reserve.definitionId)?.engine.iceEncounter
        ?.kind !== "roll_paid_rez_value_dice_to_end_run" ||
      reserve.temporary !==
        isCurrentTemporaryIceEncounter(state, reserve.sourceId)
    )
      errors.push("ice_reserve_encounter_binding_invalid");
  }
  const run = state.run;
  const bypass = run?.runnerRunCounterBypass;
  const bypassChoice = state.pendingChoice?.runnerRunCounterBypass;
  if (bypass && (
    new Set(bypass.decisions).size !== bypass.decisions.length ||
    new Set(bypass.budgets.map((entry) => entry.sourceId)).size !== bypass.budgets.length ||
    bypass.budgets.some((entry) => !bypass.decisions.includes(entry.sourceId) ||
      !Number.isSafeInteger(entry.remaining) || entry.remaining < 0 ||
      state.cardInstances[entry.sourceId]?.definitionId !== entry.sourceDefinitionId ||
      !engineCardByDefinitionId(entry.sourceDefinitionId)?.engine.runnerRunCounterBypass)
  )) errors.push("run_counter_bypass_budget_invalid");
  if (bypassChoice && (
    !run || bypassChoice.runId !== run.runId || state.pendingChoice?.side !== "runner" ||
    state.pendingChoice.sourceCardInstanceId !== bypassChoice.sourceId ||
    (bypassChoice.stage === "approach" &&
      (!bypass?.budgets.some((entry) => entry.sourceId === bypassChoice.sourceId && entry.remaining > 0) ||
        run.phase !== "approach_ice" || run.approachedIceId !== bypassChoice.targetId))
  )) errors.push("run_counter_bypass_choice_invalid");
  const paidBreak = run?.paidBreakerTraceInterruption;
  const prevented = run?.paidBreakerTracePrevention;
  const operationTrace =
    state.trace?.successEffect.type === "prevent_first_paid_break"
      ? state.trace
      : undefined;
  if (paidBreak) {
    const selected = paidBreak.playedSource;
    const source = selected && state.cardInstances[selected.cardId];
    const validWindow = selected
      ? operationTrace?.sourceCardInstanceId === selected.cardId &&
        operationTrace.sourceDefinitionId === selected.definitionId &&
        operationTrace.sourceRunId === run?.runId &&
        source?.definitionId === selected.definitionId &&
        state.corp.archives.includes(selected.cardId)
      : state.pendingChoice?.source === PAID_BREAK_COUNTERTRACE_SOURCE &&
        state.pendingChoice.side === "corp" &&
        state.pendingChoice.stateVersion === paidBreak.openedAtStateVersion;
    if (
      !validWindow ||
      run?.phase !== "encounter_ice" ||
      paidBreak.iceId !== run.encounteredIceId ||
      paidBreak.openedAtStateVersion > state.stateVersion ||
      paidBreak.originalAction.type !== "break_subroutine" ||
      paidBreak.originalAction.side !== "runner" ||
      paidBreak.indexes.length === 0 ||
      new Set(paidBreak.indexes).size !== paidBreak.indexes.length ||
      paidBreak.indexes.some(
        (index) => !Number.isSafeInteger(index) || index < 0,
      )
    )
      errors.push("paid_break_countertrace_interruption_unbound");
  } else if (
    operationTrace ||
    state.pendingChoice?.source === PAID_BREAK_COUNTERTRACE_SOURCE
  )
    errors.push("paid_break_countertrace_missing_interruption_receipt");
  if (prevented) {
    const source = state.cardInstances[prevented.sourceCardId];
    const rule =
      source &&
      engineCardByDefinitionId(
        source.definitionId,
      )?.engine.runEncounterInterventions?.find(
        (intervention) => intervention.kind === "paid_break_prevention_trace",
      );
    if (
      run?.phase !== "encounter_ice" ||
      prevented.iceId !== run.encounteredIceId ||
      source?.definitionId !== prevented.sourceDefinitionId ||
      !state.corp.archives.includes(prevented.sourceCardId) ||
      !Number.isSafeInteger(prevented.preventedIndex) ||
      prevented.preventedIndex < 0 ||
      rule?.corpActionDebt !== prevented.corpActionDebt ||
      rule.retryAdditionalCreditCost !== prevented.retryAdditionalCreditCost
    )
      errors.push("paid_break_countertrace_prevention_unbound");
  }

  const corpRunCounterWindow = state.run?.corpRunStartCounterRezWindow;
  if (
    corpRunCounterWindow &&
    (state.run?.corpRunStartCounterHandled !== true ||
      state.run.phase !== "approach_ice" ||
      state.run.successful ||
      state.pendingChoice?.source !== "corp.run_start_counter_rez" ||
      state.pendingChoice.side !== "corp" ||
      state.pendingChoice.visibility !== "private_to_side" ||
      !corpRunCounterWindow.offeredSourceId ||
      state.pendingChoice.sourceCardInstanceId !==
        corpRunCounterWindow.offeredSourceId ||
      new Set(corpRunCounterWindow.options).size !==
        corpRunCounterWindow.options.length ||
      corpRunCounterWindow.options.includes(
        corpRunCounterWindow.offeredSourceId,
      ))
  )
    errors.push("corp_run_start_counter_rez_window_invalid");

  for (const key of [
    "hasPassedIce",
    "corpRunStartCounterHandled",
    "runnerMaintenanceEntryThisRun",
    "successfulRunCounterTriggersApplied",
    "successfulRunCounterPreventionPending",
  ] as const) {
    if (state.run?.[key] !== undefined && state.run[key] !== true)
      errors.push(`Run ${key} must be true when present.`);
  }
  if (
    state.run?.successfulRunCounterPreventionPending &&
    (!state.run.successfulRunCounterTriggersApplied ||
      !state.pendingVirusCounterPrevention)
  )
    errors.push("Successful-run virus prevention has no bound pending queue.");
  if (
    state.run?.runnerMaintenanceEntryAtSuccess !== undefined &&
    (typeof state.run.runnerMaintenanceEntryAtSuccess !== "boolean" ||
      (state.run.runnerMaintenanceEntryAtSuccess &&
        state.run.runnerMaintenanceEntryThisRun !== true))
  )
    errors.push("Run overload success snapshot has no valid event binding.");
  const delta = state.run?.encounterIceStrengthDelta;
  if (delta !== undefined && (!Number.isSafeInteger(delta) || delta === 0))
    errors.push("Run encounter strength delta must be a nonzero safe integer.");
  const protectedRunProfile = state.run?.ignoreApSubroutinesAndNetCoreDamage;
  const zero = state.run?.encounterIceBaseStrengthZeroSubtype;
  if (
    zero !== undefined &&
    ((zero !== "code_gate" && zero !== "wall") || delta !== undefined)
  )
    errors.push("The selected ICE base-strength subtype is invalid.");
  if (
    (delta ?? 0) > 0 ||
    protectedRunProfile !== undefined ||
    zero !== undefined
  ) {
    const srcId = state.run?.successfulRunSourceCardId;
    const src = srcId ? state.cardInstances[srcId] : undefined;
    const def = src ? engineCardByDefinitionId(src.definitionId) : undefined;
    if (
      src?.owner !== "runner" ||
      src.controller !== "runner" ||
      src.definitionId !== state.run?.successfulRunSourceDefinitionId ||
      !def?.engine.abilities?.some(
        (ability) =>
          ability.kind === "activated" &&
          ability.effects.length === 1 &&
          ability.effects[0]?.kind === "make_run" &&
          ability.effects[0].encounterIceStrengthDelta === delta &&
          (ability.effects[0]
            .setEncounterIceBaseStrengthToZeroForChosenSubtype ===
            true) ===
            (zero !== undefined) &&
          ability.effects[0].ignoreApSubroutinesAndNetCoreDamage ===
            protectedRunProfile,
      )
    )
      errors.push(
        "Run protection and positive encounter strength must keep their exact activated source.",
      );
  }
  const allowed = state.run?.successfulRunAllowedServers;
  if (
    allowed !== undefined &&
    (allowed.length === 0 ||
      new Set(allowed).size !== allowed.length ||
      allowed.some((id) => id !== "hq" && id !== "rd" && id !== "archives"))
  )
    errors.push(
      "Run successful-effect servers must be explicit distinct central servers.",
    );
  const strengthWindow = state.run?.runStartIceStrengthWindow;
  if (strengthWindow) {
    const run = state.run!;
    const keys = strengthWindow.sources.map(
      (s) => `${s.sourceCardInstanceId}:${s.capabilityKey}`,
    );
    if (
      run.phase !== "approach_ice" ||
      run.successful ||
      run.approachedIceId ||
      run.encounteredIceId ||
      run.startOfRunIceRepositionOpen !== true ||
      !state.corp.servers.some((s) => s.id === strengthWindow.serverId) ||
      new Set(keys).size !== keys.length ||
      strengthWindow.sources.some(
        (s) =>
          !s.capabilityKey ||
          state.cardInstances[s.sourceCardInstanceId]?.definitionId !==
            s.sourceDefinitionId,
      )
    )
      errors.push("Run-start ICE strength has invalid event/source binding.");
  }
  for (const bonus of state.run?.runIceStrengthBonuses ?? []) {
    if (
      bonus.runId !== state.run!.runId ||
      !Number.isSafeInteger(bonus.amount) ||
      bonus.amount <= 0 ||
      !Number.isSafeInteger(bonus.activationStateVersion) ||
      bonus.activationStateVersion > state.stateVersion ||
      state.cardInstances[bonus.sourceCardInstanceId]?.definitionId !==
        bonus.sourceDefinitionId ||
      (bonus.targetFortId !== undefined
        ? bonus.targetIceId !== undefined ||
          !state.corp.servers.some((s) => s.id === bonus.targetFortId)
        : typeof bonus.targetIceId !== "string" ||
          !state.corp.servers.some((s) => s.ice.includes(bonus.targetIceId!)))
    )
      errors.push("Run ICE strength has invalid paid source/target binding.");
  }
  const movement = state.run?.runStartIceMoveWindow;
  if (movement) {
    const run = state.run!;
    const keys = movement.sources.map(
      (s) => `${s.sourceCardInstanceId}:${s.capabilityKey}`,
    );
    if (
      run.phase !== "approach_ice" ||
      run.successful ||
      run.approachedIceId ||
      run.encounteredIceId ||
      run.startOfRunIceRepositionOpen !== true ||
      !state.corp.servers.some((server) => server.id === movement.serverId) ||
      new Set(keys).size !== keys.length ||
      movement.sources.some(
        (source) =>
          state.cardInstances[source.sourceCardInstanceId]?.definitionId !==
            source.sourceDefinitionId ||
          typeof source.capabilityKey !== "string" ||
          source.capabilityKey.length === 0,
      )
    )
      errors.push("Run-start ICE movement has invalid event/source binding.");
  }
  const exposure = state.run?.runStartExposure;
  if (exposure) {
    const run = state.run!;
    if (
      run.phase !== "approach_ice" ||
      run.approachedIceId ||
      run.encounteredIceId ||
      !["awaiting_start_effects", "optional_exposure"].includes(
        exposure.stage,
      ) ||
      exposure.remaining.some(
        (s) =>
          !state.cardInstances[s.sourceCardId] ||
          state.cardInstances[s.sourceCardId]?.definitionId !==
            s.sourceDefinitionId ||
          !Number.isSafeInteger(s.capabilityId) ||
          s.capabilityId <= 0,
      )
    )
      errors.push(
        "Run-start exposure has invalid source or pre-approach binding.",
      );
    if (
      exposure.paid &&
      (exposure.stage !== "optional_exposure" ||
        exposure.paid.sourceCardId !== exposure.remaining[0]?.sourceCardId ||
        exposure.paid.sourceDefinitionId !==
          exposure.remaining[0]?.sourceDefinitionId ||
        new Set(exposure.paid.targets).size !== exposure.paid.targets.length ||
        exposure.paid.targets.some((id) => !state.cardInstances[id]))
    )
      errors.push("Run-start exposure has an invalid paid continuation.");
  }
  const installWindow = state.run?.preEncounterInstallWindow;
  if (installWindow) {
    const run = state.run!;
    if (
      run.phase !== "approach_ice" ||
      state.timingPoint !== "run.approach_ice" ||
      run.approachedIceId !== installWindow.iceId ||
      !state.cardInstances[installWindow.iceId]?.rezzed ||
      installWindow.closing !== undefined
    )
      errors.push(
        "Pre-encounter install window has invalid current ICE binding.",
      );
    const installation = installWindow.installation;
    if (
      installation &&
      (!installation.originActionId ||
        !state.cardInstances[installation.sourceCardId] ||
        state.cardInstances[installation.sourceCardId]?.definitionId !==
          installation.sourceDefinitionId ||
        !state.runner.grip.includes(installation.programCardId) ||
        !Number.isSafeInteger(installation.capabilityId) ||
        installation.capabilityId <= 0)
    )
      errors.push(
        "Pre-encounter installation has invalid paid-source continuation.",
      );
  }

  if (
    state.run?.encounteredIceId &&
    !state.cardInstances[state.run.encounteredIceId]
  )
    errors.push("Run references missing encountered ice.");
  if (
    state.run?.approachIceExposeViewingIceId &&
    !state.cardInstances[state.run.approachIceExposeViewingIceId]
  )
    errors.push("Run references missing viewed approached ice.");
  if (
    state.run?.approachIceExposeViewingSourceCardId &&
    !state.cardInstances[state.run.approachIceExposeViewingSourceCardId]
  )
    errors.push("Run references missing approach expose source card.");
  if (
    state.run?.activeIceProgramTrashSourceIceId &&
    !state.cardInstances[state.run.activeIceProgramTrashSourceIceId]
  )
    errors.push("Run Active ICE Program Trash source references missing ice.");
  if (
    state.run?.activeIceProgramTrashPendingPassedIceId &&
    !state.cardInstances[state.run.activeIceProgramTrashPendingPassedIceId]
  )
    errors.push(
      "Run Active ICE Program Trash pending passed ice references missing ice.",
    );
  if (state.run && !Array.isArray(state.run.resolvedSubroutineIndexes))
    errors.push("Run resolved subroutine index list is missing.");
  if (state.run && !isRunId(state.run.runId))
    errors.push("Run id must be a positive safe integer.");
  if (
    state.lastSuccessfulRunId !== undefined &&
    !isRunId(state.lastSuccessfulRunId)
  )
    errors.push("Last successful run id must be a positive safe integer.");
  for (const bonus of state.run?.encounterIceStrengthBonuses ?? []) {
    const run = state.run!;
    const source = state.cardInstances[bonus.sourceCardInstanceId];
    const target = state.cardInstances[bonus.targetIceId];
    if (
      run.phase !== "encounter_ice" ||
      run.encounteredIceId !== bonus.targetIceId ||
      bonus.runId !== run.runId ||
      !source ||
      source.definitionId !== bonus.sourceDefinitionId ||
      !target ||
      bonus.expires !== "encounter_end" ||
      !Number.isSafeInteger(bonus.amount) ||
      bonus.amount === 0 ||
      !Number.isSafeInteger(bonus.activationStateVersion) ||
      bonus.activationStateVersion < 0 ||
      bonus.activationStateVersion > state.stateVersion
    )
      errors.push(
        "Current-encounter ICE strength bonus has invalid source, target or encounter binding.",
      );
  }
  for (const record of state.run?.encounterEndIceCounters ?? []) {
    const target = state.cardInstances[record.targetIceId];
    if (
      state.run!.phase !== "encounter_ice" ||
      record.runId !== state.run!.runId ||
      record.targetIceId !== state.run!.encounteredIceId ||
      state.cardInstances[record.sourceCardInstanceId]?.definitionId !==
        record.sourceDefinitionId ||
      target?.definitionId !== record.targetDefinitionId ||
      (!(
        target?.zone.side === "corp" &&
        target.zone.zone === "serverIce" &&
        state.corp.servers.some((server) =>
          server.ice.includes(record.targetIceId),
        )
      ) &&
        !isCurrentTemporaryIceEncounter(state, record.targetIceId)) ||
      record.counterType !== "strain" ||
      !Number.isSafeInteger(record.amount) ||
      record.amount <= 0 ||
      !Number.isSafeInteger(record.activationStateVersion) ||
      record.activationStateVersion < 0 ||
      record.activationStateVersion > state.stateVersion
    )
      errors.push(
        "Encounter-end ICE counter has invalid source, target or activation binding.",
      );
  }
  const protection = state.run?.encounterIceRunnerReductionProtection;
  if (
    protection &&
    (state.run!.phase !== "encounter_ice" ||
      protection.runId !== state.run!.runId ||
      protection.targetIceId !== state.run!.encounteredIceId ||
      state.cardInstances[protection.sourceCardInstanceId]?.definitionId !==
        protection.sourceDefinitionId ||
      !state.cardInstances[protection.targetIceId] ||
      protection.expires !== "encounter_end" ||
      !Number.isSafeInteger(protection.activationStateVersion) ||
      protection.activationStateVersion < 0 ||
      protection.activationStateVersion > state.stateVersion)
  )
    errors.push(
      "Current-encounter strength protection has invalid source, target or encounter binding.",
    );
  for (const source of state.run?.encounterStartSources ?? []) {
    if (
      state.run!.phase !== "encounter_ice" ||
      source.targetIceId !== state.run!.encounteredIceId ||
      state.cardInstances[source.sourceCardInstanceId]?.definitionId !==
        source.sourceDefinitionId ||
      state.run!.position.kind !== "ice" ||
      state.run!.position.serverId !== source.serverId
    )
      errors.push("Encounter-start source has invalid entry binding.");
  }
  for (const [index, record] of (
    state.run?.encounterAdditionalSubroutines ?? []
  ).entries()) {
    if (
      record.copiedSubroutine &&
      (!isSubroutineProvenance(record.originalSubroutineProvenance) ||
        !isSubroutineProvenance(record.copiedSubroutine.provenance))
    )
      errors.push(
        `run.encounterAdditionalSubroutines[${index}] must bind the copied subroutine provenance.`,
      );
  }
  if (state.run?.remainderStrengthBonusByBreaker) {
    for (const [breakerId, amount] of Object.entries(
      state.run.remainderStrengthBonusByBreaker,
    )) {
      if (amount === undefined || !Number.isInteger(amount) || amount < 0) {
        errors.push(
          `Run remainder strength bonus for ${breakerId} must be a non-negative integer.`,
        );
      }
    }
  }
  if (state.run?.breakerState) {
    const breakerState = state.run.breakerState;
    for (const [breakerId, modifiers] of Object.entries(
      breakerState.strengthModifiersByBreakerInstanceId ?? {},
    )) {
      if (!state.cardInstances[breakerId])
        errors.push(
          `Run breaker strength modifier references missing ${breakerId}.`,
        );
      for (const modifier of modifiers ?? []) {
        if (
          !Number.isInteger(modifier.amount) ||
          modifier.amount === 0 ||
          !["current_encounter", "current_run"].includes(modifier.duration) ||
          modifier.source.length === 0
        )
          errors.push(
            `Run breaker strength modifier for ${breakerId} is invalid.`,
          );
      }
    }
    for (const [breakerId, count] of Object.entries(
      breakerState.brokenSubroutineCountByBreakerInstanceId ?? {},
    )) {
      if (!state.cardInstances[breakerId])
        errors.push(`Run breaker count references missing ${breakerId}.`);
      if (count === undefined || !Number.isInteger(count) || count < 0)
        errors.push(`Run breaker count for ${breakerId} is invalid.`);
    }
    for (const pending of breakerState.pendingFreeBreaks ?? []) {
      if (!state.cardInstances[pending.sourceBreakerInstanceId])
        errors.push("Run pending free break references missing breaker.");
      if (
        pending.iceSubtype !== "sentry" ||
        !Number.isInteger(pending.remainingUses) ||
        pending.remainingUses <= 0 ||
        pending.mustBeNextEncounteredIce !== true ||
        (pending.targetIceId !== undefined &&
          !state.cardInstances[pending.targetIceId])
      )
        errors.push("Run pending free break is invalid.");
    }
  }
  for (const modifier of state.temporaryBreakerStrengthModifiersUntilEndOfTurn ??
    []) {
    const source = state.cardInstances[modifier.sourceCardInstanceId];
    const target = state.cardInstances[modifier.targetBreakerId];
    if (!source)
      errors.push("Temporary breaker strength modifier source is missing.");
    if (!target)
      errors.push("Temporary breaker strength modifier target is missing.");
    if (source && source.definitionId !== modifier.sourceDefinitionId)
      errors.push(
        "Temporary breaker strength modifier source definition does not match.",
      );
    if (
      !Number.isInteger(modifier.amount) ||
      !Number.isInteger(modifier.turnSerial) ||
      modifier.turnSerial < 0 ||
      modifier.expires !== "turn_end"
    )
      errors.push("Temporary breaker strength modifier is invalid.");
  }
  if (state.run?.breach) {
    const effectiveAccessServerId =
      state.run.accessServerOverride ?? state.run.attackedServerId;
    if (state.run.phase !== "access")
      errors.push("Breach is only valid during access.");
    if (state.run.breach.serverId !== effectiveAccessServerId)
      errors.push("Breach server must match effective access server.");
    const shunt = state.run.centralPileShunt;
    if (
      shunt &&
      (shunt.from !== effectiveAccessServerId ||
        !(
          (shunt.from === "rd" && shunt.to === "hq") ||
          (shunt.from === "hq" && shunt.to === "rd")
        ) ||
        state.run.breach.pileServerId !== shunt.to)
    )
      errors.push(
        "Central pile shunt must bind the original and actual access piles.",
      );
    if (!shunt && state.run.breach.pileServerId)
      errors.push("A distinct access pile requires a central pile shunt.");

    if (
      !state.run.breach.completed &&
      (state.run.breach.currentIndex < 0 ||
        state.run.breach.currentIndex >= state.run.breach.queue.length)
    ) {
      errors.push("Breach current index is invalid.");
    }
    const entryIds = new Set<string>();
    for (const entry of state.run.breach.queue) {
      if (entryIds.has(entry.entryId))
        errors.push(`Breach entry ${entry.entryId} appears multiple times.`);
      entryIds.add(entry.entryId);
      if (!state.cardInstances[entry.cardInstanceId])
        errors.push(
          `Breach references missing CardInstance ${entry.cardInstanceId}.`,
        );
      const expected =
        shunt && entry.zone !== "remote_root"
          ? shunt.to
          : effectiveAccessServerId;
      if (
        entry.serverId !== expected ||
        (shunt && entry.zone !== "remote_root" && entry.zone !== shunt.to)
      )
        errors.push("Breach entry server must match effective access server.");
    }
    const currentEntry = state.run.breach.queue[state.run.breach.currentIndex];
    if (
      state.run.accessedCardId &&
      currentEntry &&
      currentEntry.cardInstanceId !== state.run.accessedCardId
    ) {
      errors.push("Accessed card must match the current breach entry.");
    }
  }
}
