import {
  isCorpScoreDevelopmentQuote,
  type CorpScoreDevelopmentQuote,
  type LegalAction,
} from "@netgrid/shared";

export function sanitizeCorpScoreDevelopmentQuote(
  action: LegalAction,
): CorpScoreDevelopmentQuote | undefined {
  const quote = action.corpScoreDevelopmentQuote;
  if (quote === undefined) return undefined;
  const installing =
    action.type === "install_card" && action.payload?.placement === "root";
  if (
    !isCorpScoreDevelopmentQuote(quote) ||
    action.side !== "corp" ||
    action.timingPoint !== "corp_action.main" ||
    (!installing && action.type !== "advance_card") ||
    (action.choiceRequirements?.length && quote.complete) ||
    quote.actionId !== action.actionId ||
    quote.stateVersion !== action.expiresAtStateVersion ||
    quote.agendaCardId !== action.source ||
    (installing && quote.targetServerId !== action.payload?.serverId)
  )
    throw Error("corp_score_development_quote_binding_invalid");
  return structuredClone(quote);
}
