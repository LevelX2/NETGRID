import type { AiDecisionInput } from "@netgrid/shared";
import type { TurnPlanningHeadCandidate } from "./turn-planning-contracts";
import type { TurnRemainderSearchLine } from "./turn-remainder-search";
import type { CorpStrategyProbe } from "./corp-strategy-probe";
import type { observeCorpAdmission } from "./corp-resource-probe";
import type { positionBoard, positionDelta } from "./corp-position-value";
import type { observeIceInstall } from "./corp-installation-review";
import type { CorpAgendaWindowPair } from "../corp/score/score-agenda-window-comparison";

// Local evidence only. No observation is a scoring input or an execution
// witness. Keep command, beneficiary and route separate even for equal clicks.
export type CorpOwnerObservation = {
  module: string;
  reason: string;
  action: string | null;
  subject: string;
  site?: string;
  retained: boolean;
};

export type ObservedCorpProbe = CorpStrategyProbe & {
  ownerDecisions?: CorpOwnerObservation[];
  windowPairs?: CorpAgendaWindowPair[];
};

export function observeHead(h: TurnPlanningHeadCandidate) {
  return {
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

export type CorpDecisionObservation = {
  index: number;
  version: number;
  legal: {
    action: string;
    type: string;
    site: string | null;
    card: string | null;
  }[];
  merged: { candidate: string; into: string; reason: string }[];
  ownerDecisions: CorpOwnerObservation[];
  windowPairs: CorpAgendaWindowPair[];
  admission?: ReturnType<typeof observeCorpAdmission>;
  heads: (ReturnType<typeof observeHead> & {
    stage: "duplicate" | "other_executor" | "submitted" | "additional";
  })[];
  lines: ReturnType<typeof observeLine>[];
  missedDefense: { action: string; reason: string }[];
  requestedIce?: ReturnType<typeof observeIceInstall>;
  projectedIce: {
    option: number;
    path: string[];
    followUps: { source: string; server: string | null }[];
    quote: ReturnType<typeof observeIceInstall>;
  }[];
  previews: {
    option: number;
    path: string[];
    followUps: { source: string; server: string | null }[];
    stop: string;
    value: number | null;
    position?: {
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
    legal: input.legalActions.map((a) => ({
      action: a.actionId,
      type: a.type,
      card: ownCards.find((c) => c.instanceId === a.source)?.title ?? null,
      site: typeof a.payload?.serverId === "string" ? a.payload.serverId : null,
    })),
    ownerDecisions: [],
    windowPairs: [],
    merged: [],
    heads: [],
    lines: [],
    missedDefense: [],
    projectedIce: [],
    previews: [],
  };
}
