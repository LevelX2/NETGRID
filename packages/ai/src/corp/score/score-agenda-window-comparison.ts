import type { AiDecisionInput, LegalAction } from "@netgrid/shared";
import {
  assessCorpAgendaWindowRisk,
  type CorpAgendaWindowRisk,
} from "../defense/corp-agenda-window-risk";
import { readCorpAgendaInstallRiskProjection } from "../defense/agenda-install-risk-projection";

import { decisionDerivedValue } from "../../decision-derived-cache";

const waitWindowRiskKey = Symbol("corp-agenda-wait-window-risk");

type KnownRisk = Extract<CorpAgendaWindowRisk, { knowledge: "known" }>;
export function corpScoreHasCurrentContestedInstallAdmission(
  input: AiDecisionInput,
  project: {
    phase: string;
    feasible: boolean;
    actionIds?: string[];
    agendaWindowComparison?: CorpAgendaWindowComparison;
  },
): boolean {
  const comparison = project.agendaWindowComparison;
  return (
    project.phase === "install_agenda" &&
    project.feasible &&
    comparison?.knowledge === "known" &&
    comparison.stateVersion === input.playerView.stateVersion &&
    project.actionIds?.includes(comparison.actionId) === true &&
    comparison.disposition !== "increases_access_exposure"
  );
}
export type CorpAgendaWindowComparison = {
  stateVersion: number;
  actionId: string;
} & (
  | { knowledge: "unknown"; reason: string }
  | {
      knowledge: "known";
      before: KnownRisk;
      after: KnownRisk;
      reservedScoreCredits: number;
      disposition:
        | "improves_access_exposure"
        | "comparable_contested_window"
        | "increases_access_exposure";
    }
);

// A four-advance install can span two Runner turns. Reserve every
// advancement up front and require zero accessible points in the actual
// first window. Do not infer the result of waiting through a discard.
export function protectedExtendedInstallWindow(
  input: AiDecisionInput,
  action: LegalAction,
  reservedScoreCredits: number,
) {
  const projection = readCorpAgendaInstallRiskProjection(input, action);
  if (!projection.complete || !projection.runnerWindow.complete) return false;
  const after = projectedRunnerWindowRisk(
    input,
    projection.runnerWindow.projectedView,
    reservedScoreCredits,
  );
  return (
    after.knowledge === "known" &&
    after.maximumAccessiblePoints === 0 &&
    after.servers.some(
      (s) =>
        s.serverId === projection.projectedServerId &&
        s.accessProbability.numerator === 0,
    )
  );
}
function projectedRunnerWindowRisk(
  input: AiDecisionInput,
  view: Omit<AiDecisionInput["playerView"], "legalActions" | "publicEvents">,
  reservedScoreCredits: number,
) {
  return assessCorpAgendaWindowRisk(
    {
      ...input,
      playerView: { ...view, legalActions: [], publicEvents: [] },
      legalActions: [],
    },
    reservedScoreCredits,
  );
}

/** Score interprets Defense's access facts; this is neither a protection
 * certificate nor a chooser. Admission and TurnPlanner consume this record. */
export function compareCorpAgendaInstallWindow(
  input: AiDecisionInput,
  action: LegalAction,
  conditionalPostScoreCredits: number,
  purpose: "score" | "safekeeping" = "score",
): CorpAgendaWindowComparison {
  const binding = {
    stateVersion: input.playerView.stateVersion,
    actionId: action.actionId,
  };
  const unknown = (reason: string): CorpAgendaWindowComparison => ({
    ...binding,
    knowledge: "unknown",
    reason,
  });
  const projection = readCorpAgendaInstallRiskProjection(input, action);
  if (!projection.complete) return unknown(projection.reason);
  if (!projection.runnerWindow.complete)
    return unknown(projection.runnerWindow.reason);
  const view = projection.projectedView;
  const agenda = view.servers
    .find((server) => server.id === projection.projectedServerId)!
    .root.find((card) => card.instanceId === action.source)!;
  const continuation = agenda.scoreContinuationQuote;
  let reservedScoreCredits = 0;
  if (purpose === "score") {
    if (
      continuation?.complete !== true ||
      continuation.expiresAtStateVersion !== view.stateVersion ||
      continuation.agendaCardId !== agenda.instanceId ||
      continuation.serverId !== projection.projectedServerId
    )
      return unknown("native_score_continuation_not_bounded");
    reservedScoreCredits =
      continuation.creditsRequiredBeforeNextCorpTurn +
      conditionalPostScoreCredits;
  }
  const before = decisionDerivedValue(input, waitWindowRiskKey, () =>
    assessCorpAgendaWindowRisk(input),
  );
  const after = projectedRunnerWindowRisk(
    input,
    projection.runnerWindow.projectedView,
    reservedScoreCredits,
  );
  if (before.knowledge !== "known") return unknown(`hq_wait:${before.reason}`);
  if (after.knowledge !== "known")
    return unknown(`agenda_install:${after.reason}`);
  const doesNotIncrease =
    after.maximumAccessiblePoints <= before.maximumAccessiblePoints &&
    after.conditionalPointExposure <= before.conditionalPointExposure &&
    (!after.terminalAccessPossible || before.terminalAccessPossible);
  const improves =
    doesNotIncrease &&
    (after.maximumAccessiblePoints < before.maximumAccessiblePoints ||
      after.conditionalPointExposure < before.conditionalPointExposure ||
      (before.terminalAccessPossible && !after.terminalAccessPossible));
  return {
    ...binding,
    knowledge: "known",
    before,
    after,
    reservedScoreCredits,
    disposition: improves
      ? "improves_access_exposure"
      : doesNotIncrease
        ? "comparable_contested_window"
        : "increases_access_exposure",
  };
}
