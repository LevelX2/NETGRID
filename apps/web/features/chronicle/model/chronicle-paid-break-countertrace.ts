import type { PublicGameEvent } from "@netgrid/shared";
import { publicCardTitle } from "../../cards/public-card-presentation";
import { cardDefinitionIdValue } from "../../cards/card-definition-id";
import { numberValue } from "./payload";
import type { ChronicleContext, ChronicleTranslate } from "./types";

export function paidBreakCountertraceChronicle(
  event: PublicGameEvent,
  context: Omit<ChronicleContext, "side"> & { translate: ChronicleTranslate },
): { title?: string; cleanup?: string } {
  const p = event.publicPayload;
  const { translate: t } = context;
  const name = (id: unknown) =>
    publicCardTitle(cardDefinitionIdValue(id), context.cardPresentationsById);
  let title: string | undefined;
  let cleanup: string | undefined;
  if (p.paidBreakerReactionWindow === true) {
    title = t("details.paidBreakCountertraceWindow", { credits: numberValue(p.breakerCreditsPaid) ?? 0 });
  } else if (p.paidBreakerReactionDeclined === true) {
    title = t("details.paidBreakCountertraceDeclined");
  } else if (p.paidBreakerCountertracePlayed === true) {
    const card = name(p.paidBreakerCountertraceSourceDefinitionId);
    const ice = name(p.paidBreakerCountertraceIceDefinitionId);
    const trace = numberValue(p.traceLimit);
    const credits = numberValue(p.paidBreakerCountertracePlayCredits);
    if (!card || !ice || trace === undefined || credits === undefined)
      throw Error("paid_break_countertrace_chronicle_play_unbound");
    title = t("details.paidBreakCountertracePlayed", { card, ice, trace, credits });
  } else if (p.paidBreakerCountertraceSettled === true) {
    const card = name(p.paidBreakerCountertraceSourceDefinitionId);
    const ice = name(p.paidBreakerCountertraceIceDefinitionId);
    const index = numberValue(p.paidBreakerCountertracePreventedIndex);
    const retry = numberValue(p.paidBreakerCountertraceRetryCredits);
    if (!card || !ice || (index !== undefined && retry === undefined))
      throw Error("paid_break_countertrace_chronicle_result_unbound");
    title = index !== undefined && retry !== undefined
      ? t("details.paidBreakCountertracePrevented", { card, ice, subroutine: index + 1, retry })
      : t("details.paidBreakCountertraceFailed", { card, ice });
  }
  if (p.paidBreakerCountertraceCleanupSourceDefinitionId !== undefined) {
    const card = name(p.paidBreakerCountertraceCleanupSourceDefinitionId);
    const ice = name(p.paidBreakerCountertraceCleanupIceDefinitionId);
    const debt = numberValue(p.paidBreakerCountertraceCorpActionDebt);
    if (!card || !ice || debt === undefined || typeof p.paidBreakerCountertraceTrashedIce !== "boolean")
      throw Error("paid_break_countertrace_chronicle_cleanup_unbound");
    cleanup = p.paidBreakerCountertraceTrashedIce
      ? t("details.paidBreakCountertraceCleanup", { card, ice, debt })
      : t("details.paidBreakCountertraceCleanupAlreadyGone", { card, ice, debt });
  }
  return { ...(title ? { title } : {}), ...(cleanup ? { cleanup } : {}) };
}
