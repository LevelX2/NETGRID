import type { AiDecisionInput } from "@netgrid/shared";
import { readCorpAgendaInstallTiming } from "../actions/corp-agenda-install-score-horizon";
import type { TurnPlanningHeadCandidate } from "./turn-planning-contracts";
import type { TurnRemainderSearchLine } from "./turn-remainder-search";
import type { CorpStrategyProbe } from "./corp-strategy-probe";
import type { CorpScoreProjectSignal } from "./corp-score-contracts";
import type { observeCorpAdmission } from "./corp-resource-probe";
import type { positionBoard, positionDelta } from "./corp-position-value";
import type { observeIceInstall } from "./corp-installation-review";
import type { AgendaWindowObservation } from "./corp-agenda-observation";
import type {
  CorpAgendaWindowCheck,
  CorpAgendaWindowPair,
} from "../corp/score/score-agenda-window-comparison";
import type {
  SafekeepingObserver,
  SafekeepingReview,
} from "../corp/score/agenda-safekeeping";
import type { CorpHandInventoryFacts } from "../corp/hand-management/hand-inventory-facts";
import type { CorpScoreDrawObservation } from "../runtime/corp-economy/corp-defensive-draw";

// Local evidence only. No observation is a scoring input or an execution
// witness. Keep command, beneficiary and route separate even for equal clicks.
export type CorpOwnerObservation = {
  module: string;
  reason: string;
  action: string | null;
  subject: string;
  scoreOrigin?: number;
  site?: string;
  retained: boolean;
  assessment?: {
    purpose: "agenda_search";
    stage: "need" | "capacity" | "history" | "budget" | "route" | "admission";
    knowledge: "known" | "unknown";
    category:
      | "impossible"
      | "obligation"
      | "unknown"
      | "not_recommended"
      | "not_chosen"
      | null;
    financedSearch?: boolean;
    boundary?: "unknown_draw";
  };
};

export function observeAgendaSearch(rows: CorpOwnerObservation[]) {
  type Assessment = NonNullable<CorpOwnerObservation["assessment"]>;
  return (
    stage: Assessment["stage"],
    reason: string,
    category: Assessment["category"],
    action: string | null = null,
    subject = "agenda_search",
    offer?: { site: string | undefined; financedSearch: boolean },
  ): undefined => {
    rows.push({
      module:
        stage === "need"
          ? "corp.score_agenda"
          : "corp.hand_and_agenda_management",
      reason,
      subject,
      action,
      ...(offer?.site ? { site: offer.site } : {}),
      retained: category === null,
      assessment: {
        purpose: "agenda_search",
        stage,
        category,
        knowledge: category === "unknown" ? "unknown" : "known",
        ...(offer
          ? {
              financedSearch: offer.financedSearch,
              boundary: "unknown_draw" as const,
            }
          : {}),
      },
    });
  };
}

export type ObservedCorpProbe = CorpStrategyProbe & {
  compareReserves?: true;
  draws?: CorpScoreDrawObservation[];
  ownerDecisions?: CorpOwnerObservation[];
  withoutHqVeto?: CorpOwnerObservation[];
  agendaWindows?: SafekeepingObserver;
};

export function observedCorpProbe(
  observation: CorpDecisionObservation,
): ObservedCorpProbe {
  return {
    ownerDecisions: observation.ownerDecisions,
    compareReserves: true,
    ...(observation.withoutHqVeto
      ? { withoutHqVeto: observation.withoutHqVeto }
      : {}),
    agendaWindows: {
      notes: new WeakMap(),
      pairs: observation.windowPairs,
      checks: observation.windowChecks,
      safekeeping: observation.safekeeping,
    },
    draws: observation.draws,
  };
}

export function observeHead(
  h: TurnPlanningHeadCandidate,
  beforeScoreTrial?: readonly CorpScoreProjectSignal[],
) {
  // A winning trial replaces the search receipt. Keep the assessment
  // that led to the additional offer, including its original target.
  const prior = beforeScoreTrial?.find(
    (p) =>
      p.projectId === h.rootPlanDedupeKey &&
      p.actionIds?.includes(h.currentBinding.actionId),
  );
  return {
    ...(prior
      ? {
          beforeScoreTrial: {
            project: prior.projectId,
            agenda: prior.agendaInstanceId ?? null,
            fort: prior.serverId ?? null,
            feasible: prior.feasible,
            disposition: prior.routeAssessment ?? null,
          },
        }
      : {}),
    candidate: h.candidateId,
    action: h.currentBinding.actionId,
    root: h.rootPlanInstanceId,
    beneficiary: h.rootPlanModuleId,
    executor: h.moduleId,
    plan: h.executorPlanInstanceId,
    need: h.executorParentNeedId ?? null,
    invocation: h.invocation.invocationKey,
    priority: h.priorityClass,
  };
}

export function observeLine(line: TurnRemainderSearchLine) {
  return {
    candidate: line.steps[0]!.candidateId,
    priority: line.priorityClass,
    obligations: line.priorityCoverage,
    preference: line.rootPreferenceRank ?? null,
    benefits: line.evaluationValues,
    value: line.scalarValue,
    steps: line.steps.map((s) => s.invocation.semanticActionType),
    stop: line.stopReason,
  };
}

export function observeHandInventory(facts: CorpHandInventoryFacts) {
  return {
    version: facts.stateVersion,
    size: facts.pressure.handSize,
    limit: facts.pressure.maximumHandSize,
    requiredDiscards: facts.cleanupProjection.requiredDiscardsIfTurnEndedNow,
    releases: facts.pressure.exactCapacityReleaseActions,
    projections: facts.records.flatMap((card) =>
      card.actionHandDeltas.map((entry) => ({
        action: entry.actionId,
        source: card.sourceInstanceId,
        delta: entry.netHandDelta,
      })),
    ),
  };
}

type InstallComparison = {
  scope: "same_copy";
  risk?: string;
  install: number;
  bestHold: number;
  schedule?: import("../simulation/corp-score-schedule").ScoreSchedule;
};

export type IceRecommendationObservation = {
  decision: import("./corp-protection-allocation").CorpProtectionDecision;
  plannedFollowUps?: { source: string; server: string | null }[];
  iceFollowUpAction?: string | null;
};

export type CorpDecisionObservation = {
  procedure?:
    | "reference"
    | "plan_competition"
    | "ice_destination"
    | "ice_priority";
  icePriority?: import("../simulation/corp-ice-destination").IceDestinationReference;
  /** Private Defense recommendation inside a separate strategic comparison. */
  iceRecommendation?: IceRecommendationObservation;
  /** Private scalar projection of the continuation checked by the engine. */
  plannedFollowUps?: { source: string; server: string | null }[];
  /** A fresh match on the next real command, never the projected ID. */
  iceFollowUpAction?: string | null;
  index: number;
  version: number;
  hqAgendas: { source: string; card: string | null }[];
  legal: {
    action: string;
    source: string;
    type: string;
    timing?: ReturnType<typeof readCorpAgendaInstallTiming>;
    site: string | null;
    card: string | null;
  }[];
  merged: { candidate: string; into: string; reason: string }[];
  ownerDecisions: CorpOwnerObservation[];
  /** A separate search trial, never part of the actual offers. */
  withoutHqVeto?: CorpOwnerObservation[];
  safekeeping: SafekeepingReview[];
  windowChecks: CorpAgendaWindowCheck[];
  windowPairs: CorpAgendaWindowPair[];
  draws: CorpScoreDrawObservation[];
  admission?: ReturnType<typeof observeCorpAdmission>;
  hand?: ReturnType<typeof observeHandInventory>;
  heads: (ReturnType<typeof observeHead> & {
    stage: "duplicate" | "other_executor" | "submitted" | "additional";
  })[];
  lines: ReturnType<typeof observeLine>[];
  missedDefense: { action: string; reason: string }[];
  requestedIce?: ReturnType<typeof observeIceInstall>;
  waitWindow?: AgendaWindowObservation;
  projectedIce: {
    option: number;
    path: string[];
    followUps: { source: string; server: string | null }[];
    quote: ReturnType<typeof observeIceInstall>;
  }[];
  searchLimit?: number;
  search?: import("./corp-search-schedule").CorpSearchObservation;
  previews: {
    visit: number | "excluded" | "pending";
    option: number;
    path: string[];
    followUps: { source: string; server: string | null }[];
    /** Final-click comparison for this precise copy after independent income. */
    incomeComparison?: InstallComparison;
    /** Same test after installing the ICE for this exact project and fort. */
    fortComparison?: InstallComparison;
    stop: string;
    value: number | null;
    position?: {
      completion?: ReturnType<
        typeof import("./corp-turn-completion").projectedCompletion
      >;
      agendaWindow?: AgendaWindowObservation;
      contributions: ReturnType<typeof positionDelta>;
      after: ReturnType<typeof positionBoard>;
    };
    preferred: boolean;
  }[];
  scoring?: {
    portfolio: boolean;
    byValue: number;
    afterTie: number;
    ties: {
      incumbent: number;
      challenger: number;
      criterion: string;
      delta: number;
    }[];
    continuation?: string;
  };
};

export function beginCorpObservation(
  input: AiDecisionInput,
): CorpDecisionObservation {
  const ownCards = input.playerView.own.gripOrHq.filter((c) => c.known);
  return {
    index: input.actionNumber,
    version: input.playerView.stateVersion,
    hqAgendas: ownCards
      .filter((card) => card.type === "agenda")
      .map((card) => ({ source: card.instanceId, card: card.title ?? null })),
    legal: input.legalActions.map((a) => ({
      action: a.actionId,
      source: a.source,
      type: a.type,
      ...(a.type === "install_card"
        ? { timing: readCorpAgendaInstallTiming(input, a) }
        : {}),
      card: ownCards.find((c) => c.instanceId === a.source)?.title ?? null,
      site: typeof a.payload?.serverId === "string" ? a.payload.serverId : null,
    })),
    ownerDecisions: [],
    withoutHqVeto: [],
    safekeeping: [],
    windowChecks: [],
    windowPairs: [],
    draws: [],
    merged: [],
    heads: [],
    lines: [],
    missedDefense: [],
    projectedIce: [],
    previews: [],
  };
}
