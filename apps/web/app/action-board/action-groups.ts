import type { LegalAction } from "../../lib/presented-player-view";
import { normalAdvancePresentationActions } from "../normal-advance-actions";
import { isContextualLegalAction } from "./action-context";
import { cardRefsForAction, serverRefsForAction } from "./references";
import type { AppLocale } from "../../i18n/locale";
import { actionPresentationText } from "../../i18n/action-presentation";

const ACTION_GROUP_LABELS: Record<LegalAction["type"], string> = {
  set_hosted_credit_reservation: "Credits",
  mandatory_draw: "Karten ziehen",
  gain_credit: "Credits",
  draw_card: "Karten ziehen",
  activated_card_ability: "Kartenfähigkeit",
  install_card: "Installieren",
  play_event: "Spielen",
  play_operation: "Spielen",
  advance_card: "Ausbauen",
  score_agenda: "Agenda/Server",
  start_run: "Run",
  jack_out: "Run",
  rez_ice: "Begegnung",
  rez_card: "Begegnung",
  decline_rez: "Begegnung",
  enter_maintenance: "Überlastung",
  decline_maintenance: "Überlastung",
  repair_card: "Wartung",
  pump_breaker: "Begegnung",
  break_subroutine: "Begegnung",
  continue_run: "Run",
  access_card: "Zugriff",
  steal_agenda: "Zugriff",
  trash_accessed_card: "Zugriff",
  trash_resource: "Tags/Ressourcen",
  decline_trash: "Zugriff",
  remove_tag: "Tags/Ressourcen",
  purge_virus_counters: "Virus-Counter",
  purge_runner_virus_counters: "Virus-Counter",
  forgo_action: "Zug",
  move_to_set_aside: "Spezialzonen",
  move_to_removed_from_game: "Spezialzonen",
  return_from_set_aside: "Spezialzonen",
  change_card_control: "Kontrolle",
  stop_restricted_action_sequence: "Installationssequenz",
  resolve_choice: "Entscheidung",
  trigger_ability: "Weitere Aktionen",
  end_turn: "Zug",
};

export function splitLegalActions(actions: LegalAction[]): {
  primaryActions: LegalAction[];
  contextualActions: LegalAction[];
} {
  const primaryActions: LegalAction[] = [];
  const contextualActions: LegalAction[] = [];
  const conversions: LegalAction[] = [];
  for (const action of normalAdvancePresentationActions(actions)) {
    if (isContextualLegalAction(action)) {
      if (!hasSelectableActionContext(action)) {
        warnContextlessLegalAction(action);
        primaryActions.push(action);
      } else {
        contextualActions.push(action);
        // Keep the Rig shortcut and offer the same conversion alongside the basic actions.
        if (
          action.side === "runner" &&
          action.timingPoint === "runner_action.main" &&
          action.type === "activated_card_ability" &&
          action.payload?.cardImplementationAbilityKey ===
            "convert_socket_set_to_pipe_counter"
        )
          conversions.push(action);
      }
    } else {
      primaryActions.push(action);
    }
  }
  if (conversions.length) {
    const end = primaryActions.findIndex(
      (action) => action.type === "end_turn",
    );
    primaryActions.splice(
      end < 0 ? primaryActions.length : end,
      0,
      ...conversions,
    );
  }
  return { primaryActions, contextualActions };
}

export function shouldShowEmptyLegalActionMessage(input: {
  primaryActionCount: number;
  hasSelectedContext: boolean;
  cardContextActive: boolean;
  hasHiddenContextActions: boolean;
}): boolean {
  return (
    input.primaryActionCount === 0 &&
    !input.hasSelectedContext &&
    !input.cardContextActive &&
    !input.hasHiddenContextActions
  );
}

function hasSelectableActionContext(action: LegalAction): boolean {
  return (
    cardRefsForAction(action).length > 0 ||
    serverRefsForAction(action).length > 0
  );
}

function warnContextlessLegalAction(action: LegalAction): void {
  if (process.env.NODE_ENV === "production") return;
  console.warn(
    "NETGRID legal action was classified as contextual without a selectable context; keeping it visible as a primary action.",
    {
      actionId: action.actionId,
      type: action.type,
      source: action.source,
      timingPoint: action.timingPoint,
      label: action.label,
    },
  );
}

export function actionGroupLabel(
  type: LegalAction["type"],
  locale: AppLocale = "de",
): string {
  if (locale === "de") return ACTION_GROUP_LABELS[type] ?? "Weitere Aktionen";
  if (type === "mandatory_draw" || type === "draw_card")
    return actionPresentationText(locale, "groupCards");
  if (type === "gain_credit" || type === "set_hosted_credit_reservation")
    return actionPresentationText(locale, "groupCredits");
  if (type === "activated_card_ability")
    return actionPresentationText(locale, "groupCardAbility");
  if (
    type === "enter_maintenance" ||
    type === "decline_maintenance" ||
    type === "repair_card"
  )
    return actionPresentationText(locale, "groupMaintenance");
  if (type === "install_card")
    return actionPresentationText(locale, "groupInstall");
  if (type === "play_event" || type === "play_operation")
    return actionPresentationText(locale, "groupPlay");
  if (type === "advance_card")
    return actionPresentationText(locale, "groupAdvance");
  if (type === "score_agenda")
    return actionPresentationText(locale, "groupAgendaServer");
  if (type === "start_run" || type === "continue_run" || type === "jack_out")
    return actionPresentationText(locale, "groupRun");
  if (
    type === "rez_ice" ||
    type === "rez_card" ||
    type === "decline_rez" ||
    type === "pump_breaker" ||
    type === "break_subroutine"
  )
    return actionPresentationText(locale, "groupEncounter");
  if (
    type === "access_card" ||
    type === "steal_agenda" ||
    type === "trash_accessed_card" ||
    type === "decline_trash"
  )
    return actionPresentationText(locale, "groupAccess");
  if (type === "trash_resource" || type === "remove_tag")
    return actionPresentationText(locale, "groupTagsResources");
  if (type === "purge_virus_counters" || type === "purge_runner_virus_counters")
    return actionPresentationText(locale, "groupVirusCounters");
  if (type === "forgo_action" || type === "end_turn")
    return actionPresentationText(locale, "groupTurn");
  if (
    type === "move_to_set_aside" ||
    type === "move_to_removed_from_game" ||
    type === "return_from_set_aside"
  )
    return actionPresentationText(locale, "groupSpecialZones");
  if (type === "change_card_control")
    return actionPresentationText(locale, "groupControl");
  if (type === "stop_restricted_action_sequence")
    return actionPresentationText(locale, "groupInstallSequence");
  if (type === "resolve_choice")
    return actionPresentationText(locale, "groupDecision");
  return actionPresentationText(locale, "groupOther");
}
