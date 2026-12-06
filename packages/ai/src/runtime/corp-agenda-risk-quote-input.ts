import type {
  CorpAgendaInstallRiskProjection,
  LegalAction,
  PlayerView,
} from "@netgrid/shared";

/** Engine-backed input composition only; never chooses an action or a target. */
export function collectCorpAgendaInstallRiskQuotes(
  view: PlayerView,
  quote: (action: LegalAction) => CorpAgendaInstallRiskProjection | undefined,
): LegalAction[] {
  return view.legalActions.map((action) => {
    if (
      view.side !== "corp" ||
      action.type !== "install_card" ||
      action.payload?.placement !== "root" ||
      !view.own.gripOrHq.some(
        (card) => card.instanceId === action.source && card.type === "agenda",
      )
    )
      return action;
    const projection = quote(action);
    if (!projection) throw new Error("corp_agenda_install_risk_quote_missing");
    return {
      ...action,
      payload: {
        ...action.payload,
        corpAgendaInstallRiskProjectionJson: JSON.stringify(projection),
      },
    };
  });
}
