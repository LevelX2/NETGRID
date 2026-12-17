import { currentRunBypassesIce } from "./run-analysis/current-run-bypass";
import { isRemoteServerId } from "@netgrid/shared";
import { isCardDefinitionId, type MatchEventId } from "@netgrid/shared";
import {
  runnerFortPassTollWindow,
  runnerRunExitAction,
  runnerRunWindowCreditBudget,
} from "./runtime/runner-fort-pass-toll";
import type {
  AiDecisionInput,
  AiDecisionScoreComponent,
  LegalAction,
  PublicGameEvent,
  VisibleCard,
} from "@netgrid/shared";
import { createAiHintsByCard } from "./ai-hints";
import { serverIdFromEvent } from "./public-event-history";
import {
  runnerHintProvidesDamagePrevention,
  runnerHintProvidesTagPrevention,
  type RunnerPreventableDamageType,
} from "./runner-canonical-hint-semantics";
import {
  creditsToBreakVisibleSubroutinesWithBreaker,
  type assessKnownRezzedIcePath,
} from "./visible-run-analysis";
import {
  normalizeRunnerRunPathCreditBudget,
  projectBreakerCreditPayment,
} from "./run-analysis/visible-run-credit-budget";
import { projectVisibleDamagePrevention } from "./run-analysis/visible-damage-prevention";
import type {
  DeferredNextEncounterDamage,
  RunnerRunPathCreditBudgetInput,
} from "./run-analysis/visible-run-analysis-contracts";
import { observedAffordableOperationPunishRisk } from "./runner/defense-recovery/observed-operation-punish-risk";

export function knownPathAfterDamageBudget(
  path: ReturnType<typeof assessKnownRezzedIcePath>,
  damageWithinHandBudget: boolean,
): ReturnType<typeof assessKnownRezzedIcePath> {
  if (!path.knownPathBlockedOnlyByDamage || !damageWithinHandBudget)
    return path;
  // The path producer certified every independent known access barrier;
  // the damage owner has now checked the cumulative hand budget. Damage
  // which fits that budget is not an unfunded break or missing coverage.
  const resolved = { ...path };
  delete resolved.knownPathBlockedOnlyByDamage;
  delete resolved.noAccessReason;
  delete resolved.unpayableReason;
  delete resolved.unpayableIceIndex;
  delete resolved.unbreakableIceIndex;
  delete resolved.unbreakableIceTitle;
  delete resolved.hardUnbrokenEffectIceIndex;
  delete resolved.hardUnbrokenEffectIceTitle;
  delete resolved.hardUnbrokenRunEffects;
  delete resolved.missingCoverage;
  return {
    ...resolved,
    blocked: false,
    canReachAccess: true,
    knownPathBlockedByHardUnbrokenEffect: false,
    knownPathBlockedByUnbreakableIce: false,
    knownPathBlockedByMissingCoverage: false,
    knownPathBlockedByEtr: false,
    canBreakNextIceButNotFullPath: false,
    creditsSpentBeforeUnpayableIce: 0,
    reachableAccessReason: "known_path_reachable",
  };
}

export type RunnerDamageDeckBeliefLevel = "none" | "suspected" | "confirmed";

export type RunnerFlatlineRiskLevel =
  | "none"
  | "suspected"
  | "confirmed"
  | "critical";

export type RunnerDamageDeckBelief = {
  level: RunnerDamageDeckBeliefLevel;
  resolvedCorpDamageEvents: number;
  attemptedCorpDamageEvents: number;
  visibleDamageSourceCount: number;
  visibleDeliverySourceCount: number;
  visibleDamagePayoffCount: number;
  visibleFallbackDamageSourceCount: number;
  independentSignalDefinitionCount: number;
  signalScore: number;
  signalKinds: string[];
  evidence: string[];
};

export type RunnerFlatlineRiskAssessment = {
  level: RunnerFlatlineRiskLevel;
  handCount: number;
  effectiveMaxHandSize: number;
  handBufferHeadroom: number;
  uncappedRecommendedHandFloor: number;
  recommendedHandFloor: number;
  recentResolvedCorpDamageEvents: number;
  recentResolvedCorpDamageAmount: number;
  turnsSinceLatestResolvedCorpDamage?: number;
  legacyStateDistanceSinceLatestResolvedCorpDamage?: number;
  activeDamageSourceCount: number;
  activeDeliverySourceCount: number;
  activeDamagePayoffCount: number;
  riskyRunServerIds: string[];
  criticalRunSuppression: boolean;
  evidence: string[];
};

export type RunnerDamageThreatAssessment = {
  deckBelief: RunnerDamageDeckBelief;
  flatlineRisk: RunnerFlatlineRiskAssessment;
  evidence: string[];
};

export type RunnerFutureEncounterDamageJackOutAssessment = {
  sourceDefinitionId: number;
  projectedDamage: number;
  damageType?: "net" | "meat" | "core";
  handCount: number;
  projectedHandAfterDamage: number;
  requiredHandFloor: number;
  evidenceCode: string;
};

export type RunnerVisibleLethalIceDamageOptions = {
  generalCredits?: number;
  /** Consequences if the remaining current subroutines are actually allowed to resolve. */
  assumeUnbrokenSubroutines?: true;
  /** A run-start roll can remove access before any later subroutine is reached. */
  openingSubroutineAtMinimumRoll?: {
    breakBudget: RunnerRunPathCreditBudgetInput;
  };
  fullyBrokenIceInstanceIds?: readonly string[];
  paidSubroutineBreaks?: readonly {
    iceInstanceId: string;
    subroutineId: string;
  }[];
  runDamagePreventionRemaining?: number;
  handCount?: number;
  requiredHandFloor?: number;
  deferredNextEncounterDamage?:
    | readonly DeferredNextEncounterDamage[]
    | undefined;
  postPathDamage?: {
    amount: number;
    damageType: "net" | "meat" | "core";
    sourceDefinitionId: number;
  };
};

export type RunnerVisibleIceDamageProjection = {
  projectedDamage: number;
  projectedCoreDamage: number;
  projectedHandAfterDamage: number;
  assessment?: RunnerFutureEncounterDamageJackOutAssessment;
};

export function runnerVisibleLethalIceDamageAssessment(
  input: AiDecisionInput,
  remainingIce: readonly VisibleCard[],
  options: RunnerVisibleLethalIceDamageOptions = {},
): RunnerFutureEncounterDamageJackOutAssessment | undefined {
  if (input.side !== "runner") return undefined;
  return projectRunnerVisibleIceDamage(input, remainingIce, options).assessment;
}

export function projectRunnerVisibleIceDamage(
  input: AiDecisionInput,
  remainingIce: readonly VisibleCard[],
  options: RunnerVisibleLethalIceDamageOptions = {},
): RunnerVisibleIceDamageProjection {
  if (input.side !== "runner")
    throw new Error("Visible Runner damage projection requires Runner input");
  const handCount = Math.max(
    0,
    Math.floor(options.handCount ?? input.playerView.own.gripOrHq.length),
  );
  const deferredNextEncounterDamage = options.deferredNextEncounterDamage ?? [];
  const futureEncounterFloor = deferredNextEncounterDamage.length
    ? Math.max(
        3,
        runnerDamageThreatAssessment(input, handCount).flatlineRisk
          .recommendedHandFloor,
      )
    : 0;
  const requiredHandFloor = Math.max(
    futureEncounterFloor,
    Math.floor(options.requiredHandFloor ?? 0),
  );
  const generalCredits =
    options.generalCredits ??
    input.playerView.own.credits +
      Math.max(0, input.playerView.run?.badPublicityCredits ?? 0);
  const rig = input.playerView.own.rig ?? [];
  let runPreventionRemaining = Math.max(
    0,
    options.runDamagePreventionRemaining ??
      input.playerView.run?.damagePreventionPool?.remaining ??
      0,
  );
  let netOrCorePreventionRemaining = Math.max(
    0,
    input.playerView.own.freeNetOrCoreDamagePreventionRemaining ?? 0,
  );
  let projectedDamage = 0;
  let projectedCoreDamage = 0;
  let handFloorAssessment:
    | RunnerFutureEncounterDamageJackOutAssessment
    | undefined;

  const finish = (
    assessment?: RunnerFutureEncounterDamageJackOutAssessment,
  ): RunnerVisibleIceDamageProjection => ({
    projectedDamage,
    projectedCoreDamage,
    projectedHandAfterDamage: Math.max(0, handCount - projectedDamage),
    ...(assessment ? { assessment } : {}),
  });

  for (const ice of remainingIce.slice().reverse()) {
    const quote = ice.effectiveRunQuote;
    if (
      ice.known === false ||
      ice.rezzed !== true ||
      !ice.definitionId ||
      !quote ||
      quote.iceInstanceId !== ice.instanceId ||
      quote.iceDefinitionId !== ice.definitionId
    ) {
      continue;
    }
    if (options.fullyBrokenIceInstanceIds?.includes(ice.instanceId)) continue;
    const subroutines = options.openingSubroutineAtMinimumRoll
      ? quote.subroutines.slice(0, 1)
      : quote.subroutines;
    for (const subroutine of subroutines) {
      if (
        options.paidSubroutineBreaks?.some(
          (entry) =>
            entry.iceInstanceId === ice.instanceId &&
            entry.subroutineId === subroutine.id,
        )
      )
        continue;
      const amount = subroutine.amount;
      if (
        (subroutine.type !== "do_damage" &&
          subroutine.type !== "random_damage") ||
        typeof amount !== "number" ||
        !Number.isSafeInteger(amount) ||
        amount <= 0
      ) {
        continue;
      }
      const affordableBreak =
        options.assumeUnbrokenSubroutines !== true &&
        !visibleEncounterBreakingProhibited(input, ice) &&
        rig.some((breaker) => {
          const assessment = creditsToBreakVisibleSubroutinesWithBreaker(
            breaker,
            { ...ice, strength: quote.effectiveStrength },
            [subroutine],
            breaker.strength,
            quote.breakSubroutineAdditionalCostPerSubroutine ?? 0,
            false,
            options.openingSubroutineAtMinimumRoll ? "minimum_roll" : undefined,
          );
          if (!assessment) return false;
          return options.openingSubroutineAtMinimumRoll
            ? projectBreakerCreditPayment(
                normalizeRunnerRunPathCreditBudget(
                  options.openingSubroutineAtMinimumRoll.breakBudget,
                ),
                assessment,
              ).affordable
            : assessment.cost <= generalCredits;
        });
      if (affordableBreak) continue;
      const prevention = projectVisibleDamagePrevention(
        amount,
        subroutine.damageType,
        {
          netOrCore: netOrCorePreventionRemaining,
          run: runPreventionRemaining,
        },
        subroutine.preventable,
      );
      netOrCorePreventionRemaining = prevention.netOrCore;
      runPreventionRemaining = prevention.run;
      const subroutineDamage = prevention.damage;
      const preventedDamage = amount - subroutineDamage;
      projectedDamage += subroutineDamage;
      if (subroutine.damageType === "core") {
        projectedCoreDamage += subroutineDamage;
      }
      // Damage above the current grip flatlines immediately. Core damage can
      // also make the effective maximum hand size negative and therefore
      // flatline the Runner at the mandatory cleanup check, even when the
      // current grip can absorb every damage card exactly.
      const immediateFlatline = projectedDamage > handCount;
      const effectiveMaxHandSizeAfter =
        input.playerView.own.maxHandSize - projectedCoreDamage;
      const cleanupFlatline = effectiveMaxHandSizeAfter < 0;
      const projectedHandAfterDamage = handCount - projectedDamage;
      const belowRequiredHandFloor =
        projectedHandAfterDamage < requiredHandFloor;
      const nonLethalHandFloorViolation =
        !immediateFlatline && !cleanupFlatline && belowRequiredHandFloor;
      if (
        !immediateFlatline &&
        !cleanupFlatline &&
        !nonLethalHandFloorViolation
      ) {
        continue;
      }
      const sourceDefinitionId =
        subroutine.sourceDefinitionId ?? ice.definitionId;
      const assessment = {
        sourceDefinitionId,
        projectedDamage,
        ...(subroutine.damageType ? { damageType: subroutine.damageType } : {}),
        handCount,
        projectedHandAfterDamage,
        requiredHandFloor,
        evidenceCode: [
          nonLethalHandFloorViolation
            ? "runner_visible_ice_damage_below_required_hand_floor"
            : "runner_visible_lethal_ice_damage",
          `source:${sourceDefinitionId}`,
          `ice:${ice.instanceId}`,
          `subroutine:${subroutine.id}`,
          `damage_type:${subroutine.damageType ?? "unknown"}`,
          `subroutine_damage:${subroutineDamage}`,
          `damage:${projectedDamage}`,
          `cumulative_damage:${projectedDamage}`,
          `cumulative_core_damage:${projectedCoreDamage}`,
          `hand:${handCount}`,
          `required_floor:${requiredHandFloor}`,
          `below_required_floor:${belowRequiredHandFloor}`,
          `immediate_flatline:${immediateFlatline}`,
          `cleanup_flatline:${cleanupFlatline}`,
          `effective_max_hand_after:${effectiveMaxHandSizeAfter}`,
          `subroutine_prevention:${preventedDamage}`,
          "affordable_break:false",
        ].join("|"),
      };
      if (immediateFlatline || cleanupFlatline) return finish(assessment);
      // A reserve warning is not a terminal projection. Continue accounting
      // for later known damage before deciding whether this route is lethal.
      handFloorAssessment = assessment;
    }
  }
  const postPathDamage = options.postPathDamage;
  const additionalDamage = [
    ...deferredNextEncounterDamage.map((damage) => ({
      ...damage,
      damageType: "net" as const,
      kind: "next_encounter_damage",
    })),
    ...(postPathDamage
      ? [{ ...postPathDamage, kind: "post_path_damage" }]
      : []),
  ];
  for (const damage of additionalDamage) {
    if (!Number.isSafeInteger(damage.amount) || damage.amount <= 0) continue;
    const prevention = projectVisibleDamagePrevention(
      damage.amount,
      damage.damageType,
      {
        netOrCore: netOrCorePreventionRemaining,
        run: runPreventionRemaining,
      },
    );
    netOrCorePreventionRemaining = prevention.netOrCore;
    runPreventionRemaining = prevention.run;
    const resolvedPostPathDamage = prevention.damage;
    const preventedDamage = damage.amount - resolvedPostPathDamage;
    const pathDamage = projectedDamage;
    projectedDamage += resolvedPostPathDamage;
    if (damage.damageType === "core") {
      projectedCoreDamage += resolvedPostPathDamage;
    }
    const immediateFlatline = projectedDamage > handCount;
    const effectiveMaxHandSizeAfter =
      input.playerView.own.maxHandSize - projectedCoreDamage;
    const cleanupFlatline = effectiveMaxHandSizeAfter < 0;
    const projectedHandAfterDamage = handCount - projectedDamage;
    const belowRequiredHandFloor = projectedHandAfterDamage < requiredHandFloor;
    const nonLethalHandFloorViolation =
      !immediateFlatline && !cleanupFlatline && belowRequiredHandFloor;
    if (immediateFlatline || cleanupFlatline || nonLethalHandFloorViolation) {
      return finish({
        sourceDefinitionId: damage.sourceDefinitionId,
        projectedDamage,
        damageType: damage.damageType,
        handCount,
        projectedHandAfterDamage,
        requiredHandFloor,
        evidenceCode: [
          nonLethalHandFloorViolation
            ? "runner_visible_ice_damage_below_required_hand_floor"
            : "runner_visible_lethal_ice_damage",
          `source:${damage.sourceDefinitionId}`,
          `${damage.kind}:true`,
          `${damage.kind}_type:${damage.damageType}`,
          `${damage.kind}_amount:${resolvedPostPathDamage}`,
          `visible_ice_damage:${pathDamage}`,
          `damage:${projectedDamage}`,
          `cumulative_damage:${projectedDamage}`,
          `cumulative_core_damage:${projectedCoreDamage}`,
          `hand:${handCount}`,
          `required_floor:${requiredHandFloor}`,
          `below_required_floor:${belowRequiredHandFloor}`,
          `immediate_flatline:${immediateFlatline}`,
          `cleanup_flatline:${cleanupFlatline}`,
          `effective_max_hand_after:${effectiveMaxHandSizeAfter}`,
          `${damage.kind}_prevention:${preventedDamage}`,
        ].join("|"),
      });
    }
  }
  return finish(handFloorAssessment);
}

function visibleEncounterBreakingProhibited(
  input: AiDecisionInput,
  ice: VisibleCard,
): boolean {
  const run = input.playerView.run;
  if (!run) return false;
  if (
    run.noBreakSubroutinesActive === true &&
    run.encounteredIce?.instanceId === ice.instanceId
  )
    return true;
  // In the movement/approach window the Engine position names the next ICE.
  // During an encounter it still names the current ICE, so the queued lock
  // must not be applied there. Nor does an Engine-certified auto-pass consume it.
  if (
    run.nextEncounterNoBreakSubroutines !== true ||
    run.phase === "encounter_ice" ||
    run.position?.kind !== "ice" ||
    currentRunBypassesIce(run, ice.instanceId)
  )
    return false;
  return (
    input.playerView.servers.find(
      (server) => server.id === run.position!.serverId,
    )?.ice[run.position.iceIndex]?.instanceId === ice.instanceId
  );
}

export function runnerVisibleLethalIceDamageJackOutAssessment(
  input: AiDecisionInput,
  remainingIce: readonly VisibleCard[],
): RunnerFutureEncounterDamageJackOutAssessment | undefined {
  if (
    input.side !== "runner" ||
    input.playerView.timingPoint !== "run.jack_out_window" ||
    input.playerView.run?.position?.kind !== "ice" ||
    !input.legalActions.some(runnerRunExitAction) ||
    !input.legalActions.some((action) => action.type === "continue_run")
  ) {
    return undefined;
  }
  const assessment = runnerVisibleLethalIceDamageAssessment(
    input,
    remainingIce,
    {
      requiredHandFloor: runnerConfirmedDamageRequiredHandFloor(input),
      ...(runnerFortPassTollWindow(input)
        ? { generalCredits: runnerRunWindowCreditBudget(input).credits }
        : {}),
    },
  );
  return assessment
    ? {
        ...assessment,
        evidenceCode: assessment.evidenceCode
          .replace(
            "runner_visible_ice_damage_below_required_hand_floor|",
            "runner_visible_ice_damage_below_required_hand_floor_requires_jack_out|",
          )
          .replace(
            "runner_visible_lethal_ice_damage|",
            "runner_visible_lethal_ice_damage_requires_jack_out|",
          ),
      }
    : undefined;
}

export function runnerConfirmedDamageRequiredHandFloor(
  input: AiDecisionInput,
  handCount = input.playerView.own.gripOrHq.length,
): number {
  const flatlineRisk = runnerDamageThreatAssessment(
    input,
    handCount,
  ).flatlineRisk;
  return flatlineRisk.level === "confirmed" || flatlineRisk.level === "critical"
    ? flatlineRisk.recommendedHandFloor
    : 0;
}

/** The existing unknown-access exit policy, shared with prospective run quotes.
 * This is the minimum buffer to avoid that exit, not a claim of safe access. */
export function runnerCriticalUnknownAccessRequiredHandFloor(
  input: AiDecisionInput,
  serverId: string,
  preservesKnownAgendaPayoff: boolean,
  handCount = input.playerView.own.gripOrHq.length,
  projectedKnownDamage = 0,
): number {
  const unknownAccess =
    serverId === "hq" ||
    serverId === "rd" ||
    (isRemoteServerId(serverId) &&
      input.playerView.servers.some(
        (server) =>
          server.id === serverId && server.root.some((card) => !card.known),
      ));
  return !preservesKnownAgendaPayoff &&
    unknownAccess &&
    (runnerDamageThreatAssessment(input, handCount).flatlineRisk.level ===
      "critical" ||
      (projectedKnownDamage > 0 && handCount <= 1))
    ? 2
    : 0;
}

/** The last resolved access at this fort sets a possible damage floor.
 * A newly concealed root gives no knowledge of the current card. */
export function runnerObservedRemoteAccessNetDamage(
  input: AiDecisionInput,
  serverId: string,
): number {
  if (
    input.side !== "runner" ||
    !isRemoteServerId(serverId) ||
    !input.playerView.servers.some(
      (server) =>
        server.id === serverId && server.root.some((card) => !card.known),
    )
  ) {
    return 0;
  }
  const history = mergedHistory(input);
  const lastAccessIndex = findPreviousEventIndex(
    history,
    history.length,
    (event) =>
      event.stateVersionAfter <= input.playerView.stateVersion &&
      event.publicPayload.actor === "runner" &&
      event.publicPayload.actionType === "access_card" &&
      serverIdFromEvent(event) === serverId,
  );
  const payload = history[lastAccessIndex]?.publicPayload;
  const damage = payload?.damageAmount;
  return payload?.damageResolved === true &&
    payload.damageType === "net" &&
    isCardDefinitionId(payload.cardDefinitionId) &&
    typeof damage === "number" &&
    Number.isSafeInteger(damage) &&
    damage > 0
    ? damage
    : 0;
}

export type RunnerRecentFutureEncounterDamageSafetyAbort = {
  serverId: string;
  sourceDefinitionId: number;
  evidenceCode: string;
};

export type RunnerKnownAccessDamageJackOutAssessment = {
  serverId: string;
  sourceDefinitionId: number;
  advancementCounters: number;
  damageRisk: number;
  evidenceCode: string;
};

const DAMAGE_TOKEN =
  /(?:^|[^a-z0-9])(?:brain|core|damage|flatline|meat|net)(?:$|[^a-z0-9])/;

const RECENT_DAMAGE_STATE_DISTANCE = 8;
const RECENT_DAMAGE_TURN_DISTANCE = 1;
const AI_HINTS = createAiHintsByCard();

export function runnerDamageThreatAssessment(
  input: AiDecisionInput,
  handCount = input.playerView.own.gripOrHq.length,
  damageTypes?: readonly RunnerPreventableDamageType[],
): RunnerDamageThreatAssessment {
  const effectiveMaxHandSize = Math.max(
    0,
    input.playerView.own.maxHandSize ?? 5,
  );
  const handBufferHeadroom = Math.max(0, effectiveMaxHandSize - handCount);
  const history = mergedHistory(input);
  const damageEvents = corpDamageEventEvidence(
    damageTypes === undefined
      ? history
      : history.filter((event) => {
          const type = event.publicPayload.damageType;
          return type === "brain"
            ? damageTypes.includes("core")
            : (type === "net" || type === "meat" || type === "core") &&
                damageTypes.includes(type);
        }),
  );
  const deckSignals = visibleOpponentDamageSignals(input, history, damageTypes);
  const activeSignals = activeOpponentDamageSignals(input, damageTypes);
  const deckBelief = runnerDamageDeckBelief(damageEvents, deckSignals);
  const recentDamage = recentResolvedCorpDamageEvidence(input, damageEvents);
  const riskyRunServerIds = input.playerView.servers
    .filter((server) => serverHasRunnerExposureRisk(server))
    .map((server) => server.id)
    .sort();
  const deferredDamage =
    input.playerView.phase === "runner_action_phase" &&
    (damageTypes === undefined || damageTypes.includes("net"))
      ? (input.playerView.deferredRunnerDamage?.minimumDamage ?? 0)
      : 0;
  const independentRisk = runnerFlatlineRiskLevel({
    deckBelief,
    handCount,
    effectiveMaxHandSize,
    recentResolvedCorpDamageEvents: recentDamage.events.length,
    attemptedCorpDamageEvents: damageEvents.attempted.length,
    activeSignals,
    runnerTagged: input.playerView.own.tags > 0,
    upcomingOperationPunish:
      deckBelief.level === "confirmed" &&
      observedAffordableOperationPunishRisk(input, history),
  });
  const flatlineRiskLevel =
    deferredDamage > handCount ? "critical" : independentRisk;
  const uncappedRecommendedHandFloor = Math.max(
    runnerDamageThreatHandFloor(independentRisk),
    deferredDamage,
  );
  const recommendedHandFloor = Math.min(
    uncappedRecommendedHandFloor,
    effectiveMaxHandSize,
  );
  const criticalRunSuppression =
    flatlineRiskLevel === "critical" ||
    (flatlineRiskLevel === "confirmed" && handCount <= 1);
  const flatlineRisk: RunnerFlatlineRiskAssessment = {
    level: flatlineRiskLevel,
    handCount,
    effectiveMaxHandSize,
    handBufferHeadroom,
    uncappedRecommendedHandFloor,
    recommendedHandFloor,
    recentResolvedCorpDamageEvents: recentDamage.events.length,
    recentResolvedCorpDamageAmount: recentDamage.events.reduce(
      (sum, event) => sum + publicEventDamageAmount(event),
      0,
    ),
    ...(recentDamage.turnsSinceLatest !== undefined
      ? { turnsSinceLatestResolvedCorpDamage: recentDamage.turnsSinceLatest }
      : {}),
    ...(recentDamage.legacyStateDistanceSinceLatest !== undefined
      ? {
          legacyStateDistanceSinceLatestResolvedCorpDamage:
            recentDamage.legacyStateDistanceSinceLatest,
        }
      : {}),
    activeDamageSourceCount: activeSignals.damageSourceCount,
    activeDeliverySourceCount: activeSignals.deliverySourceCount,
    activeDamagePayoffCount: activeSignals.damagePayoffCount,
    riskyRunServerIds,
    criticalRunSuppression,
    evidence: [
      `runner_flatline_risk_level:${flatlineRiskLevel}`,
      ...(deferredDamage > 0
        ? [`runner_due_minimum_net_damage:${deferredDamage}`]
        : []),
      `runner_flatline_risk_hand:${handCount}`,
      `runner_flatline_risk_effective_max_hand:${effectiveMaxHandSize}`,
      `runner_flatline_risk_hand_buffer_headroom:${handBufferHeadroom}`,
      `runner_flatline_risk_uncapped_floor:${uncappedRecommendedHandFloor}`,
      `runner_flatline_risk_floor:${recommendedHandFloor}`,
      `runner_flatline_risk_recent_resolved_events:${recentDamage.events.length}`,
      `runner_flatline_risk_recent_resolved_amount:${recentDamage.events.reduce(
        (sum, event) => sum + publicEventDamageAmount(event),
        0,
      )}`,
      `runner_flatline_risk_active_damage_sources:${activeSignals.damageSourceCount}`,
      `runner_flatline_risk_active_delivery_sources:${activeSignals.deliverySourceCount}`,
      `runner_flatline_risk_active_payoffs:${activeSignals.damagePayoffCount}`,
      `runner_flatline_risk_runner_tagged:${input.playerView.own.tags > 0}`,
      `runner_flatline_risk_risky_servers:${riskyRunServerIds.join("|") || "none"}`,
      `runner_flatline_risk_critical_run_suppression:${criticalRunSuppression}`,
      ...(recentDamage.turnsSinceLatest !== undefined
        ? [
            `runner_flatline_risk_turns_since_damage:${recentDamage.turnsSinceLatest}`,
          ]
        : []),
      ...(recentDamage.legacyStateDistanceSinceLatest !== undefined
        ? [
            `runner_flatline_risk_legacy_state_distance:${recentDamage.legacyStateDistanceSinceLatest}`,
          ]
        : []),
    ],
  };
  const evidence = [
    ...deckBelief.evidence,
    ...flatlineRisk.evidence,
    ...(damageTypes === undefined
      ? []
      : [`runner_damage_prevention_scope:${damageTypes.join("|")}`]),
  ];
  return {
    deckBelief,
    flatlineRisk,
    evidence,
  };
}

export function runnerFutureEncounterDamageJackOutAssessment(
  input: AiDecisionInput,
): RunnerFutureEncounterDamageJackOutAssessment | undefined {
  if (
    input.side !== "runner" ||
    input.playerView.timingPoint !== "run.jack_out_window" ||
    input.playerView.run?.position?.kind !== "ice"
  )
    return undefined;
  const history = mergedHistory(input);
  const lastRunStartIndex = findPreviousEventIndex(
    history,
    history.length,
    (event) =>
      event.type === "start_run" ||
      // Engine run-core-execution binds every run origin, including events
      // and abilities, to the state version of its creating action. The
      // action type alone cannot delimit an event-started run's effects.
      input.playerView.run?.runId === event.stateVersionAfter,
  );
  const triggerEvent = futureEncounterDamageTrigger(
    history,
    lastRunStartIndex,
    history.length,
  );
  const sourceDefinitionId = triggerEvent?.publicPayload?.sourceDefinitionId;
  if (typeof sourceDefinitionId !== "number") return undefined;
  const hint = AI_HINTS.get(sourceDefinitionId);
  const futureEffects = (hint?.effects ?? []).filter(
    (effect) => effect.kind === "future_encounter_effect",
  );
  const nextIce = input.playerView.servers.find(
    (server) => server.id === input.playerView.run!.position!.serverId,
  )?.ice[input.playerView.run.position.iceIndex];
  const nextQuote = nextIce?.effectiveRunQuote;
  // The source has resolved, but its conditional damage is still avoidable
  // by fully breaking the next encounter. Use that encounter's Engine quote,
  // not a blanket subtraction of the source's printed damage from the grip.
  if (
    futureEffects.length > 0 &&
    futureEffects.every(
      (effect) => effect.target === "next_encounter_unless_fully_break_damage",
    ) &&
    nextIce?.known === true &&
    nextIce.rezzed === true &&
    nextQuote?.iceInstanceId === nextIce.instanceId &&
    nextQuote.iceDefinitionId === nextIce.definitionId &&
    !nextQuote.conditionalEncounterEffects?.length &&
    !visibleEncounterBreakingProhibited(input, nextIce) &&
    (input.playerView.own.rig ?? []).some((breaker) => {
      const fullBreak = creditsToBreakVisibleSubroutinesWithBreaker(
        breaker,
        { ...nextIce, strength: nextQuote.effectiveStrength },
        nextQuote.subroutines,
        breaker.strength,
        nextQuote.breakSubroutineAdditionalCostPerSubroutine ?? 0,
      );
      return (
        fullBreak !== undefined &&
        fullBreak.conditionalAccessReason === undefined &&
        projectBreakerCreditPayment(
          runnerRunWindowCreditBudget(input),
          fullBreak,
        ).affordable
      );
    })
  )
    return undefined;
  const projectedDamage = Math.max(
    0,
    ...(hint?.effects ?? [])
      .filter((effect) => effect.kind === "future_encounter_effect")
      .map((effect) =>
        typeof effect.amount === "number" && Number.isFinite(effect.amount)
          ? effect.amount
          : 0,
      ),
  );
  if (projectedDamage <= 0) return undefined;

  const flatlineRisk = runnerDamageThreatAssessment(input).flatlineRisk;
  const requiredHandFloor = Math.max(3, flatlineRisk.recommendedHandFloor);
  const handCount = input.playerView.own.gripOrHq.length;
  const projectedHandAfterDamage = handCount - projectedDamage;
  if (projectedHandAfterDamage >= requiredHandFloor) return undefined;

  return {
    sourceDefinitionId,
    projectedDamage,
    handCount,
    projectedHandAfterDamage,
    requiredHandFloor,
    evidenceCode: [
      "runner_future_encounter_damage_requires_jack_out",
      `source:${sourceDefinitionId}`,
      `damage:${projectedDamage}`,
      `hand:${handCount}`,
      `projected_hand:${projectedHandAfterDamage}`,
      `required_floor:${requiredHandFloor}`,
    ].join("|"),
  };
}

export function runnerRecentFutureEncounterDamageSafetyAbort(
  input: AiDecisionInput,
): RunnerRecentFutureEncounterDamageSafetyAbort | undefined {
  if (input.side !== "runner") return undefined;
  const history = mergedHistory(input);
  const currentRunnerTurnStart = findPreviousEventIndex(
    history,
    history.length,
    (event) =>
      event.type === "end_turn" && event.publicPayload?.actor === "corp",
  );
  const jackOutIndex = findPreviousEventIndex(
    history,
    history.length,
    (event) => event.type === "jack_out",
  );
  if (jackOutIndex <= currentRunnerTurnStart) return undefined;
  const runStartIndex = findPreviousEventIndex(
    history,
    jackOutIndex,
    (event) => event.type === "start_run",
  );
  if (runStartIndex <= currentRunnerTurnStart) return undefined;
  const triggerEvent = futureEncounterDamageTrigger(
    history,
    runStartIndex,
    jackOutIndex,
  );
  const sourceDefinitionId = triggerEvent?.publicPayload?.sourceDefinitionId;
  const serverId = history[runStartIndex]?.publicPayload?.serverId;
  if (typeof sourceDefinitionId !== "number" || typeof serverId !== "string")
    return undefined;
  const routeChangedAfterAbort = history
    .slice(jackOutIndex + 1)
    .some(
      (event) =>
        event.publicPayload?.actor === "runner" &&
        ["activated_card_ability", "install_card", "play_event"].includes(
          event.type,
        ),
    );
  if (routeChangedAfterAbort) return undefined;
  return {
    serverId,
    sourceDefinitionId,
    evidenceCode: [
      "runner_future_encounter_damage_route_safety_aborted",
      `server:${serverId}`,
      `source:${sourceDefinitionId}`,
      "resume:runner_route_development",
    ].join("|"),
  };
}

export function runnerKnownAccessDamageScoreComponent(
  input: AiDecisionInput,
  action: LegalAction,
): AiDecisionScoreComponent | undefined {
  if (
    input.side !== "runner" ||
    action.side !== "runner" ||
    action.type !== "continue_run" ||
    input.playerView.timingPoint !== "run.jack_out_window"
  ) {
    return undefined;
  }
  const assessment = knownAccessDamageAmbushAssessment(input, false);
  if (!assessment) return undefined;
  return {
    key: "runner_known_access_damage_ambush",
    label: "Bekannter Access-Damage-Ambush",
    value: -2200 - assessment.damageRisk * 200,
    reason: assessment.evidenceCode,
  };
}

export function runnerKnownAccessDamageJackOutAssessment(
  input: AiDecisionInput,
): RunnerKnownAccessDamageJackOutAssessment | undefined {
  return knownAccessDamageAmbushAssessment(input, true);
}

function knownAccessDamageAmbushAssessment(
  input: AiDecisionInput,
  requireRunWindowActions: boolean,
): RunnerKnownAccessDamageJackOutAssessment | undefined {
  if (
    input.side !== "runner" ||
    input.playerView.timingPoint !== "run.jack_out_window" ||
    (requireRunWindowActions &&
      (!input.legalActions.some((action) => action.type === "continue_run") ||
        !input.legalActions.some(runnerRunExitAction)))
  ) {
    return undefined;
  }
  const run = input.playerView.run;
  if (!run?.position || run.position.kind !== "server") return undefined;
  return runnerKnownRemoteAccessDamageAmbushAssessment(
    input,
    run.attackedServerId,
  );
}

export function runnerKnownRemoteAccessDamageAmbushAssessment(
  input: AiDecisionInput,
  serverId: string,
): RunnerKnownAccessDamageJackOutAssessment | undefined {
  if (input.side !== "runner") return undefined;
  const server = input.playerView.servers.find(
    (candidate) => candidate.id === serverId,
  );
  if (
    !isRemoteServerId(server?.id) ||
    server.root.length !== 1 ||
    server.root[0]?.known === false ||
    server.root[0]?.rezzed !== true
  ) {
    return undefined;
  }
  const root = server.root[0];
  if (root.definitionId === undefined) return undefined;
  const hint = AI_HINTS.get(root.definitionId);
  const accessDamage = hint?.effects?.some(
    (effect) => effect.kind === "damage" && effect.timing === "on_access",
  );
  const accessAmbush =
    hint?.remoteRole?.kind === "ambush" ||
    hint?.effects?.some(
      (effect) => effect.kind === "ambush" && effect.timing === "on_access",
    );
  if (!accessDamage || !accessAmbush) return undefined;
  const requiresAdvancementCounter = hint?.conditions?.some(
    (condition) => condition.kind === "requires_advancement_counter",
  );
  const advancementCounters = Math.max(0, root.advancementCounters ?? 0);
  if (requiresAdvancementCounter && advancementCounters <= 0) return undefined;
  const damageRisk = requiresAdvancementCounter
    ? advancementCounters
    : Math.max(1, hint?.valueHints?.damage ?? 1);
  return {
    serverId: server.id,
    sourceDefinitionId: root.definitionId,
    advancementCounters,
    damageRisk,
    evidenceCode: [
      "runner_known_access_damage_ambush_requires_jack_out",
      `server:${server.id}`,
      `source:${root.definitionId ?? root.instanceId}`,
      `advancement_counters:${advancementCounters}`,
      `damage_risk:${damageRisk}`,
      "sole_known_root:true",
    ].join("|"),
  };
}

export function runnerDamageLockedHandScoreComponents(
  input: AiDecisionInput,
  action: LegalAction,
): AiDecisionScoreComponent[] {
  if (input.side !== "runner" || action.side !== "runner") return [];
  const assessment = runnerDamageThreatAssessment(input).flatlineRisk;
  const lockedAtThreatFloor =
    (assessment.level === "confirmed" || assessment.level === "critical") &&
    assessment.effectiveMaxHandSize <= assessment.recommendedHandFloor &&
    assessment.handCount >= assessment.effectiveMaxHandSize &&
    assessment.handBufferHeadroom === 0 &&
    input.playerView.own.clicks <= 1;
  if (!lockedAtThreatFloor) return [];
  const reason = [
    `level:${assessment.level}`,
    `hand:${assessment.handCount}`,
    `effective_max:${assessment.effectiveMaxHandSize}`,
    `floor:${assessment.recommendedHandFloor}`,
    `headroom:${assessment.handBufferHeadroom}`,
    `credits:${input.playerView.own.credits}`,
    `clicks:${input.playerView.own.clicks}`,
  ].join("|");

  if (
    action.type === "gain_credit" &&
    action.source === "basic_action" &&
    input.playerView.own.credits < 10
  ) {
    return [
      {
        key: "runner_damage_locked_hand_reaction_reserve",
        label: "Reaktionsreserve bei gesperrtem Damage-Handpuffer",
        value: input.playerView.own.credits < 8 ? 650 : 350,
        reason,
      },
    ];
  }
  if (action.type === "draw_card" && input.playerView.own.credits < 8) {
    return [
      {
        key: "runner_damage_locked_hand_last_click_draw",
        label: "Letzter Draw ohne dauerhaften Handpuffer",
        value: -450,
        reason,
      },
    ];
  }
  if (action.type !== "install_card") return [];
  const sourceId = action.source ?? String(action.payload?.cardId ?? "");
  const source = input.playerView.own.gripOrHq.find(
    (card) => card.instanceId === sourceId,
  );
  if (!source || runnerLockedHandInstallIsImmediateDefense(source)) return [];
  return [
    {
      key: "runner_damage_locked_hand_install_spend",
      label: "Installation verbraucht gesperrten Damage-Handpuffer",
      value: -1000,
      reason: `${reason}|source:${source.definitionId ?? source.instanceId}`,
    },
  ];
}

function runnerLockedHandInstallIsImmediateDefense(card: VisibleCard): boolean {
  const hint = card.definitionId ? AI_HINTS.get(card.definitionId) : undefined;
  if (!hint) return false;
  if (hint.breakerProfile) return true;
  if (hint.roles.includes("icebreaker")) {
    return true;
  }
  return (
    runnerHintProvidesDamagePrevention(hint) ||
    runnerHintProvidesTagPrevention(hint) ||
    (hint.effects ?? []).some(
      (effect) =>
        effect.kind === "remove_brain_damage" ||
        effect.kind === "hand_size_modifier",
    )
  );
}

export function runnerDamageThreatRunScoreComponent(
  input: AiDecisionInput,
  action: LegalAction,
): AiDecisionScoreComponent | undefined {
  if (input.side !== "runner" || action.side !== "runner") return undefined;
  if (action.type !== "start_run") return undefined;
  const assessment = runnerDamageThreatAssessment(input).flatlineRisk;
  if (assessment.level === "none") return undefined;
  const serverId = actionServerId(action);
  const riskyServer =
    serverId !== undefined && assessment.riskyRunServerIds.includes(serverId);
  const fullExposure =
    assessment.criticalRunSuppression &&
    (riskyServer || assessment.handCount <= 0);
  if (
    !fullExposure &&
    !(riskyServer && assessment.handCount < assessment.recommendedHandFloor)
  ) {
    return undefined;
  }
  const value = fullExposure ? -2600 : -900;
  return {
    key: "runner_damage_survival_run_risk",
    label: "Runner-Damage-Survival-Run-Risiko",
    value,
    reason: [
      `level:${assessment.level}`,
      `hand:${assessment.handCount}`,
      `floor:${assessment.recommendedHandFloor}`,
      `server:${serverId ?? "unknown"}`,
      `risky_server:${riskyServer}`,
      `full_exposure:${fullExposure}`,
    ].join("|"),
  };
}

function runnerDamageDeckBelief(
  damageEvents: CorpDamageEventEvidence,
  signals: VisibleOpponentDamageSignals,
): RunnerDamageDeckBelief {
  const independentSignalDefinitionCount = signals.independentSignalCount;
  const independentDeliveryAndPayoff =
    signals.deliveryDefinitionIds.size > 0 &&
    signals.payoffDefinitionIds.size > 0 &&
    new Set([...signals.deliveryDefinitionIds, ...signals.payoffDefinitionIds])
      .size >= 2;
  const confirmed =
    damageEvents.resolved.length > 0 ||
    independentDeliveryAndPayoff ||
    signals.damageDefinitionIds.size >= 2 ||
    (signals.score >= 4 && independentSignalDefinitionCount >= 2);
  const suspected =
    damageEvents.attempted.length > 0 ||
    signals.independentSignalCount > 0 ||
    signals.fallbackDamageSourceCount > 0;
  const level: RunnerDamageDeckBeliefLevel = confirmed
    ? "confirmed"
    : suspected
      ? "suspected"
      : "none";
  return {
    level,
    resolvedCorpDamageEvents: damageEvents.resolved.length,
    attemptedCorpDamageEvents: damageEvents.attempted.length,
    visibleDamageSourceCount: signals.damageSourceCount,
    visibleDeliverySourceCount: signals.deliverySourceCount,
    visibleDamagePayoffCount: signals.damagePayoffCount,
    visibleFallbackDamageSourceCount: signals.fallbackDamageSourceCount,
    independentSignalDefinitionCount,
    signalScore: signals.score,
    signalKinds: signals.kinds,
    evidence: [
      `runner_damage_deck_belief_level:${level}`,
      `runner_damage_deck_resolved_corp_events:${damageEvents.resolved.length}`,
      `runner_damage_deck_attempted_corp_events:${damageEvents.attempted.length}`,
      `runner_damage_deck_visible_damage_sources:${signals.damageSourceCount}`,
      `runner_damage_deck_visible_delivery_sources:${signals.deliverySourceCount}`,
      `runner_damage_deck_visible_payoffs:${signals.damagePayoffCount}`,
      `runner_damage_deck_fallback_sources:${signals.fallbackDamageSourceCount}`,
      `runner_damage_deck_independent_definitions:${independentSignalDefinitionCount}`,
      `runner_damage_deck_signal_score:${signals.score}`,
      `runner_damage_deck_signal_kinds:${signals.kinds.join("|") || "none"}`,
    ],
  };
}

function runnerFlatlineRiskLevel(params: {
  deckBelief: RunnerDamageDeckBelief;
  handCount: number;
  effectiveMaxHandSize: number;
  recentResolvedCorpDamageEvents: number;
  attemptedCorpDamageEvents: number;
  activeSignals: VisibleOpponentDamageSignals;
  runnerTagged: boolean;
  upcomingOperationPunish: boolean;
}): RunnerFlatlineRiskLevel {
  const activeSignalScore = params.activeSignals.score;
  const activeDamageSources = params.activeSignals.damageSourceCount;
  const activePunishSources = params.activeSignals.independentSignalCount;
  const recentResolvedDamage = params.recentResolvedCorpDamageEvents > 0;
  const hasDamageEvidence =
    params.deckBelief.level !== "none" ||
    recentResolvedDamage ||
    params.attemptedCorpDamageEvents > 0 ||
    activePunishSources > 0;
  if (!hasDamageEvidence) return "none";
  if (
    (params.handCount <= 0 &&
      (recentResolvedDamage ||
        params.attemptedCorpDamageEvents > 0 ||
        activeDamageSources > 0 ||
        params.deckBelief.level === "confirmed")) ||
    (params.handCount <= 1 &&
      (recentResolvedDamage || activeSignalScore >= 3)) ||
    (params.runnerTagged && activeDamageSources > 0) ||
    (params.upcomingOperationPunish && params.handCount < 4)
  ) {
    return "critical";
  }
  if (
    params.upcomingOperationPunish ||
    recentResolvedDamage ||
    activeSignalScore >= 4 ||
    (activeDamageSources > 0 && params.effectiveMaxHandSize <= 3) ||
    (params.runnerTagged &&
      (activePunishSources > 0 || params.deckBelief.level === "confirmed")) ||
    (params.deckBelief.level === "confirmed" && params.handCount <= 2) ||
    (params.deckBelief.level === "confirmed" &&
      params.effectiveMaxHandSize <= 3)
  ) {
    return "confirmed";
  }
  return "suspected";
}

function runnerDamageThreatHandFloor(level: RunnerFlatlineRiskLevel): number {
  switch (level) {
    case "critical":
      return 4;
    case "confirmed":
      return 4;
    case "suspected":
      return 2;
    case "none":
      return 1;
  }
}

function mergedHistory(input: AiDecisionInput): PublicGameEvent[] {
  const byId = new Map<MatchEventId, PublicGameEvent>();
  for (const event of [
    ...(input.playerView.publicEvents ?? []),
    ...(input.eventTail ?? []),
  ]) {
    byId.set(event.eventId, event);
  }
  return [...byId.values()].sort(
    (left, right) => eventVersion(left) - eventVersion(right),
  );
}

function findPreviousEventIndex(
  history: readonly PublicGameEvent[],
  beforeExclusive: number,
  predicate: (event: PublicGameEvent) => boolean,
): number {
  for (
    let index = Math.min(beforeExclusive, history.length) - 1;
    index >= 0;
    index -= 1
  ) {
    const event = history[index];
    if (event && predicate(event)) return index;
  }
  return -1;
}

function futureEncounterDamageTrigger(
  history: readonly PublicGameEvent[],
  afterExclusive: number,
  beforeExclusive: number,
): PublicGameEvent | undefined {
  let seenCompletedEncounter = false;
  for (
    let index = Math.min(beforeExclusive, history.length) - 1;
    index > afterExclusive;
    index -= 1
  ) {
    const event = history[index];
    if (!event || event.type !== "continue_run") continue;
    const payload = event.publicPayload;
    if (
      payload.encounterContinue === true &&
      Number.isSafeInteger(payload.passedIcePosition)
    ) {
      // An earlier encounter's effect was applied to the last completed
      // encounter. Passing ICE without an encounter leaves it pending.
      if (seenCompletedEncounter) return undefined;
      seenCompletedEncounter = true;
    }
    const sourceDefinitionId = payload.sourceDefinitionId;
    if (typeof sourceDefinitionId !== "number") continue;
    const futureEffectResolved = payload.resolvedEffects?.some(
      (effect) =>
        effect.kind === "resolve_subroutine" &&
        effect.sourceDefinitionId === sourceDefinitionId &&
        typeof effect.amount === "number" &&
        Number.isFinite(effect.amount) &&
        effect.amount > 0,
    );
    if (futureEffectResolved !== true) continue;
    const hint = AI_HINTS.get(sourceDefinitionId);
    if (
      hint?.side === "corp" &&
      hint.effects?.some(
        (effect) => effect.kind === "future_encounter_effect",
      ) === true
    ) {
      return event;
    }
  }
  return undefined;
}

function publicEventDamageAmount(event: PublicGameEvent): number {
  const amount = event.publicPayload?.damageAmount;
  return typeof amount === "number" && Number.isFinite(amount)
    ? Math.max(0, amount)
    : 0;
}

type CorpDamageEventEvidence = {
  resolved: PublicGameEvent[];
  attempted: PublicGameEvent[];
};

function corpDamageEventEvidence(
  history: readonly PublicGameEvent[],
): CorpDamageEventEvidence {
  const resolved: PublicGameEvent[] = [];
  const attempted: PublicGameEvent[] = [];
  for (const event of history) {
    if (!publicEventCanBeCorpDamage(event)) continue;
    if (
      publicEventDamageAmount(event) > 0 ||
      event.publicPayload?.flatline === true
    ) {
      resolved.push(event);
    } else {
      attempted.push(event);
    }
  }
  return { resolved, attempted };
}

function publicEventCanBeCorpDamage(event: PublicGameEvent): boolean {
  const payload = event.publicPayload ?? {};
  const sourceDefinitionId =
    typeof payload.sourceDefinitionId === "number"
      ? payload.sourceDefinitionId
      : undefined;
  // The action actor is not necessarily the damage source: Runner
  // continue_run resolves Corp ICE subroutines in the same public event.
  const corpSource =
    sourceDefinitionId !== undefined &&
    AI_HINTS.get(sourceDefinitionId)?.side === "corp";
  const resolvedCorpDamageSource = payload.resolvedEffects?.some(
    (effect) =>
      effect.kind === "damage" &&
      typeof effect.sourceDefinitionId === "number" &&
      AI_HINTS.get(effect.sourceDefinitionId)?.side === "corp",
  );
  // Access-triggered damage is bound to the publicly accessed card, not
  // the Runner actor who submitted access_card. This canonical binding
  // applies only to an explicitly resolved access damage event.
  const accessedCorpDamageSource =
    event.type === "access_card" &&
    payload.damageResolved === true &&
    typeof payload.cardDefinitionId === "number" &&
    AI_HINTS.get(payload.cardDefinitionId)?.side === "corp";
  if (
    payload.actor !== "corp" &&
    payload.actor !== undefined &&
    !resolvedCorpDamageSource &&
    !accessedCorpDamageSource &&
    !corpSource
  ) {
    return false;
  }
  if (
    payload.actor === undefined &&
    sourceDefinitionId &&
    AI_HINTS.get(sourceDefinitionId)?.side === "runner"
  ) {
    return false;
  }
  if (payload.flatline === true || publicEventDamageAmount(event) > 0)
    return true;
  if (payload.damageResolved === true) return true;
  const damageType = payload.damageType;
  if (
    damageType === "brain" ||
    damageType === "core" ||
    damageType === "meat" ||
    damageType === "net"
  ) {
    return true;
  }
  return (
    containsDamageToken(event.type) || containsDamageToken(payload.actionType)
  );
}

function recentResolvedCorpDamageEvidence(
  input: AiDecisionInput,
  damageEvents: CorpDamageEventEvidence,
): {
  events: PublicGameEvent[];
  turnsSinceLatest?: number;
  legacyStateDistanceSinceLatest?: number;
} {
  const latest = damageEvents.resolved.at(-1);
  if (!latest) return { events: [] };
  const currentTurnSerial = finiteTurnSerial(input.playerView.turnSerial);
  const latestTurnSerial = finiteTurnSerial(latest.turnSerial);
  if (currentTurnSerial !== undefined && latestTurnSerial !== undefined) {
    const turnsSinceLatest = Math.max(0, currentTurnSerial - latestTurnSerial);
    return {
      events: damageEvents.resolved.filter((event) => {
        const eventTurnSerial = finiteTurnSerial(event.turnSerial);
        return (
          eventTurnSerial !== undefined &&
          currentTurnSerial - eventTurnSerial >= 0 &&
          currentTurnSerial - eventTurnSerial <= RECENT_DAMAGE_TURN_DISTANCE
        );
      }),
      turnsSinceLatest,
    };
  }
  const legacyStateDistanceSinceLatest = Math.max(
    0,
    input.playerView.stateVersion - eventVersion(latest),
  );
  return {
    events: damageEvents.resolved.filter((event) => {
      const distance = input.playerView.stateVersion - eventVersion(event);
      return distance >= 0 && distance <= RECENT_DAMAGE_STATE_DISTANCE;
    }),
    legacyStateDistanceSinceLatest,
  };
}

function finiteTurnSerial(value: unknown): number | undefined {
  return typeof value === "number" && Number.isFinite(value)
    ? Math.max(0, Math.floor(value))
    : undefined;
}

type VisibleOpponentDamageSignals = {
  damageSourceCount: number;
  deliverySourceCount: number;
  damagePayoffCount: number;
  fallbackDamageSourceCount: number;
  score: number;
  kinds: string[];
  independentSignalCount: number;
  damageDefinitionIds: Set<number>;
  deliveryDefinitionIds: Set<number>;
  payoffDefinitionIds: Set<number>;
};

function visibleOpponentDamageSignals(
  input: AiDecisionInput,
  history: readonly PublicGameEvent[],
  damageTypes?: readonly RunnerPreventableDamageType[],
): VisibleOpponentDamageSignals {
  const visibleCards = visibleOpponentCards(input);
  const definitionIds = new Set(
    visibleCards.map((card) => card.definitionId).filter(isCardDefinitionId),
  );
  for (const event of history) {
    for (const definitionId of publicEventDefinitionIds(event)) {
      const hint = AI_HINTS.get(definitionId);
      if (hint?.side === "corp") definitionIds.add(definitionId);
    }
  }
  return damageSignalsForKnownSources(visibleCards, definitionIds, damageTypes);
}

function activeOpponentDamageSignals(
  input: AiDecisionInput,
  damageTypes?: readonly RunnerPreventableDamageType[],
): VisibleOpponentDamageSignals {
  const visibleCards = activeOpponentCards(input);
  return damageSignalsForKnownSources(
    visibleCards,
    new Set(
      visibleCards.map((card) => card.definitionId).filter(isCardDefinitionId),
    ),
    damageTypes,
  );
}

function damageSignalsForKnownSources(
  visibleCards: readonly VisibleCard[],
  definitionIds: ReadonlySet<number>,
  damageTypes?: readonly RunnerPreventableDamageType[],
): VisibleOpponentDamageSignals {
  let score = 0;
  const kinds = new Set<string>();
  let structuredSignalCount = 0;
  const damageDefinitionIds = new Set<number>();
  const deliveryDefinitionIds = new Set<number>();
  const payoffDefinitionIds = new Set<number>();
  const compatibleDamage = (definitionId: number): boolean =>
    AI_HINTS.get(definitionId)?.effects?.some((effect) => {
      if (effect.kind !== "damage") return false;
      if (damageTypes === undefined) return true;
      const type =
        effect.resource === "brain_damage"
          ? "core"
          : effect.resource === "net_damage"
            ? "net"
            : effect.resource === "meat_damage"
              ? "meat"
              : undefined;
      return type !== undefined && damageTypes.includes(type);
    }) === true;
  const compatibleSourcePresent = [...definitionIds].some(compatibleDamage);
  for (const definitionId of definitionIds) {
    const hint = AI_HINTS.get(definitionId);
    if (hint?.side !== "corp") continue;
    const effectKinds = new Set(
      (hint.effects ?? []).map((effect) => effect.kind),
    );
    const directDamage = compatibleDamage(definitionId);
    const traceTag =
      (damageTypes === undefined || compatibleSourcePresent) &&
      (effectKinds.has("trace") ||
        effectKinds.has("tag") ||
        effectKinds.has("tag_source")) &&
      (hint.lineSupport ?? []).includes("corp.tag_trace_punish");
    const punishPayoff =
      effectKinds.has("tag_punish_payoff") &&
      (damageTypes === undefined || directDamage);
    if (!directDamage && !traceTag && !punishPayoff) continue;
    structuredSignalCount++;
    if (directDamage) {
      damageDefinitionIds.add(definitionId);
      score += 2;
      kinds.add("damage_source");
    }
    if (traceTag) {
      deliveryDefinitionIds.add(definitionId);
      score += 1;
      kinds.add("trace_tag_source");
    }
    if (punishPayoff) {
      payoffDefinitionIds.add(definitionId);
      score += 2;
      kinds.add("punish_payoff");
    }
  }

  const fallbackSignalIds = new Set<number | string>();
  for (const card of visibleCards) {
    // Untyped text evidence still informs the general hand buffer, but cannot
    // certify a type-specific prevention provider.
    if (damageTypes !== undefined) continue;
    if (!visibleCardShowsDamageSourceFallback(card)) continue;
    const hint = card.definitionId
      ? AI_HINTS.get(card.definitionId)
      : undefined;
    if (hint?.effects?.some((effect) => effect.kind === "damage")) continue;
    fallbackSignalIds.add(card.definitionId ?? card.instanceId);
  }
  if (fallbackSignalIds.size > 0) {
    score += fallbackSignalIds.size;
    kinds.add("text_damage_fallback");
  }
  if (damageDefinitionIds.size > 0 && deliveryDefinitionIds.size > 0) {
    score += 1;
    kinds.add("damage_delivery_combo");
  }
  return {
    damageSourceCount: damageDefinitionIds.size,
    deliverySourceCount: deliveryDefinitionIds.size,
    damagePayoffCount: payoffDefinitionIds.size,
    fallbackDamageSourceCount: fallbackSignalIds.size,
    score,
    kinds: [...kinds].sort(),
    independentSignalCount: structuredSignalCount + fallbackSignalIds.size,
    damageDefinitionIds,
    deliveryDefinitionIds,
    payoffDefinitionIds,
  };
}

function visibleOpponentCards(input: AiDecisionInput): VisibleCard[] {
  return [
    input.playerView.opponent.identity,
    ...(input.playerView.opponent.discardCards ?? []),
    ...(input.playerView.opponent.scoreArea ?? []),
    ...(input.playerView.opponent.rig ?? []),
    ...input.playerView.servers.flatMap((server) => [
      ...server.ice,
      ...server.root,
    ]),
    ...(input.playerView.specialZones?.setAside ?? []),
    ...(input.playerView.specialZones?.removedFromGame ?? []),
  ].filter((card) => card.known !== false);
}

function activeOpponentCards(input: AiDecisionInput): VisibleCard[] {
  return [
    input.playerView.opponent.identity,
    ...(input.playerView.opponent.rig ?? []),
    ...input.playerView.servers.flatMap((server) => [
      ...server.ice,
      // Archives exposes discarded cards through a virtual root. They remain
      // deck evidence, but are not installed threats; its protecting ICE is.
      ...(server.id === "archives" ? [] : server.root),
    ]),
  ].filter((card) => card.known !== false);
}

function publicEventDefinitionIds(event: PublicGameEvent): number[] {
  const payload = event.publicPayload ?? {};
  return [
    payload.sourceDefinitionId,
    payload.cardDefinitionId,
    payload.rezzedCardDefinitionId,
  ].filter(isCardDefinitionId);
}

function visibleCardShowsDamageSourceFallback(card: VisibleCard): boolean {
  if (card.known === false) return false;
  const text = `${card.title ?? ""} ${card.rulesText ?? ""}`.toLowerCase();
  if (/\b(?:prevent|avoid|reduce)\b.{0,48}\bdamage\b/.test(text)) return false;
  return containsDamageToken(card.title) || containsDamageToken(card.rulesText);
}

function serverHasRunnerExposureRisk(
  server: AiDecisionInput["playerView"]["servers"][number],
): boolean {
  return (
    server.ice.some((ice) => ice.known === false || ice.rezzed !== true) ||
    (isRemoteServerId(server.id) &&
      server.root.some((card) => card.known === false))
  );
}

function actionServerId(action: LegalAction): string | undefined {
  const payload = action.payload ?? {};
  for (const key of ["serverId", "server", "targetServerId"]) {
    const value = payload[key];
    if (typeof value === "string") return value;
  }
  return undefined;
}

function eventVersion(event: PublicGameEvent): number {
  return typeof event.stateVersionAfter === "number"
    ? event.stateVersionAfter
    : typeof event.stateVersionBefore === "number"
      ? event.stateVersionBefore
      : 0;
}

function containsDamageToken(value: unknown): boolean {
  return typeof value === "string" && DAMAGE_TOKEN.test(value.toLowerCase());
}
