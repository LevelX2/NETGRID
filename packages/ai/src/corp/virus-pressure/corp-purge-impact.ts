import {
  CARD_VIRUS_COUNTER_TYPES,
  isRemoteServerId,
  PURGEABLE_RUNNER_VIRUS_COUNTER_TYPES,
} from "@netgrid/shared";
import type {
  AiDecisionInput,
  AiDecisionScoreComponent,
  LegalAction,
  VisibleCard,
} from "@netgrid/shared";
import { corpVoluntaryDrawLeavesUnsafeMandatoryHorizon } from "../../runtime/corp-draw-admission";
import { isCorpLocationVirusPurgeAction } from "../../actions/corp-virus-hand-mode-facts";
import { actionMatchesCurrentDecision } from "../../actions/current-legal-action";
import { corpActionZoneTransitionProjectionStatus } from "../../actions/action-economy-projection";
import { PlanResolutionFailure } from "../../plans/plan-resolution-failure";
import { endTheRunSubroutineCount } from "../../visible-run-analysis";
import {
  activeFortVirusCounterCount,
  quoteConvertibleCentralCounterAmount,
  quoteCorpGlobalPurgeMandatoryGrossDraw,
  runnerVirusCounterEffectThreshold,
  visibleRunnerNextTurnPreparationCreditGain,
} from "@netgrid/engine";
import { assessBestFundedCorpScoreProtection } from "../../runtime/corp-funded-score-protection";
import { visibleRunnerHeapBreakerPreparations } from "../../runtime/corp-public-heap-breaker-preparation";
import { isFiniteNonNegativeInteger } from "../../runtime/exact-action-cost-facts";
import type { CorpBoardTriage } from "../../runtime/semantic-runtime-corp-board-triage";
import { semanticRuntimeCorpCentralPressureAssessment } from "../../runtime/semantic-runtime-corp-central-pressure";

type VisibleVirusCounterCard = {
  card: VisibleCard;
  serverId: string | undefined;
  amount: number;
};

type VisibleRunnerVirusCounter = {
  amount: number;
  serverId: string | undefined;
  counterType: (typeof PURGEABLE_RUNNER_VIRUS_COUNTER_TYPES)[number];
};

export function corpPurgeImpactScoreComponent(
  input: AiDecisionInput,
  action: LegalAction,
  boardTriage: Pick<CorpBoardTriage, "primary" | "severity">,
): AiDecisionScoreComponent | undefined {
  return assessCorpPurgeImpact(input, action, boardTriage)?.component;
}

export function assessCorpPurgeImpact(
  input: AiDecisionInput,
  action: LegalAction,
  boardTriage: Pick<CorpBoardTriage, "primary" | "severity">,
) {
  const local = isCorpLocationVirusPurgeAction(
    action,
    input.playerView.own.gripOrHq.find((c) => c.instanceId === action.source)
      ?.definitionId,
  );
  const transition = local
    ? corpActionZoneTransitionProjectionStatus(action)
    : undefined;
  if (
    transition?.status === "malformed" ||
    transition?.status === "not_applicable"
  )
    throw new PlanResolutionFailure("engine_quote_contract_failed", {
      side: input.side,
      stateVersion: input.playerView.stateVersion,
      timingPoint: input.playerView.timingPoint,
      legalActionTypes: [action.type],
      owner: "rules_contract",
      unresolvedActionIds: [action.actionId],
      removalCondition:
        "Supply the complete current post-effect mandatory-draw quote for the local purge.",
    });
  if (
    local &&
    (!actionMatchesCurrentDecision(input, action) ||
      transition?.status !== "guaranteed")
  )
    return undefined;
  const localProjection =
    transition?.status === "guaranteed" ? transition.projection : undefined;
  if (
    action.type !== "purge_virus_counters" &&
    action.type !== "purge_runner_virus_counters" &&
    !local
  ) {
    return undefined;
  }
  const purgesGlobalRunnerVirusPools =
    action.type === "purge_virus_counters" ||
    action.type === "purge_runner_virus_counters";
  const affected =
    action.type === "purge_virus_counters" || local
      ? visibleVirusCounterCards(input).filter(
          (entry) =>
            !local ||
            (action.payload?.virusLocationKind === "ice" &&
              entry.card.instanceId === action.payload.targetCardId),
        )
      : [];
  const runnerVirusCounters = visibleRunnerVirusCounters(
    input,
    action,
    local,
  ).filter(
    (entry) =>
      !local ||
      (action.payload?.virusLocationKind === "corp"
        ? entry.serverId === undefined
        : action.payload?.virusLocationKind === "server" &&
          entry.serverId === action.payload.targetServerId),
  );
  const standardServerCounters =
    action.type === "purge_virus_counters" || local
      ? visibleStandardServerVirusCounters(input).filter(
          (entry) =>
            !local ||
            (action.payload?.virusLocationKind === "server" &&
              entry.serverId === action.payload.targetServerId),
        )
      : [];
  const cardCounterTotal = affected.reduce(
    (sum, entry) => sum + entry.amount,
    0,
  );
  const activeStandardServerCounters = standardServerCounters.flatMap(
    (entry) => {
      const amount = activeFortVirusCounterCount(entry.amount);
      return amount > 0 ? [{ ...entry, amount }] : [];
    },
  );
  const totalCounters =
    cardCounterTotal +
    standardServerCounters.reduce((sum, entry) => sum + entry.amount, 0) +
    runnerVirusCounters.reduce((sum, entry) => sum + entry.amount, 0);
  const activeRunnerVirusCounters = runnerVirusCounters.flatMap((entry) => {
    const amount = activeRunnerVirusCounterAmount(input, entry);
    return amount > 0 ? [{ ...entry, amount }] : [];
  });
  const materiallyAffected = [
    ...affected,
    ...activeStandardServerCounters,
    ...activeRunnerVirusCounters,
  ];
  const activeCounterTotal = materiallyAffected.reduce(
    (sum, entry) => sum + entry.amount,
    0,
  );
  const criticalIce = affected.filter(
    ({ card }) =>
      card.type === "ice" &&
      ((card.definitionId ? endTheRunSubroutineCount(card.definitionId) : 0) >
        0 ||
        visibleIceHasMaterialHazard(card)),
  );
  const pressuredCentralServers = ["hq", "rd"].filter((serverId) => {
    const directlyAffected = materiallyAffected.some(
      (entry) => entry.serverId === serverId,
    );
    const highlighterAffectsRd =
      serverId === "rd" &&
      activeRunnerVirusCounters.some(
        (entry) => entry.counterType === "highlighter",
      );
    const garbageAffectsRd =
      serverId === "rd" &&
      activeRunnerVirusCounters.some(
        (entry) => entry.counterType === "garbage",
      );
    if (!directlyAffected && !highlighterAffectsRd && !garbageAffectsRd) {
      return false;
    }
    return semanticRuntimeCorpCentralPressureAssessment(
      input,
      serverId as "hq" | "rd",
    ).active;
  });
  const urgentScoreline =
    boardTriage.primary === "score_now" ||
    boardTriage.primary === "force_scoreline_clock" ||
    boardTriage.primary === "protect_score_remote" ||
    boardTriage.primary === "fund_score_remote";
  const debt = action.payload?.actionDebtAdded;
  const clickCost =
    action.type === "purge_runner_virus_counters" && typeof debt === "number"
      ? debt
      : legalActionClickCost(action);
  if (!Number.isSafeInteger(clickCost) || clickCost <= 0) return undefined;
  const recurringActionLoss = activeRunnerVirusCounters.reduce(
    (sum, entry) => sum + (entry.counterType === "pipe" ? entry.amount : 0),
    0,
  );
  const remainingDeckCards =
    input.playerView.own.stackOrRdCount -
    (localProjection?.netRdConsumption ?? 0);
  const drawQuote = input.playerView.corpMandatoryBaseDrawQuote;
  const drawsPerWindow =
    localProjection?.mandatoryBaseDrawCountAfter ??
    (drawQuote &&
      (purgesGlobalRunnerVirusPools
        ? drawQuote.baseCount - drawQuote.virusDrawCount
        : drawQuote.baseCount));
  if (recurringActionLoss > 0 && drawsPerWindow === undefined) return undefined;
  const recoveryTurns =
    remainingDeckCards !== undefined && drawsPerWindow !== undefined
      ? Math.min(4, Math.floor(remainingDeckCards / drawsPerWindow))
      : 0;
  const preventedActionLoss = recoveryTurns * Math.min(3, recurringActionLoss);

  let value = purgeCounterVolumeValue(activeCounterTotal);
  if (recurringActionLoss > 0) {
    // Persistent action denial is valued by its recoverable tempo, not by the
    // number of tokens. The finite four-turn horizon does not assume survival.
    const otherCounters = activeCounterTotal - recurringActionLoss;
    value =
      (otherCounters > 0
        ? Math.max(0, purgeCounterVolumeValue(otherCounters))
        : 0) +
      (preventedActionLoss - clickCost) * 1000;
  }
  value += Math.min(900, criticalIce.length * 450);
  value += Math.min(1300, pressuredCentralServers.length * 650);
  if (
    purgesGlobalRunnerVirusPools &&
    activeRunnerVirusCounters.some(
      (entry) => entry.counterType === "highlighter",
    ) &&
    pressuredCentralServers.includes("rd")
  ) {
    value += 3500;
  }
  if (
    purgesGlobalRunnerVirusPools &&
    activeRunnerVirusCounters.some(
      (entry) => entry.counterType === "garbage",
    ) &&
    pressuredCentralServers.includes("rd")
  ) {
    value += 800;
  }
  if (urgentScoreline) value -= 2200;
  if (clickCost > 3) value -= (clickCost - 3) * 500;

  const view = input.playerView;
  const mandatoryGrossDrawBefore = view.corpMandatoryGrossDrawCount;
  const hasMandatoryDrawShortfall =
    isFiniteNonNegativeInteger(mandatoryGrossDrawBefore) &&
    view.own.stackOrRdCount < mandatoryGrossDrawBefore;
  const mandatoryGrossDrawAfter = localProjection
    ? localProjection.mandatoryGrossDrawCountAfter
    : hasMandatoryDrawShortfall && purgesGlobalRunnerVirusPools
      ? quoteCorpGlobalPurgeMandatoryGrossDraw(view)
      : undefined;
  const hasFundedMandatoryDrawAfter =
    isFiniteNonNegativeInteger(mandatoryGrossDrawAfter) &&
    mandatoryGrossDrawAfter > 0 &&
    isFiniteNonNegativeInteger(remainingDeckCards) &&
    remainingDeckCards >= mandatoryGrossDrawAfter;
  const removesMandatoryDrawShortfall =
    (local || purgesGlobalRunnerVirusPools) &&
    (local ||
      action.type === "purge_virus_counters" ||
      (action.payload?.purgeModel === "future_action_debt" &&
        isFiniteNonNegativeInteger(debt))) &&
    actionMatchesCurrentDecision(input, action) &&
    view.activeSide === "corp" &&
    view.timingPoint === "corp_action.main" &&
    clickCost <= view.own.clicks &&
    activeCounterTotal > 0 &&
    isFiniteNonNegativeInteger(drawQuote?.virusDrawCount) &&
    drawQuote.virusDrawCount > 0 &&
    hasMandatoryDrawShortfall &&
    hasFundedMandatoryDrawAfter;
  if (
    hasMandatoryDrawShortfall &&
    isFiniteNonNegativeInteger(drawQuote?.virusDrawCount) &&
    drawQuote.virusDrawCount > 0 &&
    purgesGlobalRunnerVirusPools &&
    !hasFundedMandatoryDrawAfter
  ) {
    value = Math.min(value, 0);
  }
  if (
    localProjection &&
    (!hasFundedMandatoryDrawAfter ||
      corpVoluntaryDrawLeavesUnsafeMandatoryHorizon({
        remainingDeckCardsBeforeDraw: view.own.stackOrRdCount,
        netDeckConsumption: localProjection.netRdConsumption,
        mandatoryBaseDrawCount: localProjection.mandatoryBaseDrawCountAfter,
        mandatoryGrossDrawCount: localProjection.mandatoryGrossDrawCountAfter,
        terminalNeedBeforeMandatoryDraw: removesMandatoryDrawShortfall,
      }))
  )
    return undefined;
  if (removesMandatoryDrawShortfall) value = Math.max(value, 1);

  const activeCounterType =
    activeRunnerVirusCounters.length === 1
      ? activeRunnerVirusCounters[0]?.counterType
      : undefined;
  const debtCutsShortScoringHorizon =
    action.type === "purge_runner_virus_counters" &&
    action.payload?.purgeModel === "future_action_debt" &&
    clickCost > view.own.clicks &&
    view.opponent.agendaPoints === view.agendaPointsToWin - 1 &&
    corpHasShortMandatoryDrawHorizon(input);
  const closedRdBeforeNextScore =
    debtCutsShortScoringHorizon &&
    activeCounterType === "highlighter" &&
    view.own.agendaPoints === view.agendaPointsToWin - 1 &&
    corpVisibleRdAccessIsClosed(input);
  // Thought reveals the top card. Its purge spends actions without gaining
  // a mandatory draw window, so preserve the current scoring opportunity.
  const thoughtBeforeDeckout =
    debtCutsShortScoringHorizon &&
    activeCounterType === "thought" &&
    runnerVirusCounters.length === 1 &&
    hasWinningAgendaRemoteInstall(input);
  if (closedRdBeforeNextScore || thoughtBeforeDeckout)
    value = Math.min(value, 0);

  const component: AiDecisionScoreComponent = {
    key: "corp_purge_tactical_impact",
    label: "Purge-Nutzen",
    value,
    reason: [
      `purge_visible_counter_total:${totalCounters}`,
      `purge_active_counter_total:${activeCounterTotal}`,
      `purge_inactive_counter_total:${Math.max(0, totalCounters - activeCounterTotal)}`,
      `purge_active_runner_counter_types:${
        activeRunnerVirusCounters.map((entry) => entry.counterType).join(",") ||
        "none"
      }`,
      `purge_affected_card_count:${affected.length}`,
      `purge_critical_ice_count:${criticalIce.length}`,
      `purge_pressured_central_count:${pressuredCentralServers.length}`,
      `purge_pressured_centrals:${pressuredCentralServers.join(",") || "none"}`,
      `purge_click_cost:${clickCost}`,
      `purge_recurring_action_loss:${recurringActionLoss}`,
      `purge_recovery_turn_horizon:${recoveryTurns}`,
      `purge_prevented_action_loss:${preventedActionLoss}`,
      `purge_urgent_scoreline:${urgentScoreline}`,
      `purge_board_triage:${boardTriage.primary}`,
      `purge_board_triage_severity:${boardTriage.severity}`,
      ...(closedRdBeforeNextScore
        ? ["purge_highlighter_no_visible_rd_conversion_before_score:true"]
        : []),
      ...(thoughtBeforeDeckout
        ? ["purge_thought_does_not_extend_short_scoring_horizon:true"]
        : []),
      ...(removesMandatoryDrawShortfall
        ? ["purge_removes_mandatory_draw_shortfall:true"]
        : []),
      `purge_component_value:${value}`,
    ].join("|"),
  };
  return {
    component,
    activeCounterTotal,
    recurringActionLoss,
    clickCost,
    removesMandatoryDrawShortfall,
  };
}

function hasWinningAgendaRemoteInstall(input: AiDecisionInput): boolean {
  const view = input.playerView;
  const remainingPoints = view.agendaPointsToWin - view.own.agendaPoints;
  return view.own.gripOrHq.some(
    (card) =>
      card.known &&
      card.type === "agenda" &&
      isFiniteNonNegativeInteger(card.agendaPoints) &&
      card.agendaPoints >= remainingPoints &&
      input.legalActions.some(
        (action) =>
          actionMatchesCurrentDecision(input, action) &&
          action.type === "install_card" &&
          action.payload?.cardId === card.instanceId &&
          isRemoteServerId(action.payload.serverId),
      ),
  );
}

function corpHasShortMandatoryDrawHorizon(input: AiDecisionInput): boolean {
  const view = input.playerView;
  const cards = view.own.stackOrRdCount;
  const draws = view.corpMandatoryBaseDrawQuote?.baseCount;
  return (
    isFiniteNonNegativeInteger(cards) &&
    isFiniteNonNegativeInteger(draws) &&
    draws > 0 &&
    cards > 0 &&
    cards <= 2 * draws
  );
}

function corpVisibleRdAccessIsClosed(input: AiDecisionInput): boolean {
  const view = input.playerView;
  const rd = view.servers.find(({ id }) => id === "rd");
  const rig = view.opponent.rig;
  const preparation = view.runnerNextTurnCreditClicks;
  if (
    input.side !== "corp" ||
    view.timingPoint !== "corp_action.main" ||
    view.run !== undefined ||
    !rd?.ice.length ||
    rd.ice.some((ice) => !ice.known || !ice.rezzed || !ice.effectiveRunQuote) ||
    !rig ||
    !isFiniteNonNegativeInteger(preparation)
  ) {
    return false;
  }
  const route = assessBestFundedCorpScoreProtection({
    serverIce: rd.ice,
    serverRoot: rd.root,
    runnerRig: rig,
    runnerSetAside: view.specialZones?.setAside ?? [],
    runnerCredits: view.opponent.credits,
    runnerRunOnlyCredits: view.runnerNextRunBadPublicityCredits ?? 0,
    runnerCreditPoolHorizon: "next_runner_turn",
    runnerPublicPreparedBreakers: visibleRunnerHeapBreakerPreparations(input),
    runnerPreparationCreditClicks: visibleRunnerNextTurnPreparationCreditGain(
      rig,
      preparation,
    ),
    ...(view.opponent.memoryUsed === undefined
      ? {}
      : { runnerMemoryUsed: view.opponent.memoryUsed }),
    ...(view.opponent.memoryLimit === undefined
      ? {}
      : { runnerMemoryLimit: view.opponent.memoryLimit }),
    targetServerId: rd.id,
    observedAtStateVersion: view.stateVersion,
    availableCorpCredits: view.own.credits,
    availableCorpClicks: view.own.clicks,
    availableCorpAgendaPoints: view.own.agendaPoints,
    scoreReserve: { creditBreakdown: [], hardClickReserve: 0 },
    maximumRunnerAccessSuccessProbability: { numerator: 0, denominator: 1 },
  });
  return (
    route.knowledge === "known" &&
    route.protection.runnerAccessSuccessProbability.numerator === 0
  );
}

/**
 * Admits a purge plan only when its visible impact is positive even before
 * scoreline urgency or another competing plan is allowed to decide the window.
 */
export function corpPurgeHasVisibleStrategicPressure(
  input: AiDecisionInput,
  action: LegalAction,
): boolean {
  return (
    (corpPurgeImpactScoreComponent(input, action, {
      primary: "low_value",
      severity: "low",
    })?.value ?? Number.NEGATIVE_INFINITY) > 0
  );
}

function activeRunnerVirusCounterAmount(
  input: AiDecisionInput,
  entry: VisibleRunnerVirusCounter,
): number {
  const convertibleAmount = quoteConvertibleCentralCounterAmount(
    entry.counterType,
    entry.serverId,
    input.playerView.servers,
    input.playerView.opponent.rig,
  );
  if (convertibleAmount !== undefined) return convertibleAmount;
  return entry.amount >= runnerVirusCounterEffectThreshold(entry.counterType)
    ? entry.amount
    : 0;
}

function visibleRunnerVirusCounters(
  input: AiDecisionInput,
  action: LegalAction,
  local = false,
): VisibleRunnerVirusCounter[] {
  if (
    action.type !== "purge_runner_virus_counters" &&
    action.type !== "purge_virus_counters" &&
    !local
  )
    return [];
  const displays = [
    {
      counterDisplays: input.playerView.own.identity.counterDisplays,
      serverId: undefined,
    },
    ...input.playerView.servers.map(({ id, counterDisplays }) => ({
      counterDisplays,
      serverId: id,
    })),
  ];
  return displays.flatMap(({ counterDisplays, serverId }) =>
    (counterDisplays ?? []).flatMap((display) => {
      if (display.displayKind !== "virus") return [];
      const counterType = PURGEABLE_RUNNER_VIRUS_COUNTER_TYPES.find(
        (type) => type === display.counterType,
      );
      return counterType &&
        Number.isSafeInteger(display.amount) &&
        display.amount > 0
        ? [{ serverId, amount: display.amount, counterType }]
        : [];
    }),
  );
}

function visibleStandardServerVirusCounters(input: AiDecisionInput) {
  return input.playerView.servers.flatMap(({ id, counterDisplays }) =>
    (counterDisplays ?? []).flatMap((display) =>
      display.displayKind === "virus" &&
      display.counterType === "virus" &&
      Number.isSafeInteger(display.amount) &&
      display.amount > 0
        ? [{ serverId: id, amount: display.amount }]
        : [],
    ),
  );
}

function visibleVirusCounterCards(
  input: AiDecisionInput,
): VisibleVirusCounterCard[] {
  const installedCorpCards = input.playerView.servers.flatMap((server) =>
    [...server.ice, ...server.root].map((card) => ({
      card,
      serverId: server.id,
    })),
  );
  const installedRunnerCards = (input.playerView.opponent.rig ?? []).map(
    (card) => ({ card, serverId: undefined }),
  );
  return [...installedCorpCards, ...installedRunnerCards].flatMap(
    ({ card, serverId }) => {
      if (card.known === false) return [];
      const amount = CARD_VIRUS_COUNTER_TYPES.reduce(
        (total, type) =>
          total + Math.max(0, Math.floor(card.counters?.[type] ?? 0)),
        0,
      );
      return amount > 0 ? [{ card, serverId, amount }] : [];
    },
  );
}

function purgeCounterVolumeValue(totalCounters: number): number {
  if (totalCounters <= 0) return -6000;
  if (totalCounters === 1) return -3200;
  if (totalCounters === 2) return 900;
  return 1800 + Math.min(1800, (totalCounters - 3) * 350);
}

function visibleIceHasMaterialHazard(card: VisibleCard): boolean {
  const text = `${card.rulesText ?? ""}`.toLocaleLowerCase("en-US");
  return (
    text.includes("damage") || text.includes("trash") || text.includes("tag")
  );
}

function legalActionClickCost(action: LegalAction): number {
  return (action.costs ?? []).reduce(
    (sum, cost) => sum + Math.max(0, Math.floor(cost.clicks ?? 0)),
    0,
  );
}
