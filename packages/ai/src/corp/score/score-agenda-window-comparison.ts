import type { AiDecisionInput, LegalAction, VisibleCard } from "@netgrid/shared";
import {
  assessCorpAgendaWindowRisk,
  assessBoundCorpRunnerWindowRisk,
  type AgendaRiskNotes,
  type CorpAgendaWindowRisk,
} from "../defense/corp-agenda-window-risk";
import {
  readCorpAgendaInstallFacts,
  readCorpAgendaInstallRiskProjection,
} from "../defense/agenda-install-risk-projection";

import { corpRunnerRiskWindowViews, readCorpActionRiskProjection } from "../defense/corp-action-risk-projection";
import { decisionDerivedValue } from "../../decision-derived-cache";
import { isRemoteServerId } from "@netgrid/shared";
import { corpFastAdvanceRace } from "../defense/visible-free-break";
import { currentCorpPlaybook } from "../../corp-deck-playbook";
import {
  readCorpAgendaInstallScoreHorizon,
  readCorpAgendaInstallTiming,
} from "../../actions/corp-agenda-install-score-horizon";
import { scoringTurns } from "./score-funding-windows";

import { safestFundedHold } from "../defense/corp-agenda-window-alternatives";

const custodyRiskKey = Symbol("corp-agenda-funded-hold");
const waitWindowRiskKey = Symbol("corp-agenda-wait-window-risk");
const installedWindowRiskKey = Symbol("corp-agenda-installed-window-risk");

type KnownRisk = Extract<CorpAgendaWindowRisk, { knowledge: "known" }>;
export function corpScoreHasCurrentContestedInstallAdmission(
  input: AiDecisionInput,
  project: {
    phase: string;
    feasible: boolean;
    actionIds?: string[];
    routeAssessment?: string;
    agendaWindowComparison?: CorpAgendaWindowComparison;
    capacityAttempt?: { version: number; action: string } | undefined;
  },
): boolean {
  const comparison = project.agendaWindowComparison;
  return (
    project.phase === "install_agenda" &&
    project.feasible &&
    ((project.capacityAttempt?.version === input.playerView.stateVersion &&
      project.actionIds?.includes(project.capacityAttempt.action) === true) ||
      (comparison?.knowledge === "known" &&
        comparison.stateVersion === input.playerView.stateVersion &&
        project.actionIds?.includes(comparison.actionId) === true &&
        (comparison.disposition !== "increases_access_exposure" ||
          project.routeAssessment === "corp_uncontested_decoy_bluff" ||
          project.routeAssessment === "corp_contested_install_trial")))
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
  if (!projection.complete) return false;
  const views = corpRunnerRiskWindowViews(projection.runnerWindow);
  return views.length > 0 && views.every((view) => {
    const after = projectedRunnerWindowRisk(input, view, reservedScoreCredits);
    return after.knowledge === "known" &&
      after.maximumAccessiblePoints === 0 &&
      after.servers.some((s) => s.serverId === projection.projectedServerId && s.accessProbability.numerator === 0);
  });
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
type WindowPurpose =
  | "score"
  | "safekeeping"
  | "funded_development"
  | "second_turn_install";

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

// The single-step continuation cannot see later advances this turn.
// Require a second, current Engine quote for the entire development line.
// An unknown, expired or foreign continuation is never a timing shortfall.
function conditionalDevelopment(
  input: AiDecisionInput,
  action: LegalAction,
  server: string,
  prior: VisibleCard["scoreContinuationQuote"],
  version: number,
) {
  const quote = action.corpScoreDevelopmentQuote;
  if (
    !quote?.complete ||
    quote.stateVersion !== input.playerView.stateVersion ||
    quote.actionId !== action.actionId ||
    quote.agendaCardId !== action.source ||
    quote.serverId !== server ||
    quote.outcome.kind !== "conditional_next_corp_turn" ||
    quote.after.liquidCredits < quote.outcome.minimumOpeningCredits ||
    !prior ||
    prior.complete ||
    prior.reason !== "not_completable_next_corp_turn" ||
    prior.expiresAtStateVersion !== version ||
    prior.agendaCardId !== action.source ||
    prior.serverId !== server
  )
    return;
  return quote;
}

// The Engine explicitly rules out next-turn completion. A second-turn
// comparison is still possible if this exact placement can fund every
// counter now and both future click budgets suffice, even without any
// further action this turn. No future advance or score is committed.
export function secondTurnInstallReserve(
  input: AiDecisionInput,
  action: LegalAction,
) {
  const timing = readCorpAgendaInstallTiming(input, action);
  if (
    !timing ||
    timing.advancementRequirement - timing.maximumCurrentTurnAdvances <=
      timing.nextCorpTurnFlexibleClicks
  )
    return;
  const { installed, projection } = readCorpAgendaInstallFacts(input, action);
  if (!installed || !projection.complete) return;
  const views = corpRunnerRiskWindowViews(projection.runnerWindow);
  if (!views.length) return;
  const current = action.corpScoreDevelopmentQuote;
  const prior = installed.scoreContinuationQuote;
  const site = projection.projectedServerId;
  if (
    !prior ||
    prior.complete ||
    prior.reason !== "not_completable_next_corp_turn" ||
    prior.agendaCardId !== action.source ||
    prior.serverId !== site ||
    prior.expiresAtStateVersion !== projection.projectedView.stateVersion ||
    !current?.complete ||
    current.stateVersion !== input.playerView.stateVersion ||
    current.actionId !== action.actionId ||
    current.agendaCardId !== action.source ||
    current.serverId !== site ||
    current.targetServerId !== action.payload?.serverId ||
    !current.serverRemains ||
    current.outcome.kind !== "revalidate" ||
    current.outcome.reason !== "unproved_next_turn" ||
    current.steps.length !== timing.maximumCurrentTurnAdvances ||
    current.steps.some((step) => step !== "advance_agenda") ||
    current.before.clicks - current.after.clicks !== 1 + current.steps.length ||
    current.before.liquidCredits - current.after.liquidCredits !==
      current.steps.length ||
    timing.advancementRequirement !== installed.advancementRequirement ||
    current.before.liquidCredits < timing.advancementRequirement ||
    !views.every((view) => {
      const turns = view.own.corpFutureFlexibleClicks;
      const draws = scoringTurns(view);
      return turns && turns[0] === timing.nextCorpTurnFlexibleClicks &&
        timing.advancementRequirement <= turns[0] + turns[1] &&
        draws !== undefined && draws >= 2 &&
        !view.own.installRezOnlyCredits && !view.own.corpEndTurnCreditObligation?.creditsDue;
    })
  )
    return;
  return timing.advancementRequirement;
}

export function developmentAfterInstall(
  input: AiDecisionInput,
  action: LegalAction,
) {
  const timing = readCorpAgendaInstallScoreHorizon(input, action);
  if (
    input.playerView.turnSerial === undefined ||
    !timing ||
    timing.maximumCurrentTurnAdvances < 1
  )
    return;
  const { installed, projection } = readCorpAgendaInstallFacts(input, action);
  if (!installed || !projection.complete) return;
  const line = conditionalDevelopment(
    input,
    action,
    projection.projectedServerId,
    installed.scoreContinuationQuote,
    projection.projectedView.stateVersion,
  );
  const advancesDue =
    timing.advancementRequirement - timing.nextCorpTurnFlexibleClicks;
  if (
    !line ||
    line.targetServerId !== action.payload?.serverId ||
    advancesDue < 1 ||
    line.steps.length < advancesDue ||
    line.steps.some((step) => step !== "advance_agenda") ||
    line.after.advancement < advancesDue ||
    line.before.clicks - line.after.clicks !== 1 + line.steps.length
  )
    return;
  return {
    serverId: line.serverId,
    advancesDue,
    turn: input.playerView.turnSerial,
  };
}

// Use the same joint activation bill as the unconstrained end position.
// A cheaper defensive subset must not finance a speculative second turn.
function secondTurnDefenseObstacle(
  input: AiDecisionInput,
  view: Parameters<typeof projectedRunnerWindowRisk>[1],
  reserve: number,
) {
  const full = projectedRunnerWindowRisk(input, view, 0);
  if (full.knowledge !== "known") return full.reason;
  if (full.terminalAccessPossible) return "terminal_access";
  if (full.jointRezCredits + reserve > view.own.credits)
    return "joint_defense_and_score_budget_unfunded";
}

// A final marker can be useful without opening a next-turn score.
// Recheck the same agenda in both native projections. The two later
// budgets are only a schedule, never a promise to advance or score.
export function lastAdvanceFitsSecondTurn(
  input: AiDecisionInput,
  actionId: string,
  site: string,
  agenda: VisibleCard,
  postScoreFloor: number,
) {
  const { own, stateVersion } = input.playerView;
  const action = input.legalActions.find((a) => a.actionId === actionId);
  const line = action?.corpScoreDevelopmentQuote;
  const requirement = agenda.advancementRequirement;
  if (
    own.clicks !== 1 ||
    own.installRezOnlyCredits ||
    own.corpEndTurnCreditObligation?.creditsDue ||
    typeof requirement !== "number" ||
    !Number.isSafeInteger(requirement) ||
    action?.type !== "advance_card" ||
    action.source !== agenda.instanceId ||
    action.expiresAtStateVersion !== stateVersion ||
    !line?.complete ||
    line.actionId !== action.actionId ||
    line.stateVersion !== stateVersion ||
    line.targetServerId !== site ||
    line.serverId !== site ||
    !line.serverRemains ||
    line.agendaCardId !== agenda.instanceId ||
    line.outcome.kind !== "revalidate" ||
    line.outcome.reason !== "unproved_next_turn" ||
    line.steps.length ||
    line.before.clicks !== 1 ||
    line.after.clicks !== 0 ||
    line.before.liquidCredits !== own.credits ||
    line.after.liquidCredits !== own.credits - 1 ||
    line.before.advancement !== (agenda.advancementCounters ?? 0) ||
    line.after.advancement !== line.before.advancement + 1
  )
    return false;
  const projection = readCorpActionRiskProjection(input, action);
  if (!projection.complete || !projection.runnerWindow.complete) return false;
  const view = projection.runnerWindow.projectedView;
  const turns = view.own.corpFutureFlexibleClicks;
  const draws = scoringTurns(view);
  const remaining = requirement - line.after.advancement;
  const reserve = remaining + postScoreFloor;
  if (
    !turns ||
    remaining <= turns[0] ||
    remaining > turns[0] + turns[1] ||
    draws === undefined ||
    draws < 2 ||
    view.own.installRezOnlyCredits ||
    view.own.corpEndTurnCreditObligation?.creditsDue ||
    view.own.credits < reserve
  )
    return false;
  for (const board of [input.playerView, projection.projectedView, view]) {
    const card = board.servers.find((s) => s.id === site)?.root.find(
      (c) => c.instanceId === agenda.instanceId,
    );
    const quote = card?.scoreContinuationQuote;
    const step = board === input.playerView ? line.before : line.after;
    if (
      card?.type !== "agenda" ||
      !card.known ||
      card.advancementRequirement !== requirement ||
      (card.advancementCounters ?? 0) !== step.advancement ||
      board.own.credits !== step.liquidCredits ||
      !quote ||
      quote.context !== "installed_agenda" ||
      quote.complete ||
      quote.reason !== "not_completable_next_corp_turn" ||
      quote.agendaCardId !== agenda.instanceId ||
      quote.serverId !== site ||
      quote.expiresAtStateVersion !== board.stateVersion
    )
      return false;
  }
  if (secondTurnDefenseObstacle(input, view, reserve)) return false;
  const risk = projectedRunnerWindowRisk(input, view, reserve);
  return risk.knowledge === "known" && !risk.terminalAccessPossible;
}

// An installed, exposed agenda gains a real next-turn window on this
// last advance. Reassess the actual remaining cash and all Runner access.
export function lastAdvanceOpensScoreWindow(
  input: AiDecisionInput,
  actionId: string,
  server: string,
  agenda: VisibleCard,
) {
  const { own } = input.playerView;
  if (
    own.clicks !== 1 ||
    own.installRezOnlyCredits ||
    own.corpEndTurnCreditObligation?.creditsDue
  )
    return false;
  const action = input.legalActions.find((a) => a.actionId === actionId);
  if (
    !action ||
    action.type !== "advance_card" ||
    action.source !== agenda.instanceId
  )
    return false;
  const line = conditionalDevelopment(
    input,
    action,
    server,
    agenda.scoreContinuationQuote,
    input.playerView.stateVersion,
  );
  if (
    !line ||
    line.steps.length ||
    line.targetServerId !== server ||
    line.outcome.kind !== "conditional_next_corp_turn"
  )
    return false;
  const projection = readCorpActionRiskProjection(input, action);
  if (!projection.complete || !projection.runnerWindow.complete) return false;
  const view = projection.runnerWindow.projectedView;
  const next = view.servers
    .find((s) => s.id === server)
    ?.root.find(
      (c) => c.instanceId === agenda.instanceId,
    )?.scoreContinuationQuote;
  if (
    !next?.complete ||
    next.agendaCardId !== action.source ||
    next.serverId !== server ||
    next.expiresAtStateVersion !== view.stateVersion ||
    next.remainingAdvancementCounters !== line.outcome.advancementRemaining ||
    view.own.credits < next.creditsRequiredBeforeNextCorpTurn
  )
    return false;
  const risk = projectedRunnerWindowRisk(
    input,
    view,
    next.creditsRequiredBeforeNextCorpTurn,
  );
  if (risk.knowledge !== "known") return false;
  if (!risk.terminalAccessPossible) return true;
  // A nonwinning target can already coexist with a winning HQ/R&D
  // access. Compare the actual wait before allowing this last marker.
  // Never claim that it protects the target or discharges a defense.
  if (input.profileId !== "corp-maestro-v0.1-hard" ||
      !agenda.agendaPoints ||
      input.playerView.opponent.agendaPoints + agenda.agendaPoints >=
        input.playerView.agendaPointsToWin ||
      !own.gripOrHq.some(c => c.type === "agenda")) return false;
  const wait = assessCorpAgendaWindowRisk(input, 0);
  return wait.knowledge === "known" && wait.terminalAccessPossible &&
    risk.maximumAccessiblePoints <= wait.maximumAccessiblePoints &&
    risk.conditionalPointExposure <= wait.conditionalPointExposure;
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
  const windows = corpRunnerRiskWindowViews(projection.runnerWindow);
  if (!windows.length)
    return stopped("runner_window", projection.runnerWindow.complete ? "runner_window_unknown" : projection.runnerWindow.reason);
  const view = projection.projectedView;
  const continuation = agenda.scoreContinuationQuote;
  let reservedScoreCredits = 0;
  if (purpose === "second_turn_install") {
    const reserve = secondTurnInstallReserve(input, action);
    if (reserve === undefined)
      return stopped("score", "second_turn_install_unbound");
    reservedScoreCredits = reserve + conditionalPostScoreCredits;
  } else if (purpose === "funded_development") {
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
  // A competing site or a contested score can reopen discovery on this
  // same input. Only the exact native window and the same reserve share
  // a result. An observer needs its own access paths and payment receipts.
  const measure = () => assessBoundCorpRunnerWindowRisk(
    input,
    projection.runnerWindow,
    reservedScoreCredits,
    undefined,
    observation?.notes,
  );
  let after: CorpAgendaWindowRisk;
  if (observation) {
    after = measure();
  } else {
    const byWindow = decisionDerivedValue(input, installedWindowRiskKey, () =>
      new WeakMap<typeof projection.runnerWindow, Map<number, CorpAgendaWindowRisk>>(),
    );
    const window = projection.runnerWindow;
    let prices = byWindow.get(window);
    if (!prices) {
      prices = new Map();
      byWindow.set(window, prices);
    }
    const previous = prices.get(reservedScoreCredits);
    after = previous ?? measure();
    if (!previous) prices.set(reservedScoreCredits, after);
  }
  // Only release the last-click hold for a fully protected destination.
  // An exposed installation still requires its own contested comparison.
  const priceHold =
    purpose === "safekeeping" &&
    after.knowledge === "known" &&
    after.maximumAccessiblePoints === 0 &&
    after.servers.some(
      (s) =>
        s.serverId === projection.projectedServerId &&
        s.accessProbability.numerator === 0,
    ) &&
    input.profileId === "corp-maestro-v0.1-hard" &&
    input.playerView.own.clicks === 1;
  const { risk: before, receipt } = decisionDerivedValue(
    input,
    priceHold ? custodyRiskKey : waitWindowRiskKey,
    () => {
      const notes =
        observation?.notes ??
        (priceHold ? (new WeakMap() as AgendaRiskNotes) : undefined);
      let risk = assessCorpAgendaWindowRisk(input, 0, undefined, notes);
      const bill = notes?.get(risk);
      if (
        priceHold &&
        risk.knowledge === "unknown" &&
        bill?.kind === "joint_budget"
      ) {
        const exit = input.legalActions.find(
          (a) => a.type === "end_turn" && a.source === "game_rule",
        )!;
        const q = readCorpActionRiskProjection(input, exit);
        const views = corpRunnerRiskWindowViews(q.runnerWindow);
        if (
          views.length === 1 &&
          views[0]!.stateVersion === risk.stateVersion
        ) {
          const funded = safestFundedHold(
            {
              ...input,
              playerView: { ...views[0]!, legalActions: [], publicEvents: [] },
              legalActions: [],
              eventTail: [],
            },
            bill,
          );
          if (funded) risk = funded;
        }
      }
      return {
        risk,
        receipt: observation
          ? describeWindow(risk, observation.notes)
          : undefined,
      };
    },
  );
  if (
    purpose === "second_turn_install" &&
    before.knowledge === "known" &&
    after.knowledge === "known"
  ) {
    const obstacle = windows.map((window) => secondTurnDefenseObstacle(
      input, window, reservedScoreCredits,
    )).find(Boolean);
    if (obstacle) return stopped("score", "agenda_install:" + obstacle);
  }
  // Both projections have already been computed. Preserve the second
  // obstacle even if the first one stops the comparison immediately.
  if (observation && check) {
    observation.checks.push({
      ...check,
      pair: observation.pairs.length,
      reserve: reservedScoreCredits,
      waitVersion: before.stateVersion,
      runnerVersion: windows[0]!.stateVersion,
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
