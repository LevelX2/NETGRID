import type { CanonicalCapabilityId, RunId } from "./identifiers";

/** Conditional current-board facts, not a future LegalAction or opponent-turn guarantee. */
export type CorpArchivesRecyclingBudget = {
  rdCount: number;
  /** Full requirement before any cards return, under the current board assumption. */
  mandatoryDrawCount: number;
  /** Gross draw before the Corp can take its first recycling action. */
  drawsBeforeActionWindow: number;
  netDrawsBeforeActionWindow: number;
  availableActions: number;
  generalCredits: number;
  basicCreditGain: number;
  creditsDue: number;
  handSize: number;
  maximumHandSize: number;
  archiveTargetCount: number;
  sources: Array<{
    cardInstanceId: string;
    definitionId: number;
    activation: { clicks: number; credits: number };
    restoration: { clicks: number; credits: number };
  }>;
};

export type CorpAccessRecoveryQuote = {
  schemaVersion: "corp-access-recovery-quote-v1";
  visibility: "corp_private";
  scope: "current_board_normal_repair_and_basic_income";
  actionId: string;
  stateVersion: number;
  choiceId: string;
  runId: RunId;
  sourceCardInstanceId: string;
  sourceDefinitionId: number;
  capabilityId: CanonicalCapabilityId;
  targetCardInstanceId: string;
  targetDefinitionId: number;
  creditCost: number;
  temporaryCreditsPaid: number;
  sourceEntersMaintenance: true;
} & (
  | {
      complete: false;
      reason: "payment_continuation_required" | "income_continuation_required";
    }
  | {
      complete: true;
      before: CorpArchivesRecyclingBudget;
      after: CorpArchivesRecyclingBudget;
    }
);
