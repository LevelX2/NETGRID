import {
  isCardDefinitionId,
  isRunId,
  PAID_BREAK_COUNTERTRACE_SOURCE,
  type PaidBreakCountertraceChoiceQuote,
  type PlayerView,
  type VisibleChoiceRequest,
} from "@netgrid/shared";
import { isNonNegativeSafeInteger, isNonEmptyString } from "./values";

export function sanitizePaidBreakCountertraceChoiceQuote(
  actor: PlayerView["side"],
  version: number,
  choice: VisibleChoiceRequest,
  option: VisibleChoiceRequest["options"][number],
  run: PlayerView["run"],
): PaidBreakCountertraceChoiceQuote | undefined {
  if (
    actor !== "corp" || choice.side !== "corp" ||
    choice.source !== PAID_BREAK_COUNTERTRACE_SOURCE || option.id === "decline"
  ) return undefined;
  const q = option.paidBreakCountertraceQuote;
  if (
    !q || q.schemaVersion !== "paid-break-countertrace-choice-v1" ||
    choice.stateVersion !== version || q.stateVersion !== version ||
    choice.visibility !== "private_to_side" || choice.kind !== "select_option" ||
    !isRunId(q.runId) || run?.runId !== q.runId ||
    q.sourceId !== option.id || option.value !== q.sourceId ||
    !isNonEmptyString(q.iceId) || !isCardDefinitionId(q.iceDefinitionId) ||
    !isCardDefinitionId(q.sourceDefinitionId) ||
    (q.hostedAgenda !== undefined &&
      (!isNonEmptyString(q.hostedAgenda.cardId) || !isCardDefinitionId(q.hostedAgenda.definitionId))) ||
    !["modern_open", "classic_blind", "classic_blind_corp_ties"].includes(q.traceProfile) ||
    ![q.traceLimit, q.firstIndex, q.retryAdditionalCreditCost, q.actionDebt, q.playCredits].every(isNonNegativeSafeInteger) ||
    typeof q.firstSubroutineEndsRun !== "boolean" ||
    (q.guaranteedBidCredits !== undefined && !isNonNegativeSafeInteger(q.guaranteedBidCredits))
  ) throw Error("invalid_paid_break_countertrace_choice_quote");
  return {
    schemaVersion: q.schemaVersion,
    stateVersion: q.stateVersion,
    runId: q.runId,
    iceId: q.iceId,
    iceDefinitionId: q.iceDefinitionId,
    sourceId: q.sourceId,
    sourceDefinitionId: q.sourceDefinitionId,
    ...(q.hostedAgenda ? { hostedAgenda:{ cardId:q.hostedAgenda.cardId,definitionId:q.hostedAgenda.definitionId } } : {}),
    traceProfile: q.traceProfile,
    traceLimit: q.traceLimit,
    firstIndex: q.firstIndex,
    firstSubroutineEndsRun: q.firstSubroutineEndsRun,
    retryAdditionalCreditCost: q.retryAdditionalCreditCost,
    actionDebt: q.actionDebt,
    playCredits: q.playCredits,
    ...(q.guaranteedBidCredits !== undefined ? { guaranteedBidCredits: q.guaranteedBidCredits } : {}),
  };
}
