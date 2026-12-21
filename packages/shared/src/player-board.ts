import type { CardInstanceId, CardDefinitionId } from "./identifiers";
import type { VisibleCard } from "./visible-card";

/**
 * Runner-private trace inputs derived by the Engine from the current game
 * state. `baseLink` already includes the Runner identity and static link
 * modifiers; an activated base-link option replaces only the installed
 * base-link contribution, exactly as the trace runtime does.
 */
export type VisibleRunnerTraceSupportQuote = {
  traceCreditPool: number;
  /** Exact Runner-private sources that make up `traceCreditPool`. */
  traceCreditSources: ReadonlyArray<{
    sourceCardInstanceId: CardInstanceId;
    sourceDefinitionId: CardDefinitionId;
    amount: number;
    isStealth: boolean;
  }>;
  baseLinkOptions: ReadonlyArray<{
    baseLink: number;
    activationCost: number;
    rewardCreditsOnAvoidTrace?: number;
    safeForAccess: boolean;
    sourceDefinitionId?: CardDefinitionId;
    sourceTitle?: string;
    sideEffect?: "ends_run_after_encounter";
  }>;
  postBidLinkOptions: ReadonlyArray<{
    sourceCardInstanceId: CardInstanceId;
    sourceDefinitionId: CardDefinitionId;
    sourceTitle: string;
    linkDelta: number;
    activationCost: number;
    tapSource: boolean;
    trashSource: boolean;
    safeForAccess: boolean;
    useLimit: { kind: "once_per_trace" } | { kind: "repeatable_while_legal" };
    rewardCreditsOnAvoidTrace?: number;
  }>;
  traceSuccessCancelOptions: ReadonlyArray<{
    sourceCardInstanceId: CardInstanceId;
    sourceDefinitionId: CardDefinitionId;
    sourceTitle: string;
    activationCost: number;
    tapSource: boolean;
    trashSource: boolean;
  }>;
};

/** Public Runner status; identity fields are card definitions, not instances. */
export type VisibleRunnerRunQuota = {
  sourceDefinitionId: CardDefinitionId;
  markers: number;
  runsThisTurn: number;
};

export type OwnPlayerView = {
  identity: VisibleCard;
  credits: number;
  /** Included in credits; only Corp install/rez payments, expires at turn end. Absent means zero. */
  installRezOnlyCredits?: number;
  clicks: number;
  agendaPoints: number;
  gripOrHq: VisibleCard[];
  stackOrRdCount: number;
  heapOrArchives: VisibleCard[];
  scoreArea: VisibleCard[];
  rig?: VisibleCard[];
  memoryUsed?: number;
  memoryLimit?: number;
  maxHandSize: number;
  coreDamage?: number;
  tags: number;
  runnerRunQuota?: VisibleRunnerRunQuota;
  runnerCyberPsychosis?: { sourceDefinitionId: CardDefinitionId; markers: number };
  /** Runner-private, currently available free Net/Core prevention. */
  freeNetOrCoreDamagePreventionRemaining?: number;
  /** Corp-private flexible clicks for the next two Corp turns from currently known grants and debt. */
  corpFutureFlexibleClicks?: [number, number];
  /** Outstanding mandatory interception of standard credit gains, visible to Corp only. */
  corpCreditGainDebt?: number;
  /** Corp-private current mandatory payment; insufficient credits lose the game. */
  corpEndTurnCreditObligation?: {
    creditsDue: number;
    expiresAtStateVersion: number;
    deadline: "end_of_corp_turn";
    consequence: "lose_game";
  };
  /** Runner-private, authoritative trace payment and base-link choices. */
  runnerTraceSupportQuote?: VisibleRunnerTraceSupportQuote;
  /** Runner view of the current installed and counter bonus to ordinary HQ access. */
  runnerHqAccessBonus?: number;
  /** Same scope as the HQ bonus, for ordinary R&D access. */
  runnerRdAccessBonus?: number;
  /** Exact Runner-private peek for the decision immediately following acknowledgment. */
  runnerStackPreview?: readonly VisibleCard[];
  runnerRdPreview?: readonly VisibleCard[];
  /** Public Bad Publicity converted into run-only credits at run start. */
  availableBadPublicityRunCredits?: number;
  /** Authoritative effects of installed hardware on the next actual run start. */
  runnerRunAdvanceQuote?: {
    stateVersion: number;
    runNumber: number;
    sourceDefinitionIds: readonly CardDefinitionId[];
    advance: number;
    due: number;
    meatDamage: number;
  };
};

export type OpponentView = {
  identity: VisibleCard;
  credits: number;
  /** Public portion of Corp credits restricted to installation and rez costs. */
  installRezOnlyCredits?: number;
  clicks: number;
  agendaPoints: number;
  tags: number;
  runnerRunQuota?: VisibleRunnerRunQuota;
  runnerCyberPsychosis?: { sourceDefinitionId: CardDefinitionId; markers: number };
  handCount: number;
  maxHandSize: number;
  coreDamage?: number;
  deckCount: number;
  discardCount: number;
  discardCards?: VisibleCard[];
  scoreArea: VisibleCard[];
  rig?: VisibleCard[];
  memoryUsed?: number;
  memoryLimit?: number;
};
