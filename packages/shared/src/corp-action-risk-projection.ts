import type { PlayerView } from "./player-view";

export const CORP_ACTION_RISK_VERSION = "corp-action-risk-v1" as const;

/** One native current-action transition, without future actions or observations. */
export type CorpActionRiskProjection = Readonly<{
  schemaVersion: typeof CORP_ACTION_RISK_VERSION;
  stateVersion: number;
  actionId: string;
}> &
  (
    | Readonly<{
        complete: true;
        projectedView: Omit<PlayerView, "legalActions" | "publicEvents">;
        runnerWindow: CorpRunnerWindowRiskProjection;
        /** Paid advancement still leaves both the shared purge and this free score legal. */
        purgeAndScoreAvailable?: true;
        agendaInstallContinuations?: readonly CorpAgendaRiskContinuation[];
        /** Exact general credits after a newly offered, free score in projectedView. */
        freeScoreOutcomes?: readonly Readonly<{
          agendaCardId: string;
          creditsAfter: number;
        }>[];
      }>
    | Readonly<{
        complete: false;
        reason:
          | "invalid_action_binding"
          | "native_action_rejected"
          | "information_boundary"
          | "pending_resolution";
      }>
  );

/** Conditional two-action facts. There is deliberately no future action ID. */
export type CorpAgendaRiskContinuation = Readonly<{
  agendaCardId: string;
  targetServerId: string;
  clickCost: number;
  creditCost: number;
}> &
  (
    | Readonly<{
        complete: true;
        projectedView: Omit<PlayerView, "legalActions" | "publicEvents">;
        runnerWindow: CorpRunnerWindowRiskProjection;
      }>
    | Readonly<{ complete: false; reason: string }>
  );

export type CorpRunnerWindowRiskProjection =
  | Readonly<{
      complete: true;
      additionalActions: 0 | 1;
      projectedView: Omit<PlayerView, "legalActions" | "publicEvents">;
    }>
  | Readonly<{
      complete: true;
      additionalActions: 2;
      /** Risk-only representative of every native single discard. No option
       * is selected for execution. Hand re-evaluates the actual choice. */
      equivalentNonAgendaDiscards: readonly string[];
      projectedView: Omit<PlayerView, "legalActions" | "publicEvents">;
    }>
  | Readonly<{ complete: false; reason: string }>;
