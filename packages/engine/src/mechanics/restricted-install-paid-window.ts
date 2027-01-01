import type { GameState, LegalAction, Side } from "@netgrid/shared";
import {
  currentRestrictedActionGrant,
  RESTRICTED_ACTION_GRANT_KEYS,
  restrictedInstallMatches,
} from "../game/state/restricted-action-grants";

const key = RESTRICTED_ACTION_GRANT_KEYS.edgerunnerTempsInstall;
export const PASS_RESTRICTED_INSTALL_WINDOW = "pass_restricted_install_window";

export function restrictedInstallWindowGrant(state: GameState) {
  if (
    state.phase !== "corp_action_phase" ||
    state.timingPoint !== "corp_action.main" ||
    state.winner ||
    state.run
  )
    return undefined;
  if (!state.corpTurnFlags?.restrictedActionGrants?.[key]?.paidInstallWindow)
    return undefined;
  return currentRestrictedActionGrant(state, "corp", key);
}

export function restrictedInstallPaidWindow(state: GameState) {
  return restrictedInstallWindowGrant(state)?.paidInstallWindow;
}

/** Only canonical paid capability offers or non-click root rez/score options.
 * Zero clicks alone do not authorize any normal action or harness command. */
export function restrictedInstallPaidOption(action: LegalAction): boolean {
  if (action.costs.some((cost) => (cost.clicks ?? 0) > 0)) return false;
  if (
    action.side === "corp" &&
    (action.type === "rez_card" || action.type === "score_agenda")
  )
    return true;
  if (
    action.type === "activated_card_ability" &&
    action.payload?.cardImplementationAbility === "activated"
  ) {
    const timing = action.payload.cardImplementationAbilityTiming;
    return action.side === "corp"
      ? timing === "corp_paid" || timing === "corp_main"
      : timing === "runner_paid";
  }
  // Existing dedicated paid choice owners positively mark their payment mode.
  // Their alternative click variants are excluded above, and all other
  // trigger_ability families remain excluded.
  return (
    action.side === "corp" &&
    action.type === "trigger_ability" &&
    (action.payload?.criticalPathMode === "credits" ||
      action.payload?.corpRootSupportMode === "install")
  );
}

export function recordRestrictedInstallPaidOption(
  state: GameState,
  action: LegalAction,
): void {
  const window = restrictedInstallPaidWindow(state);
  if (
    !window ||
    state.pendingChoice ||
    action.payload?.actionEconomyAbility === PASS_RESTRICTED_INSTALL_WINDOW
  )
    return;
  // Only actual offered paid options can reach this hook while the window is open.
  if (action.side === window.priority && restrictedInstallPaidOption(action))
    window.opponentPassed = false;
}

export function passRestrictedInstallPaidWindow(
  state: GameState,
  action: LegalAction,
): boolean {
  if (action.payload?.actionEconomyAbility !== PASS_RESTRICTED_INSTALL_WINDOW)
    return false;
  const grant = restrictedInstallWindowGrant(state);
  const window = grant?.paidInstallWindow;
  if (
    !grant ||
    !window ||
    state.pendingChoice ||
    window.priority !== action.side ||
    !restrictedInstallMatches(grant, action.payload)
  )
    throw Error("restricted_install_paid_window_pass_invalid");
  const closed = window.opponentPassed;
  const next: Side = action.side === "corp" ? "runner" : "corp";
  if (closed) delete grant.paidInstallWindow;
  else grant.paidInstallWindow = { priority: next, opponentPassed: true };
  action.payload = {
    ...action.payload,
    restrictedInstallWindowPassed: true,
    restrictedInstallWindowClosed: closed,
    ...(!closed && { restrictedInstallWindowNextSide: next }),
    edgerunnerTempsInstallActionsRemaining: grant.remainingActions,
  };
  return true;
}
