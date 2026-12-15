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
      /** Actual liquid income after costs/modifiers; required for a live credit formula. */
      projectedCreditsGained?: number;
      /** Conditional later response; no tags have been removed by this quote. */
      deferredTagRemoval?: {
        mode: "up_to_amount";
        amount: number;
        precedingEffectCount: number;
      };
    }
);
