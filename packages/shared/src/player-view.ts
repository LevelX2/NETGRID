import type { RunnerTagReceiptDamageQuote } from "./runner-tag-receipt-quote";
import type {
  Side,
  TraceRulesProfile,
  TimingPointId,
  Phase,
  Winner,
  GameEndReason,
} from "./game-types";
import type { VisibleTraceState } from "./trace-view";
import type { OwnPlayerView, OpponentView } from "./player-board";
import type { VisibleServers } from "./server-view";
import type { VisibleCard } from "./visible-card";
import type { CorpInstalledDrawQuote } from "./corp-installed-draw-quote";
import type { CorpScoreCreditGainQuote } from "./corp-score-credit-gain-quote";
import type { RunnerPostPassCounterPreparation } from "./runner-post-pass-counter-preparation";
import type { CorpPunishRouteQuoteSet } from "./corp-punish-route";
import type { VisibleRun } from "./visible-run";
import type {
  DeckPublicMetadata,
  OpponentDeckPublicMetadata,
  StandardDeckGuideRef,
} from "./game-setup";
import type { VisibleChoiceRequest } from "./visible-choices";
import type { PublicGameEvent } from "./events";
import type { LegalAction } from "./legal-actions";
import type { RunId, CardDefinitionId, CardInstanceId } from "./identifiers";
import type { PurgeableRunnerVirusCounterType } from "./turn-state";

export type PlayerView = {
  archiveServiceMarkers?: number;
  /** Public turn-end debt. The minimum uses the Engine's legal prevention quotes. */
  deferredRunnerDamage?: {
    amount: number;
    minimumDamage?: number;
    turnSerial: number;
  };
  /** Runner-private conditional first-receipt facts; no future tag is promised. */
  runnerTagReceiptDamageQuote?: RunnerTagReceiptDamageQuote;

  rulesFormatId: import("./rules-format").RulesFormatId;
  rulesFormatRevision: string;
  /** Public next-turn base action budget after outstanding action debt.
   * Card grants and later turn-start effects are outside this baseline. */
  runnerNextTurnBasicClicks?: number;
  /** Public baseline next-turn clicks available for credits, reserving one run.
   * Excludes optional income, extra-action cards and unseen draws. */
  runnerNextTurnCreditClicks?: number;
  /** Public run-only pool at the next run start. Omitted if the pool is empty or unavailable under the rules. */
  runnerNextRunBadPublicityCredits?: number;
  /** Public continuous rule; only the Runner agenda victory condition is suspended. */
  runnerAgendaWinBlocked?: true;
  side: Side;
  stateVersion: number;
  turnSerial?: number;
  /** Public action slots consumed this turn, omitted until the first is used. */
  turnActionsSpent?: number;
  traceRulesProfile?: TraceRulesProfile;
  timingPoint: TimingPointId;
  activeSide: Side;
  phase: Phase;
  trace?: VisibleTraceState;
  own: OwnPlayerView;
  opponent: OpponentView;
  servers: VisibleServers;
  /** Board layout during sequential placement. References only this view's ICE,
   * including anonymous slot references for cards hidden from the viewer. */
  iceRedistribution?: {
    forts: { serverId: VisibleServers[number]["id"]; ice: CardInstanceId[] }[];
    waiting: CardInstanceId[];
  };
  specialZones?: {
    setAside: VisibleCard[];
    removedFromGame: VisibleCard[];
    setAsideCount: number;
    removedFromGameCount: number;
  };
  /** Present only in the Corp's own PlayerView; never a Runner-information surface. */
  corpCentralAccessQuotes?: CorpCentralAccessQuote[];
  /** Corp-only card access bound to the active run and its actual storage zone. */
  corpCurrentCentralAccessQuote?: CorpCurrentCentralAccessQuote;
  /** Required base draws under the current Corp-visible position. Optional draws are excluded. */
  corpMandatoryBaseDrawQuote?: {
    baseCount: number;
    virusDrawCount: number;
  };
  /** Corp-only count under the current board before a known draw replacement returns cards. */
  corpMandatoryGrossDrawCount?: number;
  /** Corp-only installed draw functions, assuming the source is operational. */
  corpInstalledDrawQuotes?: CorpInstalledDrawQuote[];
  corpScoreCreditGainQuotes?: CorpScoreCreditGainQuote[];
  runnerPostPassCounterPreparations?: RunnerPostPassCounterPreparation[];
  /** Present only in the Corp's own PlayerView; never a Runner-information surface. */
  corpPunishRouteQuoteSet?: CorpPunishRouteQuoteSet;
  run?: VisibleRun;
  deckMetadata?: {
    own: DeckPublicMetadata;
    opponent: OpponentDeckPublicMetadata;
  };
  ownDeckGuideRef?: StandardDeckGuideRef;
  /** Only the assigned deck of a visible AI opponent. */
  aiOpponentStandardDeckId?: string;
  pendingChoice?: VisibleChoiceRequest;
  publicEvents: PublicGameEvent[];
  legalActions: LegalAction[];
  winner: Winner | null;
  agendaPointsToWin: number;
  gameEndReason?: GameEndReason;
};

export type CorpCurrentCentralAccessQuote = {
  stateVersion: number;
  runId: RunId;
  serverId: "hq" | "rd";
  /** Stored-card depth if the committed run reaches card access. */
  accessCount: number;
};

export type CorpCentralAccessQuote = {
  serverId: "hq" | "rd";
  stateVersion: number;
  complete: true;
  effectiveAccessCount: number;
  isMultiaccess: boolean;
  sourceDefinitionIds: CardDefinitionId[];
  serverBoundEffects: Array<{
    id: string;
    kind: "purgeable_runner_virus_counter_access_modifier";
    serverId: "hq" | "rd";
    counterKind: PurgeableRunnerVirusCounterType;
    formula: "per_counter" | "per_counter_after_first";
    sourceDefinitionId: CardDefinitionId;
    counterCount: number;
    additionalAccessCount: number;
  }>;
};
