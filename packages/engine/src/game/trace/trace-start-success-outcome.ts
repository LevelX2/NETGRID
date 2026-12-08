import type {
  GameState,
  LegalAction,
  VisibleTraceStartReactionQuote,
} from "@netgrid/shared";
import { quoteRunnerTagReceipt } from "../damage/tag-receipt-quote";
import { quoteDamagePacketSequence } from "../damage/damage-packet-quote";
import { createDamageImminentEvent } from "../damage/damage-event-resolution";

/** Counts for conceding the current fixed trace, with actual prevention and
 * receipt rules. No bid or random discard is predicted. */
export function traceStartSuccessOutcome(
  state: GameState,
  action: LegalAction,
  exposure: VisibleTraceStartReactionQuote["successExposure"],
): VisibleTraceStartReactionQuote["successOutcome"] {
  if (exposure.kind === "not_evaluated")
    return { complete: false, reason: "response_required" };
  if (exposure.kind === "tags") {
    const quote = quoteRunnerTagReceipt(
      state,
      action,
      exposure.amount,
      `trace:${state.trace!.traceId}`,
    );
    return quote.complete
      ? {
          complete: true,
          allOutcomesFlatline: quote.outcomes.every((o) => o.flatline),
        }
      : { complete: false, reason: "response_required" };
  }
  const event = createDamageImminentEvent(state, {
    damageId: `trace_success_quote:${state.stateVersion}`,
    damageType: "net",
    amount: exposure.amount,
    source: `trace:${state.trace!.traceId}`,
    randomSource: ["c", state.trace!.sourceDefinitionId],
  });
  event.source = {
    kind: "card",
    instanceId: state.trace!.sourceCardInstanceId,
    definitionId: state.trace!.sourceDefinitionId,
  };
  const quote = quoteDamagePacketSequence(state, [event], "runner");
  return quote.complete
    ? {
        complete: true,
        allOutcomesFlatline: quote.outcomes.every((o) => o.flatline),
      }
    : { complete: false, reason: "response_required" };
}
