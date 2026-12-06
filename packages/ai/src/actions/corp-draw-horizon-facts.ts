import type { LegalAction } from "@netgrid/shared";
import { planningCardByDefinitionId } from "@netgrid/cards/planning";

export function currentCorpDrawHorizonQuote(action: LegalAction) {
  const q = action.corpDrawHorizonQuote;
  if (!q) return;
  const integer = (n: unknown) =>
    typeof n === "number" && Number.isSafeInteger(n) && n >= 0;
  const binding = [
    "schemaVersion",
    "actionId",
    "stateVersion",
    "timingPoint",
    "sourceCardInstanceId",
    "sourceDefinitionId",
    "complete",
  ];
  const fields = [
    "grossDrawCountMaximum",
    "netDeckConsumptionMaximum",
    "netHandDeltaMaximum",
    "mandatoryBaseDrawCountMaximum",
    "mandatoryGrossDrawCountMaximum",
    "mandatoryVirusDrawCountMaximum",
  ];
  if (
    action.side !== "corp" ||
    q.schemaVersion !== "corp-draw-horizon-v1" ||
    q.actionId !== action.actionId ||
    q.stateVersion !== action.expiresAtStateVersion ||
    q.timingPoint !== action.timingPoint ||
    q.sourceCardInstanceId !== action.source ||
    !integer(q.sourceDefinitionId) ||
    planningCardByDefinitionId(q.sourceDefinitionId) === undefined ||
    (q.complete !== true && q.complete !== false) ||
    Object.keys(q).some(
      (k) => ![...binding, ...(q.complete ? fields : ["reason"])].includes(k),
    ) ||
    (q.complete
      ? !integer(q.grossDrawCountMaximum) ||
        q.grossDrawCountMaximum < 1 ||
        !integer(q.netDeckConsumptionMaximum) ||
        q.netDeckConsumptionMaximum > q.grossDrawCountMaximum ||
        !Number.isSafeInteger(q.netHandDeltaMaximum) ||
        !integer(q.mandatoryBaseDrawCountMaximum) ||
        q.mandatoryBaseDrawCountMaximum < 1 ||
        !integer(q.mandatoryGrossDrawCountMaximum) ||
        q.mandatoryGrossDrawCountMaximum < q.mandatoryBaseDrawCountMaximum ||
        !integer(q.mandatoryVirusDrawCountMaximum) ||
        q.mandatoryVirusDrawCountMaximum >= q.mandatoryBaseDrawCountMaximum
      : ![
          "installation_response_required",
          "installation_changed_draw_pile",
          "projection_branch_limit",
        ].includes(q.reason))
  )
    throw Error("corp_draw_horizon_quote_unbound");
  return q;
}
