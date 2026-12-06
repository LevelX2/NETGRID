import type {
  CorpAgendaInstallRiskProjection,
  CorpActionRiskProjection,
  LegalAction,
  PlayerView,
} from "@netgrid/shared";

/** Engine-backed input composition only; never chooses an action or a target. */
export function collectCorpAgendaInstallRiskQuotes(
  view: PlayerView,
  quotes: {
    action: (action: LegalAction) => CorpActionRiskProjection | undefined;
    agenda: (
      action: LegalAction,
    ) => CorpAgendaInstallRiskProjection | undefined;
  },
): LegalAction[] {
  if (!view.own.gripOrHq.some((card) => card.type === "agenda") &&
      !view.servers.some((server) => server.root.some((card) => card.known && card.type === "agenda")))
    return view.legalActions;
  return view.legalActions.map((action) => {
    if (view.side !== "corp" || action.timingPoint !== "corp_action.main")
      return action;
    const agenda = action.type === "install_card" &&
      action.payload?.placement === "root" &&
      view.own.gripOrHq.some(
        (card) => card.instanceId === action.source && card.type === "agenda",
      );
    const projection = agenda ? quotes.agenda(action) : undefined;
    const native = agenda ? undefined : quotes.action(action);
    if (!agenda && !native) throw new Error("corp_action_risk_quote_missing");
    if (agenda && !projection)
      throw new Error("corp_agenda_install_risk_quote_missing");
    return {
      ...action,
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
