import type {
  CardDefinition,
  CardInstanceId,
  GameState,
  LegalAction,
} from "@netgrid/shared";
import {
  RESTRICTED_ACTION_GRANT_KEYS,
  restrictedActionGrant,
  setRestrictedActionGrant,
  clearRestrictedActionGrant,
  currentRestrictedActionGrant,
  consumeRestrictedActionGrant,
  restrictedInstallPayload,
  restrictedInstallMatches,
  restrictedGrantAllowsInstall,
} from "../game/state/restricted-action-grants";
import { definitionFor } from "../game/state/card-server-lookup";
import { ensureRunnerTurnFlags } from "../game/state/turn-flags-counters";

const key = RESTRICTED_ACTION_GRANT_KEYS.runnerHardwareInstall;

export function canAcquireRunnerHardwareInstallAction(
  state: GameState,
): boolean {
  return (
    state.activeSide === "runner" &&
    state.timingPoint === "runner_action.main" &&
    !state.run &&
    !restrictedActionGrant(state.runnerTurnFlags, key)
  );
}

export function grantRunnerHardwareInstallAction(
  state: GameState,
  source: CardInstanceId,
  definitionId: CardDefinition["id"],
) {
  const instance = state.cardInstances[source];
  if (
    !canAcquireRunnerHardwareInstallAction(state) ||
    !instance?.faceup ||
    instance.controller !== "runner" ||
    instance.definitionId !== definitionId ||
    !state.runner.rig.resources.includes(source)
  )
    throw Error("runner_hardware_install_action_grant_unavailable");
  setRestrictedActionGrant(ensureRunnerTurnFlags(state), key, {
    side: "runner",
    sourceCardInstanceId: source,
    sourceDefinitionId: definitionId,
    actionType: "install_card",
    allowedCardType: "hardware",
    binding: "optional",
    grantedActions: 1,
    remainingActions: 1,
    costProfile: "no_click",
    cleanupTiming: "side_turn_end",
  });
}

export function availableRunnerHardwareInstallAction(state: GameState) {
  const grant = currentRestrictedActionGrant(state, "runner", key);
  if (!grant || grant.remainingActions === 0) return;
  return state.activeSide === "runner" &&
    state.timingPoint === "runner_action.main" &&
    !state.run
    ? grant
    : undefined;
}

export function bindRunnerHardwareInstallAction(
  state: GameState,
  action: LegalAction,
): LegalAction {
  const grant = availableRunnerHardwareInstallAction(state);
  if (
    !grant ||
    !restrictedGrantAllowsInstall(
      grant,
      action,
      definitionFor(state, action.source).type,
    )
  )
    throw Error("runner_hardware_install_grant_not_ready");
  return {
    ...action,
    actionId: `${action.actionId}:restricted-hardware-install:${grant.sourceCardInstanceId}`,
    label: `${action.label} (Hardware-Zusatzaktion)`,
    payload: {
      ...action.payload,
      runnerHardwareInstallGrant: true,
      runnerHardwareInstallGrantSourceId: grant.sourceCardInstanceId,
      runnerHardwareInstallGrantSourceDefinitionId: grant.sourceDefinitionId,
      ...restrictedInstallPayload(grant),
    },
  };
}

export function assertRunnerHardwareInstallAction(
  state: GameState,
  action: LegalAction,
  cardId: CardInstanceId,
  definition: CardDefinition,
): boolean {
  if (action.payload?.runnerHardwareInstallGrant !== true) return false;
  const grant = availableRunnerHardwareInstallAction(state);
  const target = state.cardInstances[cardId];
  if (
    !grant ||
    !restrictedGrantAllowsInstall(grant, action, definition.type) ||
    action.source !== cardId ||
    action.payload.runnerHardwareInstallGrantSourceId !==
      grant.sourceCardInstanceId ||
    action.payload.runnerHardwareInstallGrantSourceDefinitionId !==
      grant.sourceDefinitionId ||
    !restrictedInstallMatches(grant, action.payload) ||
    !target ||
    target.owner !== "runner" ||
    target.controller !== "runner" ||
    target.zone.side !== "runner" ||
    target.zone.zone !== "grip" ||
    !state.runner.grip.includes(cardId) ||
    definition.type !== "hardware"
  )
    throw Error("runner_hardware_install_action_offer_changed");
  return true;
}

export function consumeRunnerHardwareInstallAction(
  state: GameState,
  action: LegalAction,
) {
  const grant = availableRunnerHardwareInstallAction(state);
  if (!grant) throw Error("runner_hardware_install_action_grant_already_spent");
  // Keep the exhausted grant as the turn-scoped record. A replacement Unique
  // copy cannot buy a second action before this turn has really ended.
  consumeRestrictedActionGrant(ensureRunnerTurnFlags(state), key);
  action.payload = {
    ...action.payload,
    runnerHardwareInstallGrantSpent: true,
    restrictedActionGrantRemainingActions: 0,
  };
}

export function expireRunnerHardwareInstallAction(state: GameState) {
  if (state.runnerTurnFlags)
    clearRestrictedActionGrant(state.runnerTurnFlags, key);
}
