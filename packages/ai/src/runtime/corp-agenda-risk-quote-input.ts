import { readPaidFortIceStrengthOffer } from "../corp/defense/paid-fort-ice-strength";
import { visibleInstalledRoot } from "./visible-server-cards";
import type {
  CorpAgendaInstallRiskProjection,
  CorpActionRiskProjection,
  CorpScoreDevelopmentQuote,
  LegalAction,
  PlayerView,
} from "@netgrid/shared";

/** Engine-backed input composition only; never chooses an action or a target. */
export function collectCorpAgendaInstallRiskQuotes(
  view: PlayerView,
  quotes: {
    action: (action: LegalAction) => CorpActionRiskProjection | undefined;
    score: (action: LegalAction) => CorpScoreDevelopmentQuote | undefined;
    agenda: (
      action: LegalAction,
    ) => CorpAgendaInstallRiskProjection | undefined;
  },
  reviewActions?: Map<string, LegalAction>,
): LegalAction[] {
  const agendaRisk = view.own.gripOrHq.some((card) => card.type === "agenda") ||
    view.servers.some((server) => visibleInstalledRoot(server).some((card) => card.known && card.type === "agenda"));
  const paidFortRisk = view.own.clicks === 0 && view.legalActions.some((action) => {
    const offer = readPaidFortIceStrengthOffer(action);
    return offer && offer.paidFortIceStrengthCost > 0 &&
      view.servers.some((fort) => fort.id === offer.paidFortIceStrengthServerId &&
        fort.ice.length > 0 && fort.ice.filter((ice) => !ice.rezzed).length <= 1);
  });
  if (!agendaRisk && !paidFortRisk) return view.legalActions;
  return view.legalActions.map((action) => {
    if (view.side !== "corp" || action.timingPoint !== "corp_action.main" ||
       (!agendaRisk && action.type !== "end_turn"))
      return action;
    const agenda = action.type === "install_card" &&
      action.payload?.placement === "root" &&
      view.own.gripOrHq.some(
        (card) => card.instanceId === action.source && card.type === "agenda",
      );
    // A projected plan review needs all legal alternatives, but not every
    // next Runner window. Keep score and completion inputs fully quoted.
    if (
      reviewActions &&
      !agenda &&
      action.type !== "advance_card" &&
      action.type !== "end_turn"
    ) {
      reviewActions.set(action.actionId, action);
      return { ...action, payload: { ...action.payload } };
    }
    const projection = agenda ? quotes.agenda(action) : undefined;
    const native = agenda ? undefined : quotes.action(action);
    if (!agenda && !native) throw new Error("corp_action_risk_quote_missing");
    if (agenda && !projection)
      throw new Error("corp_agenda_install_risk_quote_missing");
    const score = agenda || action.type === "advance_card"
      ? quotes.score(action)
      : undefined;
    return {
      ...action,
      ...(score ? { corpScoreDevelopmentQuote: score } : {}),
      payload: {
        ...action.payload,
        ...(native ? { corpActionRiskProjectionJson: JSON.stringify(native) } : {}),
        ...(projection
          ? { corpAgendaInstallRiskProjectionJson: JSON.stringify(projection) }
          : {}),
      },
    };
  });
}
