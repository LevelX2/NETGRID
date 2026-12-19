import type { CorpDrawCountFacts } from "./corp-installed-draw-quote";

/** Corp-private preparation of the real score transition, before its optional draw. */
export type CorpScoreDrawQuote = {
  schemaVersion: 1;
  actionId: string;
  stateVersion: number;
  sourceCardInstanceId: string;
  sourceDefinitionId: number;
  assumption:
    | "after_current_score_before_draw"
    | "after_runner_score_bonus_pass_before_draw";
} & (
  | {
      complete: false;
      reason:
        | "score_response_required"
        | "information_boundary"
        | "terminal_score";
    }
  | {
      complete: true;
      maximum: number;
      handCount: number;
      handLimit: number;
      rdCount: number;
      options: CorpDrawCountFacts[];
    }
);
