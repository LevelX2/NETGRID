import type { CardDefinitionId, CardInstanceId, RunId } from "./identifiers";

export type CorpAccessDamagePaymentOutcome = {
  runnerGripCardsLost: number;
  runnerInstalledCardsLost: number;
  runnerCreditsSpent: number;
  visibleFlatline: boolean;
};

/** Corp-private comparison of both offered options for one fixed damage packet. */
export type CorpAccessDamagePaymentQuote = {
  schemaVersion: "corp-access-damage-payment-v1";
  actionId: string;
  stateVersion: number;
  runId: RunId;
  choiceId: string;
  choiceSource: string;
  sourceCardInstanceId: CardInstanceId;
  sourceDefinitionId: CardDefinitionId;
  paidCredits: number;
  /** Present for one specific increment count in a variable payment offer. */
  paymentOptionId?: string;
} & (
  | {
      complete: false;
      reason:
        | "concealed_runner_response"
        | "payment_transition_boundary"
        | "damage_response_required"
        | "damage_quote_budget_exhausted";
    }
  | {
      complete: true;
      durableCorpCreditsSpent: number;
      outcomes: CorpAccessDamagePaymentOutcome[];
    }
);
