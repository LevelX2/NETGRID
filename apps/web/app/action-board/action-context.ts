import type { LegalAction, PlayerView } from "../../lib/presented-player-view";
import {
  serverRefsForAction,
  cardRefsForAction,
  visibleActionCards,
} from "./references";
import type { ActionContext } from "./board-types";
import type { VisibleCard } from "@netgrid/shared";
import { isConcealedRunnerResourceCard } from "./zones";
import type { AppLocale } from "../../i18n/locale";
import {
  actionPresentationText,
  normalizeActionPresentationLocale,
} from "../../i18n/action-presentation";
import { localizedServerDisplayLabel } from "./servers";
import { actionHasAbility } from "../action-payload";

const BASE_ACTION_TYPES = new Set<LegalAction["type"]>([
  "mandatory_draw",
  "gain_credit",
  "draw_card",
  "start_run",
  "remove_tag",
  "purge_virus_counters",
  "purge_runner_virus_counters",
  "forgo_action",
  "end_turn",
]);

const DECISION_ACTION_TYPES = new Set<LegalAction["type"]>([
  "resolve_choice",
  "access_card",
  "trash_accessed_card",
  "decline_trash",
  "steal_agenda",
  "jack_out",
  "continue_run",
  "rez_ice",
  "rez_card",
  "decline_rez",
  "enter_maintenance",
  "decline_maintenance",
  "pump_breaker",
  "break_subroutine",
  "move_to_set_aside",
  "move_to_removed_from_game",
  "return_from_set_aside",
  "change_card_control",
  "stop_restricted_action_sequence",
]);

export function isContextualLegalAction(action: LegalAction): boolean {
  if (action.payload?.runnerCostPenaltySupportContinuation === true)
    return false;
  if (action.type === "start_run" && action.payload?.bonusRunNoClick === true)
    return false;
  if (
    action.type === "activated_card_ability" &&
    action.payload?.cardImplementationAbilityTiming ===
      "runner_cost_penalty_support"
  )
    return false;
  if (action.type === "start_run" && serverRefsForAction(action).length > 0)
    return true;
  if (
    (action.type === "rez_ice" || action.type === "rez_card") &&
    cardRefsForAction(action).length > 0 &&
    !action.timingPoint.startsWith("run.")
  )
    return true;
  if (
    action.type === "activated_card_ability" &&
    cardRefsForAction(action).length > 0
  )
    return true;
  if (isRunnerStatusCounterRemovalAction(action)) return false;
  if (
    action.type === "gain_credit" &&
    cardRefsForAction(action).length > 0 &&
    action.source !== "basic_action" &&
    action.source !== "game_rule"
  )
    return true;
  if (
    (action.type === "pump_breaker" || action.type === "break_subroutine") &&
    cardRefsForAction(action).length > 0
  )
    return true;
  if (isApproachIceExposeAction(action)) return false;
  if (isRemoveSpyCounterAction(action)) return false;
  if (isSuccessfulRunExtraRunDeclineAction(action)) return false;
  if (action.type === "trigger_ability" && cardRefsForAction(action).length > 0)
    return true;
  if (isPriorityAction(action)) return false;
  return cardRefsForAction(action).length > 0 || objectBoundAction(action);
}

export function actionMatchesContext(
  action: LegalAction,
  context: ActionContext,
): boolean {
  if (context.kind === "card")
    return cardRefsForAction(action).includes(context.id);
  return serverRefsForAction(action).includes(context.id);
}

export function opponentRunnerRigCardActions(
  card: VisibleCard,
  contextualActions: LegalAction[],
): LegalAction[] {
  const matchingActions = contextualActions.filter((action) =>
    actionMatchesContext(action, {
      kind: "card",
      id: card.instanceId,
      label: card.title ?? "Karte",
    }),
  );
  if (card.known) return matchingActions;
  return matchingActions.filter(
    (action) =>
      ((action.type === "trash_resource" &&
        action.payload?.cardId === card.instanceId) ||
        (action.type === "activated_card_ability" &&
          action.payload?.cardImplementationEffectKind ===
            "expose_concealed_runner_resource")) &&
      action.payload?.hiddenRunnerResource === true &&
      action.payload?.hiddenResourceSlotId === card.instanceId,
  );
}

export function actionContextStillVisible(
  context: ActionContext,
  view: PlayerView,
): boolean {
  if (context.kind === "server")
    return view.servers.some((server) => server.id === context.id);
  return visibleActionCards(view).some(
    (card) =>
      card.instanceId === context.id &&
      (card.known || isConcealedRunnerResourceCard(card)),
  );
}

export function hasLegalAction(
  actions: LegalAction[],
  type: LegalAction["type"],
): boolean {
  return actions.some((action) => action.type === type);
}

export function actionContextTitle(
  context: ActionContext,
  locale: AppLocale | string = "de",
): string {
  return actionPresentationText(
    locale,
    context.kind === "card" ? "contextSelectedCard" : "contextSelectedServer",
    {
      label:
        context.kind === "card"
          ? context.label
          : localizedServerDisplayLabel(
              context.label,
              normalizeActionPresentationLocale(locale),
            ),
    },
  );
}

function isPriorityAction(action: LegalAction): boolean {
  if (BASE_ACTION_TYPES.has(action.type)) return true;
  if (DECISION_ACTION_TYPES.has(action.type)) return true;
  return (
    action.timingPoint.startsWith("run.") ||
    action.timingPoint.startsWith("access.")
  );
}

function objectBoundAction(action: LegalAction): boolean {
  if (action.type === "start_run") return false;
  return (
    serverRefsForAction(action).length > 0 ||
    ["advance_card", "score_agenda", "trash_resource"].includes(action.type)
  );
}

export function isSelfModifyingCodeAction(
  action: Partial<Pick<LegalAction, "type" | "payload">>,
): boolean {
  return (
    action.type === "trigger_ability" &&
    actionHasAbility(action, "self_modifying_code_install_program")
  );
}

export function isApproachIceExposeAction(
  action: Partial<Pick<LegalAction, "type" | "payload">>,
): boolean {
  return (
    action.type === "trigger_ability" &&
    (typeof action.payload?.approachIceExposeDecision === "string" ||
      typeof action.payload?.approachIceExposeViewDecision === "string")
  );
}

function isRemoveSpyCounterAction(
  action: Partial<Pick<LegalAction, "type" | "payload">>,
): boolean {
  return (
    action.type === "trigger_ability" &&
    action.payload?.corpAbility === "remove_spy_counter"
  );
}

function isSuccessfulRunExtraRunDeclineAction(
  action: Partial<Pick<LegalAction, "type" | "payload">>,
): boolean {
  return (
    action.type === "trigger_ability" &&
    action.payload?.runnerAbility === "decline_successful_run_extra_run"
  );
}

function isRunnerStatusCounterRemovalAction(action: LegalAction): boolean {
  return (
    action.side === "runner" &&
    ((action.type === "trigger_ability" &&
      action.payload?.runnerAbility === "remove_runner_trace_counter") ||
      (action.type === "gain_credit" &&
        action.payload?.runnerAbility === "remove_crying_counter"))
  );
}
