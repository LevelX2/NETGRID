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
    agendas: (
      actions: readonly LegalAction[],
    ) => ReadonlyMap<LegalAction, CorpAgendaInstallRiskProjection>;
  },
  reviewActions?: Map<string, LegalAction>,
): {
  actions: LegalAction[];
  nativeInstalls?: ReadonlyMap<LegalAction, CorpAgendaInstallRiskProjection>;
} {
  const agendaRisk = view.own.gripOrHq.some((card) => card.type === "agenda") ||
    view.servers.some((server) => visibleInstalledRoot(server).some((card) => card.known && card.type === "agenda"));
  const paidFortRisk = view.own.clicks === 0 && view.legalActions.some((action) => {
    const offer = readPaidFortIceStrengthOffer(action);
    return offer && offer.paidFortIceStrengthCost > 0 &&
      view.servers.some((fort) => fort.id === offer.paidFortIceStrengthServerId &&
        fort.ice.length > 0 && fort.ice.filter((ice) => !ice.rezzed).length <= 1);
  });
  if (!agendaRisk && !paidFortRisk) return { actions: view.legalActions };
  const agendaActions = view.legalActions.filter((action) =>
    view.side === "corp" && action.timingPoint === "corp_action.main" &&
    action.type === "install_card" && action.payload?.placement === "root" &&
    view.own.gripOrHq.some(
      (card) => card.instanceId === action.source && card.type === "agenda",
    ),
  );
  const installs = quotes.agendas(agendaActions);
  const nativeInstalls = new Map<LegalAction, CorpAgendaInstallRiskProjection>();
  const actions = view.legalActions.map((action) => {
    if (view.side !== "corp" || action.timingPoint !== "corp_action.main" ||
       (!agendaRisk && action.type !== "end_turn"))
      return action;
    const agenda = agendaActions.includes(action);
    // Score consumes the agenda's native installation during discovery.
    // For every other action a review can ask for its Runner window later,
    // independently of the current advancement and turn-completion facts.
    const deferred = reviewActions && !agenda;
    if (deferred) reviewActions.set(action.actionId, action);
    const projection = installs.get(action);
    const native = agenda || deferred ? undefined : quotes.action(action);
    if (!agenda && !deferred && !native)
      throw new Error("corp_action_risk_quote_missing");
    if (agenda && !projection)
      throw new Error("corp_agenda_install_risk_quote_missing");
    const score = agenda || action.type === "advance_card"
      ? quotes.score(action)
      : undefined;
    const enriched = {
      ...action,
      ...(score ? { corpScoreDevelopmentQuote: score } : {}),
      payload: {
        ...action.payload,
        ...(native ? { corpActionRiskProjectionJson: JSON.stringify(native) } : {}),
      },
    };
    if (projection) nativeInstalls.set(enriched, projection);
    return enriched;
  });
  return { actions, nativeInstalls };
}
