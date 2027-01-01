import { isRemoteServerId } from "@netgrid/shared";
import type { AiDecisionInput, LegalAction } from "@netgrid/shared";
import { corpVoluntaryDrawLeavesUnsafeMandatoryHorizon } from "../../runtime/corp-draw-admission";
import { isCorpLocationVirusPurgeAction } from "../../actions/corp-virus-hand-mode-facts";
import { actionMatchesCurrentDecision } from "../../actions/current-legal-action";
import { corpActionZoneTransitionProjectionStatus } from "../../actions/action-economy-projection";
import { PlanResolutionFailure } from "../../plans/plan-resolution-failure";
import {
  quoteCorpGlobalPurgeMandatoryGrossDraw,
  visibleRunnerNextTurnPreparationCreditGain,
} from "@netgrid/engine";
import { assessBestFundedCorpScoreProtection } from "../../runtime/corp-funded-score-protection";
import { visibleRunnerHeapBreakerPreparations } from "../../runtime/corp-public-heap-breaker-preparation";
import { actionClickCost } from "../../runtime/action-cost";
import { isFiniteNonNegativeInteger } from "../../runtime/exact-action-cost-facts";
import { semanticRuntimeCorpCentralPressureAssessment } from "../../runtime/semantic-runtime-corp-central-pressure";
import { decisionDerivedValue } from "../../decision-derived-cache";
import { corpPurgeBoard, EMPTY_PURGE_COUNTERS } from "./corp-purge-board-facts";

const GLOBAL_PURGE_DRAW_QUOTE = Symbol("corp-global-purge-draw-quote");

export function createCorpPurgeImpactEvaluator(input: AiDecisionInput) {
  let board: ReturnType<typeof corpPurgeBoard> | undefined;
  let hqDefinitions: Map<string, number | undefined> | undefined;

  return (action: LegalAction) => {
    if (input.side !== "corp" || !actionMatchesCurrentDecision(input, action))
      return undefined;
    const standard = action.type === "purge_virus_counters";
    const runnerPurge = action.type === "purge_runner_virus_counters";
    const global = standard || runnerPurge;
    if (
      !global &&
      (action.type !== "play_operation" ||
        action.payload?.virusHandMode !== "purge_location")
    )
      return undefined;
    if (!global) {
      hqDefinitions ??= new Map(
        input.playerView.own.gripOrHq.map(({ instanceId, definitionId }) => [
          instanceId,
          definitionId,
        ]),
      );
      if (
        !isCorpLocationVirusPurgeAction(
          action,
          hqDefinitions.get(action.source),
        )
      )
        return undefined;
    }

    return evaluatePurge(input, action, global, () => {
      board ??= corpPurgeBoard(input);
      if (standard) return board.full;
      if (runnerPurge) return board.runnerPools;
      const payload = action.payload;
      switch (payload?.virusLocationKind) {
        case "corp":
          return board.corp;
        case "server":
          return typeof payload.targetServerId === "string"
            ? (board.forts.get(payload.targetServerId) ?? EMPTY_PURGE_COUNTERS)
            : EMPTY_PURGE_COUNTERS;
        case "ice":
          return typeof payload.targetCardId === "string"
            ? board.iceAt(payload.targetCardId)
            : EMPTY_PURGE_COUNTERS;
        default:
          return EMPTY_PURGE_COUNTERS;
      }
    });
  };
}

function evaluatePurge(
  input: AiDecisionInput,
  action: LegalAction,
  purgesGlobalRunnerVirusPools: boolean,
  scopedCounters: () => typeof EMPTY_PURGE_COUNTERS,
) {
  const local = !purgesGlobalRunnerVirusPools;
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
  if (local && transition?.status !== "guaranteed") return undefined;
  const localProjection =
    transition?.status === "guaranteed" ? transition.projection : undefined;
  const {
    totalCounters,
    activeCounterTotal,
    recurringActionLoss,
    hqDiscardInformationCounters,
    criticalIceCount,
    affectsHq,
    affectsRd,
    runnerCounterGroups,
    activeRunnerCounterTypes,
  } = scopedCounters();
  const highlighter = activeRunnerCounterTypes.includes("highlighter");
  const garbage = activeRunnerCounterTypes.includes("garbage");
  const hqPressured =
    affectsHq &&
    semanticRuntimeCorpCentralPressureAssessment(input, "hq").active;
  const rdPressured =
    (affectsRd || highlighter || garbage) &&
    semanticRuntimeCorpCentralPressureAssessment(input, "rd").active;
  const debt = action.payload?.actionDebtAdded;
  const clickCost =
    action.type === "purge_runner_virus_counters" && typeof debt === "number"
      ? debt
      : actionClickCost(action);
  if (!Number.isSafeInteger(clickCost) || clickCost <= 0) return undefined;
  // Removing the shared counters takes effect before the entire debt is paid.
  const minimumClicks =
    action.type === "purge_runner_virus_counters"
      ? action.payload?.actionCapacityMinimumAvailableActions
      : clickCost;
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
    drawsPerWindow === undefined
      ? 0
      : Math.min(4, Math.floor(remainingDeckCards / drawsPerWindow));
  const preventedActionLoss = recoveryTurns * Math.min(3, recurringActionLoss);

  // Cam does not trash cards, grant access, or deny actions. The Corp normally
  // controls what it discards; do not treat information-only counters as a
  // reason to spend three actions or inflate another purge's material impact.
  const materialCounters = activeCounterTotal - hqDiscardInformationCounters;
  let value = purgeCounterVolumeValue(materialCounters);
  if (recurringActionLoss > 0) {
    // Persistent action denial is valued by its recoverable tempo, not by the
    // number of tokens. The finite four-turn horizon does not assume survival.
    const otherCounters = materialCounters - recurringActionLoss;
    value =
      (otherCounters > 0
        ? Math.max(0, purgeCounterVolumeValue(otherCounters))
        : 0) +
      (preventedActionLoss - clickCost) * 1000;
  }
  value += Math.min(900, criticalIceCount * 450);
  value += (Number(hqPressured) + Number(rdPressured)) * 650;
  if (purgesGlobalRunnerVirusPools && rdPressured) {
    if (highlighter) value += 3500;
    if (garbage) value += 800;
  }
  if (clickCost > 3) value -= (clickCost - 3) * 500;

  const view = input.playerView;
  const mandatoryGrossDrawBefore = view.corpMandatoryGrossDrawCount;
  const hasMandatoryDrawShortfall =
    isFiniteNonNegativeInteger(mandatoryGrossDrawBefore) &&
    view.own.stackOrRdCount < mandatoryGrossDrawBefore;
  const mandatoryGrossDrawAfter = localProjection
    ? localProjection.mandatoryGrossDrawCountAfter
    : purgesGlobalRunnerVirusPools
      ? decisionDerivedValue(input, GLOBAL_PURGE_DRAW_QUOTE, () =>
          quoteCorpGlobalPurgeMandatoryGrossDraw(view),
        )
      : undefined;
  const hasFundedMandatoryDrawAfter =
    isFiniteNonNegativeInteger(mandatoryGrossDrawAfter) &&
    mandatoryGrossDrawAfter > 0 &&
    isFiniteNonNegativeInteger(remainingDeckCards) &&
    remainingDeckCards >= mandatoryGrossDrawAfter;
  const hasVirusDraws =
    isFiniteNonNegativeInteger(drawQuote?.virusDrawCount) &&
    drawQuote.virusDrawCount > 0;
  const removesMandatoryDrawShortfall =
    (local ||
      action.type === "purge_virus_counters" ||
      (action.payload?.purgeModel === "future_action_debt" &&
        isFiniteNonNegativeInteger(debt))) &&
    view.activeSide === "corp" &&
    view.timingPoint === "corp_action.main" &&
    isFiniteNonNegativeInteger(minimumClicks) &&
    minimumClicks <= view.own.clicks &&
    activeCounterTotal > 0 &&
    hasVirusDraws &&
    hasMandatoryDrawShortfall &&
    hasFundedMandatoryDrawAfter;
  if (
    hasMandatoryDrawShortfall &&
    hasVirusDraws &&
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
    activeRunnerCounterTypes.length === 1
      ? activeRunnerCounterTypes[0]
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
    runnerCounterGroups === 1 &&
    hasWinningAgendaRemoteInstall(input);
  if (closedRdBeforeNextScore || thoughtBeforeDeckout)
    value = Math.min(value, 0);

  return {
    value,
    remainingDeckCards,
    mandatoryGrossDrawAfter,
    totalCounters,
    activeCounterTotal,
    activeRunnerCounterTypes,
    hqDiscardInformationCounters,
    affectsHq,
    affectsRd,
    criticalIceCount,
    recurringActionLoss,
    clickCost,
    ...(action.type === "purge_runner_virus_counters" &&
    isFiniteNonNegativeInteger(minimumClicks)
      ? { minimumClicks }
      : {}),
    removesMandatoryDrawShortfall,
  };
}

export type CorpPurgeScope = Omit<
  NonNullable<ReturnType<typeof evaluatePurge>>,
  "value" | "clickCost" | "minimumClicks" | "removesMandatoryDrawShortfall"
>;

function hasWinningAgendaRemoteInstall(input: AiDecisionInput): boolean {
  const view = input.playerView;
  const remainingPoints = view.agendaPointsToWin - view.own.agendaPoints;
  const winningAgendas = new Set(
    view.own.gripOrHq.flatMap((card) =>
      card.known &&
      card.type === "agenda" &&
      isFiniteNonNegativeInteger(card.agendaPoints) &&
      card.agendaPoints >= remainingPoints
        ? [card.instanceId]
        : [],
    ),
  );
  return (
    winningAgendas.size > 0 &&
    input.legalActions.some(
      (action) =>
        actionMatchesCurrentDecision(input, action) &&
        action.type === "install_card" &&
        typeof action.payload?.cardId === "string" &&
        winningAgendas.has(action.payload.cardId) &&
        isRemoteServerId(action.payload.serverId),
    )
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

function purgeCounterVolumeValue(totalCounters: number): number {
  if (totalCounters <= 0) return -6000;
  if (totalCounters === 1) return -3200;
  if (totalCounters === 2) return 900;
  return 1800 + Math.min(1800, (totalCounters - 3) * 350);
}
