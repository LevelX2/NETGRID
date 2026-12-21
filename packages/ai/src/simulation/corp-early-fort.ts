import type { AiDecisionInput } from "@netgrid/shared";
import { corpIceInstallHasCurrentCompleteRezQuote } from "../corp/defense/corp-defense-domain-signals";
import { corpAvailableRemoteRezCredits } from "../corp/defense/corp-defense-remote-rez-budget";
import type { CorpStrategicOffer } from "../plans/corp-strategic-offers";
import { isCorpOpeningTurnSerial } from "../runtime/corp-opening-rush";

// A later construction project may fund a layer over time. For an
// optional opening investment, require the actual price now, after
// the central reserve. Being able to pay does not certify a stop.
export function earlyFortRefusal(
  input: AiDecisionInput,
  actionId: string,
  option: CorpStrategicOffer,
) {
  if (!isCorpOpeningTurnSerial(input.playerView.turnSerial)) return null;
  const action = input.legalActions.find((a) => a.actionId === actionId);
  const target = action?.payload?.serverId;
  if (
    !action ||
    typeof target !== "string" ||
    option.role !== "remote" ||
    option.provider !== "defense" ||
    !option.remote?.available ||
    !option.installation ||
    !corpIceInstallHasCurrentCompleteRezQuote(
      input,
      action,
      action.source,
      target,
    ) ||
    action.payload?.postInstallRezQuoteCostKind !== "fixed" ||
    action.payload.postInstallRezQuoteMandatoryAgendaPointCost !== 0
  )
    return "early_fort_unquoted";
  if (
    input.playerView.own.installRezOnlyCredits ||
    input.playerView.own.corpEndTurnCreditObligation?.creditsDue ||
    option.immediate.credits + option.installation.rez >
      corpAvailableRemoteRezCredits(input)
  )
    return "early_fort_unfunded";
  return null;
}
