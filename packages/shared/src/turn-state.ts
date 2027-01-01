import type { ServerId } from "./server-ids";
import type { CardDefinitionId, CardInstanceId } from "./identifiers";
import type { Side, ActionType } from "./game-types";
import type { RandomPurposeCode } from "./random-purpose";

export const PURGEABLE_RUNNER_VIRUS_COUNTER_TYPES = [
  "boardwalk",
  "successful_hq_run_pair_credit",
  "cockroach",
  "cam",
  "cascade",
  "chaos",
  "doom",
  "crumble",
  "garbage",
  "highlighter",
  "thought",
  "gremlin",
  "incubate",
  "skivviss",
  "scaldan",
  "tax",
  "vienna",
  "socket_archives",
  "socket_hq",
  "socket_rd",
  "pipe",
] as const;

export type PurgeableRunnerVirusCounterType =
  (typeof PURGEABLE_RUNNER_VIRUS_COUNTER_TYPES)[number];

export type PurgeableRunnerVirusCounterBucket = Partial<
  Record<PurgeableRunnerVirusCounterType, number>
>;

export type PurgeableRunnerVirusCounterState = {
  corp?: PurgeableRunnerVirusCounterBucket;
  servers?: Partial<
    Record<Exclude<ServerId, "new_remote">, PurgeableRunnerVirusCounterBucket>
  >;
  effects?: Record<
    string,
    {
      counterType: PurgeableRunnerVirusCounterType;
      amount: number;
      publicLabel?: string;
      sourceDefinitionId?: CardDefinitionId;
      serverId?: Exclude<ServerId, "new_remote">;
    }
  >;
};

export type CorpActionDebtEntry = {
  reason: "proteus_virus_purge" | "pipe_counter" | string;
  remaining: number;
  createdAtStateVersion: number;
  source: "proteus_purge" | "start_of_turn_effect" | string;
};

export type CorpActionDebtState = {
  forgoActionsPending: number;
  entries: CorpActionDebtEntry[];
};

export type RestrictedActionFamily =
  | "any_action"
  | "corp_install"
  | "gain_credit"
  | "draw_card"
  | "start_run"
  | "start_run_remote"
  | "play_or_install_card";

export type TurnBoundExtraActionOffer = {
  side: Side;
  sourceCardInstanceId: CardInstanceId;
  sourceDefinitionId: CardDefinitionId;
  restriction: RestrictedActionFamily;
  optional: boolean;
  dieRoll?: number;
  randomPurpose?: RandomPurposeCode;
  createdAtStateVersion: number;
  createdDuringTurnSerial?: number;
};

export type TurnBoundExtraActionGrant = TurnBoundExtraActionOffer & {
  remaining: number;
  oncePerTurnPerSource?: boolean;
  forced?: boolean;
  targetServerId?: Exclude<ServerId, "new_remote">;
  targetCardInstanceId?: CardInstanceId;
  revealToCorpOnly?: boolean;
};

export type FutureExtraActionGrant = {
  side: Side;
  sourceCardInstanceId: CardInstanceId;
  sourceDefinitionId: CardDefinitionId;
  remainingTurns: number;
  amountPerTurn: number;
  restriction?: RestrictedActionFamily;
};

export type RestrictedActionGrantState = {
  side: Side;
  sourceCardInstanceId: CardInstanceId;
  sourceDefinitionId: CardDefinitionId;
  actionType: ActionType;
  allowedCardType: "program" | "hardware" | "corp_installable";
  binding: "consecutive" | "optional";
  grantedActions: number;
  remainingActions: number;
  /** A paid-ability window between completed consecutive Corp installs. */
  paidInstallWindow?: { priority: Side; opponentPassed: boolean };
  costProfile:
    | "normal_click"
    | "extra_click"
    | "no_click"
    | "temporary_credit_bundle";
  temporaryCredits?: {
    amount: number;
    usableFor: "runner_program_install";
  };
  spendingCap?: {
    limit: number;
    appliesTo: "run_icebreaker_or_link";
  };
  conversions?: Array<{
    actionType: ActionType;
    requiredActions: number;
  }>;
  cleanupTiming: "side_turn_end" | "side_turn_start" | "on_remaining_zero";
};

export type RestrictedActionGrantBucket = Partial<
  Record<string, RestrictedActionGrantState>
>;

export type ActionEconomyState = {
  pendingOffer?: TurnBoundExtraActionOffer & {
    /** Due scored copies that have not yet rolled. */
    remainingSourceIds?: CardInstanceId[];
  };
  grants?: TurnBoundExtraActionGrant[];
  futureGrants?: FutureExtraActionGrant[];
  corpCreditForfeitDebt?: {
    remaining: number;
    sourceCardInstanceId?: CardInstanceId;
    sourceDefinitionId?: CardDefinitionId;
  };
};

export type RunnerVirusPurgeWindowState = {
  windowId: string;
  timingFamily: "run_special_effect" | "corp_start_of_turn_between_effects";
};
