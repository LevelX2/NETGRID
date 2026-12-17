import type { CardDefinitionId, CardInstanceId, RunId } from "./identifiers";
import type { TraceRulesProfile } from "./game-types";

export const PAID_BREAK_COUNTERTRACE_SOURCE = "encounter.paid_break_countertrace";
export type PaidBreakCountertraceChoiceQuote = Readonly<{
  schemaVersion: "paid-break-countertrace-choice-v1";
  stateVersion: number;
  runId: RunId;
  iceId: CardInstanceId;
  iceDefinitionId: CardDefinitionId;
  sourceId: CardInstanceId;
  sourceDefinitionId: CardDefinitionId;
  hostedAgenda?: Readonly<{ cardId: CardInstanceId; definitionId: CardDefinitionId }>;
  traceProfile: TraceRulesProfile;
  traceLimit: number;
  firstIndex: number;
  firstSubroutineEndsRun: boolean;
  retryAdditionalCreditCost: number;
  actionDebt: number;
  playCredits: number;
  /** A finite public, bound estimate; omitted if no winning bid is assured. */
  guaranteedBidCredits?: number;
}>;
