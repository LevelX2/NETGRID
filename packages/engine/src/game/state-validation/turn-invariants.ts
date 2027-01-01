import { publicityBindingError } from "../../mechanics/runner-bad-publicity";
import { runEndCreditBindingError } from "../economy/run-end-credit-rewards";
import { paidResourceRunBindingError } from "../run/resource-sacrifice-remote-run";
import { departureBindingError } from "../install/runner-sale";
import { canonicalCapabilityId, engineCardByDefinitionId } from "@netgrid/cards/engine";
import { cardImplementationForDefinitionId } from "../../card-implementations/registry";
import type {
  GameState,
  RestrictedActionGrantBucket,
  Side,
} from "@netgrid/shared";
import {
  currentRestrictedActionGrant,
  RESTRICTED_ACTION_GRANT_KEYS,
  type RestrictedActionGrantKey,
} from "../state/restricted-action-grants";
import { validateNormalAdvanceState } from "./normal-advance-invariants";
import { validateFirstDamageRewards } from "./first-damage-invariants";
import { requireRunnerTurnRunHistory } from "../../mechanics/runner-turn-run-history";
import { isInstalledRunnerCard } from "../../mechanics/maintenance-state";

export function validateIdentityAbilityUsage(
  errors: string[],
  state: GameState,
): void {
  if (state.identityAbilityUsage) {
    for (const side of ["corp", "runner"] as const) {
      const usage = state.identityAbilityUsage[side];
      if (!usage) continue;
      const setupAbilities = Array.isArray(usage.setupAbilities)
        ? usage.setupAbilities
        : [];
      const usedThisTurn = Array.isArray(usage.usedThisTurn)
        ? usage.usedThisTurn
        : [];
      if (
        !Array.isArray(usage.setupAbilities) ||
        !Array.isArray(usage.usedThisTurn)
      )
        errors.push(`Identity usage for ${side} must contain ability arrays.`);
      if (!Number.isInteger(usage.turn) || usage.turn < 0)
        errors.push(`Identity usage for ${side} has invalid turn.`);
      if (new Set(setupAbilities).size !== setupAbilities.length)
        errors.push(`Identity setup usage for ${side} must be unique.`);
      if (new Set(usedThisTurn).size !== usedThisTurn.length)
        errors.push(`Identity turn usage for ${side} must be unique.`);
      if (
        ![...setupAbilities, ...usedThisTurn].every(
          (id) => typeof id === "string" && id.length > 0,
        )
      ) {
        errors.push(`Identity usage for ${side} has invalid ability ids.`);
      }
    }
  }
}

export function validateTurnState(errors: string[], state: GameState): void {
  if (
    state.turnActionsSpent !== undefined &&
    (!Number.isSafeInteger(state.turnActionsSpent) || state.turnActionsSpent < 1)
  )
    errors.push("turnActionsSpent must be a positive integer.");
  const temporaryDerez = state.runnerTurnFlags?.temporaryNamedIceDerez;
  if (
    temporaryDerez !== undefined &&
    (!Array.isArray(temporaryDerez) ||
      temporaryDerez.length === 0 ||
      new Set(temporaryDerez.map(({ target }) => target)).size !==
        temporaryDerez.length ||
      temporaryDerez.some((entry) => {
        const instance = state.cardInstances[entry.target];
        const rule = cardImplementationForDefinitionId(
          entry.sourceDefinitionId,
        )?.runnerEventTargetedEffect;
        return (
          rule?.kind !== "temporarily_derez_rezzed_ice_by_title" ||
          instance?.definitionId !== entry.targetDefinitionId ||
          instance.controller !== "corp" ||
          instance.rezzed ||
          !state.corp.servers.some(({ ice }) => ice.includes(entry.target))
        );
      }))
  )
    errors.push("temporary_named_ice_derez_state_invalid");

  const damageBreakRestriction = state.run?.nontraceDamageBreakRestriction;
  if (damageBreakRestriction) {
    const { sourceDefinitionId, sourceAbilityId } = damageBreakRestriction;
    const rule = engineCardByDefinitionId(sourceDefinitionId)?.engine.runnerUtilityLongtail;
    if (rule?.kind !== "hardware_trash_restricted_run" ||
        canonicalCapabilityId(sourceDefinitionId, rule.capabilityKey) !== sourceAbilityId)
      errors.push("nontrace_damage_break_restriction_unbound");
  }
  const publicityError = publicityBindingError(state);
  if (publicityError) errors.push(publicityError);
  const paidRunError = paidResourceRunBindingError(state);
  if (paidRunError) errors.push(paidRunError);
  const departureError = departureBindingError(state);
  if (departureError) errors.push(departureError);
  const departureDamage = state.pendingRunnerOwnDepartureDamage;
  if (departureDamage && (
    !Array.isArray(departureDamage) || departureDamage.some(row => !row) ||
    state.winner || departureDamage.length === 0 ||
    new Set(departureDamage.map(({ sourceCardId }) => sourceCardId)).size !== departureDamage.length ||
    departureDamage.some((row) => {
      const rule = cardImplementationForDefinitionId(row.sourceDefinitionId)
        ?.lifecycle?.on_own_runner_installation_departure_damage;
      return state.cardInstances[row.sourceCardId]?.definitionId !== row.sourceDefinitionId ||
        !rule || !Number.isSafeInteger(row.nextPacket) || row.nextPacket < 0 ||
        row.nextPacket >= rule.packets.length;
    })
  ))
    errors.push("runner_departure_damage_queue_invalid");
  const cyber = state.runnerCyberPsychosis;
  if (cyber && (!Number.isSafeInteger(cyber.sourceDefinitionId) || cyber.sourceDefinitionId < 1 ||
      !Number.isSafeInteger(cyber.markers) || cyber.markers < 1))
    errors.push("runner_cyber_psychosis_state_invalid");

  const quota = state.runnerRunQuota;
  if (
    quota &&
    (!Number.isSafeInteger(quota.sourceDefinitionId) ||
      quota.sourceDefinitionId < 1 ||
      !Number.isSafeInteger(quota.markers) ||
      quota.markers < 1)
  )
    errors.push("runner_run_quota_state_invalid");

  const deferredDamage = state.deferredRunnerDamage;
  if (
    deferredDamage &&
    (deferredDamage.turnSerial !== state.turnSerial ||
      (!deferredDamage.endingSide && !deferredDamage.debts.length) ||
      new Set(
        deferredDamage.debts.map(
          (entry) => `${entry.sourceDefinitionId}.${entry.damageType}`,
        ),
      ).size !== deferredDamage.debts.length ||
      deferredDamage.debts.some(
        (entry) =>
          !Number.isSafeInteger(entry.amount) ||
          entry.amount <= 0 ||
          state.cardInstances[entry.sourceCardId]?.definitionId !==
            entry.sourceDefinitionId ||
          cardImplementationForDefinitionId(entry.sourceDefinitionId)
            ?.runnerDamageDeferral?.damageType !== entry.damageType,
      ))
  )
    errors.push("deferred_runner_damage_ledger_invalid");

  validateNormalAdvanceState(errors, state);
  validateFirstDamageRewards(errors, state);
  const installations = state.runnerInstalledCardTypesThisTurn;
  if (
    installations &&
    (!Number.isSafeInteger(installations.turnSerial) ||
      installations.turnSerial < 0 ||
      !Number.isSafeInteger(state.turnSerial) ||
      installations.turnSerial > state.turnSerial! ||
      !Array.isArray(installations.cardTypes) ||
      installations.cardTypes.length === 0 ||
      new Set(installations.cardTypes).size !==
        installations.cardTypes.length ||
      installations.cardTypes.some(
        (type) => !["program", "hardware", "resource"].includes(type),
      ))
  )
    errors.push("runner_installation_history_invalid");
  const receiptSerial = state.runnerTagReceiptTurnSerial;
  if (
    receiptSerial !== undefined &&
    (!Number.isSafeInteger(receiptSerial) ||
      receiptSerial < 0 ||
      !Number.isSafeInteger(state.turnSerial) ||
      receiptSerial > state.turnSerial!)
  )
    errors.push("runner_tag_receipt_turn_serial_invalid");
  const destination = state.runnerRunDestinationLock;
  if (
    destination !== undefined &&
    (!destination ||
      destination.counterType !== "jar" ||
      !Number.isSafeInteger(destination.placedDuringRunId) ||
      destination.placedDuringRunId <= 0 ||
      destination.placedDuringRunId > state.stateVersion + 1 ||
      !state.corp.servers.some((server) => server.id === destination.serverId) ||
      !cardImplementationForDefinitionId(destination.sourceDefinitionId)
        ?.accessEffects?.some((effect) =>
          "capabilityKey" in effect &&
          effect.capabilityKey === destination.sourceAbilityId &&
          effect.effects.some((step) =>
            step.kind === "lock_runs_to_accessed_fort_until_success" &&
            step.counterType === destination.counterType,
          ),
        ))
  )
    errors.push("runner_run_destination_lock_invalid");
  const runRestrictions = state.turnServerRunRestrictions;
  if (
    runRestrictions &&
    (!Array.isArray(runRestrictions) ||
      runRestrictions.some(
        (entry) =>
          !Number.isSafeInteger(entry.turnSerial) ||
          entry.turnSerial !== state.turnSerial ||
          !state.corp.servers.some((server) => server.id === entry.serverId) ||
          state.cardInstances[entry.sourceCardInstanceId]?.definitionId !==
            entry.sourceDefinitionId ||
          !entry.sourceAbilityId,
      ) ||
      new Set(
        runRestrictions.map(
          (entry) =>
            `${entry.serverId}:${entry.sourceCardInstanceId}:${entry.sourceAbilityId}`,
        ),
      ).size !== runRestrictions.length)
  )
    errors.push("turn_server_run_restrictions_invalid");
  try {
    requireRunnerTurnRunHistory(state);
  } catch {
    errors.push(
      "runner_turn_run_history_invalid: runnerTurnRunHistory must contain current and previous fort histories.",
    );
  }
  for (const key of ["installedIceThisTurn", "installedIceLastTurn"] as const) {
    const value = state.corpTurnFlags?.[key];
    if (typeof value !== "boolean")
      errors.push(`corpTurnFlags.${key} must be a boolean.`);
  }
  const development = state.corpDevelopment;
  if (
    !development ||
    !Number.isSafeInteger(development.turnSerial) ||
    development.turnSerial < 0 ||
    !Number.isSafeInteger(development.basicAdvanceCount) ||
    development.basicAdvanceCount < 0 ||
    !Array.isArray(development.continuouslyInstalledCardIds) ||
    new Set(development.continuouslyInstalledCardIds).size !==
      development.continuouslyInstalledCardIds.length ||
    development.continuouslyInstalledCardIds.some(
      (id) =>
        !state.corp.servers.some(
          (server) => server.root.includes(id) || server.ice.includes(id),
        ),
    )
  )
    errors.push("corp_development_turn_record_invalid");
  const completed = state.normalMaintenanceThisTurn;
  if (
    completed &&
    (!Number.isSafeInteger(completed.turnSerial) ||
      completed.turnSerial < 0 ||
      !Array.isArray(completed.controllers) ||
      completed.controllers.some(
        (side) => side !== "runner" && side !== "corp",
      ) ||
      new Set(completed.controllers).size !== completed.controllers.length)
  )
    errors.push(
      "normalMaintenanceThisTurn must bind a turn and unique controllers.",
    );
  const followup = state.pendingNormalMaintenanceFollowup;
  const wearChoice =
    state.pendingChoice?.source ===
    "maintenance.normal_completion_optional_ice_wear";
  if (
    followup
      ? followup.turnSerial !== state.turnSerial ||
        completed?.turnSerial !== followup.turnSerial ||
        !completed.controllers.includes("runner") ||
        !!state.run ||
        (followup.bonusRunSource &&
          !state.cardInstances[followup.bonusRunSource]) ||
        new Set(followup.wearSources).size !== followup.wearSources.length ||
        followup.wearSources.some((id) => !state.cardInstances[id]) ||
        (wearChoice &&
          state.pendingChoice?.sourceCardInstanceId !== followup.wearSources[0])
      : wearChoice
  )
    errors.push(
      "Normal-maintenance followup requires its bound source and paid completion.",
    );
  if (
    state.runnerTurnFlags?.maintenanceBonusRunSource !== undefined &&
    (state.runnerTurnFlags.bonusRunPending !== true ||
      !completed?.controllers.includes("runner") ||
      completed.turnSerial !== state.turnSerial ||
      !!state.run)
  )
    errors.push("Normal-maintenance bonus run must be immediate and unspent.");
  const normalRewards = state.pendingNormalMaintenanceRewards;
  if (normalRewards) {
    const rewards = [
      ...normalRewards.remaining,
      ...(normalRewards.drawing ? [normalRewards.drawing] : []),
    ];
    if (
      normalRewards.turnSerial !== state.turnSerial ||
      completed?.turnSerial !== normalRewards.turnSerial ||
      !completed.controllers.includes("runner") ||
      !state.cardInstances[normalRewards.targetCardId] ||
      rewards.some(
        (reward) =>
          state.cardInstances[reward.sourceCardId]?.definitionId !==
            reward.sourceDefinitionId ||
          !Number.isSafeInteger(reward.amount) ||
          reward.amount <= 0,
      ) ||
      new Set(rewards.map((r) => r.sourceCardId)).size !== rewards.length ||
      (normalRewards.drawing &&
        (!Number.isSafeInteger(normalRewards.drawing.drawnCount) ||
          normalRewards.drawing.drawnCount < 0 ||
          (normalRewards.drawing.drawSequenceId !== undefined &&
            (!Number.isSafeInteger(normalRewards.drawing.drawSequenceId) ||
              normalRewards.drawing.drawSequenceId < 0))))
    )
      errors.push(
        "pendingNormalMaintenanceRewards must retain exact turn, target and copy bindings.",
      );
  }
  const installed = state.firstRunnerReinstallationThisTurn;
  if (
    installed &&
    (!Number.isSafeInteger(installed.turnSerial) ||
      installed.turnSerial < 0 ||
      installed.turnSerial > state.turnSerial! ||
      !Number.isSafeInteger(installed.stateVersion) ||
      installed.stateVersion < 0 ||
      installed.stateVersion > state.stateVersion ||
      state.cardInstances[installed.targetCardId]?.definitionId !==
        installed.targetDefinitionId ||
      !["heap", "spare_parts"].includes(installed.origin))
  )
    errors.push("runner_reinstallation_receipt_invalid");
  const installationRewards = state.pendingRunnerInstallationRewards;
  if (installationRewards) {
    const rewards = [
      ...installationRewards.remaining,
      ...(installationRewards.drawing ? [installationRewards.drawing] : []),
    ];
    if (
      installationRewards.turnSerial !== state.turnSerial ||
      installed?.turnSerial !== state.turnSerial ||
      installed.targetCardId !== installationRewards.targetCardId ||
      !["runner", "corp"].includes(
        installationRewards.returnActiveSide ?? "",
      ) ||
      rewards.some(
        (reward) =>
          state.cardInstances[reward.sourceCardId]?.definitionId !==
            reward.sourceDefinitionId ||
          !Number.isSafeInteger(reward.amount) ||
          reward.amount <= 0,
      ) ||
      new Set(rewards.map((r) => r.sourceCardId)).size !== rewards.length ||
      (installationRewards.drawing &&
        (!Number.isSafeInteger(installationRewards.drawing.drawnCount) ||
          installationRewards.drawing.drawnCount < 0 ||
          (installationRewards.drawing.drawSequenceId !== undefined &&
            (!Number.isSafeInteger(
              installationRewards.drawing.drawSequenceId,
            ) ||
              installationRewards.drawing.drawSequenceId < 0))))
    )
      errors.push("runner_installation_reward_binding_invalid");
  }
  const entry = state.maintenanceEntryThisTurn;
  if (
    entry &&
    (!Number.isSafeInteger(entry.turnSerial) ||
      entry.turnSerial < 0 ||
      !Array.isArray(entry.controllers) ||
      entry.controllers.some((side) => side !== "corp" && side !== "runner") ||
      new Set(entry.controllers).size !== entry.controllers.length)
  )
    errors.push(
      "maintenanceEntryThisTurn must bind a turn and unique controllers.",
    );
  const failures = state.unsuccessfulRunnerTurnRuns;
  if (
    failures &&
    (!Number.isSafeInteger(failures.turnSerial) ||
      failures.turnSerial < 0 ||
      failures.turnSerial > (state.turnSerial ?? 0) ||
      !Array.isArray(failures.serverIds) ||
      new Set(failures.serverIds).size !== failures.serverIds.length ||
      failures.serverIds.some(
        (id) => !state.corp.servers.some((s) => s.id === id),
      ))
  )
    errors.push(
      "unsuccessfulRunnerTurnRuns must bind a turn and distinct existing forts.",
    );
  if (
    state.pendingRunnerHackCounterDecay !== undefined &&
    (!Number.isSafeInteger(state.pendingRunnerHackCounterDecay) ||
      state.pendingRunnerHackCounterDecay <= 0)
  )
    errors.push(
      "pendingRunnerHackCounterDecay must count strictly positive completed-run obligations.",
    );
  const creditError = runEndCreditBindingError(state);
  if (creditError) errors.push(creditError);
  const runRewards = state.pendingRunEndCreditRewards;
  if (
    runRewards &&
    (!Array.isArray(runRewards.remaining) ||
      runRewards.remaining.some(
        (r) =>
          !r || state.cardInstances[r.sourceCardId]?.definitionId !==
            r.sourceDefinitionId ||
          !Number.isSafeInteger(r.amount) ||
          r.amount <= 0 ||
          !Number.isSafeInteger(r.runId) ||
          r.runId < 0 ||
          r.runId > state.stateVersion ||
          typeof r.sourceTitle !== "string",
      ) ||
      (runRewards.suspendedChoice !== undefined &&
        !state.pendingCorpCreditGainReplacement))
  )
    errors.push(
      "pendingRunEndCreditRewards must retain exact sources and replacement continuation.",
    );
  const rewards = state.pendingMaintenanceEntryCreditRewards;
  if (
    rewards &&
    (!Array.isArray(rewards.remaining) ||
      rewards.remaining.some(
        (reward) =>
          !state.cardInstances[reward.sourceCardId] ||
          state.cardInstances[reward.sourceCardId]?.definitionId !==
            reward.sourceDefinitionId ||
          !Number.isSafeInteger(reward.amount) ||
          reward.amount <= 0,
      ) ||
      (rewards.suspendedChoice !== undefined &&
        !state.pendingCorpCreditGainReplacement))
  )
    errors.push(
      "pendingMaintenanceEntryCreditRewards must retain exact reward and choice bindings.",
    );
  if (state.runnerTurnFlags?.incubatorPendingTransforms !== undefined) {
    const pending = state.runnerTurnFlags.incubatorPendingTransforms;
    if (!Number.isInteger(pending) || pending < 0)
      errors.push(
        "runnerTurnFlags.incubatorPendingTransforms must be a non-negative integer.",
      );
  }
  if (state.runnerTurnFlags?.forgoNextActionsPending !== undefined) {
    const pending = state.runnerTurnFlags.forgoNextActionsPending;
    if (!Number.isInteger(pending) || pending < 0)
      errors.push(
        "runnerTurnFlags.forgoNextActionsPending must be a non-negative integer.",
      );
  }
  if (state.runnerTurnFlags?.runLockActionsPending !== undefined) {
    const pending = state.runnerTurnFlags.runLockActionsPending;
    if (!Number.isInteger(pending) || pending < 0)
      errors.push(
        "runnerTurnFlags.runLockActionsPending must be a non-negative integer.",
      );
  }
  if (state.runnerTurnFlags?.runnerRunLockCreditCost !== undefined) {
    const pending = state.runnerTurnFlags.runnerRunLockCreditCost;
    if (!Number.isInteger(pending) || pending < 0)
      errors.push(
        "runnerTurnFlags.runnerRunLockCreditCost must be a non-negative integer.",
      );
  }
  if (state.preparedIceEncounters) {
    const sources = new Set<string>();
    for (const record of state.preparedIceEncounters) {
      const source = state.cardInstances[record.sourceCardInstanceId];
      if (
        sources.has(record.sourceCardInstanceId) ||
        !source ||
        source.definitionId !== record.sourceDefinitionId ||
        source.controller !== "runner" ||
        !isInstalledRunnerCard(state, record.sourceCardInstanceId) ||
        !state.corp.servers.some((s) => s.ice.includes(record.targetIceId)) ||
        !Number.isSafeInteger(record.amount) ||
        record.amount === 0 ||
        !Number.isSafeInteger(record.createdAtStateVersion) ||
        record.createdAtStateVersion < 0 ||
        record.createdAtStateVersion > state.stateVersion ||
        (record.runId !== null && record.runId !== state.run?.runId)
      )
        errors.push(
          "Prepared ICE encounter has an invalid source, installation, amount or run binding.",
        );
      sources.add(record.sourceCardInstanceId);
    }
  }
  if (state.runnerDelayedEffectInstances) {
    const ids = new Set<string>();
    for (const effect of state.runnerDelayedEffectInstances) {
      if (ids.has(effect.effectInstanceId))
        errors.push("Runner delayed effect instance ids must be unique.");
      ids.add(effect.effectInstanceId);
      const source = state.cardInstances[effect.sourceCardInstanceId];
      if (!source || source.definitionId !== effect.sourceDefinitionId)
        errors.push("Runner delayed effect source binding is invalid.");
      if (!effect.sourceCapabilityKey || !effect.sourceTitle)
        errors.push("Runner delayed effect capability binding is invalid.");
      if (!Number.isInteger(effect.amount) || effect.amount <= 0)
        errors.push("Runner delayed effect amount must be positive.");
      if (
        effect.trigger !== "next_agenda_access" ||
        effect.expires !== "runner_turn_end"
      )
        errors.push("Runner delayed effect trigger or expiry is invalid.");
      if (
        !Number.isInteger(effect.createdAtTurnSerial) ||
        effect.createdAtTurnSerial < 0
      )
        errors.push("Runner delayed effect turn serial is invalid.");
      if (effect.consumed !== Boolean(effect.consumedByCardId))
        errors.push("Runner delayed effect consumed binding is invalid.");
    }
  }
  if (state.runnerAgendaPointsToForfeit !== undefined) {
    const pending = state.runnerAgendaPointsToForfeit;
    if (!Number.isInteger(pending) || pending < 0)
      errors.push(
        "runnerAgendaPointsToForfeit must be a non-negative integer.",
      );
  }
  if (state.activeObligationDebtCount !== undefined) {
    const obligations = state.activeObligationDebtCount;
    if (!Number.isInteger(obligations) || obligations < 0)
      errors.push("activeObligationDebtCount must be a non-negative integer.");
  }
  for (const pool of [
    "corpBonusAgendaPoints",
    "runnerBonusAgendaPoints",
  ] as const) {
    const points = state[pool];
    if (points !== undefined && (!Number.isSafeInteger(points) || points < 0))
      errors.push(`${pool} must be a non-negative integer.`);
  }
  // Legacy parallel fields are invalid current state, not migration input.
  for (const [flags, keys] of [
    [
      state.runnerTurnFlags,
      [
        "valuPakProgramInstallActionsRemaining",
        "valuPakTemporaryProgramInstallCredits",
      ],
    ],
    [state.corpTurnFlags, ["edgerunnerTempsInstallActionsRemaining"]],
  ] as const) {
    for (const key of keys)
      if (flags && Object.hasOwn(flags, key))
        errors.push(`Obsolete restricted-action state field: ${key}.`);
  }
  if (state.corpTurnFlags?.fortActivityServerIdsSinceCorpTurnStart) {
    const activityServerIds =
      state.corpTurnFlags.fortActivityServerIdsSinceCorpTurnStart;
    const knownServerIds = new Set(
      state.corp.servers.map((server) => server.id),
    );
    if (
      activityServerIds.some((serverId) => !knownServerIds.has(serverId)) ||
      new Set(activityServerIds).size !== activityServerIds.length ||
      activityServerIds.join("\0") !==
        activityServerIds.slice().sort().join("\0")
    )
      errors.push(
        "corpTurnFlags.fortActivityServerIdsSinceCorpTurnStart must contain unique, sorted existing server ids.",
      );
  }
  validateRestrictedActionGrants(
    errors,
    state,
    "runner",
    "runnerTurnFlags.restrictedActionGrants",
    state.runnerTurnFlags?.restrictedActionGrants,
  );
  validateRestrictedActionGrants(
    errors,
    state,
    "corp",
    "corpTurnFlags.restrictedActionGrants",
    state.corpTurnFlags?.restrictedActionGrants,
  );
}

function validateRestrictedActionGrants(
  errors: string[],
  state: GameState,
  side: Side,
  path: string,
  grants: RestrictedActionGrantBucket | undefined,
): void {
  if (grants === undefined) return;
  if (!grants || typeof grants !== "object" || Array.isArray(grants)) {
    errors.push(`${path} must be a record of restricted action grants.`);
    return;
  }
  for (const [key, grant] of Object.entries(grants)) {
    const grantPath = `${path}.${key}`;
    if (!grant || typeof grant !== "object" || Array.isArray(grant)) {
      errors.push(`${grantPath} must be a restricted action grant.`);
      continue;
    }
    if (!Number.isSafeInteger(grant.sourceDefinitionId)) {
      errors.push(`${grantPath}.sourceDefinitionId must be a safe integer.`);
      continue;
    }
    if (
      !Object.values(RESTRICTED_ACTION_GRANT_KEYS).includes(
        key as RestrictedActionGrantKey,
      )
    ) {
      errors.push(`${grantPath} unknown restricted action grant key.`);
      continue;
    }
    try {
      currentRestrictedActionGrant(
        state,
        side,
        key as RestrictedActionGrantKey,
      );
      const window = grant.paidInstallWindow;
      if (
        window &&
        !state.winner &&
        (state.phase !== "corp_action_phase" ||
          state.timingPoint !== "corp_action.main" ||
          state.run ||
          (!state.pendingChoice &&
            !state.trace &&
            !state.eventModificationWindow &&
            !state.runnerCostPenaltySupportWindow &&
            !state.strengthCounterTransfer &&
            state.activeSide !== window.priority))
      )
        errors.push(
          `${grantPath}.paidInstallWindow is outside its bound priority.`,
        );
    } catch (error) {
      errors.push(
        `${grantPath}: ${error instanceof Error ? error.message : "invalid grant"}.`,
      );
    }
  }
}
