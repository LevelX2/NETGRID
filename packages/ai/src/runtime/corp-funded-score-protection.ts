import {
  parseOptionalCardDefinitionIdCsv,
  validOptionalRezModifierDefinitionIds,
} from "../card-definition-id-input";
import {
  readPostInstallFortForRezPlanning,
  readPostInstallRezQuoteDomain,
  type PostInstallFortQuoteFailureReason,
} from "../corp/defense/post-install-fort-run-quote";
import {
  readPostInstallSourceRezBranches,
  type CompleteSourceRezBranchesQuote,
  type SourceRezBranchesFailureReason,
} from "../corp/defense/post-install-source-rez-branches";
import {
  traceComparisonIsSuccessful,
  traceCorpBaseStrength,
} from "@netgrid/engine";
import type { PublicHeapBreakerPreparation } from "./corp-public-heap-breaker-preparation";
import { conditionalBreakerStrengthModifier } from "../actions/conditional-breaker-strength-facts";
import { planningCardFactsByDefinitionId } from "@netgrid/cards/planning";
import {
  traceSuccessEndsRun,
  type CorpIceInstallChoiceQuote,
  type LegalAction,
  type PlayerView,
  type ServerId,
  type VisibleCard,
  type VisibleCorpRezCostQuote,
  type VisibleEffectiveIceRunQuote,
  type VisibleVariableCorpRezCostParameter,
} from "@netgrid/shared";
import { corpIcePlacementActionCostAgreementFact } from "./corp-ice-placement/corp-ice-placement-costs";
import {
  assessCorpScoreProtection,
  compareExactProbabilities,
  corpVisibleSingleSubroutineIsUnbreakable,
  type CorpAccessPathLedger,
  type CorpScoreProtectionIceInput,
  type ExactProbability,
  type KnownCorpScoreProtectionAssessment,
} from "./corp-score-protection-assessment";
import type { RemoteProtectionTarget } from "../remote-doctrine-profile";

export type CorpProtectionObjective =
  | Readonly<{
      kind: "score_access_probability";
      maximumRunnerAccessSuccessProbability: ExactProbability;
    }>
  | Readonly<{
      kind: "remote_protection_band";
      targetBand: RemoteProtectionTarget;
      policyVersion: string;
    }>;

export type CorpFundedAndStagedRouteSelection<T> = Readonly<{
  funded?: T;
  staged?: T;
  minimumSatisfying?: T;
}>;

export function selectCorpFundedAndStagedProtectionRoutes<T>(
  params: Readonly<{
    routes: readonly T[];
    availableRezCredits: number;
    totalRezCost: (route: T) => number;
    satisfiesObjective: (route: T) => boolean;
    compareSatisfying: (left: T, right: T) => number;
    compareProgress: (left: T, right: T) => number;
    preferAffordableProgress?: (route: T) => boolean;
  }>,
): CorpFundedAndStagedRouteSelection<T> {
  let minimumSatisfying: T | undefined;
  let fundedSatisfying: T | undefined;
  let affordableProgress: T | undefined;
  let preferredProgress: T | undefined;
  let stagedProgress: T | undefined;
  for (const route of params.routes) {
    const affordable = params.totalRezCost(route) <= params.availableRezCredits;
    if (params.satisfiesObjective(route)) {
      if (
        minimumSatisfying === undefined ||
        params.compareSatisfying(route, minimumSatisfying) < 0
      )
        minimumSatisfying = route;
      if (
        affordable &&
        (fundedSatisfying === undefined ||
          params.compareSatisfying(route, fundedSatisfying) < 0)
      )
        fundedSatisfying = route;
      continue;
    }
    if (
      stagedProgress === undefined ||
      params.compareProgress(route, stagedProgress) < 0
    )
      stagedProgress = route;
    if (!affordable) continue;
    if (
      affordableProgress === undefined ||
      params.compareProgress(route, affordableProgress) < 0
    )
      affordableProgress = route;
    if (
      params.preferAffordableProgress?.(route) &&
      (preferredProgress === undefined ||
        params.compareProgress(route, preferredProgress) < 0)
    )
      preferredProgress = route;
  }
  const funded = fundedSatisfying ?? preferredProgress ?? affordableProgress;
  const staged = minimumSatisfying ?? stagedProgress;
  return {
    ...(funded ? { funded } : {}),
    ...(staged ? { staged } : {}),
    ...(minimumSatisfying ? { minimumSatisfying } : {}),
  };
}

export type CorpScoreReserveCredit = Readonly<{
  reserveId: string;
  credits: number;
}>;

export type CorpScoreReserve = Readonly<{
  creditBreakdown: readonly CorpScoreReserveCredit[];
  hardClickReserve: number;
}>;

/** The current and rez bills still need cash. Only the matching agenda's
 * advancement reserve can move one credit to its following Corp turn. */
export function reserveOneAdvanceCreditNextCorpTurn(
  reserve: CorpScoreReserve,
  agendaInstanceId: string,
): CorpScoreReserve {
  return {
    ...reserve,
    creditBreakdown: reserve.creditBreakdown.map((item) =>
      item.reserveId === `remaining_advancement:${agendaInstanceId}`
        ? { ...item, credits: item.credits - 1 }
        : item,
    ),
  };
}

export type CorpFundedScoreProtectionIceInput = CorpScoreProtectionIceInput &
  Readonly<{
    effectiveRezCostQuote?: VisibleCorpRezCostQuote;
    effectivePostRezRunQuote?: NonNullable<
      VisibleCard["effectivePostRezRunQuote"]
    >;
  }>;

export type CorpSelectedRezCost = Readonly<{
  iceInstanceId: string;
  iceDefinitionId: number;
  credits: number;
  agendaPoints?: number;
  source: "engine_rez_cost_quote";
  variableRezChoice?:
    | Readonly<{
        kind: "x_strength";
        value: number;
      }>
    | Readonly<{ kind: "x_counters"; value: number }>
    | Readonly<{
        kind: "paid_end_the_run_subroutines";
        subroutineCount: number;
      }>
    | Readonly<{
        kind: "alternate_subtype";
        selectedSubtypes: readonly string[];
      }>;
}>;

type CorpFundedScoreProtectionAssessmentBase = Readonly<{
  availableCorpCredits: number;
  availableCorpClicks: number;
  availableCorpAgendaPoints: number;
  totalScoreReserveCredits: number;
  hardClickReserve: number;
  fundedProtection: boolean;
  evidence: readonly string[];
}>;

export type KnownCorpFundedScoreProtectionAssessment =
  CorpFundedScoreProtectionAssessmentBase &
    Readonly<{
      knowledge: "known";
      scoreReserveFingerprint: string;
      protection: KnownCorpScoreProtectionAssessment;
      selectedRezCosts: readonly CorpSelectedRezCost[];
      totalSelectedRezCost: number;
      totalSelectedAgendaPointCost: number;
      creditsAfterDefense: number;
      agendaPointsAfterDefense: number;
      clicksAfterDefense: number;
      preservesScoreCreditReserve: boolean;
      preservesHardClickReserve: boolean;
      rezSearchIncomplete?: true;
      minimumSatisfyingRezCost?: number;
      minimumSatisfyingRezCosts?: readonly CorpSelectedRezCost[];
      minimumSatisfyingProtection?: KnownCorpScoreProtectionAssessment;
      minimumAdditionalCreditsToSatisfy?: number;
      minimumAdditionalClicksToSatisfy?: number;
    }>;

export type UnknownCorpFundedScoreProtectionAssessment =
  CorpFundedScoreProtectionAssessmentBase &
    Readonly<{
      knowledge: "unknown";
      fundedProtection: false;
      unknownReason:
        | "invalid_resource_amount"
        | "invalid_score_reserve"
        | "duplicate_score_reserve_component"
        | "duplicate_ice_instance"
        | "missing_rez_cost_quote"
        | "incomplete_rez_cost_quote"
        | "rez_cost_quote_drift"
        | "missing_post_rez_run_quote"
        | "post_rez_run_quote_drift"
        | "unsupported_mandatory_rez_cost"
        | "unsupported_variable_rez_effect"
        | "search_space_exceeded"
        | "subset_assessment_unknown"
        | "agenda_install_projection_unknown";
    }>;

export type CorpFundedScoreProtectionAssessment =
  | KnownCorpFundedScoreProtectionAssessment
  | UnknownCorpFundedScoreProtectionAssessment;

export type CorpBestFundedScoreProtectionInput = Readonly<{
  /** Conditional fort stress only. Pay the first encounter before omitting its effects. */
  bypassFirstEncounter?: true;
  traceAccessUpperBound?: true;
  /** A shared reservation may withhold a physical ICE from this window.
   * Keep the installed path intact, including outer ICE geometry. */
  eligibleRezSources?: ReadonlySet<string>;
  serverIce: readonly CorpFundedScoreProtectionIceInput[];
  serverRoot?: readonly VisibleCard[];
  installSourceCardId?: string;
  preferPostInstallSourceProgress?: boolean;
  requireCompleteRezAssessment?: true;
  /** Current approach only. A skipped-outer quote alone cannot be combined
   * with paying that outer ICE. Independent branches require a separate Engine proof. */
  currentRunContinuation?: Readonly<{
    runId: number;
    targetServerId: string;
    currentIceIndex: number;
    composition?: PlayerView["servers"][number]["corpApproachRezComposition"];
  }>;
  runnerRig: readonly VisibleCard[];
  runnerDeckCount?: number;
  runnerSetAside?: readonly VisibleCard[];
  runnerMemoryUsed?: number;
  runnerMemoryLimit?: number;
  runnerPreparationCreditClicks?: number;
  runnerCreditPoolHorizon?: "current" | "next_runner_turn" | "depleted";
  runnerActionsAfterRunStart?: number;
  runnerPublicPreparedBreakers?: readonly PublicHeapBreakerPreparation[];
  runnerCredits: number;
  runnerRunOnlyCredits?: number;
  targetServerId: VisibleCorpRezCostQuote["targetServerId"];
  observedAtStateVersion: number;
  availableCorpCredits: number;
  availableCorpClicks: number;
  availableCorpAgendaPoints: number;
  scoreReserve: CorpScoreReserve;
  maximumRunnerAccessSuccessProbability: ExactProbability;
}>;

export type CorpFundedRemoteAccessRiskNeed = Readonly<{
  needId: string;
  parentProjectId: string;
  targetServerId: VisibleCorpRezCostQuote["targetServerId"];
  observedAtStateVersion: number;
  objective: Readonly<{
    kind: "funded_remote_access_risk";
    maximumRunnerAccessSuccessProbability: ExactProbability;
    policySource: string;
  }>;
  scoreReserve: CorpScoreReserve;
  baseline: CorpFundedScoreProtectionAssessment;
  /** Conditional agenda transition; baseline above remains the current-frame
   * contract used by Defense to price an executable preparation provider. */
  agendaInstallProtection?: Readonly<{
    actionId: string;
    observedAtStateVersion: number;
    assessment: CorpFundedScoreProtectionAssessment;
  }>;
}>;

export function corpFundedScoreProtectionCertifiesBinding(params: {
  need: CorpFundedRemoteAccessRiskNeed | undefined;
  expectedParentProjectId: string;
  expectedTargetServerId: string | undefined;
  observedAtStateVersion: number;
}): boolean {
  const {
    need,
    expectedParentProjectId,
    expectedTargetServerId,
    observedAtStateVersion,
  } = params;
  return (
    need !== undefined &&
    expectedTargetServerId !== undefined &&
    need.parentProjectId === expectedParentProjectId &&
    need.targetServerId === expectedTargetServerId &&
    need.observedAtStateVersion === observedAtStateVersion &&
    need.baseline.knowledge === "known" &&
    need.baseline.fundedProtection &&
    need.baseline.protection.protectsScore
  );
}

type CorpFundedIceInstallRouteBase = Readonly<{
  actionId: string;
  sourceCardInstanceId?: string;
  sourceDefinitionId?: number;
  targetServerId?: string;
  before: CorpFundedScoreProtectionAssessment;
  effect: "unknown" | "no_progress" | "progress" | "satisfied";
  evidence: readonly string[];
}>;

export type KnownCorpFundedIceInstallRouteProjection =
  CorpFundedIceInstallRouteBase &
    Readonly<{
      knowledge: "known";
      effect: "no_progress" | "progress" | "satisfied";
      certifiedZeroBidTraceStopId?: string;
      sourceCardInstanceId: string;
      sourceDefinitionId: number;
      targetServerId: string;
      after: KnownCorpFundedScoreProtectionAssessment;
      installCredits: number;
      installClicks: number;
      installCostSource:
        | "legal_action_agreed_projection"
        | "engine_choice_agreed_projection";
      selectedRezCosts: readonly CorpSelectedRezCost[];
      creditsAfterDefense: number;
      clicksAfterDefense: number;
      preservesScoreCreditReserve: boolean;
      preservesHardClickReserve: boolean;
      preservesReserves: boolean;
      funded: boolean;
    }>;

export type UnknownCorpFundedIceInstallRouteProjection =
  CorpFundedIceInstallRouteBase &
    Readonly<{
      knowledge: "unknown";
      effect: "unknown";
      /** Explain the failed certificate separately from the route verdict. */
      quoteFailure?: { source: "engine" | "reserve"; reason: string };
      unknownReason:
        | "baseline_unknown"
        | "baseline_drift"
        | "reserve_drift"
        | "objective_drift"
        | "state_version_drift"
        | "invalid_install_action"
        | "source_binding_drift"
        | "unknown_source_definition"
        | "post_install_rez_quote_unknown"
        | "post_install_rez_quote_drift"
        | "unsupported_mandatory_rez_cost"
        | "target_server_drift"
        | "install_cost_unknown"
        | "install_cost_drift"
        | "install_payload_cost_drift"
        | "insufficient_action_resources"
        | "after_assessment_unknown"
        | PostInstallFortQuoteFailureReason
        | SourceRezBranchesFailureReason
        | "post_install_source_rez_reserve_frame_unavailable";
    }>;

export type CorpFundedIceInstallRouteProjection =
  | KnownCorpFundedIceInstallRouteProjection
  | UnknownCorpFundedIceInstallRouteProjection;

export type CorpFundedIceInstallRouteInput = Readonly<{
  need: CorpFundedRemoteAccessRiskNeed;
  action: LegalAction;
  choiceInstall?: CorpIceInstallChoiceQuote;
  currentStateVersion: number;
  currentCorpCredits: number;
  currentCorpClicks: number;
  currentCorpAgendaPoints: number;
  visibleCorpHand: readonly VisibleCard[];
  currentServer?: Readonly<{
    id: string;
    ice: readonly CorpFundedScoreProtectionIceInput[];
    root?: readonly VisibleCard[];
  }>;
  runnerRig: readonly VisibleCard[];
  runnerDeckCount?: number;
  runnerSetAside?: readonly VisibleCard[];
  runnerMemoryUsed?: number;
  runnerMemoryLimit?: number;
  runnerPreparationCreditClicks?: number;
  runnerCreditPoolHorizon?: "current" | "next_runner_turn";
  runnerPublicPreparedBreakers?: readonly PublicHeapBreakerPreparation[];
  runnerCredits: number;
  runnerRunOnlyCredits?: number;
  projectedInstallCredits: number;
  projectedInstallClicks: number;
  terminalOffServerTraceBudget?: Readonly<{
    runnerCredits: number;
    runnerMaximumTraceStrength: number;
  }>;
  preferPostInstallSourceProgress?: boolean;
}>;

type RezCandidate = Readonly<{
  ice: CorpFundedScoreProtectionIceInput;
  selectedCost: CorpSelectedRezCost;
}>;

type EnumeratedAssessment = Readonly<{
  protection: KnownCorpScoreProtectionAssessment;
  selectedRezCosts: readonly CorpSelectedRezCost[];
  totalRezCost: number;
  totalAgendaPointCost: number;
}>;

const MAX_REZ_ASSESSMENTS = 4096;

type CompleteRezQuoteRead =
  | Readonly<{ status: "unavailable_current_run_projection" }>
  | Readonly<{
      status: "known";
      definitionId: number;
      options: readonly CertifiedFundedRezOption[];
    }>
  | Readonly<{
      status: "unknown";
      reason:
        | "missing_rez_cost_quote"
        | "incomplete_rez_cost_quote"
        | "rez_cost_quote_drift"
        | "missing_post_rez_run_quote"
        | "post_rez_run_quote_drift"
        | "unsupported_mandatory_rez_cost"
        | "unsupported_variable_rez_effect";
    }>;

type CertifiedFundedRezOption = Readonly<{
  finalCredits: number;
  mandatoryAgendaPoints: number;
  projectedIce: CorpFundedScoreProtectionIceInput;
  variableRezChoice?: CorpSelectedRezCost["variableRezChoice"];
}>;

type PostInstallRezQuoteRead =
  | Readonly<{
      status: "known";
      quote: Extract<
        VisibleCorpRezCostQuote,
        { context: "post_install"; complete: true }
      >;
    }>
  | Readonly<{
      status: "unknown";
      reason:
        | "post_install_rez_quote_unknown"
        | "post_install_rez_quote_drift"
        | "unsupported_mandatory_rez_cost";
    }>;

export function assessBestFundedCorpScoreProtection(
  input: CorpBestFundedScoreProtectionInput,
  // Optional local trace. A rejected subset never changes a certified quote.
  unknownSubsetEvidence?: Set<string>,
  accessPaths?: CorpAccessPathLedger,
): CorpFundedScoreProtectionAssessment {
  const objective: Extract<
    CorpProtectionObjective,
    { kind: "score_access_probability" }
  > = {
    kind: "score_access_probability",
    maximumRunnerAccessSuccessProbability:
      input.maximumRunnerAccessSuccessProbability,
  };
  const resourcesValid =
    nonNegativeSafeInteger(input.availableCorpCredits) &&
    nonNegativeSafeInteger(input.availableCorpClicks) &&
    nonNegativeSafeInteger(input.availableCorpAgendaPoints) &&
    nonNegativeSafeInteger(input.runnerCredits) &&
    nonNegativeSafeInteger(input.observedAtStateVersion) &&
    typeof input.targetServerId === "string" &&
    input.targetServerId.length > 0;
  if (!resourcesValid) {
    return unknownFundedAssessment(input, "invalid_resource_amount", 0, [
      "fundedScoreProtectionKnown:false",
      "invalidResourceAmount:true",
    ]);
  }
  const reserve = normalizeScoreReserve(input.scoreReserve);
  if (reserve.status === "unknown") {
    return unknownFundedAssessment(input, reserve.reason, 0, [
      "fundedScoreProtectionKnown:false",
      `scoreReserveInvalid:${reserve.reason}`,
    ]);
  }
  const instanceIds = input.serverIce.map((ice) => ice.instanceId);
  if (new Set(instanceIds).size !== instanceIds.length) {
    return unknownFundedAssessment(
      input,
      "duplicate_ice_instance",
      reserve.totalCredits,
      ["fundedScoreProtectionKnown:false", "duplicateIceInstance:true"],
    );
  }
  const postInstallQuoteCardIds = input.serverIce.flatMap((ice) =>
    ice.effectiveRezCostQuote?.context === "post_install"
      ? [ice.instanceId]
      : [],
  );
  if (
    (input.installSourceCardId === undefined &&
      postInstallQuoteCardIds.length > 0) ||
    (postInstallQuoteCardIds.length > 0 &&
      (postInstallQuoteCardIds.length !== 1 ||
        postInstallQuoteCardIds[0] !== input.installSourceCardId)) ||
    (input.installSourceCardId !== undefined &&
      !input.serverIce.some(
        (ice) => ice.instanceId === input.installSourceCardId,
      ))
  ) {
    return unknownFundedAssessment(
      input,
      "rez_cost_quote_drift",
      reserve.totalCredits,
      [
        "fundedScoreProtectionKnown:false",
        "postInstallRezQuoteScopeDrift:true",
      ],
    );
  }

  const continuation = input.currentRunContinuation;
  if (
    continuation &&
    (!nonNegativeSafeInteger(continuation.runId) ||
      continuation.targetServerId !== input.targetServerId ||
      continuation.currentIceIndex !== input.serverIce.length - 1)
  )
    return unknownFundedAssessment(
      input,
      "post_rez_run_quote_drift",
      reserve.totalCredits,
      ["currentRunContinuationBindingDrift:true"],
    );
  const unavailableRezIds: string[] = [];
  const candidates: RezCandidate[] = [];
  for (const ice of input.serverIce) {
    if (ice.rezzed === true) continue;
    const quote = readCompleteFundedRezQuote(ice, input);
    if (quote.status === "unavailable_current_run_projection") {
      unavailableRezIds.push(ice.instanceId);
      continue;
    }
    if (quote.status === "unknown") {
      return unknownFundedAssessment(
        input,
        quote.reason,
        reserve.totalCredits,
        [
          "fundedScoreProtectionKnown:false",
          `rezCostQuoteKnown:false`,
          `rezCostQuoteReason:${quote.reason}`,
          `iceInstanceId:${ice.instanceId}`,
        ],
      );
    }
    if (
      input.eligibleRezSources &&
      !input.eligibleRezSources.has(ice.instanceId)
    )
      continue;
    for (const option of quote.options) {
      candidates.push({
        ice: option.projectedIce,
        selectedCost: {
          iceInstanceId: ice.instanceId,
          iceDefinitionId: quote.definitionId,
          credits: option.finalCredits,
          agendaPoints: option.mandatoryAgendaPoints,
          source: "engine_rez_cost_quote",
          ...(option.variableRezChoice
            ? { variableRezChoice: option.variableRezChoice }
            : {}),
        },
      });
    }
  }
  const availableRezCredits = Math.max(
    0,
    input.availableCorpCredits - reserve.totalCredits,
  );
  const knownAssessments: EnumeratedAssessment[] = [];
  const unknownSubsetReasons = new Set<string>();
  let unknownSubsetCount = 0;
  let minimumWitness: EnumeratedAssessment | undefined;
  let fundedWitness: EnumeratedAssessment | undefined;
  const selections = enumerateRezSelections(
    rezCandidateGroups(candidates),
    (totalRezCost, totalAgendaPointCost, size) => {
      if (totalAgendaPointCost > input.availableCorpAgendaPoints) return true;
      if (
        input.requireCompleteRezAssessment ||
        !minimumWitness ||
        !fundedWitness
      )
        return false;
      // Future selections only add nonnegative credit and agenda-point costs.
      // If they cannot improve either satisfying witness, no progress route
      // can replace these winners. Keep equivalent costs for the exact tie.
      const costs = (witness: EnumeratedAssessment) =>
        totalAgendaPointCost - witness.totalAgendaPointCost ||
        totalRezCost - witness.totalRezCost ||
        size - witness.selectedRezCosts.length;
      return (
        costs(minimumWitness) > 0 &&
        (totalRezCost > availableRezCredits || costs(fundedWitness) > 0)
      );
    },
  );
  // A skip quote cannot be spent alongside its outer ICE unless the
  // Engine certified the whole remaining stack for this approach.
  const proof = continuation?.composition;
  const certified =
    proof &&
    proof.stateVersion === input.observedAtStateVersion &&
    proof.serverId === input.targetServerId &&
    proof.runId === continuation.runId &&
    proof.layers.length === input.serverIce.length &&
    proof.layers.every((layer, i) => {
      const card = input.serverIce[i]!;
      if (layer.ice !== card.instanceId) return false;
      if (card.rezzed) return layer.credits === null;
      const price = card.effectiveRezCostQuote;
      return (
        price?.complete &&
        price.costKind === "fixed" &&
        price.finalCredits === layer.credits
      );
    });
  let assessedSubsets = 0;
  let rezSearchIncomplete = false;
  let provedOptimalWithoutRez = false;
  for (const selection of selections) {
    if (assessedSubsets++ === MAX_REZ_ASSESSMENTS) {
      rezSearchIncomplete = true;
      break;
    }
    const selectedById = new Map(
      selection.map((candidate) => [candidate.ice.instanceId, candidate.ice]),
    );
    const independent =
      certified &&
      selection.every(
        ({ selectedCost: cost }) =>
          !cost.agendaPoints &&
          !cost.variableRezChoice &&
          proof.layers.some(
            (l) => l.ice === cost.iceInstanceId && l.credits === cost.credits,
          ),
      );
    if (
      !independent &&
      selection.some(
        ({ ice }) =>
          ice.effectivePostRezRunQuote?.complete &&
          ice.effectivePostRezRunQuote.unrezzedOuterContinuation?.skippedIceIds.some(
            (id) => selectedById.has(id),
          ),
      )
    )
      continue;
    const selectedRezCosts = selection.map(
      (candidate) => candidate.selectedCost,
    );
    const totalRezCost = selectedRezCosts.reduce(
      (sum, cost) => sum + cost.credits,
      0,
    );
    const totalAgendaPointCost = selectedRezCosts.reduce(
      (sum, cost) => sum + (cost.agendaPoints ?? 0),
      0,
    );
    if (
      !Number.isSafeInteger(totalRezCost) ||
      !Number.isSafeInteger(totalAgendaPointCost)
    ) {
      return unknownFundedAssessment(
        input,
        "rez_cost_quote_drift",
        reserve.totalCredits,
        ["fundedScoreProtectionKnown:false", "rezCostOverflow:true"],
      );
    }
    if (totalAgendaPointCost > input.availableCorpAgendaPoints) continue;
    const skipped = input.bypassFirstEncounter
      ? input.serverIce
          .slice()
          .reverse()
          .find((ice) => ice.rezzed || selectedById.has(ice.instanceId))
      : undefined;
    const protection = assessCorpScoreProtection(
      {
        ...(input.traceAccessUpperBound ? { traceAccessUpperBound: true } : {}),
        ...(input.serverRoot ? { serverRoot: input.serverRoot } : {}),
        serverIce: input.serverIce.map((ice) => ({
          ...(selectedById.get(ice.instanceId) ?? ice),
          rezzed:
            ice !== skipped &&
            (ice.rezzed === true || selectedById.has(ice.instanceId)),
        })),
        runnerRig: input.runnerRig,
        ...(input.runnerDeckCount !== undefined
          ? { runnerDeckCount: input.runnerDeckCount }
          : {}),
        ...(input.runnerSetAside
          ? { runnerSetAside: input.runnerSetAside }
          : {}),
        ...(input.runnerMemoryUsed !== undefined
          ? { runnerMemoryUsed: input.runnerMemoryUsed }
          : {}),
        ...(input.runnerMemoryLimit !== undefined
          ? { runnerMemoryLimit: input.runnerMemoryLimit }
          : {}),
        runnerCredits: input.runnerCredits,
        ...(input.runnerRunOnlyCredits !== undefined
          ? { runnerRunOnlyCredits: input.runnerRunOnlyCredits }
          : {}),
        ...(input.runnerCreditPoolHorizon !== undefined
          ? { runnerCreditPoolHorizon: input.runnerCreditPoolHorizon }
          : {}),
        ...(input.runnerPublicPreparedBreakers !== undefined
          ? { runnerPublicPreparedBreakers: input.runnerPublicPreparedBreakers }
          : {}),
        ...(input.runnerPreparationCreditClicks !== undefined
          ? {
              runnerPreparationCreditClicks:
                input.runnerPreparationCreditClicks,
            }
          : {}),
        ...(input.runnerActionsAfterRunStart !== undefined
          ? { runnerActionsAfterRunStart: input.runnerActionsAfterRunStart }
          : {}),
        maximumRunnerAccessSuccessProbability:
          objective.maximumRunnerAccessSuccessProbability,
      },
      accessPaths,
    );
    if (protection.knowledge === "unknown") {
      // An unsupported optional sibling route must remain a visible blocker,
      // but it must not erase an independently certified known subset. The
      // selected route is allowed to use only known assessments; if every
      // subset is unknown we still fail closed below.
      unknownSubsetCount += 1;
      unknownSubsetReasons.add(protection.unknownReason);
      if (unknownSubsetEvidence)
        for (const entry of protection.evidence)
          unknownSubsetEvidence.add(entry);
      continue;
    }
    const assessment: EnumeratedAssessment = {
      protection,
      selectedRezCosts,
      totalRezCost,
      totalAgendaPointCost,
    };
    knownAssessments.push(assessment);
    // Zero agenda points, credits and rez actions are the absolute minimum
    // of the ordering, even when optional layers remain unexamined.
    if (
      selection.length === 0 &&
      protection.protectsScore &&
      !input.requireCompleteRezAssessment &&
      candidates.length > 0
    ) {
      provedOptimalWithoutRez = true;
      break;
    }
    if (protection.protectsScore) {
      if (
        !minimumWitness ||
        satisfyingAssessmentIsBetter(assessment, minimumWitness)
      )
        minimumWitness = assessment;
      if (
        totalRezCost <= availableRezCredits &&
        (!fundedWitness ||
          satisfyingAssessmentIsBetter(assessment, fundedWitness))
      )
        fundedWitness = assessment;
    }
  }
  const selectedRoutes = selectCorpFundedAndStagedProtectionRoutes({
    routes: knownAssessments,
    availableRezCredits,
    totalRezCost: (assessment) => assessment.totalRezCost,
    satisfiesObjective: (assessment) => assessment.protection.protectsScore,
    compareSatisfying: compareSatisfyingAssessments,
    compareProgress: compareProgressAssessments,
    ...(input.preferPostInstallSourceProgress === true &&
    input.installSourceCardId !== undefined
      ? {
          preferAffordableProgress: (assessment: EnumeratedAssessment) =>
            assessment.selectedRezCosts.some(
              (cost) => cost.iceInstanceId === input.installSourceCardId,
            ),
        }
      : {}),
  });
  const best = selectedRoutes.funded;
  if (
    rezSearchIncomplete &&
    (!best?.protection.protectsScore || input.requireCompleteRezAssessment)
  ) {
    return unknownFundedAssessment(
      input,
      "search_space_exceeded",
      reserve.totalCredits,
      [
        "fundedScoreProtectionKnown:false",
        `maximumRezAssessments:${MAX_REZ_ASSESSMENTS}`,
        `knownRezAssessmentCount:${knownAssessments.length}`,
      ],
    );
  }
  const minimumSatisfying = rezSearchIncomplete
    ? undefined
    : selectedRoutes.minimumSatisfying;
  if (
    !best ||
    (input.requireCompleteRezAssessment &&
      (unknownSubsetCount > 0 || unavailableRezIds.length > 0))
  ) {
    return unknownFundedAssessment(
      input,
      "subset_assessment_unknown",
      reserve.totalCredits,
      [
        "fundedScoreProtectionKnown:false",
        best
          ? "completeRezAssessmentRequired:true"
          : "noKnownEnumeratedAssessment:true",
        `unknownSubsetCount:${unknownSubsetCount}`,
        ...[...unknownSubsetReasons]
          .sort()
          .map((reason) => `protectionUnknownReason:${reason}`),
      ],
    );
  }

  const creditsAfterDefense = input.availableCorpCredits - best.totalRezCost;
  const agendaPointsAfterDefense =
    input.availableCorpAgendaPoints - best.totalAgendaPointCost;
  const clicksAfterDefense = input.availableCorpClicks;
  const preservesScoreCreditReserve =
    creditsAfterDefense >= reserve.totalCredits;
  const preservesHardClickReserve =
    clicksAfterDefense >= reserve.hardClickReserve;
  const fundedProtection =
    best.protection.protectsScore &&
    preservesScoreCreditReserve &&
    preservesHardClickReserve;
  const minimumAdditionalCreditsToSatisfy =
    minimumSatisfying === undefined
      ? undefined
      : Math.max(
          0,
          reserve.totalCredits +
            minimumSatisfying.totalRezCost -
            input.availableCorpCredits,
        );
  const minimumAdditionalClicksToSatisfy =
    minimumSatisfying === undefined
      ? undefined
      : Math.max(0, reserve.hardClickReserve - input.availableCorpClicks);

  return {
    knowledge: "known",
    availableCorpCredits: input.availableCorpCredits,
    availableCorpClicks: input.availableCorpClicks,
    availableCorpAgendaPoints: input.availableCorpAgendaPoints,
    totalScoreReserveCredits: reserve.totalCredits,
    hardClickReserve: reserve.hardClickReserve,
    scoreReserveFingerprint: reserve.fingerprint,
    protection: best.protection,
    selectedRezCosts: best.selectedRezCosts,
    totalSelectedRezCost: best.totalRezCost,
    totalSelectedAgendaPointCost: best.totalAgendaPointCost,
    creditsAfterDefense,
    agendaPointsAfterDefense,
    clicksAfterDefense,
    preservesScoreCreditReserve,
    preservesHardClickReserve,
    ...(rezSearchIncomplete ? { rezSearchIncomplete: true as const } : {}),
    fundedProtection,
    ...(minimumSatisfying !== undefined
      ? {
          minimumSatisfyingRezCost: minimumSatisfying.totalRezCost,
          minimumSatisfyingRezCosts: minimumSatisfying.selectedRezCosts,
          minimumSatisfyingProtection: minimumSatisfying.protection,
          minimumAdditionalCreditsToSatisfy: minimumAdditionalCreditsToSatisfy!,
          minimumAdditionalClicksToSatisfy: minimumAdditionalClicksToSatisfy!,
        }
      : {}),
    evidence: [
      "fundedScoreProtectionKnown:true",
      `scoreReserveCredits:${reserve.totalCredits}`,
      `hardClickReserve:${reserve.hardClickReserve}`,
      `availableRezCredits:${availableRezCredits}`,
      `selectedRezCost:${best.totalRezCost}`,
      `selectedRezAgendaPointCost:${best.totalAgendaPointCost}`,
      `creditsAfterDefense:${creditsAfterDefense}`,
      `agendaPointsAfterDefense:${agendaPointsAfterDefense}`,
      `clicksAfterDefense:${clicksAfterDefense}`,
      `preservesScoreCreditReserve:${preservesScoreCreditReserve}`,
      `preservesHardClickReserve:${preservesHardClickReserve}`,
      `fundedProtection:${fundedProtection}`,
      ...(minimumSatisfying !== undefined
        ? [
            `minimumSatisfyingRezCost:${minimumSatisfying.totalRezCost}`,
            `minimumSatisfyingRezCostCount:${minimumSatisfying.selectedRezCosts.length}`,
            `minimumAdditionalCreditsToSatisfy:${minimumAdditionalCreditsToSatisfy}`,
            `minimumAdditionalClicksToSatisfy:${minimumAdditionalClicksToSatisfy}`,
          ]
        : []),
      `unavailableCurrentRunRezCount:${unavailableRezIds.length}`,
      ...unavailableRezIds.map(
        (id) => `unavailableCurrentRunRez:${id}:active_run_context`,
      ),
      ...(provedOptimalWithoutRez
        ? ["rezSearchCompletedByZeroCostOptimum:true"]
        : []),
      `unknownSubsetCount:${unknownSubsetCount}`,
      ...(rezSearchIncomplete ? ["rezSearchIncomplete:true"] : []),
      ...[...unknownSubsetReasons]
        .sort()
        .map((reason) => `unknownSubsetReason:${reason}`),
    ],
  };
}

/** Keep the exact Engine quote and admit only its specific, proven trace stop. */
function certifyPostInstallTraceStop(
  input: CorpFundedIceInstallRouteInput,
  source: CorpFundedScoreProtectionIceInput,
  sourceRezCredits: number,
  creditsAfterInstall: number,
): CorpFundedScoreProtectionIceInput | undefined {
  const budget = input.terminalOffServerTraceBudget;
  const trace = source.effectiveRunQuote?.subroutines[0];
  if (
    !budget ||
    input.currentServer?.ice.length !== 0 ||
    !nonNegativeSafeInteger(sourceRezCredits) ||
    sourceRezCredits > creditsAfterInstall ||
    trace?.type !== "initiate_trace" ||
    !traceSuccessEndsRun(trace.traceSuccessEffect) ||
    !nonNegativeSafeInteger(trace.traceLimit) ||
    !traceComparisonIsSuccessful(
      "modern_open",
      traceCorpBaseStrength({
        traceRulesProfile: "modern_open",
        traceLimit: trace.traceLimit!,
      }),
      budget.runnerMaximumTraceStrength,
    ) ||
    !corpVisibleSingleSubroutineIsUnbreakable({
      ice: source,
      runnerRig: input.runnerRig,
      runnerCredits: budget.runnerCredits,
    })
  )
    return undefined;

  return { ...source, certifiedZeroBidTraceStopId: trace.id };
}

export function projectCorpFundedIceInstallRoute(
  input: CorpFundedIceInstallRouteInput,
): CorpFundedIceInstallRouteProjection {
  const { need, action } = input;
  const choiceInstall = input.choiceInstall;
  const projectionPayload = choiceInstall
    ? choiceInstall.projection
    : action.payload;
  const validChoiceOrigin =
    choiceInstall &&
    choiceInstall.schemaVersion === 1 &&
    choiceInstall.actionId === action.actionId &&
    choiceInstall.stateVersion === input.currentStateVersion &&
    action.type === "resolve_choice" &&
    action.source === "game_rule" &&
    action.choiceRequirements?.length === 1 &&
    action.choiceRequirements[0]?.choiceId === choiceInstall.choiceId &&
    action.choiceRequirements[0].optionIds.includes(choiceInstall.optionId);
  const base = {
    actionId: action.actionId,
    before: need.baseline,
  };
  if (need.baseline.knowledge === "unknown") {
    return unknownRoute(base, "baseline_unknown", [
      "fundedIceInstallRouteKnown:false",
      "baselineUnknown:true",
    ]);
  }
  const needReserve = normalizeScoreReserve(need.scoreReserve);
  if (
    needReserve.status === "unknown" ||
    need.baseline.scoreReserveFingerprint !== needReserve.fingerprint
  ) {
    return unknownRoute(base, "reserve_drift", [
      "fundedIceInstallRouteKnown:false",
      "scoreReserveDrift:true",
    ]);
  }
  const objectiveComparison = compareExactProbabilities(
    need.baseline.protection.maximumRunnerAccessSuccessProbability,
    need.objective.maximumRunnerAccessSuccessProbability,
  );
  if (objectiveComparison !== 0) {
    return unknownRoute(base, "objective_drift", [
      "fundedIceInstallRouteKnown:false",
      "objectiveDrift:true",
    ]);
  }
  if (
    !nonNegativeSafeInteger(need.observedAtStateVersion) ||
    input.currentStateVersion !== need.observedAtStateVersion ||
    action.expiresAtStateVersion !== need.observedAtStateVersion
  ) {
    return unknownRoute(base, "state_version_drift", [
      "fundedIceInstallRouteKnown:false",
      "stateVersionDrift:true",
    ]);
  }
  if (
    action.side !== "corp" ||
    (choiceInstall
      ? !validChoiceOrigin
      : action.type !== "install_card" || action.payload?.placement !== "ice")
  ) {
    return unknownRoute(base, "invalid_install_action", [
      "fundedIceInstallRouteKnown:false",
      "invalidInstallAction:true",
    ]);
  }
  const payloadCardId = choiceInstall
    ? choiceInstall.cardId
    : action.payload?.cardId;
  if (
    typeof payloadCardId !== "string" ||
    (!choiceInstall &&
      (action.source === "basic_action" ||
        action.source === "game_rule" ||
        action.source !== payloadCardId))
  ) {
    return unknownRoute(base, "source_binding_drift", [
      "fundedIceInstallRouteKnown:false",
      "sourceBindingDrift:true",
    ]);
  }
  const sourceMatches = input.visibleCorpHand.filter(
    (card) => card.instanceId === payloadCardId,
  );
  if (sourceMatches.length !== 1 || sourceMatches[0]!.known !== true) {
    return unknownRoute(base, "source_binding_drift", [
      "fundedIceInstallRouteKnown:false",
      "visibleSourceBindingDrift:true",
    ]);
  }
  const sourceCard = sourceMatches[0]!;
  const sourceDefinition = sourceCard.definitionId
    ? planningCardFactsByDefinitionId(sourceCard.definitionId)
    : undefined;
  if (
    !sourceCard.definitionId ||
    !sourceDefinition ||
    sourceDefinition.type !== "ice" ||
    sourceCard.type !== "ice"
  ) {
    return unknownRoute(
      {
        ...base,
        sourceCardInstanceId: sourceCard.instanceId,
      },
      "unknown_source_definition",
      ["fundedIceInstallRouteKnown:false", "unknownSourceDefinition:true"],
    );
  }
  if (
    sourceCard.owner !== "corp" ||
    (choiceInstall
      ? choiceInstall.definitionId !== sourceCard.definitionId
      : action.payload?.sourceDefinitionId !== undefined &&
        action.payload.sourceDefinitionId !== sourceCard.definitionId)
  ) {
    return unknownRoute(
      {
        ...base,
        sourceCardInstanceId: sourceCard.instanceId,
        sourceDefinitionId: sourceCard.definitionId,
      },
      "source_binding_drift",
      [
        "fundedIceInstallRouteKnown:false",
        "sourceOwnershipOrDefinitionDrift:true",
      ],
    );
  }
  const targetServerId = choiceInstall
    ? choiceInstall.targetServerId
    : action.payload?.serverId;
  if (
    typeof targetServerId !== "string" ||
    targetServerId !== need.targetServerId ||
    (targetServerId === "new_remote"
      ? input.currentServer !== undefined
      : input.currentServer?.id !== targetServerId)
  ) {
    return unknownRoute(
      {
        ...base,
        sourceCardInstanceId: sourceCard.instanceId,
        sourceDefinitionId: sourceCard.definitionId,
        ...(typeof targetServerId === "string" ? { targetServerId } : {}),
      },
      "target_server_drift",
      ["fundedIceInstallRouteKnown:false", "targetServerDrift:true"],
    );
  }
  const currentIce =
    targetServerId === "new_remote" ? [] : input.currentServer!.ice;
  const recomputedBaseline = assessBestFundedCorpScoreProtection({
    ...(input.currentServer?.root
      ? { serverRoot: input.currentServer.root }
      : {}),
    serverIce: currentIce,
    runnerRig: input.runnerRig,
    ...(input.runnerDeckCount !== undefined
      ? { runnerDeckCount: input.runnerDeckCount }
      : {}),
    ...(input.runnerSetAside ? { runnerSetAside: input.runnerSetAside } : {}),
    ...(input.runnerMemoryUsed !== undefined
      ? { runnerMemoryUsed: input.runnerMemoryUsed }
      : {}),
    ...(input.runnerMemoryLimit !== undefined
      ? { runnerMemoryLimit: input.runnerMemoryLimit }
      : {}),
    runnerCredits: input.runnerCredits,
    ...(input.runnerRunOnlyCredits !== undefined
      ? { runnerRunOnlyCredits: input.runnerRunOnlyCredits }
      : {}),
    ...(input.runnerCreditPoolHorizon !== undefined
      ? { runnerCreditPoolHorizon: input.runnerCreditPoolHorizon }
      : {}),
    ...(input.runnerPublicPreparedBreakers !== undefined
      ? { runnerPublicPreparedBreakers: input.runnerPublicPreparedBreakers }
      : {}),
    ...(input.runnerPreparationCreditClicks !== undefined
      ? { runnerPreparationCreditClicks: input.runnerPreparationCreditClicks }
      : {}),
    targetServerId: need.targetServerId,
    observedAtStateVersion: input.currentStateVersion,
    availableCorpCredits: input.currentCorpCredits,
    availableCorpClicks: input.currentCorpClicks,
    availableCorpAgendaPoints: input.currentCorpAgendaPoints,
    scoreReserve: need.scoreReserve,
    maximumRunnerAccessSuccessProbability:
      need.objective.maximumRunnerAccessSuccessProbability,
  });
  if (
    recomputedBaseline.knowledge === "unknown" ||
    !sameKnownFundedAssessment(recomputedBaseline, need.baseline)
  ) {
    return unknownRoute(
      {
        ...base,
        sourceCardInstanceId: sourceCard.instanceId,
        sourceDefinitionId: sourceCard.definitionId,
        targetServerId,
      },
      "baseline_drift",
      [
        "fundedIceInstallRouteKnown:false",
        "baselineRecomputeDrift:true",
        ...(recomputedBaseline.knowledge === "unknown"
          ? [
              `baselineRecomputeUnknownReason:${recomputedBaseline.unknownReason}`,
            ]
          : []),
      ],
    );
  }
  const projectedRezQuote = readPostInstallRezQuote(
    projectionPayload,
    sourceCard.instanceId,
    need.targetServerId,
    input.currentStateVersion,
  );
  if (projectedRezQuote.status === "unknown") {
    return unknownRoute(
      {
        ...base,
        sourceCardInstanceId: sourceCard.instanceId,
        sourceDefinitionId: sourceCard.definitionId,
        targetServerId,
      },
      projectedRezQuote.reason,
      [
        "fundedIceInstallRouteKnown:false",
        `postInstallRezQuoteReason:${projectedRezQuote.reason}`,
      ],
    );
  }
  const creditCost = choiceInstall
    ? choiceInstallCreditCostAgreement(
        action,
        choiceInstall,
        input.projectedInstallCredits,
      )
    : corpIcePlacementActionCostAgreementFact(
        action,
        input.projectedInstallCredits,
      );
  const clickCost = exactActionCostAgreement(
    action,
    "clicks",
    input.projectedInstallClicks,
  );
  if (creditCost.status === "unknown" || clickCost.status === "unknown") {
    const drift =
      (creditCost.status === "unknown" &&
        creditCost.reason === "projection_drift") ||
      (clickCost.status === "unknown" &&
        clickCost.reason === "projection_drift");
    return unknownRoute(
      {
        ...base,
        sourceCardInstanceId: sourceCard.instanceId,
        sourceDefinitionId: sourceCard.definitionId,
        targetServerId,
      },
      drift ? "install_cost_drift" : "install_cost_unknown",
      [
        "fundedIceInstallRouteKnown:false",
        `installCreditCostStatus:${creditCost.status}`,
        `installClickCostStatus:${clickCost.status}`,
      ],
    );
  }
  if (
    !choiceInstall &&
    !installPayloadCostsAgree(
      action,
      creditCost.amount,
      targetServerId,
      currentIce.length,
    )
  ) {
    return unknownRoute(
      {
        ...base,
        sourceCardInstanceId: sourceCard.instanceId,
        sourceDefinitionId: sourceCard.definitionId,
        targetServerId,
      },
      "install_payload_cost_drift",
      ["fundedIceInstallRouteKnown:false", "installPayloadCostDrift:true"],
    );
  }

  const creditsAfterInstall =
    need.baseline.availableCorpCredits - creditCost.amount;
  const clicksAfterInstall =
    need.baseline.availableCorpClicks - clickCost.amount;
  if (creditsAfterInstall < 0 || clicksAfterInstall < 0) {
    return unknownRoute(
      {
        ...base,
        sourceCardInstanceId: sourceCard.instanceId,
        sourceDefinitionId: sourceCard.definitionId,
        targetServerId,
      },
      "insufficient_action_resources",
      ["fundedIceInstallRouteKnown:false", "insufficientActionResources:true"],
    );
  }

  const quoteInput = {
    action,
    ...(choiceInstall ? { choiceInstall } : {}),
    source: sourceCard,
    currentIce,
    targetServerId,
    stateVersion: input.currentStateVersion,
  };
  const domain = readPostInstallRezQuoteDomain(
    action,
    currentIce,
    choiceInstall,
  );
  if (domain.status === "unknown")
    return unknownRoute(
      {
        ...base,
        sourceCardInstanceId: sourceCard.instanceId,
        sourceDefinitionId: sourceCard.definitionId,
        targetServerId,
      },
      domain.reason,
      [
        "fundedIceInstallRouteKnown:false",
        `postInstallRezQuoteDomainReason:${domain.reason}`,
      ],
    );
  let after: CorpFundedScoreProtectionAssessment;
  let sourceRezCredits: number;
  let directFeeOnly: boolean;
  let certifiedTraceIce: CorpFundedScoreProtectionIceInput | undefined;
  const sourceBranches = readPostInstallSourceRezBranches({
    ...quoteInput,
    availableCreditsAfterInstall: creditsAfterInstall,
  });
  const joint =
    domain.domain === "joint_rez_composition"
      ? readPostInstallFortForRezPlanning(quoteInput)
      : undefined;
  // An isolated payment receipt resolves the extra cost of this source only.
  // It cannot certify unmodeled state, card effects or inter-ICE dependencies.
  const sourceOnlySubset =
    joint?.status === "unknown" &&
    joint.reason === "post_install_rez_composition_not_certified" &&
    joint.engineReason === "additional_rez_cost_dependency" &&
    sourceBranches.status === "known" &&
    sourceBranches.quote.sourceOnlyScope === "preserve_unrezzed_siblings";
  if (!joint || sourceOnlySubset) {
    if (sourceBranches.status === "unknown")
      return unknownRoute(
        {
          ...base,
          sourceCardInstanceId: sourceCard.instanceId,
          sourceDefinitionId: sourceCard.definitionId,
          targetServerId,
        },
        sourceBranches.reason,
        [
          "fundedIceInstallRouteKnown:false",
          `postInstallSourceRezBranchesReason:${sourceBranches.reason}`,
          ...(sourceBranches.engineReason
            ? [
                `postInstallSourceRezEngineReason:${sourceBranches.engineReason}`,
              ]
            : []),
        ],
        sourceBranches.engineReason
          ? { source: "engine", reason: sourceBranches.engineReason }
          : undefined,
      );
    const result = assessSourceRezBranches(
      input,
      sourceBranches.quote,
      creditsAfterInstall,
      clicksAfterInstall,
      projectedRezQuote.quote.costKind === "variable"
        ? projectedRezQuote.quote.variableParameter
        : undefined,
    );
    if (result.status === "unknown")
      return unknownRoute(
        {
          ...base,
          sourceCardInstanceId: sourceCard.instanceId,
          sourceDefinitionId: sourceCard.definitionId,
          targetServerId,
        },
        result.reason,
        [
          "fundedIceInstallRouteKnown:false",
          `sourceRezBranchAssessmentReason:${result.reason}`,
        ],
        result.reserveFailure
          ? { source: "reserve", reason: result.reserveFailure }
          : undefined,
      );
    after = result.assessment;
    sourceRezCredits = result.sourceRezCost;
    directFeeOnly = result.directFeeOnly;
    certifiedTraceIce = result.certifiedTraceIce;
  } else {
    const fort = joint;
    if (fort.status === "unknown")
      return unknownRoute(
        {
          ...base,
          sourceCardInstanceId: sourceCard.instanceId,
          sourceDefinitionId: sourceCard.definitionId,
          targetServerId,
        },
        fort.reason,
        [
          "fundedIceInstallRouteKnown:false",
          `postInstallFortRunQuoteReason:${fort.reason}`,
          ...(fort.engineReason
            ? [`postInstallFortEngineReason:${fort.engineReason}`]
            : []),
        ],
        fort.engineReason
          ? { source: "engine", reason: fort.engineReason }
          : undefined,
      );
    const projectedIce: CorpFundedScoreProtectionIceInput[] =
      fort.quote.ice.map((ice) => ({
        ...ice,
        effectiveRunQuote: ice.rezzed
          ? ice.effectiveRunQuote
          : ice.effectivePostRezRunQuote.effectiveRunQuote,
      }));
    const projectedSource = projectedIce.find(
      (ice) => ice.instanceId === sourceCard.instanceId,
    )!;
    directFeeOnly = offersOnlyDirectFees(projectedSource);
    const sourceRezCost = projectedSource.effectiveRezCostQuote;
    if (!sourceRezCost?.complete || sourceRezCost.costKind !== "fixed")
      return unknownRoute(
        {
          ...base,
          sourceCardInstanceId: sourceCard.instanceId,
          sourceDefinitionId: sourceCard.definitionId,
          targetServerId,
        },
        "post_install_fort_quote_drift",
        [
          "fundedIceInstallRouteKnown:false",
          "afterInstallSourceRezCostUnknown:true",
        ],
      );
    sourceRezCredits = sourceRezCost.finalCredits;
    certifiedTraceIce = certifyPostInstallTraceStop(
      input,
      projectedSource,
      sourceRezCost.finalCredits,
      creditsAfterInstall,
    );
    after = assessBestFundedCorpScoreProtection({
      ...(input.currentServer?.root
        ? { serverRoot: input.currentServer.root }
        : {}),
      serverIce: projectedIce.map((ice) =>
        ice.instanceId === sourceCard.instanceId && certifiedTraceIce
          ? certifiedTraceIce
          : ice,
      ),
      installSourceCardId: sourceCard.instanceId,
      ...(input.preferPostInstallSourceProgress === true
        ? { preferPostInstallSourceProgress: true }
        : {}),
      runnerRig: input.runnerRig,
      ...(input.runnerDeckCount !== undefined
        ? { runnerDeckCount: input.runnerDeckCount }
        : {}),
      ...(input.runnerSetAside ? { runnerSetAside: input.runnerSetAside } : {}),
      ...(input.runnerMemoryUsed !== undefined
        ? { runnerMemoryUsed: input.runnerMemoryUsed }
        : {}),
      ...(input.runnerMemoryLimit !== undefined
        ? { runnerMemoryLimit: input.runnerMemoryLimit }
        : {}),
      runnerCredits: input.runnerCredits,
      ...(input.runnerRunOnlyCredits !== undefined
        ? { runnerRunOnlyCredits: input.runnerRunOnlyCredits }
        : {}),
      ...(input.runnerCreditPoolHorizon !== undefined
        ? { runnerCreditPoolHorizon: input.runnerCreditPoolHorizon }
        : {}),
      ...(input.runnerPublicPreparedBreakers !== undefined
        ? { runnerPublicPreparedBreakers: input.runnerPublicPreparedBreakers }
        : {}),
      ...(input.runnerPreparationCreditClicks !== undefined
        ? { runnerPreparationCreditClicks: input.runnerPreparationCreditClicks }
        : {}),
      targetServerId: fort.quote.projectedServerId,
      observedAtStateVersion: input.currentStateVersion,
      availableCorpCredits: creditsAfterInstall,
      availableCorpClicks: clicksAfterInstall,
      availableCorpAgendaPoints: input.currentCorpAgendaPoints,
      scoreReserve: need.scoreReserve,
      maximumRunnerAccessSuccessProbability:
        need.objective.maximumRunnerAccessSuccessProbability,
    });
  }
  if (after.knowledge === "unknown") {
    return unknownRoute(
      {
        ...base,
        sourceCardInstanceId: sourceCard.instanceId,
        sourceDefinitionId: sourceCard.definitionId,
        targetServerId,
      },
      "after_assessment_unknown",
      [
        "fundedIceInstallRouteKnown:false",
        "afterAssessmentUnknown:true",
        `afterUnknownReason:${after.unknownReason}`,
      ],
    );
  }

  const probabilityComparison = compareExactProbabilities(
    after.protection.runnerAccessSuccessProbability,
    need.baseline.protection.runnerAccessSuccessProbability,
  );
  if (probabilityComparison === undefined) {
    return unknownRoute(
      {
        ...base,
        sourceCardInstanceId: sourceCard.instanceId,
        sourceDefinitionId: sourceCard.definitionId,
        targetServerId,
      },
      "after_assessment_unknown",
      ["fundedIceInstallRouteKnown:false", "probabilityComparisonUnknown:true"],
    );
  }
  const preservesReserves =
    after.preservesScoreCreditReserve && after.preservesHardClickReserve;
  // A direct payment that still leaves a certain access path with cash
  // is a price, not a required defense step. Keep the actual debit on the
  // path for later layers, repeated runs and economic comparisons.
  const freelyPayable =
    directFeeOnly &&
    after.protection.runnerAccessSuccessProbability.numerator ===
      after.protection.runnerAccessSuccessProbability.denominator &&
    after.protection.runnerCreditsRemainingOnBestAccessPath > 0;
  const runnerCreditTaxProgress =
    !freelyPayable &&
    probabilityComparison === 0 &&
    after.protection.runnerCreditsRemainingOnBestAccessPath <
      need.baseline.protection.runnerCreditsRemainingOnBestAccessPath;
  const effect = !preservesReserves
    ? "no_progress"
    : after.fundedProtection && !need.baseline.fundedProtection
      ? "satisfied"
      : probabilityComparison < 0 || runnerCreditTaxProgress
        ? "progress"
        : "no_progress";

  return {
    knowledge: "known",
    actionId: action.actionId,
    sourceCardInstanceId: sourceCard.instanceId,
    sourceDefinitionId: sourceCard.definitionId,
    targetServerId,
    before: need.baseline,
    after,
    effect,
    installCredits: creditCost.amount,
    installClicks: clickCost.amount,
    installCostSource: choiceInstall
      ? "engine_choice_agreed_projection"
      : "legal_action_agreed_projection",
    selectedRezCosts: after.selectedRezCosts,
    ...(certifiedTraceIce?.certifiedZeroBidTraceStopId &&
    after.selectedRezCosts.some(
      (cost) => cost.iceInstanceId === sourceCard.instanceId,
    )
      ? {
          certifiedZeroBidTraceStopId:
            certifiedTraceIce.certifiedZeroBidTraceStopId,
        }
      : {}),
    creditsAfterDefense: after.creditsAfterDefense,
    clicksAfterDefense: after.clicksAfterDefense,
    preservesScoreCreditReserve: after.preservesScoreCreditReserve,
    preservesHardClickReserve: after.preservesHardClickReserve,
    preservesReserves,
    funded: after.fundedProtection,
    evidence: [
      "fundedIceInstallRouteKnown:true",
      `routeEffect:${effect}`,
      `installCredits:${creditCost.amount}`,
      `installClicks:${clickCost.amount}`,
      choiceInstall
        ? "installCostSource:engine_choice_agreed_projection"
        : "installCostSource:legal_action_agreed_projection",
      `sourceRezCost:${sourceRezCredits}`,
      domain.domain === "single_source_rez" || sourceOnlySubset
        ? "sourceRezCostSource:engine_source_rez_branch_receipt"
        : "sourceRezCostSource:engine_post_install_fort_rez_quote",
      `creditsAfterDefense:${after.creditsAfterDefense}`,
      `clicksAfterDefense:${after.clicksAfterDefense}`,
      `preservesReserves:${preservesReserves}`,
      `funded:${after.fundedProtection}`,
      `runnerCreditsRemainingBefore:${need.baseline.protection.runnerCreditsRemainingOnBestAccessPath}`,
      `runnerCreditsRemainingAfter:${after.protection.runnerCreditsRemainingOnBestAccessPath}`,
      `runnerCreditTaxProgress:${runnerCreditTaxProgress}`,
    ],
  };
}

function offersOnlyDirectFees(ice: CorpFundedScoreProtectionIceInput) {
  const subs = ice.effectiveRunQuote?.subroutines;
  return (
    !!subs?.length &&
    subs.every((s) => s.type === "end_the_run_unless_runner_pays")
  );
}

function assessSourceRezBranches(
  input: CorpFundedIceInstallRouteInput,
  quote: CompleteSourceRezBranchesQuote,
  creditsAfterInstall: number,
  clicksAfterInstall: number,
  parameter: VisibleVariableCorpRezCostParameter | undefined,
):
  | {
      status: "known";
      assessment: KnownCorpFundedScoreProtectionAssessment;
      sourceRezCost: number;
      directFeeOnly: boolean;
      certifiedTraceIce?: CorpFundedScoreProtectionIceInput;
    }
  | {
      status: "unknown";
      reason:
        | "after_assessment_unknown"
        | "post_install_source_rez_reserve_frame_unavailable";
      reserveFailure?:
        | "unsafe_price_and_reserve"
        | "reserve_exceeds_certified_funding"
        | "reserve_without_rez_branch";
    } {
  const reserve = normalizeScoreReserve(input.need.scoreReserve);
  if (reserve.status === "unknown")
    return { status: "unknown", reason: "after_assessment_unknown" };
  const assess = (ice: readonly VisibleCard[]) =>
    assessCorpScoreProtection({
      serverIce: ice,
      ...(input.currentServer?.root
        ? { serverRoot: input.currentServer.root }
        : {}),
      runnerRig: input.runnerRig,
      ...(input.runnerDeckCount !== undefined
        ? { runnerDeckCount: input.runnerDeckCount }
        : {}),
      ...(input.runnerSetAside ? { runnerSetAside: input.runnerSetAside } : {}),
      ...(input.runnerMemoryUsed !== undefined
        ? { runnerMemoryUsed: input.runnerMemoryUsed }
        : {}),
      ...(input.runnerMemoryLimit !== undefined
        ? { runnerMemoryLimit: input.runnerMemoryLimit }
        : {}),
      runnerCredits: input.runnerCredits,
      ...(input.runnerRunOnlyCredits !== undefined
        ? { runnerRunOnlyCredits: input.runnerRunOnlyCredits }
        : {}),
      ...(input.runnerCreditPoolHorizon !== undefined
        ? { runnerCreditPoolHorizon: input.runnerCreditPoolHorizon }
        : {}),
      ...(input.runnerPublicPreparedBreakers !== undefined
        ? { runnerPublicPreparedBreakers: input.runnerPublicPreparedBreakers }
        : {}),
      ...(input.runnerPreparationCreditClicks !== undefined
        ? { runnerPreparationCreditClicks: input.runnerPreparationCreditClicks }
        : {}),
      maximumRunnerAccessSuccessProbability:
        input.need.objective.maximumRunnerAccessSuccessProbability,
    });
  const baseline = assess(quote.installedIce.filter((ice) => ice.rezzed));
  if (baseline.knowledge === "unknown")
    return { status: "unknown", reason: "after_assessment_unknown" };
  type Branch = CompleteSourceRezBranchesQuote["branches"][number];
  type Candidate = EnumeratedAssessment & {
    branch?: Branch;
    certifiedTraceIce?: CorpFundedScoreProtectionIceInput;
  };
  const candidates: Candidate[] = [
    {
      protection: baseline,
      selectedRezCosts: [],
      totalRezCost: 0,
      totalAgendaPointCost: 0,
    },
  ];
  const excludesOptionalVariableTrace =
    parameter?.kind === "x_strength" && parameter.traceLimitFromValue === true;
  for (const branch of quote.branches) {
    // Same explicit lower-bound scope as fundedRezOptionsForQuote: choosing
    // not to rez this optional variable trace preserves the real installed
    // board. Its unmodeled trace response never certifies extra protection.
    if (excludesOptionalVariableTrace) continue;
    const receipt = branch.sourceRez;
    const source = branch.ice.find((ice) => ice.instanceId === quote.cardId)!;
    const certifiedTraceIce =
      receipt.variableRezChoice === null
        ? certifyPostInstallTraceStop(
            input,
            source,
            receipt.credits,
            creditsAfterInstall,
          )
        : undefined;
    const protection = assess(
      branch.ice
        .filter((ice) => ice.rezzed)
        .map((ice) =>
          ice.instanceId === quote.cardId && certifiedTraceIce
            ? certifiedTraceIce
            : ice,
        ),
    );
    if (protection.knowledge === "unknown")
      return { status: "unknown", reason: "after_assessment_unknown" };
    candidates.push({
      branch,
      ...(certifiedTraceIce ? { certifiedTraceIce } : {}),
      protection,
      selectedRezCosts: [
        {
          iceInstanceId: receipt.cardId,
          iceDefinitionId: receipt.iceDefinitionId,
          credits: receipt.credits,
          ...(receipt.mandatoryAdditionalCosts.agendaPoints > 0
            ? { agendaPoints: receipt.mandatoryAdditionalCosts.agendaPoints }
            : {}),
          source: "engine_rez_cost_quote",
          ...(receipt.variableRezChoice !== null
            ? { variableRezChoice: receipt.variableRezChoice }
            : {}),
        },
      ],
      totalRezCost: receipt.credits,
      totalAgendaPointCost: receipt.mandatoryAdditionalCosts.agendaPoints,
    });
  }
  const affordable = candidates.filter(
    (candidate) =>
      !candidate.branch ||
      (candidate.branch.funding.requiredAdditionalCredits === 0 &&
        candidate.branch.funding.creditsAfterSourceRez >=
          Math.min(creditsAfterInstall, reserve.totalCredits) &&
        candidate.totalAgendaPointCost <= input.currentCorpAgendaPoints),
  );
  const satisfiesNow = (candidate: Candidate) =>
    candidate.protection.protectsScore &&
    (candidate.branch
      ? candidate.branch.funding.creditsAfterSourceRez
      : creditsAfterInstall) >= reserve.totalCredits &&
    clicksAfterInstall >= reserve.hardClickReserve;
  const satisfying = affordable
    .filter(satisfiesNow)
    .sort(compareSatisfyingAssessments);
  const progress = affordable
    .filter((candidate) => !satisfiesNow(candidate))
    .sort(compareProgressAssessments);
  const preferredProgress =
    input.preferPostInstallSourceProgress === true
      ? progress.find((candidate) => candidate.branch !== undefined)
      : undefined;
  const best =
    satisfying.length > 0
      ? satisfying[0]!
      : (preferredProgress ?? progress[0]!);
  const minimum = candidates
    .filter(
      (candidate) =>
        candidate.protection.protectsScore &&
        candidate.totalAgendaPointCost <= input.currentCorpAgendaPoints,
    )
    .sort(compareSatisfyingAssessments)[0];
  let minimumAdditionalCredits: number | undefined;
  if (minimum) {
    const priceAndReserve = reserve.totalCredits + minimum.totalRezCost;
    if (!nonNegativeSafeInteger(priceAndReserve))
      return {
        status: "unknown",
        reason: "post_install_source_rez_reserve_frame_unavailable",
        reserveFailure: "unsafe_price_and_reserve",
      };
    const requiredBeforeRez = minimum.branch
      ? Math.max(
          minimum.totalRezCost,
          priceAndReserve - minimum.branch.funding.creditGainOnSourceRez,
        )
      : reserve.totalCredits;
    minimumAdditionalCredits = Math.max(
      0,
      requiredBeforeRez - creditsAfterInstall,
    );
    // A minimum-funded Engine frame does not certify a different, higher
    // cash frame merely to restore an additional score reserve.
    if (
      minimumAdditionalCredits > 0 &&
      (!minimum.branch ||
        minimumAdditionalCredits >
          minimum.branch.funding.requiredAdditionalCredits)
    )
      return {
        status: "unknown",
        reason: "post_install_source_rez_reserve_frame_unavailable",
        reserveFailure: minimum.branch
          ? "reserve_exceeds_certified_funding"
          : "reserve_without_rez_branch",
      };
  }
  const creditsAfterDefense = best.branch
    ? best.branch.funding.creditsAfterSourceRez
    : creditsAfterInstall;
  const preservesScoreCreditReserve =
    creditsAfterDefense >= reserve.totalCredits;
  const preservesHardClickReserve =
    clicksAfterInstall >= reserve.hardClickReserve;
  const unexaminedSiblings =
    quote.sourceOnlyScope === "preserve_unrezzed_siblings" &&
    quote.installedIce.some(
      (ice) => ice.instanceId !== quote.cardId && !ice.rezzed,
    );
  return {
    status: "known",
    directFeeOnly:
      best.branch !== undefined &&
      offersOnlyDirectFees(
        best.branch.ice.find((ice) => ice.instanceId === quote.cardId)!,
      ),
    ...(best.certifiedTraceIce
      ? { certifiedTraceIce: best.certifiedTraceIce }
      : {}),
    sourceRezCost: minimum?.branch
      ? minimum.totalRezCost
      : best.branch
        ? best.totalRezCost
        : Math.min(...quote.branches.map((branch) => branch.sourceRez.credits)),
    assessment: {
      knowledge: "known",
      availableCorpCredits: creditsAfterInstall,
      availableCorpClicks: clicksAfterInstall,
      availableCorpAgendaPoints: input.currentCorpAgendaPoints,
      totalScoreReserveCredits: reserve.totalCredits,
      hardClickReserve: reserve.hardClickReserve,
      scoreReserveFingerprint: reserve.fingerprint,
      protection: best.protection,
      selectedRezCosts: best.selectedRezCosts,
      totalSelectedRezCost: best.totalRezCost,
      totalSelectedAgendaPointCost: best.totalAgendaPointCost,
      creditsAfterDefense,
      agendaPointsAfterDefense:
        input.currentCorpAgendaPoints - best.totalAgendaPointCost,
      clicksAfterDefense: clicksAfterInstall,
      preservesScoreCreditReserve,
      preservesHardClickReserve,
      fundedProtection:
        best.protection.protectsScore &&
        preservesScoreCreditReserve &&
        preservesHardClickReserve,
      ...(unexaminedSiblings ? { rezSearchIncomplete: true } : {}),
      ...(minimum && !unexaminedSiblings
        ? {
            minimumSatisfyingRezCost: minimum.totalRezCost,
            minimumSatisfyingRezCosts: minimum.selectedRezCosts,
            minimumSatisfyingProtection: minimum.protection,
            minimumAdditionalCreditsToSatisfy: minimumAdditionalCredits!,
            minimumAdditionalClicksToSatisfy: Math.max(
              0,
              reserve.hardClickReserve - clicksAfterInstall,
            ),
          }
        : {}),
      evidence: [
        "fundedScoreProtectionKnown:true",
        "sourceRezBranchFacts:engine",
        "sourceRezPriceCountedOnce:true",
        ...(unexaminedSiblings
          ? ["sourceOnlySubset:joint_rez_minimum_unproven"]
          : []),
        ...(excludesOptionalVariableTrace
          ? ["uncertifiedOptionalSourceRezBranch:variable_trace_lower_bound"]
          : []),
      ],
    },
  };
}

function readCompleteFundedRezQuote(
  ice: CorpFundedScoreProtectionIceInput,
  input: Pick<
    CorpBestFundedScoreProtectionInput,
    | "targetServerId"
    | "observedAtStateVersion"
    | "runnerRig"
    | "serverIce"
    | "currentRunContinuation"
  >,
): CompleteRezQuoteRead {
  const quote = ice.effectiveRezCostQuote;
  if (!quote) return { status: "unknown", reason: "missing_rez_cost_quote" };
  if (!quote.complete) {
    return { status: "unknown", reason: "incomplete_rez_cost_quote" };
  }
  if (
    !ice.definitionId ||
    quote.cardId !== ice.instanceId ||
    quote.targetServerId !== input.targetServerId ||
    quote.expiresAtStateVersion !== input.observedAtStateVersion ||
    !validProjectedServerBinding(quote) ||
    !nonNegativeSafeInteger(quote.baseCredits) ||
    !nonNegativeSafeInteger(quote.finalCredits) ||
    !validMandatoryRezCosts(quote.mandatoryAdditionalCosts) ||
    !validOptionalRezModifierDefinitionIds(
      quote.reductionSourceDefinitionIds,
    ) ||
    !validOptionalRezModifierDefinitionIds(quote.increaseSourceDefinitionIds)
  ) {
    return { status: "unknown", reason: "rez_cost_quote_drift" };
  }
  let projectedIce = ice;
  if (quote.context === "installed" && quote.costKind === "fixed") {
    const post = ice.effectivePostRezRunQuote;
    const continuation = input.currentRunContinuation;
    const index = input.serverIce.findIndex(
      (c) => c.instanceId === ice.instanceId,
    );
    const postBindingCurrent =
      post &&
      post.context === "installed_post_rez" &&
      post.cardId === ice.instanceId &&
      post.iceDefinitionId === ice.definitionId &&
      post.targetServerId === input.targetServerId &&
      post.projectedServerId === input.targetServerId &&
      post.expiresAtStateVersion === input.observedAtStateVersion;
    // An explicitly out-of-scope alternative is not a missing mandatory fact
    // of an independently quoted subset. Keep it unavailable and diagnostic.
    if (
      continuation &&
      postBindingCurrent &&
      !post.complete &&
      post.reason === "active_run_context" &&
      index >= 0 &&
      index < continuation.currentIceIndex
    )
      return { status: "unavailable_current_run_projection" };
    if (post?.complete && post.unrezzedOuterContinuation) {
      const assumption = post.unrezzedOuterContinuation;
      const outer = input.serverIce.slice(index + 1);
      if (
        !continuation ||
        !postBindingCurrent ||
        index < 0 ||
        assumption.runId !== continuation.runId ||
        assumption.assumption !== "outer_ice_remain_unrezzed" ||
        outer.length === 0 ||
        outer.some((c) => c.rezzed) ||
        assumption.skippedIceIds.length !== outer.length ||
        outer.some((c, i) => assumption.skippedIceIds[i] !== c.instanceId)
      )
        return { status: "unknown", reason: "post_rez_run_quote_drift" };
    }
    if (post) {
      if (
        post.context !== "installed_post_rez" ||
        !post.complete ||
        post.cardId !== ice.instanceId ||
        post.iceDefinitionId !== ice.definitionId ||
        post.targetServerId !== input.targetServerId ||
        post.projectedServerId !== input.targetServerId ||
        post.expiresAtStateVersion !== input.observedAtStateVersion ||
        post.effectiveRunQuote.iceInstanceId !== ice.instanceId ||
        post.effectiveRunQuote.iceDefinitionId !== ice.definitionId
      )
        return { status: "unknown", reason: "post_rez_run_quote_drift" };
      // Price and encounter effects describe the same native rez projection.
      // Retain every Engine fact, including conditional breaker contributions.
      projectedIce = { ...ice, effectiveRunQuote: post.effectiveRunQuote };
    } else if (
      !ice.effectiveRunQuote &&
      input.runnerRig.some(
        (card) =>
          card.known && conditionalBreakerStrengthModifier(card.definitionId),
      )
    )
      return { status: "unknown", reason: "missing_post_rez_run_quote" };
  }
  if (
    quote.costKind === "variable" &&
    quote.variableParameter.kind === "paid_end_the_run_subroutines" &&
    input.runnerRig.some(
      (card) =>
        card.known && conditionalBreakerStrengthModifier(card.definitionId),
    )
  ) {
    const run =
      quote.context === "installed"
        ? quote.variableParameter.firstEndTheRunRunQuote
        : ice.effectiveRunQuote;
    if (!run?.conditionalIcebreakerStrength)
      return { status: "unknown", reason: "missing_post_rez_run_quote" };
    if (
      run.conditionalIcebreakerStrength.stateVersion !==
        input.observedAtStateVersion ||
      run.iceInstanceId !== ice.instanceId ||
      run.iceDefinitionId !== ice.definitionId ||
      run.subroutines.filter((routine) => routine.type === "end_the_run")
        .length !== quote.variableParameter.firstEndTheRunSubroutineCount
    )
      return { status: "unknown", reason: "post_rez_run_quote_drift" };
  }
  const alternateSubtypePost = ice.effectivePostRezRunQuote;
  if (
    quote.context === "installed" &&
    quote.costKind === "variable" &&
    quote.variableParameter.kind === "alternate_subtype" &&
    alternateSubtypePost?.complete === false &&
    (alternateSubtypePost.reason === "variable_rez_choice_required" ||
      alternateSubtypePost.reason === "active_run_context") &&
    input.runnerRig.some(
      (card) =>
        card.known && conditionalBreakerStrengthModifier(card.definitionId),
    )
  ) {
    // Printed subtype/strength cannot replace the Engine's unquoted
    // conditional breaker contribution for either installed rez branch.
    if (
      alternateSubtypePost.context !== "installed_post_rez" ||
      alternateSubtypePost.cardId !== ice.instanceId ||
      alternateSubtypePost.iceDefinitionId !== ice.definitionId ||
      alternateSubtypePost.targetServerId !== input.targetServerId ||
      alternateSubtypePost.projectedServerId !== input.targetServerId ||
      alternateSubtypePost.expiresAtStateVersion !==
        input.observedAtStateVersion
    )
      return { status: "unknown", reason: "post_rez_run_quote_drift" };
    return { status: "unknown", reason: "missing_post_rez_run_quote" };
  }
  const options = fundedRezOptionsForQuote(projectedIce, quote);
  if (!options) {
    return {
      status: "unknown",
      reason:
        quote.costKind === "variable"
          ? "unsupported_variable_rez_effect"
          : "rez_cost_quote_drift",
    };
  }
  return {
    status: "known",
    definitionId: ice.definitionId,
    options,
  };
}

function fundedRezOptionsForQuote(
  ice: CorpFundedScoreProtectionIceInput,
  quote: Extract<VisibleCorpRezCostQuote, { complete: true }>,
): readonly CertifiedFundedRezOption[] | undefined {
  if (quote.costKind === "fixed") {
    return [
      {
        finalCredits: quote.finalCredits,
        mandatoryAgendaPoints: quote.mandatoryAdditionalCosts.agendaPoints,
        projectedIce: ice,
      },
    ];
  }
  const definition = ice.definitionId
    ? planningCardFactsByDefinitionId(ice.definitionId)
    : undefined;
  const parameter = quote.variableParameter;
  if (
    !definition ||
    definition.type !== "ice" ||
    !sameCanonicalStrings(ice.subtypes, definition.subtypes)
  ) {
    return undefined;
  }
  if (parameter.kind === "x_strength") {
    if (
      definition.strengthModel.kind !== "paid_x" ||
      definition.strengthModel.minimumStrength !== parameter.minValue ||
      definition.strengthModel.maximumStrength !== parameter.maxValue ||
      !positiveSafeInteger(parameter.additionalCreditsPerValue) ||
      !nonNegativeSafeInteger(parameter.minValue) ||
      !nonNegativeSafeInteger(parameter.maxValue) ||
      parameter.minValue > parameter.maxValue ||
      parameter.minValueFinalCredits !==
        safeVariableCreditTotal(
          quote.finalCredits,
          parameter.minValue,
          parameter.additionalCreditsPerValue,
        ) ||
      parameter.maxValueFinalCredits !==
        safeVariableCreditTotal(
          quote.finalCredits,
          parameter.maxValue,
          parameter.additionalCreditsPerValue,
        ) ||
      parameter.effectiveStrengthFromValue !== true
    ) {
      return undefined;
    }
    if (parameter.traceLimitFromValue !== true) {
      // Only the Engine's exact post-install minimum-strength effect quote
      // supplies this branch. Do not invent installed effects or higher-X
      // protection from printed potential. The live rez owner re-evaluates X.
      if (
        quote.context !== "post_install" ||
        !ice.effectiveRunQuote ||
        ice.effectiveRunQuote.iceInstanceId !== ice.instanceId ||
        ice.effectiveRunQuote.iceDefinitionId !== definition.id ||
        ice.effectiveRunQuote.effectiveStrength !== parameter.minValue
      )
        return undefined;
      return [
        {
          finalCredits: parameter.minValueFinalCredits,
          mandatoryAgendaPoints: quote.mandatoryAdditionalCosts.agendaPoints,
          projectedIce: ice,
          variableRezChoice: { kind: "x_strength", value: parameter.minValue },
        },
      ];
    }
    // A variable trace can end the run, but this direct-access model cannot
    // yet prove the cheapest Runner response across breaking and bidding.
    // Excluding this optional unrezzed ICE is a conservative known lower
    // bound: it never credits the server with protection the model cannot
    // certify, while other exact ICE on the same server remain assessable.
    return [];
  }
  const exactPaidStop =
    parameter.kind === "paid_end_the_run_subroutines"
      ? (parameter.firstEndTheRunRunQuote ??
        (ice.effectiveRunQuote?.conditionalIcebreakerStrength
          ? ice.effectiveRunQuote
          : undefined))
      : undefined;
  if (
    !nonNegativeSafeInteger(definition.strength) ||
    (!exactPaidStop && ice.strength !== definition.strength)
  ) {
    return undefined;
  }
  if (parameter.kind === "paid_end_the_run_subroutines") {
    if (
      !positiveSafeInteger(parameter.additionalCreditsPerSubroutine) ||
      !nonNegativeSafeInteger(parameter.minSubroutines) ||
      parameter.minSubroutinesFinalCredits !==
        safeVariableCreditTotal(
          quote.finalCredits,
          parameter.minSubroutines,
          parameter.additionalCreditsPerSubroutine,
        ) ||
      parameter.firstEndTheRunSubroutineCount !==
        Math.max(1, parameter.minSubroutines) ||
      parameter.firstEndTheRunFinalCredits !==
        safeVariableCreditTotal(
          quote.finalCredits,
          parameter.firstEndTheRunSubroutineCount,
          parameter.additionalCreditsPerSubroutine,
        ) ||
      (exactPaidStop !== undefined &&
        (exactPaidStop.iceInstanceId !== ice.instanceId ||
          exactPaidStop.iceDefinitionId !== definition.id ||
          !nonNegativeSafeInteger(exactPaidStop.effectiveStrength) ||
          exactPaidStop.subroutines.filter(
            (routine) => routine.type === "end_the_run",
          ).length !== parameter.firstEndTheRunSubroutineCount))
    ) {
      return undefined;
    }
    const effectiveRunQuote: VisibleEffectiveIceRunQuote = exactPaidStop ?? {
      iceInstanceId: ice.instanceId,
      iceDefinitionId: definition.id,
      effectiveStrength: definition.strength,
      subroutines: Array.from(
        { length: parameter.firstEndTheRunSubroutineCount },
        (_, index) => ({
          id: `${definition.id}_variable_etr_${index + 1}`,
          type: "end_the_run" as const,
        }),
      ),
    };
    return [
      {
        finalCredits: parameter.firstEndTheRunFinalCredits,
        mandatoryAgendaPoints: quote.mandatoryAdditionalCosts.agendaPoints,
        projectedIce: { ...ice, effectiveRunQuote },
        variableRezChoice: {
          kind: "paid_end_the_run_subroutines",
          subroutineCount: parameter.firstEndTheRunSubroutineCount,
        },
      },
    ];
  }
  if (parameter.kind === "x_counters") {
    if (
      !positiveSafeInteger(parameter.additionalCreditsPerValue) ||
      !nonNegativeSafeInteger(parameter.minValue) ||
      parameter.counterType !== "deus" ||
      parameter.minValueFinalCredits !==
        safeVariableCreditTotal(
          quote.finalCredits,
          parameter.minValue,
          parameter.additionalCreditsPerValue,
        )
    )
      return undefined;
    // A stochastic stop does not prove a guaranteed threshold. A bound exact
    // post-install quote may still be assessed by the ordinary path owner.
    if (
      quote.context !== "post_install" ||
      !ice.effectiveRunQuote ||
      !ice.effectiveRunQuote.conditionalEncounterEffects?.some(
        (effect) =>
          effect.kind === "random_encounter_run_end" &&
          effect.diceCount === parameter.minValue,
      )
    )
      return [];
    return [
      {
        finalCredits: parameter.minValueFinalCredits,
        mandatoryAgendaPoints: quote.mandatoryAdditionalCosts.agendaPoints,
        projectedIce: ice,
        variableRezChoice: { kind: "x_counters", value: parameter.minValue },
      },
    ];
  }
  if (
    !canonicalSubtypeArray(parameter.baseSubtypes) ||
    !canonicalSubtypeArray(parameter.alternateSubtypes) ||
    !sameCanonicalStrings(ice.subtypes, parameter.baseSubtypes) ||
    parameter.baseSubtypesFinalCredits !== quote.finalCredits ||
    parameter.alternateSubtypesFinalCredits !==
      safeVariableCreditTotal(
        quote.finalCredits,
        1,
        parameter.alternateSubtypesAdditionalCredits,
      )
  ) {
    return undefined;
  }
  const subroutines = (definition.subroutines ?? []).map((subroutine) => ({
    ...subroutine,
  }));
  return [
    {
      finalCredits: parameter.baseSubtypesFinalCredits,
      mandatoryAgendaPoints: quote.mandatoryAdditionalCosts.agendaPoints,
      projectedIce: ice,
      variableRezChoice: {
        kind: "alternate_subtype",
        selectedSubtypes: parameter.baseSubtypes.slice(),
      },
    },
    {
      finalCredits: parameter.alternateSubtypesFinalCredits,
      mandatoryAgendaPoints: quote.mandatoryAdditionalCosts.agendaPoints,
      projectedIce: {
        ...ice,
        subtypes: parameter.alternateSubtypes.slice(),
        effectiveRunQuote: {
          iceInstanceId: ice.instanceId,
          iceDefinitionId: definition.id,
          effectiveStrength: definition.strength,
          subroutines,
        },
      },
      variableRezChoice: {
        kind: "alternate_subtype",
        selectedSubtypes: parameter.alternateSubtypes.slice(),
      },
    },
  ];
}

function readPostInstallRezQuote(
  quotedPayload: LegalAction["payload"],
  sourceCardInstanceId: string,
  targetServerId: VisibleCorpRezCostQuote["targetServerId"],
  observedAtStateVersion: number,
): PostInstallRezQuoteRead {
  const payload = quotedPayload ?? {};
  if (payload.postInstallRezQuoteComplete !== true) {
    return {
      status: "unknown",
      reason:
        payload.postInstallRezQuoteComplete === false
          ? "post_install_rez_quote_unknown"
          : "post_install_rez_quote_drift",
    };
  }
  const projectedServerId = payload.postInstallRezQuoteProjectedServerId;
  const costKind = payload.postInstallRezQuoteCostKind;
  const baseCredits = payload.postInstallRezQuoteBaseCredits;
  const finalCredits = payload.postInstallRezQuoteFinalCredits;
  const mandatoryAgendaPointCost =
    payload.postInstallRezQuoteMandatoryAgendaPointCost;
  const mandatoryKind = payload.postInstallRezQuoteMandatoryAdditionalCostKind;
  const reductionSourceDefinitionIds = parseOptionalCardDefinitionIdCsv(
    payload.postInstallRezQuoteReductionSourceDefinitionIds,
  );
  const increaseSourceDefinitionIds = parseOptionalCardDefinitionIdCsv(
    payload.postInstallRezQuoteIncreaseSourceDefinitionIds,
  );
  const variableParameter =
    costKind === "variable"
      ? postInstallVariableRezParameter(payload, finalCredits)
      : undefined;
  if (
    payload.postInstallRezQuoteCardId !== sourceCardInstanceId ||
    payload.postInstallRezQuoteTargetServerId !== targetServerId ||
    !validTargetProjectedServerBinding(targetServerId, projectedServerId) ||
    payload.postInstallRezQuoteExpiresAtStateVersion !==
      observedAtStateVersion ||
    !nonNegativeSafeInteger(baseCredits) ||
    !nonNegativeSafeInteger(finalCredits) ||
    (costKind !== "fixed" && costKind !== "variable") ||
    (costKind === "variable" && variableParameter === undefined) ||
    !nonNegativeSafeInteger(mandatoryAgendaPointCost) ||
    (mandatoryAgendaPointCost > 0
      ? mandatoryKind !== "agenda_point"
      : mandatoryKind !== undefined) ||
    reductionSourceDefinitionIds === undefined ||
    increaseSourceDefinitionIds === undefined
  ) {
    return {
      status: "unknown",
      reason: "post_install_rez_quote_drift",
    };
  }
  return {
    status: "known",
    quote: {
      context: "post_install",
      cardId: sourceCardInstanceId,
      targetServerId,
      projectedServerId,
      expiresAtStateVersion: observedAtStateVersion,
      complete: true,
      ...(costKind === "variable"
        ? {
            costKind: "variable" as const,
            variableParameter: variableParameter!,
          }
        : { costKind: "fixed" as const }),
      baseCredits,
      finalCredits,
      mandatoryAdditionalCosts: { agendaPoints: mandatoryAgendaPointCost },
      ...(reductionSourceDefinitionIds.length > 0
        ? { reductionSourceDefinitionIds }
        : {}),
      ...(increaseSourceDefinitionIds.length > 0
        ? { increaseSourceDefinitionIds }
        : {}),
    },
  };
}

function postInstallVariableRezParameter(
  payload: NonNullable<LegalAction["payload"]>,
  finalBaseCredits: unknown,
): VisibleVariableCorpRezCostParameter | undefined {
  if (!nonNegativeSafeInteger(finalBaseCredits)) return undefined;
  const kind = payload.postInstallRezQuoteVariableRezKind;
  if (kind === "x_strength") {
    const additionalCreditsPerValue =
      payload.postInstallRezQuoteVariableAdditionalCreditsPerValue;
    const minValue = payload.postInstallRezQuoteVariableMinValue;
    const maxValue = payload.postInstallRezQuoteVariableMaxValue;
    const minValueFinalCredits =
      payload.postInstallRezQuoteVariableMinValueFinalCredits;
    const maxValueFinalCredits =
      payload.postInstallRezQuoteVariableMaxValueFinalCredits;
    if (
      !positiveSafeInteger(additionalCreditsPerValue) ||
      !nonNegativeSafeInteger(minValue) ||
      !nonNegativeSafeInteger(maxValue) ||
      maxValue < minValue ||
      !nonNegativeSafeInteger(minValueFinalCredits) ||
      !nonNegativeSafeInteger(maxValueFinalCredits) ||
      minValueFinalCredits !==
        safeVariableCreditTotal(
          finalBaseCredits,
          minValue,
          additionalCreditsPerValue,
        ) ||
      maxValueFinalCredits !==
        safeVariableCreditTotal(
          finalBaseCredits,
          maxValue,
          additionalCreditsPerValue,
        ) ||
      payload.postInstallRezQuoteVariableEffectiveStrengthFromValue !== true ||
      !optionalTrueValue(payload.postInstallRezQuoteVariableTraceLimitFromValue)
    ) {
      return undefined;
    }
    return {
      kind,
      additionalCreditsPerValue,
      minValue,
      maxValue,
      minValueFinalCredits,
      maxValueFinalCredits,
      effectiveStrengthFromValue: true,
      ...(payload.postInstallRezQuoteVariableTraceLimitFromValue === true
        ? { traceLimitFromValue: true }
        : {}),
    };
  }
  if (kind === "x_counters") {
    const additionalCreditsPerValue =
      payload.postInstallRezQuoteVariableAdditionalCreditsPerValue;
    const minValue = payload.postInstallRezQuoteVariableMinValue;
    const minValueFinalCredits =
      payload.postInstallRezQuoteVariableMinValueFinalCredits;
    const counterType = payload.postInstallRezQuoteVariableCounterType;
    if (
      !positiveSafeInteger(additionalCreditsPerValue) ||
      !nonNegativeSafeInteger(minValue) ||
      !nonNegativeSafeInteger(minValueFinalCredits) ||
      counterType !== "deus" ||
      minValueFinalCredits !==
        safeVariableCreditTotal(
          finalBaseCredits,
          minValue,
          additionalCreditsPerValue,
        )
    )
      return undefined;
    return {
      kind,
      additionalCreditsPerValue,
      minValue,
      minValueFinalCredits,
      counterType,
    };
  }
  if (kind === "paid_end_the_run_subroutines") {
    const additionalCreditsPerSubroutine =
      payload.postInstallRezQuoteVariableAdditionalCreditsPerSubroutine;
    const minSubroutines = payload.postInstallRezQuoteVariableMinSubroutines;
    const minSubroutinesFinalCredits =
      payload.postInstallRezQuoteVariableMinSubroutinesFinalCredits;
    const firstEndTheRunSubroutineCount =
      payload.postInstallRezQuoteVariableFirstEndTheRunSubroutineCount;
    const firstEndTheRunFinalCredits =
      payload.postInstallRezQuoteVariableFirstEndTheRunFinalCredits;
    if (
      !positiveSafeInteger(additionalCreditsPerSubroutine) ||
      !nonNegativeSafeInteger(minSubroutines) ||
      !nonNegativeSafeInteger(minSubroutinesFinalCredits) ||
      !nonNegativeSafeInteger(firstEndTheRunSubroutineCount) ||
      !nonNegativeSafeInteger(firstEndTheRunFinalCredits) ||
      firstEndTheRunSubroutineCount !== Math.max(1, minSubroutines) ||
      minSubroutinesFinalCredits !==
        safeVariableCreditTotal(
          finalBaseCredits,
          minSubroutines,
          additionalCreditsPerSubroutine,
        ) ||
      firstEndTheRunFinalCredits !==
        safeVariableCreditTotal(
          finalBaseCredits,
          firstEndTheRunSubroutineCount,
          additionalCreditsPerSubroutine,
        )
    ) {
      return undefined;
    }
    return {
      kind,
      additionalCreditsPerSubroutine,
      minSubroutines,
      minSubroutinesFinalCredits,
      firstEndTheRunSubroutineCount,
      firstEndTheRunFinalCredits,
    };
  }
  if (kind !== "alternate_subtype") return undefined;
  const baseSubtypes = canonicalCommaSeparatedSubtypes(
    payload.postInstallRezQuoteVariableBaseSubtypes,
  );
  const alternateSubtypes = canonicalCommaSeparatedSubtypes(
    payload.postInstallRezQuoteVariableAlternateSubtypes,
  );
  const baseSubtypesFinalCredits =
    payload.postInstallRezQuoteVariableBaseSubtypesFinalCredits;
  const alternateSubtypesAdditionalCredits =
    payload.postInstallRezQuoteVariableAlternateSubtypesAdditionalCredits;
  const alternateSubtypesFinalCredits =
    payload.postInstallRezQuoteVariableAlternateSubtypesFinalCredits;
  if (
    !baseSubtypes ||
    !alternateSubtypes ||
    baseSubtypes.join(",") === alternateSubtypes.join(",") ||
    baseSubtypesFinalCredits !== finalBaseCredits ||
    !positiveSafeInteger(alternateSubtypesAdditionalCredits) ||
    !nonNegativeSafeInteger(alternateSubtypesFinalCredits) ||
    alternateSubtypesFinalCredits !==
      safeVariableCreditTotal(
        finalBaseCredits,
        1,
        alternateSubtypesAdditionalCredits,
      )
  ) {
    return undefined;
  }
  return {
    kind,
    baseSubtypes,
    baseSubtypesFinalCredits,
    alternateSubtypes,
    alternateSubtypesAdditionalCredits,
    alternateSubtypesFinalCredits,
  };
}

function validProjectedServerBinding(quote: VisibleCorpRezCostQuote): boolean {
  if (!quote.complete) return false;
  return validTargetProjectedServerBinding(
    quote.targetServerId,
    quote.projectedServerId,
  );
}

function validTargetProjectedServerBinding(
  targetServerId: VisibleCorpRezCostQuote["targetServerId"],
  projectedServerId: unknown,
): projectedServerId is Exclude<ServerId, "new_remote"> {
  if (targetServerId === "new_remote") {
    return (
      typeof projectedServerId === "string" &&
      /^r[1-9]\d*$/.test(projectedServerId)
    );
  }
  return projectedServerId === targetServerId;
}

function validMandatoryRezCosts(
  costs: Extract<
    VisibleCorpRezCostQuote,
    { complete: true }
  >["mandatoryAdditionalCosts"],
): boolean {
  return (
    typeof costs === "object" &&
    costs !== null &&
    nonNegativeSafeInteger(costs.agendaPoints)
  );
}

function canonicalCommaSeparatedSubtypes(value: unknown): string[] | undefined {
  if (typeof value !== "string" || value.length === 0) return undefined;
  const subtypes = value.split(",");
  return subtypes.every(
    (subtype, index) =>
      /^[a-z0-9]+(?:_[a-z0-9]+)*$/.test(subtype) &&
      (index === 0 || subtypes[index - 1]! < subtype),
  )
    ? subtypes
    : undefined;
}

function canonicalSubtypeArray(value: unknown): value is string[] {
  return (
    Array.isArray(value) &&
    value.length > 0 &&
    value.every(
      (subtype, index) =>
        typeof subtype === "string" &&
        /^[a-z0-9]+(?:_[a-z0-9]+)*$/.test(subtype) &&
        (index === 0 || value[index - 1]! < subtype),
    )
  );
}

function sameCanonicalStrings(
  left: readonly string[] | undefined,
  right: readonly string[] | undefined,
): boolean {
  if (!left || !right || left.length !== right.length) return false;
  const sortedLeft = [...left].sort(compareTechnicalStrings);
  const sortedRight = [...right].sort(compareTechnicalStrings);
  return sortedLeft.every((value, index) => value === sortedRight[index]);
}

function positiveSafeInteger(value: unknown): value is number {
  return nonNegativeSafeInteger(value) && value > 0;
}

function safeVariableCreditTotal(
  baseCredits: number,
  quantity: number,
  creditsPerUnit: number,
): number | undefined {
  const additionalCredits = quantity * creditsPerUnit;
  const totalCredits = baseCredits + additionalCredits;
  return nonNegativeSafeInteger(additionalCredits) &&
    nonNegativeSafeInteger(totalCredits)
    ? totalCredits
    : undefined;
}

function optionalTrueValue(value: unknown): boolean {
  return value === undefined || value === true;
}

function normalizeScoreReserve(reserve: CorpScoreReserve):
  | Readonly<{
      status: "known";
      totalCredits: number;
      hardClickReserve: number;
      fingerprint: string;
    }>
  | Readonly<{
      status: "unknown";
      reason: "invalid_score_reserve" | "duplicate_score_reserve_component";
    }> {
  if (!nonNegativeSafeInteger(reserve.hardClickReserve)) {
    return { status: "unknown", reason: "invalid_score_reserve" };
  }
  const reserveIds = new Set<string>();
  let totalCredits = 0;
  for (const component of reserve.creditBreakdown) {
    if (!component.reserveId || reserveIds.has(component.reserveId)) {
      return {
        status: "unknown",
        reason: "duplicate_score_reserve_component",
      };
    }
    reserveIds.add(component.reserveId);
    if (!nonNegativeSafeInteger(component.credits)) {
      return { status: "unknown", reason: "invalid_score_reserve" };
    }
    totalCredits += component.credits;
    if (!Number.isSafeInteger(totalCredits)) {
      return { status: "unknown", reason: "invalid_score_reserve" };
    }
  }
  return {
    status: "known",
    totalCredits,
    hardClickReserve: reserve.hardClickReserve,
    fingerprint: [
      `clicks:${reserve.hardClickReserve}`,
      ...reserve.creditBreakdown
        .map(
          (component) =>
            `${component.reserveId.length}:${component.reserveId}=${component.credits}`,
        )
        .sort(compareTechnicalStrings),
    ].join("|"),
  };
}

function* enumerateRezSelections(
  groups: readonly (readonly RezCandidate[])[],
  pruned: (credits: number, agendaPoints: number, size: number) => boolean,
): Generator<readonly RezCandidate[]> {
  const selected: RezCandidate[] = [];
  function* visit(
    from: number,
    remaining: number,
    credits: number,
    agendaPoints: number,
  ): Generator<readonly RezCandidate[]> {
    if (pruned(credits, agendaPoints, selected.length + remaining)) return;
    if (remaining === 0) {
      yield selected;
      return;
    }
    for (let index = from; index <= groups.length - remaining; index++) {
      for (const option of groups[index]!) {
        selected.push(option);
        yield* visit(
          index + 1,
          remaining - 1,
          credits + option.selectedCost.credits,
          agendaPoints + (option.selectedCost.agendaPoints ?? 0),
        );
        selected.pop();
      }
    }
  }
  for (let size = 0; size <= groups.length; size++) yield* visit(0, size, 0, 0);
}

function rezCandidateGroups(
  candidates: readonly RezCandidate[],
): RezCandidate[][] {
  const groups = new Map<string, RezCandidate[]>();
  for (const candidate of candidates) {
    const group = groups.get(candidate.ice.instanceId) ?? [];
    group.push(candidate);
    groups.set(candidate.ice.instanceId, group);
  }
  return [...groups.values()];
}

function compareSatisfyingAssessments(
  left: EnumeratedAssessment,
  right: EnumeratedAssessment,
): number {
  return satisfyingAssessmentIsBetter(left, right)
    ? -1
    : satisfyingAssessmentIsBetter(right, left)
      ? 1
      : 0;
}

function compareProgressAssessments(
  left: EnumeratedAssessment,
  right: EnumeratedAssessment,
): number {
  return progressAssessmentIsBetter(left, right)
    ? -1
    : progressAssessmentIsBetter(right, left)
      ? 1
      : 0;
}

function satisfyingAssessmentIsBetter(
  candidate: EnumeratedAssessment,
  current: EnumeratedAssessment,
): boolean {
  if (candidate.totalAgendaPointCost !== current.totalAgendaPointCost) {
    return candidate.totalAgendaPointCost < current.totalAgendaPointCost;
  }
  if (candidate.totalRezCost !== current.totalRezCost) {
    return candidate.totalRezCost < current.totalRezCost;
  }
  if (candidate.selectedRezCosts.length !== current.selectedRezCosts.length) {
    return candidate.selectedRezCosts.length < current.selectedRezCosts.length;
  }
  const comparison = compareExactProbabilities(
    candidate.protection.runnerAccessSuccessProbability,
    current.protection.runnerAccessSuccessProbability,
  );
  if (comparison === undefined) return false;
  if (comparison !== 0) return comparison < 0;
  return (
    compareTechnicalStrings(
      selectedRezKey(candidate.selectedRezCosts),
      selectedRezKey(current.selectedRezCosts),
    ) < 0
  );
}

function progressAssessmentIsBetter(
  candidate: EnumeratedAssessment,
  current: EnumeratedAssessment,
): boolean {
  const comparison = compareExactProbabilities(
    candidate.protection.runnerAccessSuccessProbability,
    current.protection.runnerAccessSuccessProbability,
  );
  if (comparison === undefined) return false;
  if (comparison !== 0) return comparison < 0;
  if (
    candidate.protection.runnerCreditsRemainingOnBestAccessPath !==
    current.protection.runnerCreditsRemainingOnBestAccessPath
  ) {
    return (
      candidate.protection.runnerCreditsRemainingOnBestAccessPath <
      current.protection.runnerCreditsRemainingOnBestAccessPath
    );
  }
  if (candidate.totalAgendaPointCost !== current.totalAgendaPointCost) {
    return candidate.totalAgendaPointCost < current.totalAgendaPointCost;
  }
  if (candidate.totalRezCost !== current.totalRezCost) {
    return candidate.totalRezCost < current.totalRezCost;
  }
  if (candidate.selectedRezCosts.length !== current.selectedRezCosts.length) {
    return candidate.selectedRezCosts.length < current.selectedRezCosts.length;
  }
  return (
    compareTechnicalStrings(
      selectedRezKey(candidate.selectedRezCosts),
      selectedRezKey(current.selectedRezCosts),
    ) < 0
  );
}

function selectedRezKey(costs: readonly CorpSelectedRezCost[]): string {
  return JSON.stringify(
    costs
      .map((cost) => ({
        iceInstanceId: cost.iceInstanceId,
        credits: cost.credits,
        agendaPoints: cost.agendaPoints ?? 0,
        variableRezChoice: cost.variableRezChoice,
      }))
      .map((cost) => JSON.stringify(cost))
      .sort(compareTechnicalStrings),
  );
}

function compareTechnicalStrings(left: string, right: string): number {
  return left < right ? -1 : left > right ? 1 : 0;
}

function choiceInstallCreditCostAgreement(
  action: LegalAction,
  choice: CorpIceInstallChoiceQuote,
  projectedAmount: number,
): ReturnType<typeof exactActionCostAgreement> {
  if (
    !nonNegativeSafeInteger(choice.installCredits) ||
    !nonNegativeSafeInteger(projectedAmount)
  )
    return { status: "unknown", reason: "invalid" };
  const nativeCost = exactActionCostAgreement(
    action,
    "credits",
    projectedAmount - choice.installCredits,
  );
  return nativeCost.status === "known"
    ? { status: "known", amount: projectedAmount }
    : nativeCost;
}

function exactActionCostAgreement(
  action: LegalAction,
  kind: "clicks" | "credits",
  projectedAmount: number,
):
  | Readonly<{ status: "known"; amount: number }>
  | Readonly<{
      status: "unknown";
      reason: "invalid" | "projection_drift";
    }> {
  if (!nonNegativeSafeInteger(projectedAmount)) {
    return { status: "unknown", reason: "invalid" };
  }
  let amount = 0;
  for (const cost of action.costs) {
    const value = cost[kind];
    if (value === undefined) continue;
    if (!nonNegativeSafeInteger(value)) {
      return { status: "unknown", reason: "invalid" };
    }
    amount += value;
    if (!Number.isSafeInteger(amount)) {
      return { status: "unknown", reason: "invalid" };
    }
  }
  if (amount !== projectedAmount) {
    return { status: "unknown", reason: "projection_drift" };
  }
  return { status: "known", amount };
}

function installPayloadCostsAgree(
  action: LegalAction,
  legalActionCredits: number,
  targetServerId: string,
  currentServerIceCount: number,
): boolean {
  const payload = action.payload ?? {};
  const fields = [
    payload.iceInstallBaseCost,
    payload.iceInstallAdditionalCost,
    payload.iceInstallReduction,
    payload.iceInstallTotalCost,
  ];
  if (targetServerId === "new_remote") {
    return (
      legalActionCredits === 0 && fields.every((value) => value === undefined)
    );
  }
  if (!fields.every(nonNegativeSafeInteger)) return false;
  const [baseCost, additionalCost, reduction, totalCost] = fields as [
    number,
    number,
    number,
    number,
  ];
  return (
    baseCost === currentServerIceCount &&
    totalCost === legalActionCredits &&
    totalCost === Math.max(0, baseCost + additionalCost - reduction)
  );
}

function sameKnownFundedAssessment(
  left: KnownCorpFundedScoreProtectionAssessment,
  right: KnownCorpFundedScoreProtectionAssessment,
): boolean {
  return JSON.stringify(left) === JSON.stringify(right);
}

function nonNegativeSafeInteger(value: unknown): value is number {
  return typeof value === "number" && Number.isSafeInteger(value) && value >= 0;
}

function unknownFundedAssessment(
  input: CorpBestFundedScoreProtectionInput,
  unknownReason: UnknownCorpFundedScoreProtectionAssessment["unknownReason"],
  totalScoreReserveCredits: number,
  evidence: readonly string[],
): UnknownCorpFundedScoreProtectionAssessment {
  return {
    knowledge: "unknown",
    availableCorpCredits: input.availableCorpCredits,
    availableCorpClicks: input.availableCorpClicks,
    availableCorpAgendaPoints: input.availableCorpAgendaPoints,
    totalScoreReserveCredits,
    hardClickReserve: input.scoreReserve.hardClickReserve,
    fundedProtection: false,
    unknownReason,
    evidence,
  };
}

function unknownRoute(
  base: Omit<CorpFundedIceInstallRouteBase, "effect" | "evidence">,
  unknownReason: UnknownCorpFundedIceInstallRouteProjection["unknownReason"],
  evidence: readonly string[],
  quoteFailure?: UnknownCorpFundedIceInstallRouteProjection["quoteFailure"],
): UnknownCorpFundedIceInstallRouteProjection {
  return {
    ...base,
    ...(quoteFailure ? { quoteFailure } : {}),
    knowledge: "unknown",
    effect: "unknown",
    unknownReason,
    evidence,
  };
}
