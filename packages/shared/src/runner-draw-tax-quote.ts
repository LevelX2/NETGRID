export type RunnerDrawTaxQuote = {
  schemaVersion: 1;
  actionId: string;
  stateVersion: number;
  sourceCardInstanceId: string;
  sourceDefinitionId: number;
  assumption: "pay_available_credits_for_direct_draw_taxes";
  creditsBeforeAction: number;
  cost: { clicks: number; credits: number };
} & (
  | {
      complete: false;
      reason:
        | "unsupported_effect_sequence"
        | "payment_support_required"
        | "credit_gain_replacement";
    }
  | {
      complete: true;
      drawCount: number;
      sourceCount: number;
      projectedCreditsPaid: number;
      projectedTagsAdded: number;
      creditsAfterResourceEffectsAndTaxes: number;
    }
);
