import type { AiDecisionInput, LegalAction } from "@netgrid/shared";
import {
  assessCorpAgendaWindowRisk,
  type AgendaRiskNotes,
  type CorpAgendaWindowRisk,
} from "../defense/corp-agenda-window-risk";
import {
  readCorpAgendaInstallFacts,
  readCorpAgendaInstallRiskProjection,
} from "../defense/agenda-install-risk-projection";

import { decisionDerivedValue } from "../../decision-derived-cache";
import { isRemoteServerId } from "@netgrid/shared";
import { corpFastAdvanceRace } from "../defense/visible-free-break";
import { currentCorpPlaybook } from "../../corp-deck-playbook";
import { readCorpAgendaInstallScoreHorizon } from "../../actions/corp-agenda-install-score-horizon";

const waitWindowRiskKey = Symbol("corp-agenda-wait-window-risk");

type KnownRisk = Extract<CorpAgendaWindowRisk, { knowledge: "known" }>;
export function corpScoreHasCurrentContestedInstallAdmission(
  input: AiDecisionInput,
  project: {
    phase: string;
    feasible: boolean;
    actionIds?: string[];
    routeAssessment?: string;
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
    (comparison.disposition !== "increases_access_exposure" ||
      project.routeAssessment === "corp_uncontested_decoy_bluff" ||
      project.routeAssessment === "corp_contested_install_trial")
  );
}

/** Repeatedly ignored, still face-down roots are evidence for a bluff,
 * never a reduction of Defense's actual access probability. */
export function ignoredRemoteDecoys(input: AiDecisionInput) {
  const recent = [...(input.eventTail ?? [])].reverse();
  const view = input.playerView;
  const rig = view.opponent.rig;
  if (
    !rig?.some((c) => c.known && c.subtypes?.includes("icebreaker")) ||
    rig.some((c) => !c.known) ||
    view.servers.some(
      (s) => isRemoteServerId(s.id) && s.root.some((c) => c.type === "agenda"),
    )
  )
    return false;
  const decoys = view.servers.filter(
    (s) =>
      isRemoteServerId(s.id) &&
      !s.ice.length &&
      s.root.length === 1 &&
      s.root.some(
        (c) =>
          c.known &&
          c.rezzed === false &&
          c.faceup === false &&
          (c.type === "asset" || c.type === "upgrade"),
      ),
  );
  const required =
    currentCorpPlaybook(input)?.preferFourAdvanceWindow ||
    corpFastAdvanceRace(input)
      ? 1
      : 2;
  return (
    decoys.filter((server) => {
      const installed = recent.findIndex(
        (e) =>
          e.type === "install_card" &&
          e.publicPayload.actor === "corp" &&
          e.publicPayload.installPlacement === "root" &&
          e.publicPayload.serverId === server.id &&
          e.publicPayload.redactedKind === "installed_card",
      );
      if (installed < 0) return false;
      const since = recent.slice(0, installed);
      return (
        since.filter(
          (e) => e.type === "end_turn" && e.publicPayload.actor === "runner",
        ).length >= 2 &&
        !since.some(
          (e) =>
            (e.type === "start_run" || e.type === "access_card") &&
            (!e.publicPayload.serverId ||
              e.publicPayload.serverId === server.id),
        )
      );
    }).length >= required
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
function describeWindow(risk: CorpAgendaWindowRisk, notes: AgendaRiskNotes) {
  return risk.knowledge === "known"
    ? {
        version: risk.stateVersion,
        knowledge: risk.knowledge,
        maximum: risk.maximumAccessiblePoints,
        exposure: risk.conditionalPointExposure,
        terminal: risk.terminalAccessPossible,
        rez: risk.jointRezCredits,
        access: notes.access?.get(risk) ?? null,
      }
    : {
        version: risk.stateVersion,
        knowledge: risk.knowledge,
        reason: risk.reason,
        obstacle: notes.get(risk) ?? null,
      };
}

type InstallPrerequisite = "installation" | "runner_window" | "score" | "funded_development";
type WindowPurpose = "score" | "safekeeping" | "funded_development";

// A comparison can stop before either risk is calculated. Keep the
// native installation separate from the result of pricing the two windows.
export type CorpAgendaWindowCheck = {
  version: number;
  action: string;
  source: string;
  site: string;
  projectedSite: string | null;
  project: string;
  origins: readonly number[];
  purpose: WindowPurpose;
} & (
  | { pair: null; stoppedAt: InstallPrerequisite; reason: string }
  | { pair: number; reserve: number; waitVersion: number; runnerVersion: number }
);

export type CorpAgendaWindowPair = {
  version: number;
  action: string;
  project: string;
  reserve: number;
  wait: ReturnType<typeof describeWindow>;
  install: ReturnType<typeof describeWindow> & {
    source: string;
    site: string;
    purpose: WindowPurpose;
  };
};
export type CorpScorePressure = {
  project: string;
  version: number;
  reason:
    | "last_draw_window"
    | "current_turn_only"
    | "agenda_flood"
    | "hq_exposure"
    | "hq_capacity"
    | "forced_discard"
    | "exposed_agenda";
};
export type CorpAgendaWindowObserver = {
  pressure?: Map<string, CorpScorePressure>;
  notes: AgendaRiskNotes;
  checks: CorpAgendaWindowCheck[];
  pairs: CorpAgendaWindowPair[];
};

function projectedRunnerWindowRisk(
  input: AiDecisionInput,
  view: Omit<AiDecisionInput["playerView"], "legalActions" | "publicEvents">,
  reservedScoreCredits: number,
  notes?: AgendaRiskNotes,
) {
  return assessCorpAgendaWindowRisk(
    {
      ...input,
      playerView: { ...view, legalActions: [], publicEvents: [] },
      legalActions: [],
    },
    reservedScoreCredits,
    undefined,
    notes,
  );
}

/** Score interprets Defense's access facts; this is neither a protection
 * certificate nor a chooser. Admission and TurnPlanner consume this record. */
export function compareCorpAgendaInstallWindow(
  input: AiDecisionInput,
  action: LegalAction,
  conditionalPostScoreCredits: number,
  purpose: WindowPurpose = "score",
  observation?: CorpAgendaWindowObserver & {
    project: string;
    origins: readonly number[];
  },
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
  const { projection, installed: agenda } = readCorpAgendaInstallFacts(
    input,
    action,
  );
  const check = observation && {
    version: projection.stateVersion,
    action: projection.actionId,
    source: projection.agendaCardId,
    site: projection.targetServerId,
    projectedSite: projection.complete ? projection.projectedServerId : null,
    project: observation.project,
    origins: observation.origins,
    purpose,
  };
  function stopped(stoppedAt: InstallPrerequisite, reason: string) {
    if (observation && check)
      observation.checks.push({ ...check, pair: null, stoppedAt, reason });
    return unknown(reason);
  }
  if (!agenda) return stopped("installation", projection.reason);
  if (!projection.runnerWindow.complete)
    return stopped("runner_window", projection.runnerWindow.reason);
  const view = projection.projectedView;
  const continuation = agenda.scoreContinuationQuote;
  let reservedScoreCredits = 0;
  if (purpose === "funded_development") {
    // The line requires developing this turn. Price every advance,
    // without assuming that any later action has already been executed.
    const horizon = readCorpAgendaInstallScoreHorizon(input, action);
    if (
      !horizon ||
      horizon.advancementRequirement !== agenda.advancementRequirement ||
      horizon.maximumCurrentTurnAdvances < 1
    )
      return stopped("funded_development", "development_horizon_unbound");
    reservedScoreCredits =
      horizon.advancementRequirement + conditionalPostScoreCredits;
  } else if (purpose === "score") {
    if (
      continuation?.complete !== true ||
      continuation.expiresAtStateVersion !== view.stateVersion ||
      continuation.agendaCardId !== agenda.instanceId ||
      continuation.serverId !== projection.projectedServerId
    )
      return stopped("score", "native_score_continuation_not_bounded");
    reservedScoreCredits =
      continuation.creditsRequiredBeforeNextCorpTurn +
      conditionalPostScoreCredits;
  }
  if (observation) observation.notes.access ??= new WeakMap();
  // A later pass may carry a different observer. Bind the private
  // receipt to the cached evaluation, never reconstruct a missing path.
  const { risk: before, receipt } = decisionDerivedValue(
    input,
    waitWindowRiskKey,
    () => {
      const risk = assessCorpAgendaWindowRisk(input, 0, undefined, observation?.notes);
      return {
        risk,
        receipt: observation ? describeWindow(risk, observation.notes) : undefined,
      };
    },
  );
  const after = projectedRunnerWindowRisk(
    input,
    projection.runnerWindow.projectedView,
    reservedScoreCredits,
    observation?.notes,
  );
  // Both projections have already been computed. Preserve the second
  // obstacle even if the first one stops the comparison immediately.
  if (observation && check) {
    observation.checks.push({
      ...check,
      pair: observation.pairs.length,
      reserve: reservedScoreCredits,
      waitVersion: before.stateVersion,
      runnerVersion: projection.runnerWindow.projectedView.stateVersion,
    });
    observation.pairs.push({
      version: binding.stateVersion,
      action: binding.actionId,
      project: observation.project,
      reserve: reservedScoreCredits,
      wait: receipt ?? describeWindow(before, observation.notes),
      install: {
        ...describeWindow(after, observation.notes),
        source: projection.agendaCardId,
        site: projection.projectedServerId,
        purpose,
      },
    });
  }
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
