/** Corp-private conditional income facts. No future legal action is asserted. */
export type CorpScoreCreditGainQuote = {
  sourceCardInstanceId: string;
  sourceDefinitionId: number;
  stateVersion: number;
  assumption: "score_source_without_other_score_or_credit_gain_changes";
} & (
  | { complete: true; amount: number }
  | {
      complete: false;
      reason:
        | "compound_score_effect"
        | "credit_gain_replacement"
        | "engine_continuation";
    }
);
