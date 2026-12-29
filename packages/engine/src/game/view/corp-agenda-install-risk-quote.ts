import {
  CORP_AGENDA_INSTALL_RISK_VERSION,
  type CorpAgendaInstallRiskProjection,
  type GameState,
  type LegalAction,
} from "@netgrid/shared";
import { quoteCorpActionRisk } from "./corp-action-risk-projection";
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
  const nativeProjection = quoteCorpActionRisk(state, action);
  const binding = {
    schemaVersion: CORP_AGENDA_INSTALL_RISK_VERSION,
    stateVersion: state.stateVersion,
    actionId: action.actionId,
    agendaCardId: action.source,
    targetServerId: String(action.payload.serverId),
  };
  if (!nativeProjection || action.expiresAtStateVersion !== state.stateVersion ||
      nativeProjection.stateVersion !== state.stateVersion || nativeProjection.actionId !== action.actionId)
    return { ...binding, complete: false, reason: "invalid_action_binding" };
  if (!nativeProjection.complete)
    return {
      ...binding,
      complete: false,
      reason: nativeProjection.reason === "native_action_rejected"
        ? "native_installation_rejected" : nativeProjection.reason,
    };
  const server = nativeProjection.projectedView.servers.find(
    (item) => item.root.some((card) => card.instanceId === action.source),
  );
  if (
    !server ||
    (binding.targetServerId !== "new_remote" &&
      server.id !== binding.targetServerId)
  )
    return {
      ...binding,
      complete: false,
      reason: "installation_did_not_remain_at_target",
    };
  const window = nativeProjection.runnerWindow;
  const views = window.complete
    ? [window.projectedView]
    : window.publicReserveTrade?.alternatives.map((branch) => branch.projectedView) ?? [];
  if (views.some((view) =>
      !view.servers.some((item) => item.id === server.id &&
        item.root.some((card) => card.instanceId === action.source))))
    return { ...binding, complete: false, reason: "installation_did_not_remain_at_target" };
  return {
    ...binding,
    complete: true,
    projectedServerId: server.id,
    projectedView: nativeProjection.projectedView,
    runnerWindow: nativeProjection.runnerWindow,
  };
}
