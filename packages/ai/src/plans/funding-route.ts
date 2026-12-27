import { settleCorpCreditGainDebt } from "@netgrid/engine";
import type { ActionSemanticCandidate } from "../action-semantic-candidate-types";
import type {
  CreditDemand,
  CreditDemandDeadline,
  CreditRestriction,
} from "./credit-demand";

export const FUNDING_ROUTE_SCHEMA_VERSION = "funding-route-v1" as const;

export type FundingRouteStatus =
  | "uncovered"
  | "covered_contingent"
  | "covered_guaranteed"
  | "funded"
  | "invalidated";
export type FundingRouteReliability = "guaranteed" | "contingent";
export type FundingRouteHorizon =
  | "same_turn"
  | "next_own_turn"
  | "within_three_own_turns";

export type FundingRouteStep = {
  stepId: string;
  kind: "legal_action" | "future_projection";
  actionId?: string;
  projectionId?: string;
  ownTurnOffset: 0 | 1 | 2 | 3;
  clickCost: number;
  creditCost: number;
  netLiquidCreditGain: number;
  creditRestriction: CreditRestriction;
  corpStandardCreditGain?: number;
  reliability: FundingRouteReliability;
  sourceDefinitionId?: number;
  evidence: string[];
};

export type FundingRoute = {
  schemaVersion: typeof FUNDING_ROUTE_SCHEMA_VERSION;
  routeId: string;
  demandId: string;
  status: FundingRouteStatus;
  reliability: FundingRouteReliability;
  horizon: FundingRouteHorizon;
  startingCredits: number;
  targetCredits: number;
  projectedCredits: number;
  projectedGeneralCredits: number;
  projectedGap: number;
  totalClickCost: number;
  steps: FundingRouteStep[];
  invalidationReasons: string[];
  evidence: string[];
};

export type FundingActionCandidate = Pick<
  ActionSemanticCandidate,
  | "actionId"
  | "actionType"
  | "sourceDefinitionId"
  | "sourceCardInstanceId"
  | "economyProjection"
>;

export type FutureFundingProjection = {
  projectionId: string;
  netLiquidCreditGain: number;
  clickCost: number;
  creditCost?: number;
  creditRestriction?: CreditRestriction;
  earliestOwnTurnOffset: 1 | 2 | 3;
  reliability: FundingRouteReliability;
  requiredCurrentActionId?: string;
  sourceDefinitionId?: number;
  evidence?: readonly string[];
};

export type SearchFundingRoutesParams = {
  demand: CreditDemand;
  candidates: readonly FundingActionCandidate[];
  remainingClicks: number;
  futureProjections?: readonly FutureFundingProjection[];
  paymentWindowSetups?: readonly PaymentWindowFundingSetup[];
  maxSteps?: number;
  maxRoutes?: number;
  /** Current Corp offers, with the Engine's outstanding standard-gain interception. */
  currentCorpCreditGainDebt?: number;
  /** These heads compete for one resource. A fresh decision must revalidate
   * the remaining offers after any one of them executes. */
  mutuallyExclusiveActions?: ReadonlySet<string>;
  /** The owning consumer can reject a credit-covered route whose other
   * quoted resources cannot support its same-turn conversion. */
  acceptRoute?: (route: FundingRoute) => boolean;
  /** The owning consumer may compare independently quoted collateral only
   * after the financial ordering and each step's resource costs are equal. */
  compareEquivalentRoutes?: (left: FundingRoute, right: FundingRoute) => number;
};

/** A quoted install followed by a single-use payment inside the bound run.
 * Its benefit is never liquid money for a preceding setup action. */
export type PaymentWindowFundingSetup = {
  actionId: string;
  sourceCardInstanceId: string;
  sourceDefinitionId: number;
  capabilityId: number;
  installClickCost: number;
  installCreditCost: number;
  activationCreditCost: number;
  netPaymentGain: number;
  evidence: string[];
};

export type FundingRouteSearchResult = {
  demand: CreditDemand;
  routes: FundingRoute[];
  bestRoute: FundingRoute;
  searchExhausted?: true;
  evidence: string[];
};

type RouteOption = {
  optionId: string;
  steps: FundingRouteStep[];
  currentTurnClickCost: number;
  eligibleCreditDelta: number;
  reliability: FundingRouteReliability;
  maximumTurnOffset: 0 | 1 | 2 | 3;
  maximumUses: number;
  completesDemandOnly?: boolean;
};

type SearchState = {
  steps: FundingRouteStep[];
  eligibleCredits: number;
  generalCredits: number;
  remainingClicks: number;
  reliability: FundingRouteReliability;
  maximumTurnOffset: 0 | 1 | 2 | 3;
  optionUseCounts: Map<string, number>;
  creditGainDebt?: number;
};

export function searchFundingRoutes(
  params: SearchFundingRoutesParams,
): FundingRouteSearchResult {
  if (params.demand.gap === 0) {
    const funded = routeFromState(params.demand, {
      steps: [],
      eligibleCredits: params.demand.currentCredits,
      generalCredits: params.demand.currentCredits,
      remainingClicks: wholeNonNegative(params.remainingClicks),
      reliability: "guaranteed",
      maximumTurnOffset: 0,
      optionUseCounts: new Map(),
    });
    return result(params.demand, [funded]);
  }

  const remainingClicks = wholeNonNegative(params.remainingClicks);
  const currentOptions = params.candidates
    .map(currentFundingOption)
    .filter((option): option is RouteOption => option !== undefined)
    .filter((option) => optionSupportsDemand(option, params.demand));
  const futureOptions = (params.futureProjections ?? [])
    .map((projection) =>
      futureFundingOption(projection, params.candidates, params.demand),
    )
    .filter((option): option is RouteOption => option !== undefined);
  const paymentOptions =
    params.demand.side === "runner" &&
    params.demand.purpose === "current_run" &&
    params.demand.acceptedCreditRestrictions.includes("restricted")
      ? (params.paymentWindowSetups ?? []).flatMap((setup) => {
          const candidate = params.candidates.find(
            (entry) =>
              entry.actionId === setup.actionId &&
              entry.sourceCardInstanceId === setup.sourceCardInstanceId &&
              entry.sourceDefinitionId === setup.sourceDefinitionId,
          );
          return candidate &&
            [
              setup.installClickCost,
              setup.installCreditCost,
              setup.activationCreditCost,
              setup.netPaymentGain,
            ].every((value) => Number.isSafeInteger(value) && value >= 0) &&
            setup.installClickCost > 0 &&
            setup.netPaymentGain > setup.installCreditCost
            ? [paymentWindowFundingOption(setup)]
            : [];
        })
      : [];
  const options = [...currentOptions, ...futureOptions, ...paymentOptions].sort(
    compareOptions,
  );
  const currentCorpSearch = params.currentCorpCreditGainDebt !== undefined;
  const freeSteps = options.reduce(
    (sum, option) =>
      sum + (option.currentTurnClickCost === 0 ? option.maximumUses : 0),
    0,
  );
  const maxSteps = currentCorpSearch
    ? remainingClicks + freeSteps
    : Math.max(1, Math.min(8, params.maxSteps ?? 4));
  const remainingGainUpperBound = (state: SearchState): number => {
    let freeGain = 0;
    let bestGainPerClick = 0;
    for (const option of options) {
      const available =
        option.maximumUses - (state.optionUseCounts.get(option.optionId) ?? 0);
      if (available <= 0) continue;
      if (option.currentTurnClickCost === 0)
        freeGain += available * option.eligibleCreditDelta;
      else
        bestGainPerClick = Math.max(
          bestGainPerClick,
          option.eligibleCreditDelta / option.currentTurnClickCost,
        );
    }
    return freeGain + Math.ceil(bestGainPerClick * state.remainingClicks);
  };
  const defaultRoutes = currentCorpSearch
    ? Math.max(8, currentOptions.length)
    : 8;
  const maxRoutes = Math.max(
    1,
    Math.min(32, params.maxRoutes ?? defaultRoutes),
  );
  const queue: SearchState[] = [
    {
      steps: [],
      eligibleCredits: params.demand.currentCredits,
      generalCredits: params.demand.currentCredits,
      remainingClicks,
      reliability: "guaranteed",
      maximumTurnOffset: 0,
      optionUseCounts: new Map(),
      ...(currentCorpSearch
        ? { creditGainDebt: params.currentCorpCreditGainDebt! }
        : {}),
    },
  ];
  const covered: FundingRoute[] = [];
  const visited = new Set<string>();

  let cursor = 0;
  let examined = 0;
  const expansionBudget = 8_192;
  while (
    cursor < queue.length &&
    covered.length < maxRoutes * 4 &&
    (!currentCorpSearch || examined < expansionBudget)
  ) {
    const state = queue[cursor++]!;
    if (state.steps.length >= maxSteps) continue;
    if (
      currentCorpSearch &&
      state.eligibleCredits + remainingGainUpperBound(state) <
        params.demand.targetCredits
    )
      continue;
    const exclusive = params.mutuallyExclusiveActions;
    const committed =
      exclusive?.size &&
      state.steps.some(
        (step) => step.actionId !== undefined && exclusive.has(step.actionId),
      )
        ? exclusive
        : undefined;
    for (const option of options) {
      const optionUseCount = state.optionUseCounts.get(option.optionId) ?? 0;
      if (optionUseCount >= option.maximumUses) continue;
      if (option.currentTurnClickCost > state.remainingClicks) continue;
      if (!deadlineAllows(params.demand.deadline, option.maximumTurnOffset)) {
        continue;
      }
      if (state.steps.length + option.steps.length > maxSteps) continue;
      if (option.completesDemandOnly && state.maximumTurnOffset > 0) continue;
      if (currentCorpSearch && examined >= expansionBudget) break;
      examined++;
      const actionId = option.steps.find(
        (step) => step.kind === "legal_action",
      )?.actionId;
      if (actionId && committed?.has(actionId)) continue;
      if (actionId && state.steps.some((step) => step.actionId === actionId)) {
        const repeatableFromSameOption =
          option.optionId === "action:" + actionId && optionUseCount > 0;
        if (!repeatableFromSameOption) continue;
      }
      const steps = [...state.steps, ...option.steps];
      if (state.maximumTurnOffset > 0)
        steps.sort((left, right) => left.ownTurnOffset - right.ownTurnOffset);
      const balance = fundingTimelineBalance(
        params.demand.currentCredits,
        steps,
        params.currentCorpCreditGainDebt,
      );
      if (
        !balance ||
        (option.completesDemandOnly &&
          balance.eligibleCredits < params.demand.targetCredits)
      )
        continue;
      const next: SearchState = {
        steps,
        ...balance,
        remainingClicks: state.remainingClicks - option.currentTurnClickCost,
        reliability:
          state.reliability === "guaranteed" &&
          option.reliability === "guaranteed"
            ? "guaranteed"
            : "contingent",
        maximumTurnOffset: Math.max(
          state.maximumTurnOffset,
          option.maximumTurnOffset,
        ) as 0 | 1 | 2 | 3,
        optionUseCounts: new Map(state.optionUseCounts).set(
          option.optionId,
          optionUseCount + 1,
        ),
      };
      const stateKey = searchStateKey(next);
      if (visited.has(stateKey)) continue;
      visited.add(stateKey);
      if (next.eligibleCredits >= params.demand.targetCredits) {
        const route = routeFromState(params.demand, next);
        if (params.acceptRoute === undefined || params.acceptRoute(route)) {
          covered.push(route);
          continue;
        }
      }
      if (!option.completesDemandOnly) queue.push(next);
    }
  }

  // Current Corp offers may consume different cards, layers or pools. The
  // financial ordering chooses a reference per first action, not the target.
  const routes = currentCorpSearch
    ? bestRoutesByHead(covered, params.compareEquivalentRoutes)
    : pruneDominatedRoutes(covered, params.compareEquivalentRoutes);
  if (routes.length === 0) {
    routes.push(uncoveredRoute(params.demand));
  }
  const outcome = result(
    params.demand,
    routes,
    params.compareEquivalentRoutes,
    maxRoutes,
  );
  return currentCorpSearch && examined >= expansionBudget
    ? {
        ...outcome,
        searchExhausted: true,
        evidence: [...outcome.evidence, "corp_funding_search_budget_exhausted"],
      }
    : outcome;
}

function bestRoutesByHead(
  covered: FundingRoute[],
  compare?: SearchFundingRoutesParams["compareEquivalentRoutes"],
): FundingRoute[] {
  const best = new Map<string, FundingRoute>();
  for (const route of covered) {
    const key = route.steps[0]!.stepId;
    const prior = best.get(key);
    if (!prior || compareRoutes(route, prior, compare) < 0)
      best.set(key, route);
  }
  return [...best.values()];
}

function paymentWindowFundingOption(
  setup: PaymentWindowFundingSetup,
): RouteOption {
  return {
    optionId: `payment_setup:${setup.sourceCardInstanceId}`,
    steps: [
      {
        stepId: `legal_action:${setup.actionId}`,
        kind: "legal_action",
        actionId: setup.actionId,
        ownTurnOffset: 0,
        clickCost: setup.installClickCost,
        creditCost: setup.installCreditCost,
        netLiquidCreditGain: -setup.installCreditCost,
        creditRestriction: "general",
        reliability: "guaranteed",
        sourceDefinitionId: setup.sourceDefinitionId,
        evidence: setup.evidence,
      },
      {
        stepId: `payment_window:${setup.sourceCardInstanceId}:${setup.capabilityId}`,
        kind: "future_projection",
        projectionId: String(setup.capabilityId),
        ownTurnOffset: 0,
        clickCost: 0,
        creditCost: setup.activationCreditCost,
        netLiquidCreditGain: setup.netPaymentGain,
        creditRestriction: "restricted",
        reliability: "guaranteed",
        sourceDefinitionId: setup.sourceDefinitionId,
        evidence: [
          ...setup.evidence,
          "payment_window_requires_current_engine_quote",
        ],
      },
    ],
    currentTurnClickCost: setup.installClickCost,
    eligibleCreditDelta: setup.netPaymentGain - setup.installCreditCost,
    reliability: "guaranteed",
    maximumTurnOffset: 0,
    maximumUses: 1,
    completesDemandOnly: true,
  };
}

export function creditDemandHardBlockerIsResolved(
  demand: CreditDemand,
  route: FundingRoute,
): boolean {
  if (demand.hardness !== "hard") {
    return route.status !== "uncovered" && route.status !== "invalidated";
  }
  return route.status === "funded" || route.status === "covered_guaranteed";
}

export function revalidateFundingRoute(
  route: FundingRoute,
  currentLegalActionIds: ReadonlySet<string>,
): FundingRoute {
  if (route.status === "funded" || route.status === "invalidated") {
    return route;
  }
  const missing = route.steps
    .filter(
      (step) =>
        step.kind === "legal_action" &&
        step.actionId !== undefined &&
        !currentLegalActionIds.has(step.actionId),
    )
    .map((step) => step.actionId!);
  if (missing.length === 0) return route;
  return {
    ...route,
    status: "invalidated",
    invalidationReasons: missing.map(
      (actionId) => `legal_action_unavailable:${actionId}`,
    ),
    evidence: [
      ...route.evidence,
      ...missing.map((actionId) => `route_invalidated:${actionId}`),
    ],
  };
}

export function pruneDominatedRoutes(
  routes: readonly FundingRoute[],
  compareEquivalentRoutes?: SearchFundingRoutesParams["compareEquivalentRoutes"],
): FundingRoute[] {
  return routes
    .filter(
      (route, index) =>
        !routes.some(
          (other, otherIndex) =>
            otherIndex !== index && routeDominates(other, route),
        ),
    )
    .sort((left, right) => compareRoutes(left, right, compareEquivalentRoutes));
}

function currentFundingOption(
  candidate: FundingActionCandidate,
): RouteOption | undefined {
  const projection = candidate.economyProjection;
  const netGain = projection?.netLiquidCreditGain;
  if (
    projection?.kind !== "immediate_liquid" ||
    projection.timing !== "immediate" ||
    netGain === undefined ||
    !Number.isSafeInteger(netGain) ||
    netGain <= 0 ||
    !isNonNegativeInteger(projection.clickCost) ||
    !isNonNegativeInteger(projection.creditCost)
  ) {
    return undefined;
  }
  const reliability =
    projection.reliability === "guaranteed" ? "guaranteed" : "contingent";
  const restriction =
    projection.creditRestriction === "general" ? "general" : "restricted";
  return {
    optionId: `action:${candidate.actionId}`,
    steps: [
      {
        stepId: `legal_action:${candidate.actionId}`,
        kind: "legal_action",
        actionId: candidate.actionId,
        ownTurnOffset: 0,
        clickCost: projection.clickCost,
        creditCost: projection.creditCost,
        netLiquidCreditGain: netGain,
        ...(projection.corpStandardCreditGain !== undefined
          ? { corpStandardCreditGain: projection.corpStandardCreditGain }
          : {}),
        creditRestriction: restriction,
        reliability,
        ...(candidate.sourceDefinitionId
          ? { sourceDefinitionId: candidate.sourceDefinitionId }
          : {}),
        evidence: [
          `legal_action:${candidate.actionId}`,
          ...projection.evidence,
        ],
      },
    ],
    currentTurnClickCost: projection.clickCost,
    eligibleCreditDelta: netGain,
    reliability,
    maximumTurnOffset: 0,
    maximumUses:
      projection.maxCurrentTurnUses ??
      (projection.repeatable === true ? Number.MAX_SAFE_INTEGER : 1),
  };
}

function futureFundingOption(
  projection: FutureFundingProjection,
  candidates: readonly FundingActionCandidate[],
  demand: CreditDemand,
): RouteOption | undefined {
  const netGain = projection.netLiquidCreditGain;
  if (
    !isNonNegativeInteger(netGain) ||
    netGain <= 0 ||
    !isNonNegativeInteger(projection.clickCost) ||
    !isNonNegativeInteger(projection.creditCost ?? 0) ||
    ![1, 2, 3].includes(projection.earliestOwnTurnOffset)
  )
    return undefined;
  const restriction = projection.creditRestriction ?? "general";
  if (!demand.acceptedCreditRestrictions.includes(restriction)) {
    return undefined;
  }
  const setupCandidate = projection.requiredCurrentActionId
    ? candidates.find(
        (candidate) =>
          candidate.actionId === projection.requiredCurrentActionId,
      )
    : undefined;
  if (projection.requiredCurrentActionId && !setupCandidate) return undefined;
  const setupProjection = setupCandidate?.economyProjection;
  if (
    setupCandidate &&
    (!setupProjection ||
      !isNonNegativeInteger(setupProjection.clickCost) ||
      !isNonNegativeInteger(setupProjection.creditCost))
  )
    return undefined;
  const setupStep: FundingRouteStep[] =
    setupCandidate && setupProjection
      ? [
          {
            stepId: `legal_action:${setupCandidate.actionId}`,
            kind: "legal_action",
            actionId: setupCandidate.actionId,
            ownTurnOffset: 0,
            clickCost: setupProjection.clickCost,
            creditCost: setupProjection.creditCost,
            netLiquidCreditGain: -setupProjection.creditCost,
            creditRestriction: "general",
            reliability:
              setupProjection?.reliability === "guaranteed"
                ? "guaranteed"
                : "contingent",
            ...(setupCandidate.sourceDefinitionId
              ? { sourceDefinitionId: setupCandidate.sourceDefinitionId }
              : {}),
            evidence: [
              `required_setup_action:${setupCandidate.actionId}`,
              ...(setupProjection?.evidence ?? []),
            ],
          },
        ]
      : [];
  const futureStep: FundingRouteStep = {
    stepId: `future_projection:${projection.projectionId}`,
    kind: "future_projection",
    projectionId: projection.projectionId,
    ownTurnOffset: projection.earliestOwnTurnOffset,
    clickCost: projection.clickCost,
    creditCost: projection.creditCost ?? 0,
    netLiquidCreditGain: netGain,
    creditRestriction: restriction,
    reliability: projection.reliability,
    ...(projection.sourceDefinitionId
      ? { sourceDefinitionId: projection.sourceDefinitionId }
      : {}),
    evidence: [
      `future_projection:${projection.projectionId}`,
      ...(projection.evidence ?? []),
    ],
  };
  const reliability =
    projection.reliability === "guaranteed" &&
    setupStep.every((step) => step.reliability === "guaranteed")
      ? "guaranteed"
      : "contingent";
  const setupCreditCost = setupStep.reduce(
    (sum, step) => sum + step.creditCost,
    0,
  );
  return {
    optionId: `projection:${projection.projectionId}`,
    steps: [...setupStep, futureStep],
    currentTurnClickCost: setupStep.reduce(
      (sum, step) => sum + step.clickCost,
      0,
    ),
    eligibleCreditDelta: netGain - setupCreditCost,
    reliability,
    maximumTurnOffset: projection.earliestOwnTurnOffset,
    maximumUses: 1,
  };
}

function optionSupportsDemand(
  option: RouteOption,
  demand: CreditDemand,
): boolean {
  return option.steps
    .filter((step) => step.netLiquidCreditGain > 0)
    .every((step) =>
      demand.acceptedCreditRestrictions.includes(step.creditRestriction),
    );
}

function routeFromState(
  demand: CreditDemand,
  state: SearchState,
): FundingRoute {
  const projectedGap = Math.max(
    0,
    demand.targetCredits - state.eligibleCredits,
  );
  const status: FundingRouteStatus =
    state.steps.length === 0
      ? "funded"
      : state.reliability === "guaranteed"
        ? "covered_guaranteed"
        : "covered_contingent";
  const signature =
    state.steps.map((step) => step.stepId).join("+") || "funded";
  return {
    schemaVersion: FUNDING_ROUTE_SCHEMA_VERSION,
    routeId: `${demand.demandId}:${signature}`,
    demandId: demand.demandId,
    status,
    reliability: state.reliability,
    horizon: horizonForOffset(state.maximumTurnOffset),
    startingCredits: demand.currentCredits,
    targetCredits: demand.targetCredits,
    projectedCredits: state.eligibleCredits,
    projectedGeneralCredits: state.generalCredits,
    projectedGap,
    totalClickCost: state.steps.reduce((sum, step) => sum + step.clickCost, 0),
    steps: state.steps,
    invalidationReasons: [],
    evidence: [
      `funding_route_status:${status}`,
      `funding_route_reliability:${state.reliability}`,
      `funding_route_horizon:${horizonForOffset(state.maximumTurnOffset)}`,
      `funding_route_projected_credits:${state.eligibleCredits}`,
      `funding_route_projected_general_credits:${state.generalCredits}`,
      `funding_route_projected_gap:${projectedGap}`,
    ],
  };
}

export function uncoveredFundingRouteId(demandId: string): string {
  return `${demandId}:uncovered`;
}

function uncoveredRoute(demand: CreditDemand): FundingRoute {
  return {
    schemaVersion: FUNDING_ROUTE_SCHEMA_VERSION,
    routeId: uncoveredFundingRouteId(demand.demandId),
    demandId: demand.demandId,
    status: "uncovered",
    reliability: "contingent",
    horizon: "same_turn",
    startingCredits: demand.currentCredits,
    targetCredits: demand.targetCredits,
    projectedCredits: demand.currentCredits,
    projectedGeneralCredits: demand.currentCredits,
    projectedGap: demand.gap,
    totalClickCost: 0,
    steps: [],
    invalidationReasons: [],
    evidence: [
      "funding_route_status:uncovered",
      `funding_route_projected_gap:${demand.gap}`,
    ],
  };
}

function result(
  demand: CreditDemand,
  routes: FundingRoute[],
  compareEquivalentRoutes?: SearchFundingRoutesParams["compareEquivalentRoutes"],
  maxRoutes = routes.length,
): FundingRouteSearchResult {
  const sorted = routes
    .sort((left, right) => compareRoutes(left, right, compareEquivalentRoutes))
    .slice(0, maxRoutes);
  return {
    demand,
    routes: sorted,
    bestRoute: sorted[0]!,
    evidence: [
      `funding_route_count:${sorted.length}`,
      `funding_route_best_status:${sorted[0]!.status}`,
      `funding_route_best_id:${sorted[0]!.routeId}`,
    ],
  };
}

function routeDominates(left: FundingRoute, right: FundingRoute): boolean {
  const noWorse =
    statusRank(left.status) >= statusRank(right.status) &&
    reliabilityRank(left.reliability) >= reliabilityRank(right.reliability) &&
    horizonRank(left.horizon) <= horizonRank(right.horizon) &&
    left.totalClickCost <= right.totalClickCost &&
    left.steps.length <= right.steps.length &&
    left.projectedCredits >= right.projectedCredits &&
    left.projectedGeneralCredits >= right.projectedGeneralCredits;
  const strictlyBetter =
    statusRank(left.status) > statusRank(right.status) ||
    reliabilityRank(left.reliability) > reliabilityRank(right.reliability) ||
    horizonRank(left.horizon) < horizonRank(right.horizon) ||
    left.totalClickCost < right.totalClickCost ||
    left.steps.length < right.steps.length ||
    left.projectedCredits > right.projectedCredits ||
    left.projectedGeneralCredits > right.projectedGeneralCredits;
  return noWorse && strictlyBetter;
}

function compareRoutes(
  left: FundingRoute,
  right: FundingRoute,
  compareEquivalentRoutes?: SearchFundingRoutesParams["compareEquivalentRoutes"],
): number {
  const financialOrder =
    coverageRank(right.status) - coverageRank(left.status) ||
    horizonRank(left.horizon) - horizonRank(right.horizon) ||
    left.totalClickCost - right.totalClickCost ||
    left.steps.length - right.steps.length ||
    reliabilityRank(right.reliability) - reliabilityRank(left.reliability) ||
    right.projectedCredits - left.projectedCredits ||
    right.projectedGeneralCredits - left.projectedGeneralCredits ||
    compareFrontLoadedLiquidGain(left, right);
  if (financialOrder !== 0) return financialOrder;
  const equalStepCosts =
    left.projectedGeneralCredits === right.projectedGeneralCredits &&
    left.steps.every((step, index) => {
      const other = right.steps[index]!;
      return (
        step.clickCost === other.clickCost &&
        step.creditCost === other.creditCost &&
        step.ownTurnOffset === other.ownTurnOffset &&
        step.creditRestriction === other.creditRestriction &&
        step.reliability === other.reliability
      );
    });
  return (
    (equalStepCosts ? compareEquivalentRoutes?.(left, right) : undefined) ||
    left.routeId.localeCompare(right.routeId)
  );
}

function compareFrontLoadedLiquidGain(
  left: FundingRoute,
  right: FundingRoute,
): number {
  const sharedLength = Math.min(left.steps.length, right.steps.length);
  for (let index = 0; index < sharedLength; index += 1) {
    const gainDifference =
      right.steps[index]!.netLiquidCreditGain -
      left.steps[index]!.netLiquidCreditGain;
    if (gainDifference !== 0) return gainDifference;
  }
  return 0;
}

function compareOptions(left: RouteOption, right: RouteOption): number {
  return (
    reliabilityRank(right.reliability) - reliabilityRank(left.reliability) ||
    left.maximumTurnOffset - right.maximumTurnOffset ||
    right.eligibleCreditDelta - left.eligibleCreditDelta ||
    left.currentTurnClickCost - right.currentTurnClickCost ||
    left.optionId.localeCompare(right.optionId)
  );
}

function searchStateKey(state: SearchState): string {
  return [
    state.eligibleCredits,
    state.generalCredits,
    state.remainingClicks,
    state.reliability,
    state.maximumTurnOffset,
    state.creditGainDebt,
    [...state.optionUseCounts.entries()]
      .sort(([left], [right]) => left.localeCompare(right))
      .map(([optionId, count]) => `${optionId}:${count}`)
      .join(","),
    state.steps.map((step) => step.stepId).join(","),
  ].join("|");
}

function deadlineAllows(
  deadline: CreditDemandDeadline,
  turnOffset: 0 | 1 | 2 | 3,
): boolean {
  switch (deadline) {
    case "before_current_plan_action":
    case "end_of_current_turn":
      return turnOffset === 0;
    case "start_of_next_own_turn":
      return turnOffset <= 1;
    case "within_three_own_turns":
      return turnOffset <= 3;
  }
}

function horizonForOffset(turnOffset: 0 | 1 | 2 | 3): FundingRouteHorizon {
  if (turnOffset === 0) return "same_turn";
  if (turnOffset === 1) return "next_own_turn";
  return "within_three_own_turns";
}

function statusRank(status: FundingRouteStatus): number {
  switch (status) {
    case "funded":
      return 4;
    case "covered_guaranteed":
      return 3;
    case "covered_contingent":
      return 2;
    case "uncovered":
      return 1;
    case "invalidated":
      return 0;
  }
}

function coverageRank(status: FundingRouteStatus): number {
  switch (status) {
    case "funded":
      return 3;
    case "covered_guaranteed":
    case "covered_contingent":
      return 2;
    case "uncovered":
      return 1;
    case "invalidated":
      return 0;
  }
}

function reliabilityRank(reliability: FundingRouteReliability): number {
  return reliability === "guaranteed" ? 1 : 0;
}

function horizonRank(horizon: FundingRouteHorizon): number {
  switch (horizon) {
    case "same_turn":
      return 0;
    case "next_own_turn":
      return 1;
    case "within_three_own_turns":
      return 2;
  }
}

function fundingTimelineBalance(
  start: number,
  steps: readonly FundingRouteStep[],
  creditGainDebt = 0,
) {
  let eligibleCredits = start;
  let generalCredits = start;
  for (const step of steps) {
    if (step.creditCost > generalCredits) return undefined;
    const settlement =
      step.corpStandardCreditGain === undefined
        ? undefined
        : settleCorpCreditGainDebt(step.corpStandardCreditGain, creditGainDebt);
    if (settlement) creditGainDebt = settlement.remainingDebt;
    const intercepted = settlement?.intercepted ?? 0;
    eligibleCredits += step.netLiquidCreditGain - intercepted;
    generalCredits +=
      step.creditRestriction === "general"
        ? step.netLiquidCreditGain - intercepted
        : -step.creditCost;
    if (
      !isNonNegativeInteger(eligibleCredits) ||
      !isNonNegativeInteger(generalCredits)
    )
      return undefined;
  }
  return { eligibleCredits, generalCredits, creditGainDebt };
}

function isNonNegativeInteger(value: number): boolean {
  return Number.isSafeInteger(value) && value >= 0;
}

function wholeNonNegative(value: number): number {
  return Number.isFinite(value) ? Math.max(0, Math.floor(value)) : 0;
}
