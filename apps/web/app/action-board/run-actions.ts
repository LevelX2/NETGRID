import type { PlayerView, LegalAction } from "../../lib/presented-player-view";
import type { ActionButtonTone } from "./board-types";
import { actionButtonLabel } from "./action-label";
import { cardSearchZone } from "./card-choice";
import { activeRunIceInstanceId } from "./run-status";
import { breakerIdFromAction, runnerRigForView } from "./breakers";
import type { VisibleCard } from "@netgrid/shared";

export function actionButtonTone(
  view: PlayerView,
  action: LegalAction,
): ActionButtonTone {
  if (action.type === "end_turn") {
    if (
      action.payload?.cardImplementationLifecycleLeavePlayPaymentStatus ===
      "unpayable"
    )
      return "danger";
    const player = action.side === view.side ? view.own : view.opponent;
    return player.clicks > 0 ? "danger" : "default";
  }
  if (isRunnerRunAbortAction(view, action)) return "danger";
  if (isRunnerPayToContinueOnlyAction(view, action)) return "warning";
  if (isRunnerSubroutineResolutionAction(view, action)) return "danger";
  if (isUnnecessaryBreakerPumpAction(view, action)) return "warning";
  return "default";
}

function isRunnerPayToContinueOnlyAction(
  view: PlayerView,
  action: LegalAction,
): boolean {
  const run = view.run;
  if (
    !run ||
    run.phase !== "encounter_ice" ||
    action.side !== "runner" ||
    action.type !== "continue_run" ||
    action.payload?.encounterContinue !== true ||
    action.payload?.encounterWillEndRun !== false
  )
    return false;
  const payment =
    Number(action.payload?.payOrEndRunSubroutinePayment ?? 0) +
    Number(action.payload?.payOrTrashProgramSubroutinePayment ?? 0);
  if (!Number.isFinite(payment) || payment <= 0) return false;
  const paidIndexes = new Set([
    ...(action.payOrEndRunSubroutineIndexes ?? []),
    ...(action.payOrTrashProgramSubroutineIndexes ?? []),
  ]);
  const unbrokenSubroutineCount = Number(
    action.payload?.unbrokenSubroutineCount ?? 0,
  );
  return (
    Number.isInteger(unbrokenSubroutineCount) &&
    unbrokenSubroutineCount > 0 &&
    paidIndexes.size === unbrokenSubroutineCount
  );
}

function isRunnerRunAbortAction(
  view: PlayerView,
  action: LegalAction,
): boolean {
  return (
    Boolean(view.run) && action.side === "runner" && action.type === "jack_out"
  );
}

function isRunnerSubroutineResolutionAction(
  view: PlayerView,
  action: LegalAction,
): boolean {
  const run = view.run;
  if (
    !run ||
    run.phase !== "encounter_ice" ||
    action.side !== "runner" ||
    action.type !== "continue_run" ||
    action.payload?.encounterContinue !== true
  )
    return false;
  return /^Subroutinen auslösen\b/i.test(actionButtonLabel(action));
}

function isUnnecessaryBreakerPumpAction(
  view: PlayerView,
  action: LegalAction,
): boolean {
  const run = view.run;
  if (
    !run ||
    run.phase !== "encounter_ice" ||
    action.side !== "runner" ||
    action.type !== "pump_breaker"
  )
    return false;
  const activeIceId = activeRunIceInstanceId(view);
  if (!activeIceId || action.payload?.iceId !== activeIceId) return false;
  const breakerId = breakerIdFromAction(action);
  if (!breakerId) return false;
  const breaker = runnerRigForView(view).find(
    (card) => card.instanceId === breakerId,
  );
  if (!breaker) return false;
  const breakerStrength = visibleCardStrength(breaker);
  const iceStrength = visibleCardStrength(run.encounteredIce);
  return (
    breakerStrength !== null &&
    iceStrength !== null &&
    breakerStrength >= iceStrength
  );
}

function visibleCardStrength(
  card: Pick<VisibleCard, "strength"> | null | undefined,
): number | null {
  return typeof card?.strength === "number" && Number.isFinite(card.strength)
    ? card.strength
    : null;
}

export function isRunWindowChoice(
  view: PlayerView,
  action: LegalAction,
): boolean {
  const choice = view.pendingChoice;
  return (
    action.type === "resolve_choice" &&
    !!choice &&
    action.payload?.choiceId === choice.choiceId &&
    choice.minSelections === 1 &&
    choice.maxSelections === 1 &&
    !cardSearchZone(choice) &&
    !choice.corpIceRezPayment &&
    !choice.traceCorpPayment
  );
}

export function runWindowActions(
  view: PlayerView,
  actions: LegalAction[],
): LegalAction[] {
  if (!view.run) return [];
  return actions.filter((action) => {
    if (action.type === "resolve_choice")
      return isRunWindowChoice(view, action);
    if (isAccessWindowAction(action)) return true;
    if (action.type === "continue_run" || action.type === "jack_out")
      return true;
    if (!action.timingPoint.startsWith("run.")) return false;
    if (action.type === "pump_breaker" || action.type === "break_subroutine")
      return action.payload?.iceId === activeRunIceInstanceId(view);
    return true;
  });
}

export function splitRunWindowActionsByServer(
  view: PlayerView,
  actions: LegalAction[],
): {
  currentServerActions: LegalAction[];
  otherServerRezActions: LegalAction[];
} {
  const currentServerActions: LegalAction[] = [];
  const otherServerRezActions: LegalAction[] = [];
  for (const action of actions) {
    if (
      view.run &&
      (action.type === "rez_ice" || action.type === "rez_card") &&
      action.payload?.rootRez === true &&
      typeof action.payload.serverId === "string" &&
      action.payload.serverId !== view.run.attackedServerId
    ) {
      otherServerRezActions.push(action);
    } else {
      currentServerActions.push(action);
    }
  }
  return { currentServerActions, otherServerRezActions };
}

function isAccessWindowAction(action: LegalAction): boolean {
  return (
    action.type === "access_card" ||
    action.timingPoint.startsWith("access.") ||
    (action.type === "activated_card_ability" &&
      action.payload?.cardImplementationAbilityTiming === "access_start")
  );
}
