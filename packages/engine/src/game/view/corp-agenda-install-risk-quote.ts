import {
  CORP_AGENDA_INSTALL_RISK_VERSION,
  type CorpAgendaInstallRiskProjection,
  type GameState,
  type LegalAction,
} from "@netgrid/shared";
import { applyAction } from "../apply-action";
import { getPlayerView } from "../player-view";
import { definitionFor } from "../state/card-server-lookup";

/** Called outside action enumeration. Reuses validation, payment, installation,
 * replacement and lifecycle owners; never exports a GameState or unseen draw. */
export function quoteCorpAgendaInstallRisk(
  state: GameState,
  action: LegalAction,
): CorpAgendaInstallRiskProjection | undefined {
  if (
    action.side !== "corp" ||
    action.type !== "install_card" ||
    action.payload?.placement !== "root" ||
    !state.corp.hq.includes(action.source) ||
    definitionFor(state, action.source).type !== "agenda"
  )
    return undefined;
  const binding = {
    schemaVersion: CORP_AGENDA_INSTALL_RISK_VERSION,
    stateVersion: state.stateVersion,
    actionId: action.actionId,
    agendaCardId: action.source,
    targetServerId: String(action.payload.serverId),
  };
  if (action.expiresAtStateVersion !== state.stateVersion)
    return { ...binding, complete: false, reason: "invalid_action_binding" };
  const result = applyAction(
    state,
    {
      matchId: state.matchId,
      side: "corp",
      actionId: action.actionId,
      clientKnownStateVersion: state.stateVersion,
    },
    { publicEventsMode: "latest" },
  );
  if (!result.ok)
    return {
      ...binding,
      complete: false,
      reason: "native_installation_rejected",
    };
  const after = result.state;
  if (
    after.randomCounter !== state.randomCounter ||
    after.corp.rd.length !== state.corp.rd.length ||
    after.corp.rd.some((id, index) => id !== state.corp.rd[index])
  )
    return { ...binding, complete: false, reason: "information_boundary" };
  if (after.pendingChoice || after.pendingCorpCreditGainReplacement)
    return { ...binding, complete: false, reason: "pending_resolution" };
  const agenda = after.cardInstances[action.source];
  if (
    agenda?.zone.side !== "corp" ||
    agenda.zone.zone !== "serverRoot" ||
    (binding.targetServerId !== "new_remote" &&
      agenda.zone.serverId !== binding.targetServerId)
  )
    return {
      ...binding,
      complete: false,
      reason: "installation_did_not_remain_at_target",
    };
  const {
    legalActions: _actions,
    publicEvents: _events,
    ...projectedView
  } = getPlayerView(after, "corp", { publicEventLimit: 0 });
  return {
    ...binding,
    complete: true,
    projectedServerId: agenda.zone.serverId,
    projectedView,
  };
}
