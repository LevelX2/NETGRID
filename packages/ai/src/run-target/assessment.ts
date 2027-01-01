import { visibleRunnerDrawTaxSourceCosts } from "@netgrid/engine";
import {
  type AiDecisionInput,
  type LegalAction,
  isRemoteServerId,
} from "@netgrid/shared";
import type {
  RunnerRunTargetEvaluation,
  RunnerAccessPayoff,
  RunnerPrerunReserveQuote,
  RunnerRunTargetKind,
  RunnerKnownAccessState,
  RunnerPathPassability,
  RunnerEconomyPosture,
  RunnerInstalledRunPayoff,
  RunnerRunTargetFundingNeed,
  RandomBreakOrDamageRiskAssessment,
  RunnerRunTargetRecommendation,
  RunnerCreditReservePhase,
  RunnerRemoteScoreThreat,
} from "../run-analysis/runner-run-target-types";
import type { DeckCapabilityProfile } from "../deck-capabilities";
import {
  type InternalRunActionProjection,
  runnerRunProjectionPreservesNormalAccess,
} from "../actions/run-action-projection";
import { runnerTargetHasTerminalContestThreat } from "../runtime/runner-terminal-contest-threat";
import {
  runnerCriticalUnknownAccessRequiredHandFloor,
  runnerObservedRemoteAccessNetDamage,
} from "../runner-damage-threat-assessment";
import { quoteRunnerRunRiskReserve } from "../run-analysis/runner-run-risk-reserve";
import type { AccessOutcomeMemoryStatus } from "../access/access-outcome-memory";
import type { RankedKnownRemoteAccessCandidate } from "../access/access-target-ranking";
import {
  randomBreakOrDamageRiskShouldAvoidRun,
  randomBreakOrDamageRiskScorePenalty,
} from "../actions/risk-action-projection";
import { scoreForPayoff } from "../run-analysis/access-payoff-value";
import type { assessKnownRezzedIcePath } from "../visible-run-analysis";

export function runnerCanFitHandBufferDrawsBeforeRun(
  input: AiDecisionInput,
  run: LegalAction | undefined,
  draws: number,
): boolean {
  const draw = input.legalActions.find((action) => action.type === "draw_card");
  const runClicks = run?.costs.reduce(
    (sum, cost) => sum + (cost.clicks ?? 0),
    0,
  );
  return (
    runClicks !== undefined &&
    runClicks > 0 &&
    Number.isSafeInteger(draws) &&
    draws > 0 &&
    draws + runClicks <= input.playerView.own.clicks &&
    draws <= input.playerView.own.stackOrRdCount &&
    draw !== undefined &&
    draw.expiresAtStateVersion === input.playerView.stateVersion &&
    draw.payload?.projectedNetHandDelta === 1 &&
    visibleRunnerDrawTaxSourceCosts(input.playerView.servers).every((cost) => cost === 0) &&
    draw.costs.reduce((sum, cost) => sum + (cost.clicks ?? 0), 0) === 1 &&
    draw.costs.every((cost) => (cost.credits ?? 0) === 0)
  );
}

export function compareRunnerRunTargets(
  left: RunnerRunTargetEvaluation,
  right: RunnerRunTargetEvaluation,
): number {
  return (
    recommendationRank(right.recommendation) -
      recommendationRank(left.recommendation) ||
    right.score - left.score ||
    left.targetServerId.localeCompare(right.targetServerId) ||
    left.actionId.localeCompare(right.actionId)
  );
}

export function quoteRunnerPrerunReserve(params: {
  input: AiDecisionInput;
  deckCapabilities: DeckCapabilityProfile | undefined;
  projection: InternalRunActionProjection;
  targetServerId: string;
  accessPayoff: RunnerAccessPayoff;
  scoreThreat: boolean;
  multiaccessAvailable: boolean;
  runnerMatchpointCentralAccess: boolean;
  knownPathCost: number;
  creditsAfterKnownPath: number;
  unknownIceCount: number;
  unknownIcePositions: number[];
  unrezzedIceRiskCreditBuffer: number;
  riskyUniversalCoverage: boolean;
  visibleDuringRunRezSupport: boolean;
  runnerGripCount: number;
  projectedKnownDamage: number;
  requiredEncounterHandBuffer: number;
  knownPathHasGuaranteedAccess: boolean;
  scoringRemoteTrashCredits: number;
}): RunnerPrerunReserveQuote {
  const installedBreakers =
    params.deckCapabilities?.runner?.breakerInventory.filter((breaker) =>
      breaker.locations.includes("installed"),
    ) ?? [];
  const stableUniversal = installedBreakers.some(
    (breaker) =>
      breaker.coverage.includes("universal") &&
      breaker.confidence === "high" &&
      breaker.risks.length === 0,
  );
  const riskyUniversal =
    !stableUniversal &&
    (params.riskyUniversalCoverage ||
      installedBreakers.some((breaker) =>
        breaker.coverage.includes("universal"),
      ));
  const typedCoverage =
    installedBreakers.some((breaker) => breaker.coverage.length > 0) ||
    (params.input.playerView.own.rig ?? []).some((card) =>
      (card.subtypes ?? []).some((subtype) =>
        subtype.toLowerCase().includes("icebreaker"),
      ),
    );
  const visibleCoverage = stableUniversal
    ? ("stable_universal" as const)
    : riskyUniversal
      ? ("risky_universal" as const)
      : typedCoverage
        ? ("typed_only" as const)
        : ("none" as const);
  const terminalRemoteContest =
    runnerRunProjectionPreservesNormalAccess(params.input, params.projection) &&
    runnerTargetHasTerminalContestThreat(params.input, params.targetServerId);
  const purpose =
    terminalRemoteContest ||
    params.scoreThreat ||
    params.accessPayoff === "agenda" ||
    params.accessPayoff === "score_threat"
      ? ("contest" as const)
      : params.multiaccessAvailable
        ? ("multiaccess" as const)
        : params.projection.accessReplacement === "private_look_top_rd" ||
            params.accessPayoff === "unknown" ||
            params.accessPayoff === "fresh"
          ? ("information" as const)
          : ("access" as const);
  const corpRezCredits = Math.max(0, params.input.playerView.opponent.credits);
  const riskTolerance =
    purpose === "contest" && terminalRemoteContest
      ? ("terminal_remote_last_chance" as const)
      : params.runnerMatchpointCentralAccess && stableUniversal
        ? ("matchpoint_with_stable_universal_coverage" as const)
        : ("standard" as const);
  const corpRezExposureActive =
    corpRezCredits > 0 || params.visibleDuringRunRezSupport;
  // Cash outside this action's run limit is still owned after the run, but
  // cannot fund the unknown part of this route. Never certify that reserve
  // from the ordinary wallet merely because the known path fits the cap.
  const creditsAvailableAfterKnownPath =
    params.projection.spendLimit === undefined
      ? params.creditsAfterKnownPath
      : Math.min(
          params.creditsAfterKnownPath,
          Math.max(0, params.projection.spendLimit - params.knownPathCost),
        );
  const informationProbeAllowed =
    purpose === "information" &&
    !params.runnerMatchpointCentralAccess &&
    params.knownPathCost <= 1 &&
    creditsAvailableAfterKnownPath >=
      Math.min(1, params.unrezzedIceRiskCreditBuffer);
  // The score threat leaves the card unknown. An open contest can use
  // the ordinary access buffer when a legal draw fits before the same run.
  const scoreThreat = params.accessPayoff === "score_threat";
  const isBasicRun =
    params.projection.action.type === "start_run" &&
    params.projection.action.source === "basic_action";
  const openBasicContestServer =
    scoreThreat && isBasicRun && params.knownPathCost === 0
      ? params.input.playerView.servers.find(
          ({ id, ice }) => id === params.targetServerId && ice.length === 0,
        )
      : undefined;
  const openBasicTerminalContest =
    riskTolerance === "terminal_remote_last_chance" &&
    openBasicContestServer !== undefined;
  const unknownAccessFloor = runnerCriticalUnknownAccessRequiredHandFloor(
    params.input,
    params.targetServerId,
    params.accessPayoff === "agenda" ||
      (scoreThreat && !openBasicTerminalContest),
    params.runnerGripCount,
    params.projectedKnownDamage,
  );
  const requiredUnknownAccessBuffer =
    (!terminalRemoteContest ||
      runnerCanFitHandBufferDrawsBeforeRun(
        params.input,
        params.projection.action,
        unknownAccessFloor - params.runnerGripCount,
      )) &&
    (!scoreThreat ||
      (openBasicTerminalContest &&
        runnerCanFitHandBufferDrawsBeforeRun(
          params.input,
          params.projection.action,
          unknownAccessFloor - params.runnerGripCount,
        )))
      ? unknownAccessFloor
      : 0;
  const observedAccessDamage =
    scoreThreat &&
    riskTolerance === "terminal_remote_last_chance" &&
    isBasicRun &&
    params.knownPathHasGuaranteedAccess &&
    params.projectedKnownDamage === 0
      ? runnerObservedRemoteAccessNetDamage(params.input, params.targetServerId)
      : 0;
  const requiredObservedAccessBuffer =
    observedAccessDamage === params.runnerGripCount + 1 &&
    runnerCanFitHandBufferDrawsBeforeRun(
      params.input,
      params.projection.action,
      1,
    )
      ? observedAccessDamage
      : 0;
  const requiredAdvancedRemoteAccessBuffer =
    riskTolerance === "standard" &&
    params.runnerGripCount === 1 &&
    params.knownPathHasGuaranteedAccess &&
    params.projectedKnownDamage === 0 &&
    openBasicContestServer?.root.length === 1 &&
    openBasicContestServer.root[0]?.known === false &&
    remoteHasScoreThreat(openBasicContestServer) &&
    runnerCanFitHandBufferDrawsBeforeRun(
      params.input,
      params.projection.action,
      1,
    )
      ? 2
      : 0;
  // With no further funding click, spend at most one speculative credit
  // on a twice-advanced remote. Known costs, rig exposure and hand floors
  // remain independent obligations in the shared reserve quote.
  const lastContest =
    scoreThreat &&
    isBasicRun &&
    riskTolerance === "standard" &&
    params.input.playerView.own.clicks === 1 &&
    params.unknownIceCount === 1 &&
    params.unrezzedIceRiskCreditBuffer > 1 &&
    params.knownPathCost === 0 &&
    params.projectedKnownDamage === 0 &&
    !params.visibleDuringRunRezSupport &&
    params.input.playerView.servers.some(
      (server) =>
        server.id === params.targetServerId &&
        server.root.some(
          (card) => !card.known && (card.advancementCounters ?? 0) >= 2,
        ),
    );
  return quoteRunnerRunRiskReserve({
    purpose,
    riskTolerance,
    visibleCoverage,
    knownPathCost: params.knownPathCost,
    creditsAfterKnownPath: creditsAvailableAfterKnownPath,
    unknownIceCount: params.unknownIceCount,
    unknownIcePositions: params.unknownIcePositions,
    corpRezCredits,
    corpRezExposureActive,
    riskCreditBuffer: lastContest
      ? params.unrezzedIceRiskCreditBuffer - 1
      : params.unrezzedIceRiskCreditBuffer,
    scoringRemoteTrashCredits: params.scoringRemoteTrashCredits,
    runnerGripCount: params.runnerGripCount,
    requiredAccessHandBuffer: Math.max(
      params.requiredEncounterHandBuffer,
      requiredUnknownAccessBuffer,
      requiredObservedAccessBuffer,
      requiredAdvancedRemoteAccessBuffer,
    ),
    informationProbeAllowed,
    runnerRig: params.input.playerView.own.rig,
  });
}

export function recommendationForRunTarget(params: {
  targetKind: RunnerRunTargetKind;
  accessPayoff: RunnerAccessPayoff;
  accessPayoffContestable?: boolean;
  knownAccessDamageSurvivable?: boolean;
  knownAccessState: RunnerKnownAccessState;
  accessNoveltyRatio: number;
  pathPassability: RunnerPathPassability;
  creditsAfterRun: number;
  economyPosture: RunnerEconomyPosture;
  installedRunPayoff: RunnerInstalledRunPayoff;
  scoreThreat: boolean;
  unproductiveVisibleRunPath: boolean;
  visibleIceHazardPenalty: number;
  futureClicksLost: number;
  visibleIceHazardAvoidanceCost: number;
  creditsAfterAvoidingVisibleIceHazards: number;
  expectedTagsFromVisibleIce: number;
  unavoidableVisibleIceHazardCount: number;
  visibleTraceTagHazardUnavoidable: boolean;
  runnerMatchpointCentralAccess: boolean;
  routeQuote: NonNullable<RunnerRunTargetEvaluation["routeQuote"]>;
  targetFundingNeed: RunnerRunTargetFundingNeed;
  unrezzedIceRiskUnderfunded: boolean;
  prerunReserveQuote: RunnerPrerunReserveQuote;
  accessOutcomeMemory?: AccessOutcomeMemoryStatus;
  rankedAccessTarget?: RankedKnownRemoteAccessCandidate;
  randomBreakOrDamageRiskAssessment?: RandomBreakOrDamageRiskAssessment;
}): RunnerRunTargetRecommendation {
  if (
    ["unknown_post_rez", "unknown_tag_receipt"].includes(params.pathPassability)
  )
    return "do_not_run_now";
  if (params.knownAccessDamageSurvivable === false) {
    return "draw_for_damage_buffer";
  }
  if (params.pathPassability === "blocked_by_random_break_damage_hand_buffer") {
    return "draw_for_damage_buffer";
  }
  if (params.pathPassability === "blocked_by_visible_damage_hand_buffer") {
    return "draw_for_damage_buffer";
  }
  if (
    randomBreakOrDamageRiskShouldAvoidRun(
      params.randomBreakOrDamageRiskAssessment,
    )
  ) {
    return "do_not_run_now";
  }
  if (
    params.randomBreakOrDamageRiskAssessment &&
    params.randomBreakOrDamageRiskAssessment.payoffOverride === "none" &&
    params.randomBreakOrDamageRiskAssessment.riskSeverity === "medium" &&
    params.knownAccessState === "known_no_current_payoff"
  ) {
    return "do_not_run_now";
  }
  if (
    params.randomBreakOrDamageRiskAssessment &&
    params.randomBreakOrDamageRiskAssessment.payoffOverride === "none" &&
    params.randomBreakOrDamageRiskAssessment.riskSeverity === "medium"
  ) {
    return "setup_first";
  }
  if (params.unproductiveVisibleRunPath) {
    const explicitConditionalAgendaRisk =
      params.routeQuote.reachability === "conditional_access" &&
      (params.accessPayoff === "agenda" ||
        params.accessPayoff === "score_threat" ||
        params.scoreThreat) &&
      !params.routeQuote.effects.some(
        (effect) => effect.canEndGameBeforeAccess,
      );
    if (!explicitConditionalAgendaRisk) return "do_not_run_now";
    return "run_now";
  }
  if (
    params.visibleTraceTagHazardUnavoidable &&
    !highValuePayoff(params.accessPayoff) &&
    !params.scoreThreat &&
    !params.runnerMatchpointCentralAccess
  ) {
    return "gain_credits_first";
  }
  if (
    params.unavoidableVisibleIceHazardCount > 0 &&
    !highValuePayoff(params.accessPayoff) &&
    !params.scoreThreat &&
    !params.runnerMatchpointCentralAccess
  ) {
    return params.expectedTagsFromVisibleIce > 0
      ? "gain_credits_first"
      : "setup_first";
  }
  if (params.pathPassability === "blocked_missing_coverage") {
    return "find_breaker_first";
  }
  if (
    params.pathPassability === "blocked_unpayable" ||
    params.pathPassability === "blocked_unbreakable"
  ) {
    return params.pathPassability === "blocked_unbreakable"
      ? "find_breaker_first"
      : "gain_credits_first";
  }
  if (params.prerunReserveQuote.status === "blocked") {
    if (
      params.prerunReserveQuote.handBufferGap > 0 &&
      params.prerunReserveQuote.creditGap === 0
    ) {
      return "draw_for_damage_buffer";
    }
    return "gain_credits_first";
  }
  if (
    params.accessPayoff === "agenda" &&
    params.accessPayoffContestable === false
  ) {
    return "gain_credits_first";
  }
  if (
    params.targetKind === "remote" &&
    params.accessOutcomeMemory?.invalidationReason ===
      "remote_fingerprint_changed"
  ) {
    return "remote_changed_reassess";
  }
  if (
    params.targetKind === "remote" &&
    accessOutcomeMemorySuppressesCurrentPayoff(params)
  ) {
    return "declined_trash_memory_active";
  }
  if (params.knownAccessState === "known_no_current_payoff") {
    if (params.targetKind === "remote") {
      if (
        params.rankedAccessTarget?.commitment.reason ===
          "insufficient_credits" ||
        params.rankedAccessTarget?.commitment.reason === "reserve_would_break"
      ) {
        return "gain_credits_first";
      }
      return params.accessPayoff === "trash_unaffordable"
        ? "gain_credits_first"
        : "known_no_current_payoff";
    }
    return params.accessPayoff === "trash_unaffordable"
      ? "gain_credits_first"
      : "do_not_run_now";
  }
  if (
    params.runnerMatchpointCentralAccess &&
    params.pathPassability === "reachable" &&
    params.routeQuote.fundingGap === 0 &&
    (params.targetFundingNeed.reason === "none" ||
      highValuePayoff(params.accessPayoff) ||
      params.scoreThreat)
  ) {
    return "run_now";
  }
  if (
    params.accessPayoff !== "agenda" &&
    runnerRdRunBurnsRemotePressureReserve(params)
  ) {
    return "gain_credits_first";
  }
  if (
    params.accessPayoff === "score_threat" &&
    params.creditsAfterRun <
      params.economyPosture.creditReservePolicy.contestReserve &&
    !(
      params.economyPosture.creditReservePolicy.remoteScoreThreat ===
        "urgent" &&
      params.creditsAfterRun >= params.economyPosture.minimumCreditFloor
    )
  ) {
    return "gain_credits_first";
  }
  if (
    params.unrezzedIceRiskUnderfunded &&
    !highValuePayoff(params.accessPayoff) &&
    !params.scoreThreat
  ) {
    return "gain_credits_first";
  }
  if (
    (params.targetFundingNeed.reason === "route_funding_gap" ||
      (params.targetFundingNeed.reason === "post_run_floor_gap" &&
        params.targetFundingNeed.protectedLiquidReserve >
          params.economyPosture.minimumCreditFloor)) &&
    !highValuePayoff(params.accessPayoff) &&
    !params.scoreThreat
  ) {
    return "gain_credits_first";
  }
  if (
    (params.targetKind === "rd" ||
      (params.targetKind === "hq" &&
        params.targetFundingNeed.reason === "none" &&
        params.creditsAfterRun <
          params.economyPosture.creditReservePolicy.currentCredits)) &&
    params.knownAccessState === "unknown" &&
    params.pathPassability === "reachable" &&
    params.creditsAfterRun >= 0
  ) {
    return "run_now";
  }
  if (highValuePayoff(params.accessPayoff)) return "run_now";
  if (params.targetFundingNeed.reason !== "none") {
    return "gain_credits_first";
  }
  if (
    params.installedRunPayoff.immediateAccessValue *
      params.accessNoveltyRatio >=
      50 &&
    params.pathPassability === "reachable"
  ) {
    return "run_now";
  }
  if (params.scoreThreat) return "run_now";
  if (params.accessPayoff === "unknown") return "run_if_free";
  return "setup_first";
}

export function runnerRunTargetFundingNeed(params: {
  startActionFundingGap?: number;
  routeQuote: NonNullable<RunnerRunTargetEvaluation["routeQuote"]>;
  prerunReserveQuote: NonNullable<
    RunnerRunTargetEvaluation["prerunReserveQuote"]
  >;
  creditsAfterRun: number;
  economyPosture: RunnerEconomyPosture;
  consumeCurrentGoalReserve: boolean;
  boundPostRunReserve?: number;
}): RunnerRunTargetFundingNeed {
  const startActionFundingGap = params.startActionFundingGap ?? 0;
  const routeFundingGap = Math.max(0, params.routeQuote.fundingGap ?? 0);
  const liquidCreditsSpent =
    params.creditsAfterRun <
    params.economyPosture.creditReservePolicy.currentCredits;
  const knownPaidPath =
    params.routeQuote.reachability === "guaranteed_access" &&
    params.routeQuote.fundingGap === 0 &&
    params.routeQuote.unknownIceCount === 0 &&
    params.routeQuote.effects.length === 0 &&
    (params.routeQuote.conditionalRiskReasons?.length ?? 0) === 0;
  const baseProtectedLiquidReserve =
    params.boundPostRunReserve ??
    (params.consumeCurrentGoalReserve ||
    !liquidCreditsSpent ||
    params.economyPosture.creditReservePolicy.phase === "opening"
      ? params.economyPosture.minimumCreditFloor
      : knownPaidPath
        ? Math.max(
            params.economyPosture.minimumCreditFloor,
            params.economyPosture.creditReservePolicy.emergencyReserve,
          )
        : params.economyPosture.desiredCreditReserve);
  const protectedLiquidReserve = Math.max(
    baseProtectedLiquidReserve,
    params.prerunReserveQuote.requiredCredits,
  );
  const postRunFloorGap = Math.max(
    0,
    protectedLiquidReserve - params.creditsAfterRun,
  );
  return {
    reason:
      startActionFundingGap > 0 || routeFundingGap > 0
        ? "route_funding_gap"
        : postRunFloorGap > 0
          ? "post_run_floor_gap"
          : "none",
    ...(startActionFundingGap > 0 ? { startActionFundingGap } : {}),
    routeFundingGap,
    postRunFloorGap,
    protectedLiquidReserve,
  };
}

export function scoreRunTargetEvaluation(params: {
  targetKind: RunnerRunTargetKind;
  accessPayoff: RunnerAccessPayoff;
  guaranteedRemoteBypassAccess: boolean;
  knownAccessState: RunnerKnownAccessState;
  pathPassability: RunnerPathPassability;
  creditsAfterRun: number;
  economyPosture: RunnerEconomyPosture;
  scoreThreat: boolean;
  recommendation: RunnerRunTargetRecommendation;
  multiaccessAvailable: boolean;
  installedRunPayoffScore: number;
  installedImmediateAccessValue: number;
  accessNoveltyRatio: number;
  accessPayoffScoreAdjustment: number;
  creditDenialReplacesAccess: boolean;
  visibleIceHazardPenalty: number;
  futureClicksLost: number;
  accessOutcomeMemory?: AccessOutcomeMemoryStatus;
  randomBreakOrDamageRiskAssessment?: RandomBreakOrDamageRiskAssessment;
}): number {
  // Use the fresh-access value for a certified first look at the Remote.
  // The root contents and the card's opportunity cost are evaluated separately.
  const payoffScore = scoreForPayoff(
    params.guaranteedRemoteBypassAccess ? "fresh" : params.accessPayoff,
  );
  const pathPenalty =
    params.pathPassability === "reachable"
      ? 0
      : params.pathPassability === "blocked_by_random_break_damage_hand_buffer"
        ? -1200
        : params.pathPassability === "blocked_by_visible_damage_hand_buffer"
          ? -1200
          : -420;
  const reservePenalty =
    params.creditsAfterRun < params.economyPosture.minimumCreditFloor
      ? -160
      : runnerRdRunBurnsRemotePressureReserve(params) &&
          params.accessPayoff !== "agenda"
        ? -480
        : 0;
  const accessNoveltyRatio = Math.max(
    0,
    Math.min(1, params.accessNoveltyRatio),
  );
  const multiaccessBonus = params.multiaccessAvailable
    ? 80 * accessNoveltyRatio
    : 0;
  const redundantInstalledAccessValue =
    params.installedImmediateAccessValue * (1 - accessNoveltyRatio);
  const installedRunPayoffBonus = Math.max(
    0,
    params.installedRunPayoffScore - redundantInstalledAccessValue,
  );
  const scoreThreatBonus = params.scoreThreat ? 180 : 0;
  const visibleIceHazardPenalty = -Math.max(0, params.visibleIceHazardPenalty);
  const futureClickPenalty = -Math.max(0, params.futureClicksLost) * 80;
  const randomBreakOrDamageRiskPenalty = randomBreakOrDamageRiskScorePenalty(
    params.randomBreakOrDamageRiskAssessment,
  );
  const accessOutcomeMemoryPenalty =
    params.targetKind === "remote" &&
    accessOutcomeMemorySuppressesCurrentPayoff(params)
      ? -360
      : 0;
  const payoffValue =
    payoffScore +
    pathPenalty +
    reservePenalty +
    multiaccessBonus +
    installedRunPayoffBonus +
    scoreThreatBonus +
    params.accessPayoffScoreAdjustment +
    visibleIceHazardPenalty +
    futureClickPenalty +
    randomBreakOrDamageRiskPenalty +
    accessOutcomeMemoryPenalty;
  // Readiness cannot turn a losing credit exchange into a profitable access.
  // Preserve the existing readiness preference once the replacement's actual
  // payoff covers its known general-credit expenditure on the same scale.
  const recommendationScore =
    params.creditDenialReplacesAccess && payoffValue <= 0
      ? 0
      : recommendationRank(params.recommendation) * 20;
  return payoffValue + recommendationScore;
}

export function accessOutcomeMemorySuppressesCurrentPayoff(params: {
  accessPayoff: RunnerAccessPayoff;
  knownAccessState: RunnerKnownAccessState;
  accessOutcomeMemory?: AccessOutcomeMemoryStatus;
}): boolean {
  return (
    params.accessOutcomeMemory?.applies === true &&
    params.accessOutcomeMemory.suppressesPlanBonus &&
    (params.accessOutcomeMemory.suppressUntilInvalidated === true ||
      !(
        params.knownAccessState === "known_payoff" &&
        highValuePayoff(params.accessPayoff)
      ))
  );
}

function runnerRdRunBurnsRemotePressureReserve(params: {
  targetKind: RunnerRunTargetKind;
  pathPassability: RunnerPathPassability;
  creditsAfterRun: number;
  economyPosture: RunnerEconomyPosture;
}): boolean {
  const policy = params.economyPosture.creditReservePolicy;
  if (
    params.targetKind !== "rd" ||
    params.pathPassability !== "reachable" ||
    params.creditsAfterRun >= policy.currentCredits ||
    policy.remotePressureReserveActive !== true ||
    policy.remoteScoreThreat === "none" ||
    policy.remoteScoreThreat === "possible" ||
    policy.reserveOverrides.includes("terminal_central_pressure")
  ) {
    return false;
  }
  return (
    policy.liquidCredits < (policy.pressureRunwayTarget ?? 0) ||
    params.creditsAfterRun < (policy.remotePressureReserve ?? 0)
  );
}

function recommendationRank(
  recommendation: RunnerRunTargetRecommendation,
): number {
  switch (recommendation) {
    case "run_now":
      return 6;
    case "run_if_free":
      return 5;
    case "setup_first":
      return 4;
    case "draw_for_damage_buffer":
      return 3;
    case "gain_credits_first":
      return 3;
    case "find_breaker_first":
      return 2;
    case "remote_changed_reassess":
      return 2;
    case "declined_trash_memory_active":
      return 1;
    case "known_no_current_payoff":
      return 1;
    case "do_not_run_now":
      return 1;
  }
}

export function pathPassabilityFor(
  path: ReturnType<typeof assessKnownRezzedIcePath>,
): RunnerPathPassability {
  if (!path.blocked) return "reachable";
  if (path.knownPathBlockedByHardUnbrokenEffect) {
    return path.unpayableReason === "ice_unbreakable"
      ? "blocked_unbreakable"
      : "blocked_unpayable";
  }
  if (path.knownPathBlockedByMissingCoverage) return "blocked_missing_coverage";
  if (path.unpayableReason === "ice_unbreakable") return "blocked_unbreakable";
  return "blocked_unpayable";
}

export function runnerRunTargetPathIsUnproductive(
  path: ReturnType<typeof assessKnownRezzedIcePath>,
): boolean {
  return (
    path.blocked &&
    path.canReachAccess === false &&
    path.knownPathBlockedByHardUnbrokenEffect === true
  );
}

export function stealOrTrashAffordableFor(
  payoff: RunnerAccessPayoff,
  contestable?: boolean,
): boolean | "unknown" {
  if (payoff === "agenda") return contestable ?? true;
  if (payoff === "trash_affordable") return true;
  if (payoff === "trash_unaffordable") return false;
  return "unknown";
}

function highValuePayoff(payoff: RunnerAccessPayoff): boolean {
  return (
    payoff === "agenda" ||
    payoff === "trash_affordable" ||
    payoff === "fresh" ||
    payoff === "access_bonus" ||
    payoff === "score_threat"
  );
}

function runnerContestReserve(params: {
  phase: RunnerCreditReservePhase;
  remoteScoreThreat: RunnerRemoteScoreThreat;
  canContestIfFunded: boolean;
}): number {
  if (params.remoteScoreThreat === "none") return 0;
  if (!params.canContestIfFunded) return 0;
  if (params.remoteScoreThreat === "urgent") return 8;
  if (params.remoteScoreThreat === "visible") return 6;
  if (params.phase === "late_contest") return 6;
  return params.canContestIfFunded ? 5 : 4;
}

function runnerEmergencyReserve(input: AiDecisionInput): number {
  return input.playerView.own.tags > 0 ? 3 : 0;
}

export function remoteHasScoreThreat(
  server: AiDecisionInput["playerView"]["servers"][number] | undefined,
): boolean {
  if (!isRemoteServerId(server?.id)) return false;
  return server.root.some(
    (card) =>
      card.type === "agenda" ||
      (card.known === false && (card.advancementCounters ?? 0) > 0),
  );
}
