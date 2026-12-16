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
} from "../game/state/restricted-action-grants";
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
    remainingActions: 1,
    costProfile: "no_click",
    cleanupTiming: "side_turn_end",
  });
}

export function availableRunnerHardwareInstallAction(state: GameState) {
  const grant = restrictedActionGrant(state.runnerTurnFlags, key);
  if (!grant || grant.remainingActions === 0) return;
  if (
    grant.remainingActions !== 1 ||
    grant.side !== "runner" ||
    grant.actionType !== "install_card" ||
    grant.allowedCardType !== "hardware" ||
    grant.costProfile !== "no_click" ||
    grant.cleanupTiming !== "side_turn_end"
  )
    throw Error("runner_hardware_install_action_grant_invalid");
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
  if (!grant) throw Error("runner_hardware_install_grant_not_ready");
  return {
    ...action,
    actionId: `${action.actionId}:restricted-hardware-install:${grant.sourceCardInstanceId}`,
    label: `${action.label} (Hardware-Zusatzaktion)`,
    payload: {
      ...action.payload,
      runnerHardwareInstallGrant: true,
      runnerHardwareInstallGrantSourceId: grant.sourceCardInstanceId,
      runnerHardwareInstallGrantSourceDefinitionId: grant.sourceDefinitionId,
      restrictedActionGrantRemainingActions: 1,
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
    action.side !== "runner" ||
    action.type !== "install_card" ||
    action.source !== cardId ||
    action.costs.some((c) => (c.clicks ?? 0) !== 0) ||
    action.payload.runnerHardwareInstallGrantSourceId !==
      grant.sourceCardInstanceId ||
    action.payload.runnerHardwareInstallGrantSourceDefinitionId !==
      grant.sourceDefinitionId ||
    action.payload.restrictedActionGrantRemainingActions !== 1 ||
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
  setRestrictedActionGrant(ensureRunnerTurnFlags(state), key, {
    ...grant,
    remainingActions: 0,
  });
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
