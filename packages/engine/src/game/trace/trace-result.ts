import type { CurrentTrace } from "./trace-state";
import {
  traceComparisonIsSuccessful,
  traceCorpBaseStrength,
} from "./trace-rules-profile";

export type TraceResultDescriptor = {
  traceLimit: number;
  corpBid: number;
  traceValue: number;
  baseLinkValue: number;
  runnerLink: number;
  runnerBid: number;
  postBidLinkValue: number;
  runnerStrength: number;
  successful: boolean;
};

export type TraceResultOptions = {
  /** Current link of the Runner while the trace has not fixed it yet. */
  runnerLinkFallback?: number;
};

/** Values fixed by the trace win over the values derived from the bids. */
export function traceCorpValue(trace: CurrentTrace): number {
  return (
    trace.traceValue ?? traceCorpBaseStrength(trace) + (trace.corpBid ?? 0)
  );
}

export function describeTraceResultFromTrace(
  trace: CurrentTrace,
  options: TraceResultOptions = {},
): TraceResultDescriptor {
  const traceValue = traceCorpValue(trace);
  const runnerLink = trace.runnerLink ?? options.runnerLinkFallback ?? 0;
  const runnerBid = trace.runnerBid ?? 0;
  const runnerStrength = trace.runnerStrength ?? runnerLink + runnerBid;
  return {
    traceLimit: trace.traceLimit,
    corpBid: trace.corpBid ?? 0,
    traceValue,
    baseLinkValue: trace.baseLinkValue ?? 0,
    runnerLink,
    runnerBid,
    postBidLinkValue: trace.postBidLinkBonus ?? 0,
    runnerStrength,
    successful:
      trace.successful ??
      traceComparisonIsSuccessful(
        trace.traceRulesProfile,
        traceValue,
        runnerStrength,
      ),
  };
}
