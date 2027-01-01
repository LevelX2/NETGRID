import { corpGeneralCredits } from "../../plans/corp-credit-obligation";
import { visibleInstalledRoot } from "../../runtime/visible-server-cards";
import { visibleRunnerHeapBreakerPreparations } from "../../runtime/corp-public-heap-breaker-preparation";
import {
  visibleRunnerNextTurnPreparationCreditGain,
  visibleRunnerPreparationIncomePerClick,
} from "@netgrid/engine";
import { isRemoteServerId, type AiDecisionInput } from "@netgrid/shared";
import type { CorpExactIceRezRouteProjection } from "../../runtime/corp-exact-ice-rez-route";
import {
  assessBestFundedCorpScoreProtection,
  type CorpBestFundedScoreProtectionInput,
} from "../../runtime/corp-funded-score-protection";
import {
  readCorpCentralAgendaExposure,
  readCorpCurrentCentralAgendaExposure,
  corpCurrentRunAccessServerId,
} from "./corp-central-defense-facts-adapter";
import {
  assessCorpScoreProtection,
  compareExactProbabilities,
  type ExactProbability,
} from "../../runtime/corp-score-protection-assessment";
import { remoteCapacity } from "../scoring-remote/scoring-remote-sites";
import { decisionDerivedValue } from "../../decision-derived-cache";

/** Conditional exposure of this exact terminal HQ agenda after a random shuffle.
 * No hidden R&D order or future Runner action is inferred. */
export function corpTerminalHqAgendaShuffleExposure(
  input: AiDecisionInput,
  cardId: string,
):
  | Readonly<{
      observedAtStateVersion: number;
      cardId: string;
      hqExposure: ExactProbability;
      rdAfterShuffleExposure: ExactProbability;
      lowerDestinationExposure: boolean;
    }>
  | undefined {
  if (input.side !== "corp" || input.playerView.phase === "run")
    return undefined;
  const card = input.playerView.own.gripOrHq.find(
    (c) => c.instanceId === cardId,
  );
  if (
    !card?.known ||
    card.type !== "agenda" ||
    !Number.isSafeInteger(card.agendaPoints) ||
    (card.agendaPoints ?? 0) < 1 ||
    input.playerView.opponent.agendaPoints + card.agendaPoints! <
      input.playerView.agendaPointsToWin
  )
    return undefined;
  // Both readers validate the native access quotes and complete own inventory.
  if (
    !readCorpCentralAgendaExposure(input, "hq") ||
    !readCorpCentralAgendaExposure(input, "rd")
  )
    return undefined;
  const runnerRig = input.playerView.opponent.rig;
  const preparationClicks = input.playerView.runnerNextTurnCreditClicks;
  const rdCount = input.playerView.own.stackOrRdCount;
  if (
    !runnerRig ||
    typeof rdCount !== "number" ||
    !Number.isSafeInteger(rdCount) ||
    rdCount < 0 ||
    !Number.isSafeInteger(preparationClicks) ||
    preparationClicks! < 0
  )
    return undefined;
  const income = visibleRunnerPreparationIncomePerClick(runnerRig);
  const exposures = (["hq", "rd"] as const).map((serverId) => {
    const server = input.playerView.servers.find((s) => s.id === serverId);
    const quote = input.playerView.corpCentralAccessQuotes?.find(
      (q) => q.serverId === serverId,
    );
    if (!server || !quote) return undefined;
    const protection = assessBestFundedCorpScoreProtection({
      serverIce: server.ice,
      serverRoot: visibleInstalledRoot(server),
      runnerRig,
      runnerSetAside: input.playerView.specialZones?.setAside ?? [],
      runnerCredits: input.playerView.opponent.credits,
      runnerRunOnlyCredits:
        input.playerView.runnerNextRunBadPublicityCredits ?? 0,
      ...(input.playerView.activeSide === "corp" &&
      input.playerView.phase !== "run"
        ? {
            runnerCreditPoolHorizon: "next_runner_turn" as const,
            runnerPublicPreparedBreakers:
              visibleRunnerHeapBreakerPreparations(input),
          }
        : {}),
      runnerPreparationCreditClicks: visibleRunnerNextTurnPreparationCreditGain(
        runnerRig,
        preparationClicks!,
        income,
      ),
      ...(input.playerView.opponent.memoryUsed !== undefined
        ? { runnerMemoryUsed: input.playerView.opponent.memoryUsed }
        : {}),
      ...(input.playerView.opponent.memoryLimit !== undefined
        ? { runnerMemoryLimit: input.playerView.opponent.memoryLimit }
        : {}),
      targetServerId: serverId,
      observedAtStateVersion: input.playerView.stateVersion,
      availableCorpCredits: input.playerView.own.credits,
      availableCorpClicks: input.playerView.own.clicks,
      availableCorpAgendaPoints: input.playerView.own.agendaPoints,
      scoreReserve: { creditBreakdown: [], hardClickReserve: 0 },
      maximumRunnerAccessSuccessProbability: { numerator: 0, denominator: 1 },
    });
    if (protection.knowledge !== "known") return undefined;
    const population =
      serverId === "hq" ? input.playerView.own.gripOrHq.length : rdCount + 1;
    const probability = protection.protection.runnerAccessSuccessProbability;
    const numerator =
      probability.numerator * Math.min(quote.effectiveAccessCount, population);
    const denominator = probability.denominator * population;
    if (
      !Number.isSafeInteger(numerator) ||
      !Number.isSafeInteger(denominator) ||
      denominator < 1
    )
      return undefined;
    return { numerator, denominator };
  });
  const [hqExposure, rdAfterShuffleExposure] = exposures;
  if (!hqExposure || !rdAfterShuffleExposure) return undefined;
  const comparison = compareExactProbabilities(
    rdAfterShuffleExposure,
    hqExposure,
  );
  if (comparison === undefined) return undefined;
  return {
    observedAtStateVersion: input.playerView.stateVersion,
    cardId,
    hqExposure,
    rdAfterShuffleExposure,
    lowerDestinationExposure: comparison < 0,
  };
}

export type CorpServerProtectionClaim = Readonly<{
  serverId: string;
  observedAtStateVersion: number;
  expectedPoints: number;
  terminal: boolean;
  credits: number;
  iceIds: readonly string[];
  encounterPayment?: { iceId: string; credits: number };
  effect?: "tax" | "partial";
}>;

type CorpProtectionClaimScope = Readonly<{
  centralOnly?: boolean;
  availableCorpCredits?: number;
  includeMaterialTax?: boolean;
  terminalOnly?: boolean;
  scoreExposure?: Readonly<
    Record<
      "hq" | "rd",
      {
        expectedPoints: number;
        maximumPoints: number;
      }
    >
  >;
}>;

type CorpServerProtectionClaims = Readonly<{
  claims: readonly CorpServerProtectionClaim[];
  /** A proven stop with the current board, even without a free activation. */
  stoppedWithoutRez: readonly string[];
  unknownServerIds: readonly string[];
}>;

const protectionClaimsByScope = Symbol("corp server protection claims");

export function corpServerAgendaExposure(
  input: AiDecisionInput,
  serverId: string,
  leavingHqCardId?: string,
) {
  if (serverId === "hq" || serverId === "rd") {
    return readCorpCentralAgendaExposure(input, serverId, leavingHqCardId);
  }
  const server = input.playerView.servers.find((s) => s.id === serverId);
  if (!server) return undefined;
  const cards =
    serverId === "archives" ? input.playerView.own.heapOrArchives : server.root;
  if (
    cards.some(
      (c) =>
        !c.known ||
        !c.type ||
        (c.type === "agenda" && !Number.isSafeInteger(c.agendaPoints)),
    )
  )
    return undefined;
  const points = cards.reduce(
    (sum, c) => sum + (c.type === "agenda" ? c.agendaPoints! : 0),
    0,
  );
  return { expectedPoints: points, maximumPoints: points };
}

/** Keep the defended ICE path physical; evaluate its current access payoff at
 * the Engine's public resolved destination. Future reserve claims stay local. */
export function corpCurrentRunAgendaExposure(
  input: AiDecisionInput,
  defendedServerId: string,
) {
  if (input.playerView.run?.attackedServerId !== defendedServerId)
    return undefined;
  const accessServerId = corpCurrentRunAccessServerId(input);
  if (accessServerId === "hq" || accessServerId === "rd")
    return readCorpCurrentCentralAgendaExposure(input, accessServerId);
  return accessServerId === undefined
    ? undefined
    : corpServerAgendaExposure(input, accessServerId);
}

/** Reserves require quoted access prevention; terminal agendas also justify partial protection. */
export function corpServerProtectionClaims(
  input: AiDecisionInput,
  leavingHqCardId?: string,
  scope: CorpProtectionClaimScope = {},
): CorpServerProtectionClaims {
  const cache = decisionDerivedValue(
    input,
    protectionClaimsByScope,
    () => new Map<string, CorpServerProtectionClaims>(),
  );
  const availableCorpCredits =
    scope.availableCorpCredits ?? input.playerView.own.credits;
  const key = JSON.stringify([
    leavingHqCardId,
    scope.centralOnly,
    availableCorpCredits,
    scope.includeMaterialTax,
    scope.terminalOnly,
    scope.scoreExposure,
  ]);
  const cached = cache.get(key);
  if (cached) return cached;
  const result = quoteServerProtectionClaims(
    input,
    leavingHqCardId,
    scope,
    availableCorpCredits,
  );
  cache.set(key, result);
  return result;
}

/** Compare a single paid encounter stop with the ordinary rez portfolio.
 * Keep the Engine rez prices intact. A selected branch must actually use
 * this ICE and stop access, including public Runner preparation. */
function cheaperEncounterStop(
  input: CorpBestFundedScoreProtectionInput,
  ceiling: number,
) {
  let best: CorpServerProtectionClaim["encounterPayment"] | undefined;
  let iceIds: string[] = [];
  for (const ice of input.serverIce) {
    const post = ice.effectivePostRezRunQuote;
    const quote = ice.rezzed
      ? ice.effectiveRunQuote
      : post?.complete && ice.effectiveRezCostQuote?.complete && ice.effectiveRezCostQuote.costKind === "fixed"
        ? post.effectiveRunQuote
        : undefined;
    const effects = quote?.conditionalEncounterEffects;
    const effect = effects?.[0];
    if (
      effects?.length !== 1 ||
      effect?.kind !== "corp_paid_add_end_the_run_subroutine" ||
      quote?.subroutines.length !== 0 ||
      !Number.isSafeInteger(effect.creditCost) ||
      effect.creditCost <= 0 ||
      effect.creditCost >= ceiling
    ) continue;
    const paid = assessBestFundedCorpScoreProtection({
      ...input,
      serverIce: input.serverIce.map((card) =>
        card === ice ? { ...ice, reservedEncounterCredits: effect.creditCost } : card,
      ),
      availableCorpCredits: Math.max(0, input.availableCorpCredits - effect.creditCost),
    });
    if (paid.knowledge !== "known" || paid.minimumSatisfyingRezCost === undefined ||
        !paid.minimumSatisfyingRezCosts) continue;
    const costs = paid.minimumSatisfyingRezCosts;
    const total = paid.minimumSatisfyingRezCost + effect.creditCost;
    if (
      !Number.isSafeInteger(total) || total >= ceiling ||
      costs.some((c) => (c.agendaPoints ?? 0) !== 0) ||
      (!ice.rezzed && !costs.some((c) => c.iceInstanceId === ice.instanceId))
    ) continue;
    ceiling = total;
    iceIds = costs.map((c) => c.iceInstanceId);
    best = { iceId: ice.instanceId, credits: effect.creditCost };
  }
  return best && { credits: ceiling, iceIds, encounterPayment: best };
}

function quoteServerProtectionClaims(
  input: AiDecisionInput,
  leavingHqCardId: string | undefined,
  scope: CorpProtectionClaimScope,
  availableCorpCredits: number,
): CorpServerProtectionClaims {
  const claims: CorpServerProtectionClaim[] = [];
  const stoppedWithoutRez: string[] = [];
  const unknownServerIds: string[] = [];
  for (const server of input.playerView.servers) {
    if (scope.centralOnly && server.id !== "hq" && server.id !== "rd") continue;
    const exposure =
      scope.scoreExposure && (server.id === "hq" || server.id === "rd")
        ? scope.scoreExposure[server.id]
        : corpServerAgendaExposure(input, server.id, leavingHqCardId);
    if (!exposure) {
      unknownServerIds.push(server.id);
      continue;
    }
    if (exposure.maximumPoints === 0) continue;
    const terminal =
      exposure.maximumPoints >=
      input.playerView.agendaPointsToWin -
        input.playerView.opponent.agendaPoints;
    if (scope.terminalOnly && !terminal) continue;
    const income = terminal
      ? visibleRunnerPreparationIncomePerClick(
          input.playerView.opponent.rig ?? [],
        )
      : 1;
    const protectionInput = {
      // An active, optional paid stop may also be left unused. Compare that
      // branch first so a different free stop never creates a paid claim.
      serverIce: server.ice.map((ice) =>
        ice.rezzed && ice.effectiveRunQuote?.conditionalEncounterEffects?.some(
          (effect) => effect.kind === "corp_paid_add_end_the_run_subroutine",
        )
          ? { ...ice, reservedEncounterCredits: 0 }
          : ice,
      ),
      serverRoot: visibleInstalledRoot(server),
      runnerRig: input.playerView.opponent.rig ?? [],
      runnerSetAside: input.playerView.specialZones?.setAside ?? [],
      runnerCredits: input.playerView.opponent.credits,
      runnerRunOnlyCredits:
        input.playerView.runnerNextRunBadPublicityCredits ?? 0,
      ...(input.playerView.activeSide === "corp" &&
      input.playerView.phase !== "run"
        ? {
            runnerCreditPoolHorizon: "next_runner_turn" as const,
            runnerPublicPreparedBreakers:
              visibleRunnerHeapBreakerPreparations(input),
          }
        : {}),
      ...(input.playerView.phase === "run"
        ? {
            runnerPreparationCreditClicks:
              income * Math.max(0, input.playerView.opponent.clicks - 1),
          }
        : {}),
      ...(input.playerView.phase !== "run" &&
      input.playerView.runnerNextTurnCreditClicks !== undefined
        ? {
            runnerPreparationCreditClicks:
              visibleRunnerNextTurnPreparationCreditGain(
                input.playerView.opponent.rig ?? [],
                input.playerView.runnerNextTurnCreditClicks,
                income,
              ),
          }
        : {}),
      ...(input.playerView.opponent.memoryUsed !== undefined
        ? { runnerMemoryUsed: input.playerView.opponent.memoryUsed }
        : {}),
      ...(input.playerView.opponent.memoryLimit !== undefined
        ? { runnerMemoryLimit: input.playerView.opponent.memoryLimit }
        : {}),
      targetServerId: server.id,
      observedAtStateVersion: input.playerView.stateVersion,
      availableCorpCredits,
      availableCorpClicks: input.playerView.own.clicks,
      availableCorpAgendaPoints: input.playerView.own.agendaPoints,
      scoreReserve: { creditBreakdown: [], hardClickReserve: 0 },
      maximumRunnerAccessSuccessProbability: { numerator: 0, denominator: 1 },
    };
    const protection = assessBestFundedCorpScoreProtection(protectionInput);
    const alternative = cheaperEncounterStop(
      protectionInput,
      (protection.knowledge === "known" && protection.minimumSatisfyingRezCost !== undefined &&
        !protection.minimumSatisfyingRezCosts?.some((cost) => cost.agendaPoints)
        ? protection.minimumSatisfyingRezCost : Infinity),
    );
    const binding = {
      serverId: server.id,
      observedAtStateVersion: input.playerView.stateVersion,
      expectedPoints: exposure.expectedPoints,
      terminal,
    };
    if (protection.knowledge !== "known") {
      if (alternative) claims.push({ ...binding, ...alternative });
      else unknownServerIds.push(server.id);
      continue;
    }
    if (protection.fundedProtection && protection.selectedRezCosts.length === 0)
      stoppedWithoutRez.push(server.id);
    const partialTerminalProtection =
      terminal &&
      protection.protection.runnerAccessSuccessProbability.numerator <
        protection.protection.runnerAccessSuccessProbability.denominator &&
      (protection.minimumSatisfyingRezCost === undefined ||
        protection.minimumSatisfyingRezCost > availableCorpCredits);
    const current =
      scope.includeMaterialTax &&
      (protection.minimumSatisfyingRezCost === undefined ||
        protection.minimumSatisfyingRezCost > availableCorpCredits) &&
      protection.totalSelectedRezCost > 0
        ? assessCorpScoreProtection(protectionInput)
        : undefined;
    const materialTax =
      current?.knowledge === "known" &&
      protection.protection.runnerCreditsRemainingOnBestAccessPath <
        current.runnerCreditsRemainingOnBestAccessPath;
    const useFundedProgress =
      (protection.fundedProtection &&
        protection.rezSearchIncomplete === true) ||
      partialTerminalProtection ||
      materialTax;
    if (alternative && (!useFundedProgress || alternative.credits <= availableCorpCredits)) {
      claims.push({ ...binding, ...alternative });
      continue;
    }
    const credits = useFundedProgress
      ? protection.totalSelectedRezCost
      : protection.minimumSatisfyingRezCost;
    const costs = useFundedProgress
      ? protection.selectedRezCosts
      : protection.minimumSatisfyingRezCosts;
    if (
      credits === undefined ||
      !costs ||
      credits === 0 ||
      costs.some((c) => (c.agendaPoints ?? 0) !== 0)
    )
      continue;
    claims.push({
      ...binding,
      credits,
      iceIds: costs.map((c) => c.iceInstanceId),
      ...(partialTerminalProtection ? { effect: "partial" as const }
        : materialTax ? { effect: "tax" as const } : {}),
    });
  }
  claims.sort(
    (a, b) =>
      Number(b.terminal) - Number(a.terminal) ||
      b.expectedPoints - a.expectedPoints ||
      a.credits - b.credits ||
      a.serverId.localeCompare(b.serverId),
  );
  return { claims, stoppedWithoutRez, unknownServerIds };
}

export type CorpRezOpportunityAssessment = Readonly<{
  preservesReserve: boolean;
  requiredCredits: number;
  claims: readonly CorpServerProtectionClaim[];
  reason:
    | "no_followup_click_run"
    | "current_terminal_access"
    | "defer_empty_fort"
    | "cheaper_inner_stop"
    | "terminal_access_unchanged"
    | "current_access_preferred"
    | "no_certified_alternative"
    | "all_alternatives_funded"
    | "funded_alternative_protection"
    | "assessment_unknown";
  unknownServerIds: readonly string[];
}>;

/**
 * Compare the current access reduction with known later opportunities before
 * labelling this rez productive. No opponent target probability is invented.
 * One later run shares the same cash across alternative targets; multiple
 * attacks require the sum of the most expensive distinct reserved paths.
 */
export function assessCorpRezOpportunityCost(
  input: AiDecisionInput,
  route: Pick<
    CorpExactIceRezRouteProjection,
    "targetServerId" | "before" | "after" | "accessBlock" | "traceAccessBlock"
  >,
  creditsAfterRez: number,
): CorpRezOpportunityAssessment {
  const clicks = input.playerView.opponent.clicks;
  const result = (
    reason: CorpRezOpportunityAssessment["reason"],
    claims: readonly CorpServerProtectionClaim[] = [],
    requiredCredits = 0,
    unknownServerIds: readonly string[] = [],
  ): CorpRezOpportunityAssessment => ({
    reason,
    claims,
    requiredCredits,
    unknownServerIds,
    preservesReserve: creditsAfterRez >= requiredCredits,
  });
  if (!Number.isSafeInteger(clicks) || clicks < 0)
    return { ...result("assessment_unknown"), preservesReserve: false };
  const current = corpCurrentRunAgendaExposure(input, route.targetServerId);
  const stops =
    route.accessBlock !== undefined ||
    route.traceAccessBlock !== undefined ||
    route.after?.runnerAccessSuccessProbability.numerator === 0;
  const followupRuns =
    clicks +
    (input.playerView.run?.pendingSequenceRunCount ?? 0) +
    Number(
      input.playerView.run?.followupRunOpportunity === "after_run" ||
        (!stops &&
          input.playerView.run?.followupRunOpportunity ===
            "after_successful_run"),
    );
  const accessReduction =
    route.before && route.after
      ? Math.max(
          0,
          route.before.runnerAccessSuccessProbability.numerator /
            route.before.runnerAccessSuccessProbability.denominator -
            (stops
              ? 0
              : route.after.runnerAccessSuccessProbability.numerator /
                route.after.runnerAccessSuccessProbability.denominator),
        )
      : Number(stops);
  if (
    current &&
    current.maximumPoints >=
      input.playerView.agendaPointsToWin -
        input.playerView.opponent.agendaPoints &&
    stops &&
    accessReduction > 0
  ) {
    return result("current_terminal_access");
  }
  if (followupRuns === 0) return result("no_followup_click_run");
  const { claims, unknownServerIds } = corpServerProtectionClaims(input);
  const alternatives = claims.filter(
    (claim) =>
      claim.serverId !== route.targetServerId &&
      claim.credits <= input.playerView.own.credits,
  );
  // This comparison owns only certified competing protection. An independent
  // exact current-run route needs no agenda comparison when there is no such
  // alternative. Unknown servers remain explicit, never invented reserves.
  if (alternatives.length === 0)
    return result("no_certified_alternative", [], 0, unknownServerIds);
  if (!current) {
    const allAlternativeCredits = reserveForRunCount(
      alternatives,
      followupRuns,
    );
    // No ranking is needed when the action preserves every certified claim.
    if (creditsAfterRez >= allAlternativeCredits)
      return result(
        "all_alternatives_funded",
        alternatives,
        allAlternativeCredits,
        unknownServerIds,
      );
    return {
      ...result("assessment_unknown", [], 0, unknownServerIds),
      preservesReserve: false,
    };
  }
  const currentLossReduction = current.expectedPoints * accessReduction;
  const retained: CorpServerProtectionClaim[] = [];
  for (const claim of alternatives) {
    if (!claim.terminal && claim.expectedPoints <= currentLossReduction)
      continue;
    const reserve = reserveForRunCount([...retained, claim], followupRuns);
    // An impossible portfolio never creates a hard floor or a hoarding loop.
    if (reserve <= input.playerView.own.credits) retained.push(claim);
  }
  return result(
    retained.length
      ? "funded_alternative_protection"
      : "current_access_preferred",
    retained,
    reserveForRunCount(retained, followupRuns),
    unknownServerIds,
  );
}

export function reserveForRunCount(
  claims: readonly CorpServerProtectionClaim[],
  runs: number,
): number {
  return claims
    .map((c) => c.credits)
    .sort((a, b) => b - a)
    .slice(0, runs)
    .reduce((sum, c) => sum + c, 0);
}

/** A vacant scoring fort must actually stop the public next-turn rig.
 * The reserve funds only the search and current protection, not an unknown
 * agenda. Score will quote the new board after the draw. */
export function vacantFortStopCost(
  input: AiDecisionInput,
  server: AiDecisionInput["playerView"]["servers"][number],
  centralReserve: number,
) {
  if (
    isRemoteServerId(server.id)
      ? remoteCapacity(input.playerView, server) !== "vacant"
      : server.root.length > 0
  )
    return;
  const result = nextTurnFortProtection(input, server, {
    available: corpGeneralCredits(input.playerView.own),
    reserved: centralReserve,
    reserveId: "defense_central_protection",
    incomePerClick: 1,
  });
  if (!result) return;
  if (
    result.knowledge === "known" &&
    result.fundedProtection &&
    result.protection.runnerAccessSuccessProbability.numerator === 0
  )
    return result.totalSelectedRezCost;
  return undefined;
}

type Fort = AiDecisionInput["playerView"]["servers"][number];

function nextTurnFortProtection(
  input: AiDecisionInput,
  server: Fort,
  budget: {
    available: number;
    reserved: number;
    reserveId: string;
    incomePerClick: number;
  },
) {
  const {
    own,
    opponent,
    stateVersion,
    runnerNextTurnCreditClicks: clicks,
  } = input.playerView;
  if (
    !opponent.rig ||
    opponent.rig.some((c) => !c.known) ||
    clicks === undefined ||
    !Number.isSafeInteger(clicks) ||
    clicks < 0 ||
    !server.ice.length
  )
    return undefined;
  return assessBestFundedCorpScoreProtection({
    serverIce: server.ice,
    serverRoot: server.root,
    runnerRig: opponent.rig,
    runnerDeckCount: opponent.deckCount,
    runnerSetAside: input.playerView.specialZones?.setAside ?? [],
    ...(opponent.memoryUsed !== undefined
      ? { runnerMemoryUsed: opponent.memoryUsed }
      : {}),
    ...(opponent.memoryLimit !== undefined
      ? { runnerMemoryLimit: opponent.memoryLimit }
      : {}),
    runnerCredits: opponent.credits,
    runnerRunOnlyCredits:
      input.playerView.runnerNextRunBadPublicityCredits ?? 0,
    runnerCreditPoolHorizon: "next_runner_turn",
    runnerPublicPreparedBreakers: visibleRunnerHeapBreakerPreparations(input),
    runnerPreparationCreditClicks: visibleRunnerNextTurnPreparationCreditGain(
      opponent.rig,
      clicks,
      budget.incomePerClick,
    ),
    targetServerId: server.id,
    observedAtStateVersion: stateVersion,
    availableCorpCredits: budget.available,
    availableCorpClicks: own.clicks,
    availableCorpAgendaPoints: own.agendaPoints,
    scoreReserve: {
      creditBreakdown: [
        { reserveId: budget.reserveId, credits: budget.reserved },
      ],
      hardClickReserve: 0,
    },
    maximumRunnerAccessSuccessProbability: { numerator: 0, denominator: 1 },
  });
}

export type FortBreachCost = {
  rez: number;
  preparationClicks: number;
  income: number;
  cashSpent: number;
  cashLeft: number;
};

/** A possible later ICE payment, never an active stop or an instruction to rez.
 * Keep the asset's immediate price and the other funded forts disjoint. */
export function campaignIceProtection(
  input: AiDecisionInput,
  server: Fort,
  campaignCost: number,
  observe?: (route: FortBreachCost) => void,
  includeActive = false,
) {
  const view = input.playerView;
  const available = corpGeneralCredits(view.own) - campaignCost;
  if (
    !(includeActive ? server.ice.length : server.ice.some((ice) => !ice.rezzed)) ||
    server.ice.some((ice) => ice.maintenance) ||
    !view.opponent.rig ||
    !Number.isSafeInteger(available) ||
    available < 0
  )
    return;
  const { claims, unknownServerIds } = corpServerProtectionClaims(input);
  const reserved = claims
    .filter((claim) => claim.serverId !== server.id)
    .reduce((sum, claim) => sum + claim.credits, 0);
  const budget = {
    available,
    reserved,
    campaignCost,
    serverId: server.id,
    stateVersion: view.stateVersion,
  };
  if (unknownServerIds.some((id) => id !== server.id))
    return { ...budget, status: "unknown" as const };
  const incomePerClick = visibleRunnerPreparationIncomePerClick(
    view.opponent.rig,
  );
  const path = nextTurnFortProtection(input, server, {
    available,
    reserved,
    reserveId: "defense_other_forts",
    incomePerClick,
  });
  if (!path || path.knowledge !== "known")
    return { ...budget, status: "unknown" as const };
  // This is the funded response with the full preparation budget.
  // Contestable does not imply a free path through the ICE.
  const prep = view.runnerNextTurnCreditClicks;
  if (
    observe &&
    prep !== undefined &&
    !path.rezSearchIncomplete &&
    !path.totalSelectedAgendaPointCost &&
    path.creditsAfterDefense >= reserved &&
    path.protection.runnerAccessSuccessProbability.numerator ===
      path.protection.runnerAccessSuccessProbability.denominator &&
    !visibleRunnerHeapBreakerPreparations(input).length
  ) {
    const income = visibleRunnerNextTurnPreparationCreditGain(
      view.opponent.rig,
      prep,
      incomePerClick,
    );
    const cashLeft = path.protection.runnerCreditsRemainingOnBestAccessPath;
    const cashSpent = view.opponent.credits + income - cashLeft;
    if (cashSpent >= 0)
      observe({
        rez: path.totalSelectedRezCost,
        preparationClicks: prep,
        income,
        cashSpent,
        cashLeft,
      });
  }
  if (
    path.fundedProtection &&
    path.totalSelectedAgendaPointCost === 0 &&
    path.protection.runnerAccessSuccessProbability.numerator === 0 &&
    path.creditsAfterDefense >= reserved
  ) {
    return {
      ...budget,
      status: "funded" as const,
      iceCredits: path.totalSelectedRezCost,
      payments: path.selectedRezCosts,
    };
  }
  if (
    path.minimumSatisfyingRezCost !== undefined &&
    !path.minimumSatisfyingRezCosts?.some((cost) => cost.agendaPoints) &&
    path.minimumSatisfyingRezCost + reserved > available
  )
    return {
      ...budget,
      status: "shortfall" as const,
      iceCredits: path.minimumSatisfyingRezCost,
      gap: path.minimumSatisfyingRezCost + reserved - available,
    };
  return {
    ...budget,
    status: path.rezSearchIncomplete
      ? ("unknown" as const)
      : ("contestable" as const),
  };
}

/** Main-phase consumer budget; only currently fundable protection is reserved. */
export function corpFundedCentralProtectionReserve(
  input: AiDecisionInput,
  leavingHqCardId?: string,
  competingAgendaPoints?: number,
): number {
  const { claims } = corpServerProtectionClaims(input, leavingHqCardId);
  const durableCredits = corpGeneralCredits(input.playerView.own);
  const competingTerminal =
    competingAgendaPoints !== undefined &&
    competingAgendaPoints >=
      input.playerView.agendaPointsToWin -
        input.playerView.opponent.agendaPoints;
  let reserve = 0;
  for (const claim of claims) {
    if (claim.serverId !== "hq" && claim.serverId !== "rd") continue;
    // Preparing an agenda's exact protected scoring route must not subordinate
    // that agenda to a lower-risk central. Score supplies facts, Defense ranks.
    if (
      competingAgendaPoints !== undefined &&
      ((competingTerminal && !claim.terminal) ||
        (competingTerminal === claim.terminal &&
          claim.expectedPoints <= competingAgendaPoints))
    )
      continue;
    if (reserve + claim.credits <= durableCredits) reserve += claim.credits;
  }
  return reserve;
}
