/** Conditional, bounded sequences of known Grip programs after the actual source install. */
export type RunnerInstallDiscountQuote = {
  schemaVersion: 1;
  actionId: string;
  stateVersion: number;
  sourceCardInstanceId: string;
  assumption: "native_source_install_then_known_grip_programs";
} & (
  | {
      complete: false;
      reason:
        | "installation_response_required"
        | "receiver_response_required"
        | "search_budget_exhausted";
    }
  | {
      complete: true;
      sourceCost: { clicks: number; credits: number };
      options: Array<{
        receivers: Array<{
          cardId: string;
          baseCredits: number;
          credits: number;
          clicks: number;
        }>;
        savedCredits: number;
        creditsAfterPreparation: number;
        clicksAfterPreparation: number;
      }>;
    }
);
