import { actionCreditCost } from "../runtime/action-cost";
import {
  isCardDefinitionId,
  type CorpIceRezReservePreparationQuote,
  type LegalAction,
} from "@netgrid/shared";
const integer = (v: unknown): v is number =>
  typeof v === "number" && Number.isSafeInteger(v) && v >= 0;
const text = (v: unknown): v is string => typeof v === "string" && v.length > 0;
const closed = (
  v: unknown,
  keys: readonly string[],
): v is Record<string, unknown> =>
  !!v &&
  typeof v === "object" &&
  !Array.isArray(v) &&
  Object.keys(v).every((k) => keys.includes(k));

export function validateCorpIceRezReservePreparation(
  action: LegalAction,
): CorpIceRezReservePreparationQuote | undefined {
  const q: unknown = action.corpIceRezReservePreparationQuote;
  if (
    !closed(q, [
      "schemaVersion",
      "context",
      "actionId",
      "stateVersion",
      "sourceCardInstanceId",
      "sourceDefinitionId",
      "sourceServerId",
      "activationCredits",
      "currentActionCredits",
      "subsequentRezCredits",
      "regularCreditsBeforeActivation",
      "preparationPayable",
      "regularCreditsAfterActivation",
      "hostedCreditsBefore",
      "sourceHostedCreditsAfterActivation",
      "targets",
      "unquotedTargetCardInstanceIds",
    ]) ||
    q.schemaVersion !== "corp-ice-rez-reserve-preparation-v1" ||
    action.side !== "corp" ||
    (q.context === "rez"
      ? action.type !== "rez_card" || action.payload?.rootRez !== true
      : q.context !== "install_then_rez" || action.type !== "install_card") ||
    q.actionId !== action.actionId ||
    q.stateVersion !== action.expiresAtStateVersion ||
    q.sourceCardInstanceId !== action.source ||
    q.sourceCardInstanceId !== action.payload?.cardId ||
    !isCardDefinitionId(q.sourceDefinitionId) ||
    !text(q.sourceServerId) ||
    q.sourceServerId !== action.payload?.serverId ||
    !integer(q.activationCredits) ||
    !integer(q.currentActionCredits) ||
    !integer(q.subsequentRezCredits) ||
    !integer(q.regularCreditsBeforeActivation) ||
    q.activationCredits !== q.currentActionCredits + q.subsequentRezCredits ||
    q.currentActionCredits !==
      actionCreditCost(action) ||
    (q.context === "rez" && q.subsequentRezCredits !== 0) ||
    q.preparationPayable !==
      q.activationCredits <= q.regularCreditsBeforeActivation ||
    (q.preparationPayable
      ? !integer(q.regularCreditsAfterActivation) ||
        q.regularCreditsAfterActivation !==
          q.regularCreditsBeforeActivation - q.activationCredits
      : q.regularCreditsAfterActivation !== null) ||
    !integer(q.hostedCreditsBefore) ||
    !integer(q.sourceHostedCreditsAfterActivation) ||
    q.sourceHostedCreditsAfterActivation <= 0 ||
    !Array.isArray(q.targets) ||
    !Array.isArray(q.unquotedTargetCardInstanceIds) ||
    !q.unquotedTargetCardInstanceIds.every(text)
  )
    return undefined;
  for (const t of q.targets)
    if (
      !closed(t, [
        "targetCardInstanceId",
        "targetDefinitionId",
        "serverId",
        "rezCredits",
        "mandatoryAgendaPoints",
        "creditPayableBefore",
        "creditPayableAfter",
      ]) ||
      !text(t.targetCardInstanceId) ||
      !isCardDefinitionId(t.targetDefinitionId) ||
      !text(t.serverId) ||
      !integer(t.rezCredits) ||
      !integer(t.mandatoryAgendaPoints) ||
      typeof t.creditPayableBefore !== "boolean" ||
      typeof t.creditPayableAfter !== "boolean" ||
      t.creditPayableBefore !==
        t.rezCredits <=
          q.regularCreditsBeforeActivation + q.hostedCreditsBefore ||
      t.creditPayableAfter !==
        (integer(q.regularCreditsAfterActivation) &&
          t.rezCredits <=
            q.regularCreditsAfterActivation +
              q.hostedCreditsBefore +
              q.sourceHostedCreditsAfterActivation)
    )
      return undefined;
  return structuredClone(q) as CorpIceRezReservePreparationQuote;
}
