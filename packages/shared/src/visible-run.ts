import type { RunId, CardInstanceId, CardDefinitionId } from "./identifiers";
import type { ServerId } from "./server-ids";
import type { RunnerSuccessfulRunFortIceTrashQuote } from "./runner-action-quotes";
import type { RunState, AccessProgress } from "./run-state";
import type { VisibleCard } from "./visible-card";

export type VisibleRun = {
  /** Actor-safe Agenda counterfactual for the current access decision. */
  agendaImpactQuote?: import("./runner-access-agenda-impact-quote").RunnerAccessAgendaImpactQuote;
  runId?: RunId;
  /** Public installed breakers credited with breaks in the current encounter. */
  brokenSubroutineBreakerByIndex?: Partial<Record<number, CardInstanceId>>;
  classicDeflectionQuote?: import("./runner-run-continuation-board").RunnerClassicDeflectionQuote;
  /** Corp-private sufficient credits for known agendas at the current access destination. */
  corpKnownAgendaStealCreditCeiling?: Readonly<{
    runId: RunId;
    stateVersion: number;
    serverId: Exclude<ServerId, "new_remote">;
    credits: number;
  }>;
  /** Public Engine fact; a run opportunity, not a guarantee of legality or access. */
  followupRunOpportunity?: "after_run" | "after_successful_run";
  /** Remaining runs of public event sequences, independent of run success. */
  pendingSequenceRunCount?: number;
  successfulRunFortIceTrashQuote?: RunnerSuccessfulRunFortIceTrashQuote;
  /** Runner-private Engine fact for the active fort's mandatory spend-to-deny replacement. */
  successfulRunSpendCreditsToDeny?: true;
  attackedServerId: Exclude<ServerId, "new_remote">;
  /** Engine-resolved success destination, independent of the access destination. */
  successfulServerId?: Exclude<ServerId, "new_remote">;
  /** Public resolved access destination; absent means the attacked server. */
  accessServerOverride?: Exclude<ServerId, "new_remote">;
  /** Public sources already bound to run-end trash by actual break use. */
  runEndTrashUsedBreakerIdsThisRun?: CardInstanceId[];
  /** Public sources whose trash check is already bound to passing this encounter. */
  postPassTrashCheckUsedBreakerIdsThisEncounter?: CardInstanceId[];
  phase: RunState["phase"];
  position?: RunState["position"];
  approachedIce?: VisibleCard;
  encounteredIce?: VisibleCard;
  /** Runner-only presentation fact for offered pumps; absence is inconclusive. */
  mismatchedPumpBreakerIds?: CardInstanceId[];
  accessedCard?: VisibleCard;
  /** Publicly chosen, Engine-certified ICE that will be passed on approach. */
  pendingAutoPassIceId?: CardInstanceId;
  /** Side-safe instance refs for current one-shot next-approach receipts at this fort. */
  nextApproachBypassIceIds?: CardInstanceId[];
  /** Public run effect: skip the first actual rezzed encounter, not an unrezzed pass. */
  bypassFirstIceRemaining?: boolean;
  /** The public board reference, never a hidden installation ID. */
  rezLockedVisibleIceId?: string;
  /** Public Engine receipt; retained even if the passed ICE subsequently leaves. */
  hasPassedIce?: true;
  breach?: {
    breachId: string;
    serverId: Exclude<ServerId, "new_remote">;
    pileServerId?: "hq" | "rd";
    currentIndex: number;
    remainingCount: number;
    completed: boolean;
    accessProgress?: AccessProgress;
  };
  badPublicityCredits?: number;
  runnerRunTemporaryCredits?: {
    sourceDefinitionId: CardDefinitionId;
    remaining: number;
    returnUnusedAtRunEnd: true;
  };
  unpreventableCoreDamageAtRunEnd?: {
    sourceDefinitionId: CardDefinitionId;
    amount: number;
  };
  runTraceLinkBonus?: number;
  corpRezCostSurcharge?: import("./corp-run-rez-surcharge").CorpRunRezSurcharge;
  eventApproachIceExposeBeforeRez?: boolean;
  prohibitNoisyIcebreakers?: boolean;
  /** Public resolved restriction, consumed by the next actual encounter. */
  nextEncounterNoBreakSubroutines?: boolean;
  /** Public resolved credit payment at each future actual encounter entry. */
  encounterTaxForFutureIce?: number;
  /** Public restriction applying only to the currently encountered ICE. */
  noBreakSubroutinesActive?: boolean;
  /** Public current restrictions after encounter-duration cleanup; not a future action certificate. */
  afterEncounterJackOut?: {
    locked: boolean;
    additionalCost: number;
  };
  runnerCreditGainOnCorpRez?: number;
  damagePreventionPool?: {
    sourceDefinitionId: CardDefinitionId;
    remaining: number;
  };
  successful: boolean;
};
