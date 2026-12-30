import type { PlayerView, LegalAction } from "../../lib/presented-player-view";
import type { ActionButtonTone } from "./board-types";
import { groupAmountActions } from "./amount-actions";
import { selectedSubroutineIndexes } from "./subroutines";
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
  if (action.type === "break_subroutine") {
    if (action.payload?.breakerEndsRunAfterBreak === true) return "danger";
    if (
      action.payload?.breakerReturnsToGripOnBreak === true ||
      action.payload?.breakerDrainsAllStealthOnUse === true ||
      action.costs.some(
        (cost) => cost.maintenanceSourceCardId || cost.trashInstalledCardId,
      )
    )
      return "warning";
  }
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
    Number(action.payload?.encounterFullBreakDamage) > 0 ||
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
  return (
    action.payload.encounterWillEndRun === true ||
    Number(action.payload.unbrokenSubroutineCount) > 0 ||
    Number(action.payload.encounterFullBreakDamage) > 0
  );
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
  const amount =
    action.payload?.pumpAmount ?? action.payload?.pumpStrengthAmount;
  if (typeof amount === "number" && amount <= 0) return false;
  if (run.mismatchedPumpBreakerIds?.includes(breakerId)) return true;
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

// Rank only visible offers. Equal ranks keep their original order, including
// payment variants and alternative breakers for the same subroutine.
function actionPriority(action: LegalAction, tone: ActionButtonTone) {
  if (
    action.type === "jack_out" ||
    (action.type === "end_turn" && tone === "danger")
  )
    return -3;
  if (tone === "danger") return -2;
  if (tone === "warning") return -1;
  switch (action.type) {
    case "mandatory_draw":
    case "end_turn":
      return 4;
    case "gain_credit":
      return action.source === "basic_action" ? 3 : 0;
    case "draw_card":
      return action.source === "basic_action" ? 2 : 0;
    case "continue_run":
      if (action.payload?.encounterContinue === true)
        return action.payload.unbrokenSubroutineCount === 0 ? 4 : 0;
      return action.side === "runner" && action.source === "game_rule" ? 1 : 0;
    case "pump_breaker":
      return Number(
        action.payload?.pumpStrengthAmount ?? action.payload?.pumpAmount,
      ) > 0
        ? 2
        : 0;
    case "break_subroutine":
      return 3;
    default:
      return 0;
  }
}

export function orderedActionGroups(view: PlayerView, actions: LegalAction[]) {
  // Sort complete controls, never the action array or a numeric selector.
  const entries = groupAmountActions(actions).map((entry) => {
    const action =
      entry.kind === "amount" ? entry.options[0]!.action : entry.action;
    const tone = actionButtonTone(view, action);
    const indexes =
      action.type === "break_subroutine"
        ? selectedSubroutineIndexes(action)
        : [];
    return {
      entry,
      tone,
      priority: actionPriority(action, tone),
      // A group of targets stays a separate choice above single breaks.
      index: indexes.length === 1 ? indexes[0]! : Number.MAX_SAFE_INTEGER,
    };
  });
  entries.sort((a, b) => a.priority - b.priority || b.index - a.index);
  const last = entries.at(-1);
  return {
    entries,
    preferred:
      last && last.priority > 0 && last.entry.kind === "action"
        ? last.entry.action
        : undefined,
    reserve: !!last && last.tone !== "default",
  };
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
