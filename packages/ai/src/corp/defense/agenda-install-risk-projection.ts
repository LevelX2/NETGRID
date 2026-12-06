import {
  CORP_AGENDA_INSTALL_RISK_VERSION,
  type AiDecisionInput,
  type CorpAgendaInstallRiskProjection,
  type LegalAction,
} from "@netgrid/shared";
import { actionMatchesCurrentDecision } from "../../actions/current-legal-action";
import { PlanResolutionFailure } from "../../plans/plan-resolution-failure";

export function readCorpAgendaInstallRiskProjection(
  input: AiDecisionInput,
  action: LegalAction,
): CorpAgendaInstallRiskProjection {
  const raw = action.payload?.corpAgendaInstallRiskProjectionJson;
  const fail = (): never => {
    throw new PlanResolutionFailure("engine_quote_contract_failed", {
      side: input.side,
      stateVersion: input.playerView.stateVersion,
      timingPoint: input.playerView.timingPoint,
      legalActionTypes: [action.type],
      unresolvedActionIds: [action.actionId],
      owner: "rules_contract",
      removalCondition:
        "Provide a current native Corp agenda-install risk projection bound to this exact action, agenda and target.",
    });
  };
  if (
    input.side !== "corp" ||
    !actionMatchesCurrentDecision(input, action) ||
    action.type !== "install_card" ||
    action.payload?.placement !== "root" ||
    typeof raw !== "string"
  )
    return fail();
  let value: CorpAgendaInstallRiskProjection;
  try {
    value = JSON.parse(raw);
  } catch {
    return fail();
  }
  if (
    !value ||
    value.schemaVersion !== CORP_AGENDA_INSTALL_RISK_VERSION ||
    value.actionId !== action.actionId ||
    value.stateVersion !== input.playerView.stateVersion ||
    value.agendaCardId !== action.source ||
    value.targetServerId !== action.payload.serverId ||
    typeof value.complete !== "boolean"
  )
    return fail();
  if (
    value.complete &&
    (value.projectedView?.side !== "corp" ||
      value.projectedView.stateVersion !== value.stateVersion + 1 ||
      value.projectedView.own.gripOrHq.some(
        (card) => card.instanceId === action.source,
      ) ||
      !value.projectedView.servers.some(
        (server) =>
          server.id === value.projectedServerId &&
          server.root.some((card) => card.instanceId === action.source),
      ))
  )
    return fail();
  return value;
}
