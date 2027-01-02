import {
  isRemoteServerId,
  type CorpDirectAgendaInstall,
  type LegalAction,
} from "@netgrid/shared";
import { directRunnerWindowIsBound } from "./corp-action-risk-projection";

export function boundAgendaReview(
  value: CorpDirectAgendaInstall,
  action: LegalAction,
) {
  const view = value.installation;
  const card = view?.agenda;
  const site = value.projectedServerId;
  return (
    value.complete === true &&
    !("projectedView" in value) &&
    value.actionId === action.actionId &&
    value.stateVersion === action.expiresAtStateVersion &&
    value.agendaCardId === action.source &&
    value.targetServerId === action.payload?.serverId &&
    isRemoteServerId(site) &&
    (value.targetServerId === "new_remote" || value.targetServerId === site) &&
    !action.payload?.rootReplacement &&
    !action.payload?.rootDepartureDrawCount &&
    view?.stateVersion === value.stateVersion + 1 &&
    Number.isSafeInteger(view.own?.clicks) &&
    view.own.clicks >= 0 &&
    Number.isSafeInteger(view.own.credits) &&
    view.own.credits >= 0 &&
    !("installRezOnlyCredits" in view.own) &&
    !("corpEndTurnCreditObligation" in view.own) &&
    Array.isArray(view.hqIds) &&
    view.hqIds.every(
      (id) => typeof id === "string" && id.length > 0 && id !== action.source,
    ) &&
    card?.known === true &&
    card.type === "agenda" &&
    card.instanceId === action.source &&
    card.controller === "corp" &&
    card.owner === "corp" &&
    card.scoreContinuationQuote?.agendaCardId === action.source &&
    card.scoreContinuationQuote.serverId === site &&
    card.scoreContinuationQuote.expiresAtStateVersion === view.stateVersion &&
    directRunnerWindowIsBound(value.runnerWindow, view.stateVersion) &&
    Array.isArray(value.runnerWindow.projectedView.servers) &&
    value.runnerWindow.projectedView.servers.some(
      (s) =>
        s.id === site &&
        Array.isArray(s.root) &&
        s.root.some(
          (c) =>
            c.known &&
            c.type === "agenda" &&
            c.instanceId === action.source &&
            c.definitionId === card.definitionId,
        ),
    )
  );
}
