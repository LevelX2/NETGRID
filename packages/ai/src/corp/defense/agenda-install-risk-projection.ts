import { actionClickCost } from "../../runtime/action-cost";
import { visibleInstalledRoot } from "../../runtime/visible-server-cards";
import {
  CORP_AGENDA_INSTALL_RISK_VERSION,
  CORP_AGENDA_INSTALL_REVIEW_VERSION,
  type AiDecisionInput,
  type CorpAgendaInstallReview,
  type LegalAction,
  type PlayerView,
} from "@netgrid/shared";
import { readCorpAgendaInstallScoreHorizon } from "../../actions/corp-agenda-install-score-horizon";
import { actionMatchesCurrentDecision } from "../../actions/current-legal-action";
import { PlanResolutionFailure } from "../../plans/plan-resolution-failure";
import {
  assessBestFundedCorpScoreProtection,
  reserveOneAdvanceCreditNextCorpTurn,
  type CorpFundedRemoteAccessRiskNeed,
  type CorpScoreReserve,
  type CorpFundedScoreProtectionAssessment,
} from "../../runtime/corp-funded-score-protection";
import { visibleRunnerNextTurnPreparationCreditGain } from "@netgrid/engine";
import { visibleRunnerHeapBreakerPreparations } from "../../runtime/corp-public-heap-breaker-preparation";
import { corpFundedCentralProtectionReserve } from "./corp-server-protection-reserve";
import { corpRunnerRiskWindowViews, corpRunnerWindowProjectionIsBound } from "./corp-action-risk-projection";

import { boundAgendaReview } from "./agenda-review-binding";
import { decisionDerivedValue } from "../../decision-derived-cache";

const installRiskProjectionKey = Symbol("corp-agenda-install-risk-projections");
const installProtectionKey = Symbol("corp-agenda-install-protection");

// Only the identity is shared. The immediate install and the Runner window
// are distinct Engine views, with their own card state and resources.
function agendaAtTarget(
  view: Pick<PlayerView, "servers">,
  quote: Extract<CorpAgendaInstallReview, { complete: true }>,
) {
  return view.servers
    .find((server) => server.id === quote.projectedServerId)
    ?.root.find((card) => card.instanceId === quote.agendaCardId);
}

export function readCorpAgendaInstallRiskProjection(
  input: AiDecisionInput,
  action: LegalAction,
): CorpAgendaInstallReview {
  return readCorpAgendaInstallFacts(input, action).projection;
}

export function readCorpAgendaInstallFacts(
  input: AiDecisionInput,
  action: LegalAction,
) {
  const projections = decisionDerivedValue(
    input,
    installRiskProjectionKey,
    () => new WeakMap<LegalAction, ReturnType<typeof parseAgendaInstall>>(),
  );
  const cached = projections.get(action);
  if (cached) return cached;
  const facts = parseAgendaInstall(input, action);
  projections.set(action, facts);
  return facts;
}

function parseAgendaInstall(input: AiDecisionInput, action: LegalAction) {
  const raw = action.payload?.corpAgendaInstallRiskProjectionJson;
  const fail = (): never => {
    throw new PlanResolutionFailure("engine_quote_contract_failed", {
      side: input.side,
      stateVersion: input.playerView.stateVersion,
      timingPoint: input.playerView.timingPoint,
      legalActionTypes: [action.type],
      unresolvedActionIds: [action.actionId],
      owner: "rules_contract",
      removalCondition:
        "Provide a current native Corp agenda-install risk projection bound to this exact action, agenda and target.",
    });
  };
  if (
    input.side !== "corp" ||
    !actionMatchesCurrentDecision(input, action) ||
    action.type !== "install_card" ||
    action.payload?.placement !== "root" ||
    typeof raw !== "string"
  )
    return fail();
  let value: CorpAgendaInstallReview;
  try {
    value = JSON.parse(raw);
  } catch {
    return fail();
  }
  if (value?.schemaVersion === CORP_AGENDA_INSTALL_REVIEW_VERSION) {
    if (input.profileId !== "corp-maestro-v0.1-hard" || "planningStateIdentity" in input ||
        (!input.legalActions.includes(action) && !input.playerView.legalActions.includes(action)) ||
        !boundAgendaReview(value, action)) return fail();
    const { agenda, hqIds, own } = value.installation;
    const hand = input.playerView.own.gripOrHq;
    if ((value.targetServerId === "new_remote") ===
          input.playerView.servers.some((s) => s.id === value.projectedServerId) ||
        own.clicks !== input.playerView.own.clicks - 1 ||
        own.credits !== input.playerView.own.credits ||
        !hand.some((c) => c.instanceId === action.source && c.definitionId === agenda.definitionId) ||
        hand.length !== hqIds.length + 1 ||
        !hand.filter((c) => c.instanceId !== action.source).every((c, i) => c.instanceId === hqIds[i]))
      return fail();
    return { projection: value, installed: agenda, immediate: value.installation };
  }
  if (
    !value ||
    value.schemaVersion !== CORP_AGENDA_INSTALL_RISK_VERSION ||
    "installation" in value ||
    value.actionId !== action.actionId ||
    value.stateVersion !== input.playerView.stateVersion ||
    value.agendaCardId !== action.source ||
    value.targetServerId !== action.payload.serverId ||
    typeof value.complete !== "boolean"
  )
    return fail();
  if (!value.complete) return { projection: value, installed: undefined, immediate: undefined };
  if (
    value.projectedView?.side !== "corp" ||
    value.projectedView.stateVersion !== value.stateVersion + 1 ||
    !corpRunnerWindowProjectionIsBound(
      value.runnerWindow,
      value.stateVersion + 1,
      value.projectedView,
    ) ||
    value.projectedView.own.gripOrHq.some(
      (card) => card.instanceId === action.source,
    )
  )
    return fail();
  const installed = agendaAtTarget(value.projectedView, value);
  if (!installed) return fail();
  return { projection: value, installed, immediate: value.projectedView };
}

/** Conditional interpretation for Score. Defense's executable support quotes
 * continue to use need.baseline and its unchanged current-frame reserves. */
export function corpScoringProtectionAssessment(
  need: CorpFundedRemoteAccessRiskNeed | undefined,
) {
  if (!need) return undefined;
  if (need.agendaInstallProtection)
    return need.agendaInstallProtection.assessment;
  return need.baseline;
}

export function corpScoringFactViews(
  input: AiDecisionInput,
  need: CorpFundedRemoteAccessRiskNeed,
) {
  if (!need.agendaInstallProtection) return [input.playerView];
  const action = input.legalActions.find(
    (item) => item.actionId === need.agendaInstallProtection!.actionId,
  );
  if (!action)
    throw new PlanResolutionFailure("engine_quote_contract_failed", {
      side: input.side,
      stateVersion: input.playerView.stateVersion,
      timingPoint: input.playerView.timingPoint,
      legalActionTypes: input.legalActions.map((item) => item.type),
      owner: "rules_contract",
      removalCondition:
        "Bind the conditional scoring fact view to its current installation action.",
    });
  const projection = readCorpAgendaInstallRiskProjection(input, action);
  return projection.complete ? corpRunnerRiskWindowViews(projection.runnerWindow) : [];
}

export function assessCorpAgendaInstallProtection(
  input: AiDecisionInput,
  action: LegalAction,
  scoreReserve: CorpScoreReserve,
  maximumRunnerAccessSuccessProbability: {
    numerator: number;
    denominator: number;
  },
  allowNextTurnFunding = false,
): NonNullable<CorpFundedRemoteAccessRiskNeed["agendaInstallProtection"]> {
  const projection = readCorpAgendaInstallRiskProjection(input, action);
  const binding = {
    actionId: action.actionId,
    observedAtStateVersion: input.playerView.stateVersion,
  };
  const unknown = (reason: string): NonNullable<CorpFundedRemoteAccessRiskNeed["agendaInstallProtection"]> => ({
    ...binding,
    assessment: {
      knowledge: "unknown",
      fundedProtection: false,
      unknownReason: "agenda_install_projection_unknown",
      availableCorpCredits: input.playerView.own.credits,
      availableCorpClicks: input.playerView.own.clicks,
      availableCorpAgendaPoints: input.playerView.own.agendaPoints,
      totalScoreReserveCredits: scoreReserve.creditBreakdown.reduce((sum, item) => sum + item.credits, 0),
      hardClickReserve: scoreReserve.hardClickReserve,
      evidence: ["native_agenda_install_projection_incomplete", reason],
    },
  });
  if (!projection.complete) return unknown(projection.reason);
  const views = corpRunnerRiskWindowViews(projection.runnerWindow);
  if (!views.length) return unknown(projection.runnerWindow.complete ? "runner_window_unknown" : projection.runnerWindow.reason);
  // Alternative owner frames can revisit the very same installation.
  // Keep the source, the target and all public response branches bound
  // to the parsed Engine projection. Financing remains part of the key.
  const installations = decisionDerivedValue(input, installProtectionKey, () =>
    new WeakMap<CorpAgendaInstallReview, Map<string, CorpFundedScoreProtectionAssessment>>(),
  );
  let costs = installations.get(projection);
  if (!costs) {
    costs = new Map();
    installations.set(projection, costs);
  }
  const key = JSON.stringify([
    scoreReserve,
    maximumRunnerAccessSuccessProbability,
    allowNextTurnFunding,
  ]);
  const hit = costs.get(key);
  if (hit) return { ...binding, assessment: hit };
  const assessments = views.map((view) => assessAgendaInstallInWindow(
    input, action, projection, view, scoreReserve, maximumRunnerAccessSuccessProbability, allowNextTurnFunding,
  ));
  const assessment = assessments.length === 1
    ? assessments[0]
    : commonAgendaInstallProtection(assessments);
  if (!assessment) return unknown("public_reserve_trade_protection_differs_or_unknown");
  costs.set(key, assessment);
  return { ...binding, assessment };
}

function commonAgendaInstallProtection(
  assessments: readonly CorpFundedScoreProtectionAssessment[],
): CorpFundedScoreProtectionAssessment | undefined {
  const first = assessments[0];
  if (!first || first.knowledge !== "known") return;
  // Diagnostics reflect each individual native branch. Only identical
  // decision facts certify one common result; different reachability or
  // funding cannot be represented by an arbitrary branch.
  const signature = (a: CorpFundedScoreProtectionAssessment) =>
    JSON.stringify(a, (key, value) => key === "evidence" ? undefined : value);
  if (!assessments.every((a) => a.knowledge === "known" &&
    signature(a) === signature(first))) return;
  return { ...first, evidence: ["public_reserve_trade_all_alternatives_agree", ...first.evidence] };
}

function assessAgendaInstallInWindow(
  input: AiDecisionInput,
  action: LegalAction,
  projection: Extract<CorpAgendaInstallReview, { complete: true }>,
  view: Omit<PlayerView, "legalActions" | "publicEvents">,
  scoreReserve: CorpScoreReserve,
  maximumRunnerAccessSuccessProbability: { numerator: number; denominator: number },
  allowNextTurnFunding: boolean,
): CorpFundedScoreProtectionAssessment {
  const agenda = agendaAtTarget(view, projection);
  if (
    !agenda ||
    !Number.isSafeInteger(agenda.advancementRequirement) ||
    agenda.advancementRequirement! < 0
  )
    throw new PlanResolutionFailure("engine_quote_contract_failed", {
      side: "corp",
      stateVersion: input.playerView.stateVersion,
      timingPoint: input.playerView.timingPoint,
      legalActionTypes: [action.type],
      owner: "rules_contract",
      removalCondition:
        "Provide the native installed agenda advancement requirement.",
    });
  const remainingAdvances = Math.max(
    0,
    agenda.advancementRequirement! - (agenda.advancementCounters ?? 0),
  );
  // Read-only native fact frame, never handed to a chooser or executor.
  const projectedInput: AiDecisionInput = {
    ...input,
    playerView: { ...view, legalActions: [], publicEvents: [] },
    legalActions: [],
  };
  const reserve: CorpScoreReserve = {
    creditBreakdown: scoreReserve.creditBreakdown.map((item) => ({
      ...item,
      credits:
        item.reserveId === `score_action:${action.actionId}`
          ? 0
          : item.reserveId === `remaining_advancement:${action.source}`
            ? remainingAdvances
            : item.reserveId === "defense_central_protection"
              ? corpFundedCentralProtectionReserve(
                  projectedInput,
                  undefined,
                  agenda.agendaPoints,
                )
              : item.credits,
    })),
    hardClickReserve: Math.max(
      0,
      scoreReserve.hardClickReserve -
        actionClickCost(action),
    ),
  };
  const immediate = "installation" in projection ? projection.installation : projection.projectedView;
  const assess = (timedReserve: CorpScoreReserve) =>
    assessCorpAgendaProtectionWindow(
      input,
      view,
      projection.projectedServerId,
      timedReserve,
      maximumRunnerAccessSuccessProbability,
      immediate.own.clicks,
    );
  const current = assess(reserve);
  if (
    !allowNextTurnFunding ||
    current.knowledge !== "known" ||
    current.minimumAdditionalCreditsToSatisfy !== 1 ||
    remainingAdvances < 1 ||
    (view.own.corpCreditGainDebt ?? 0) > 0 ||
    ("projectedView" in projection && (projection.projectedView.own.corpEndTurnCreditObligation ||
      (projection.projectedView.own.installRezOnlyCredits ?? 0) > 0))
  )
    return current;

  const horizon = readCorpAgendaInstallScoreHorizon(input, action);
  if (
    !horizon ||
    horizon.advancementRequirement !== agenda.advancementRequirement ||
    horizon.nextCorpTurnFlexibleClicks !==
      view.own.corpFutureFlexibleClicks?.[0]
  )
    return current;
  // Reserve any pre-run advance in full. At least one advance and the credit
  // action must fit after the Runner's turn.
  const advancesBeforeRun = Math.max(
    0,
    remainingAdvances + 1 - horizon.nextCorpTurnFlexibleClicks,
  );
  if (
    advancesBeforeRun > 1 ||
    advancesBeforeRun >= remainingAdvances ||
    advancesBeforeRun > horizon.maximumCurrentTurnAdvances ||
    advancesBeforeRun > immediate.own.clicks
  )
    return current;

  const timed = assess(
    reserveOneAdvanceCreditNextCorpTurn(reserve, agenda.instanceId),
  );
  return timed.knowledge === "known" &&
      timed.fundedProtection &&
      timed.agendaPointsAfterDefense + agenda.agendaPoints! >= input.playerView.agendaPointsToWin
        ? { ...timed, evidence: [...timed.evidence, "one_basic_credit_in_next_corp_turn"] }
        : current;
}

/** Both installation and custody revalidation consume the native Runner frame. */
export function assessCorpAgendaProtectionWindow(
  input: AiDecisionInput,
  view: Omit<PlayerView, "legalActions" | "publicEvents">,
  serverId: string,
  reserve: CorpScoreReserve,
  maximumRunnerAccessSuccessProbability: {
    numerator: number;
    denominator: number;
  },
  availableCorpClicks: number,
  options?: { requireCompleteRezAssessment: true },
) {
  const server = view.servers.find((item) => item.id === serverId);
  if (!server)
    throw new PlanResolutionFailure("step_target_mismatch", {
      side: input.side,
      stateVersion: input.playerView.stateVersion,
      timingPoint: input.playerView.timingPoint,
      legalActionTypes: [],
      owner: "rules_contract",
      removalCondition:
        "Bind the custody protection frame to its actual native fort.",
    });
  const projectedInput: AiDecisionInput = {
    ...input,
    playerView: { ...view, legalActions: [], publicEvents: [] },
    legalActions: [],
  };
  return assessBestFundedCorpScoreProtection({
    serverIce: server.ice,
    serverRoot: visibleInstalledRoot(server),
    runnerRig: view.opponent.rig ?? [],
    runnerDeckCount: view.opponent.deckCount,
    runnerSetAside: view.specialZones?.setAside ?? [],
    ...(view.opponent.memoryUsed === undefined
      ? {}
      : { runnerMemoryUsed: view.opponent.memoryUsed }),
    ...(view.opponent.memoryLimit === undefined
      ? {}
      : { runnerMemoryLimit: view.opponent.memoryLimit }),
    runnerCredits: view.opponent.credits,
    runnerRunOnlyCredits: view.runnerNextRunBadPublicityCredits ?? 0,
    runnerCreditPoolHorizon: "current",
    runnerPublicPreparedBreakers: visibleRunnerHeapBreakerPreparations(
      projectedInput,
      Math.max(0, view.opponent.clicks - 1),
      { atRunnerTurnStart: true },
    ),
    ...{
      runnerPreparationCreditClicks: visibleRunnerNextTurnPreparationCreditGain(
        view.opponent.rig ?? [],
        Math.max(0, view.opponent.clicks - 1),
      ),
    },
    targetServerId: serverId as "hq" | "rd" | "archives" | `r${number}`,
    observedAtStateVersion: view.stateVersion,
    availableCorpCredits: view.own.credits,
    availableCorpClicks,
    availableCorpAgendaPoints: view.own.agendaPoints,
    scoreReserve: reserve,
    maximumRunnerAccessSuccessProbability,
    ...(options?.requireCompleteRezAssessment
      ? { requireCompleteRezAssessment: true }
      : {}),
  });
}
