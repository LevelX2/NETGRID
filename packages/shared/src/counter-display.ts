import type { CardInstanceId, CardDefinitionId } from "./identifiers";
import type { CounterType } from "./game-types";

export type CounterDisplayKind =
  | "advancement"
  | "stored_credits"
  | "recurring_credit"
  | "virus"
  | "trace"
  | "shell"
  | "damage_prevention"
  | "bad_publicity"
  | "restricted_pool"
  | "generic_counter";

export type CounterUsageHint =
  | "spendable"
  | "refreshing"
  | "score_modifier"
  | "status_marker";

export type CounterCreditUse =
  | "rez_ice"
  | "using_icebreaker_during_run"
  | "using_icebreaker_during_run_non_noisy"
  | "using_killer_during_run"
  | "increase_link"
  | "trash_nodes"
  | "trash_upgrades"
  | "install_programs"
  | "install_decks"
  | "install_hardware"
  | "remove_tags"
  | "play_events"
  | "normal_maintenance";

export type CounterCreditPoolKind =
  | "stored_credit"
  | "restricted_credit"
  | "recurring_credit";

export type CounterCreditRefreshTiming = "start_of_runner_turn" | "run_start";

export type CounterCreditRefreshBehavior =
  | "refill_to_capacity_if_used"
  | "replace_spent_credits"
  | "reset_to_capacity";

export type RunStartCreditPoolQuote = {
  sourceCardInstanceId: CardInstanceId;
  sourceDefinitionId: CardDefinitionId;
  stateVersion: number;
  amount: number;
} & (
  | { assumption: "next_run_starts_with_source_active" }
  | {
      assumption: "next_run_starts_with_accumulating_source_active";
      creditGain: number;
    }
);

export type CounterCreditPool = {
  kind: CounterCreditPoolKind;
  expires?: "run_end";
  /** Conditional Engine result, published only outside a running run. */
  runStartQuote?: RunStartCreditPoolQuote;
  /** The owner has withheld this source from current and future payment budgets. */
  reserved?: true;
  capacity?: number;
  uses?: readonly CounterCreditUse[];
  requireHostedBreakerForIcebreakerUse?: true;
  requireSelfBreakerForIcebreakerUse?: true;
  refresh?: {
    timing: CounterCreditRefreshTiming;
    behavior: CounterCreditRefreshBehavior;
    /** Exact public replacement receipt; required for replace_spent_credits. */
    pendingReplacement?: number;
  };
};

export type CounterDisplay = {
  id: string;
  amount: number;
  displayKind: CounterDisplayKind;
  label: string;
  ariaLabel: string;
  counterType?: CounterType;
  usageHint?: CounterUsageHint;
  creditPool?: CounterCreditPool;
};
