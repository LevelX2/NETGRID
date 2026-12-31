import { visibleInstalledRoot } from "../runtime/visible-server-cards";
import { nontraceSubroutineDealsDamage } from "@netgrid/shared";
import { boundRunnerHardwareTrashRun } from "../actions/runner-hardware-trash-run-facts";
import { archiveServiceDevelopmentValue } from "./archive-service-payoff";
import { planningCardByDefinitionId } from "@netgrid/cards/planning";
import { visibleIceCannotRez } from "../runtime/visible-bug-rez-lock";
import {
  type InternalRunActionProjection,
  runnerRunProjectionPreservesNormalAccess,
  runnerCentralPileShuntDestination,
  publicRunActionProjection,
} from "../actions/run-action-projection";
import {
  type RunnerEconomyPosture,
  type RunnerRunTargetEvaluation,
  type EvaluateRunnerRunTargetsParams,
  RUNNER_RUN_TARGET_EVALUATION_SCHEMA_VERSION,
} from "../run-analysis/runner-run-target-types";
import type { RunnerOpponentModel } from "../belief-state";
import {
  visibleRunStartRedirects,
  visibleClassicDeflectorOptions,
} from "@netgrid/engine";
import { boundMakeRunEffect } from "../actions/bound-make-run-effect";
import {
  worstRunnerRedirectOutcome,
  quoteRunnerRedirectOutcome,
} from "../run-analysis/runner-redirect-outcome";
import { targetKindForServerId } from "./facts";
import { currentRunnerPrepaidRunQuote } from "../actions/runner-prepaid-run-facts";
import {
  assessKnownRezzedIcePath,
  type KnownRezzedIcePathAssessment,
  runnerRunPathCreditBudgetWithVisiblePools,
  assessEngineCertifiedPostRezIcePath,
} from "../visible-run-analysis";
import { visibleRunnerPathTraceContext } from "../run-analysis/trace-rules-profile-planning";
import { projectRunEncounterIce } from "../actions/run-encounter-projection-facts";
import { runnerTargetHasTerminalContestThreat } from "../runtime/runner-terminal-contest-threat";
import { isRemoteServerId } from "@netgrid/shared";
import { runnerCorpEncounterResponsePaths } from "../run-analysis/runner-corp-encounter-response";
import {
  randomBreakOrDamageRiskProfileForDefinitionId,
  assessRandomBreakOrDamageRiskForQuotedRunPath,
  randomBreakOrDamageRiskCanCarryRunPath,
} from "../actions/risk-action-projection";
import {
  compareRunnerRunTargets,
  remoteHasScoreThreat,
  pathPassabilityFor,
  stealOrTrashAffordableFor,
  runnerRunTargetPathIsUnproductive,
  quoteRunnerPrerunReserve,
  runnerRunTargetFundingNeed,
  recommendationForRunTarget,
  scoreRunTargetEvaluation,
  accessOutcomeMemorySuppressesCurrentPayoff,
} from "./assessment";
import { projectSuccessfulRunTagTolls } from "../run-analysis/successful-run-tag-toll";
import {
  runActionGripCardCost,
  generalCreditsRemainingAfterRun,
  accessReplacementPayoffForTarget,
  payoffForTarget,
  numberPayloadValue,
  installedRunPayoffForTarget,
  runActionPayoffForTarget,
  INSTALLED_RUN_PAYOFF_SCORE_CAP,
  combineRunPayoffs,
  accessPayoffWithInstalledRunPayoff,
  rankedAccessTargetForServer,
  replacesAccessWithCreditDenial,
  accessOutcomeMemoryEvaluationEvidence,
  rankedAccessTargetEvaluationEvidence,
} from "./payoffs";
import { runnerArchivesHqInspection } from "../run-analysis/runner-archives-hq-inspection";
import {
  projectRunnerVisibleIceDamage,
  runnerConfirmedDamageRequiredHandFloor,
  knownPathAfterDamageBudget,
  runnerVisibleLethalIceDamageAssessment,
} from "../runner-damage-threat-assessment";
import { runnerAgendaStealCreditRequirement } from "../run-analysis/runner-agenda-steal-cost";
import { runnerScoringRemoteTrashReserve } from "../access/runner-access-score-prevention";
import { runnerTagCreditRunPayoff } from "../runtime/runner-tag-credit-run-payoff";
import { programReserveRunPayoff } from "../runner/rig-coverage/program-reserve-run-payoff";
import { scoreForPayoff } from "../run-analysis/access-payoff-value";
import { deriveObservedRemoteNoProgressAccessMemory } from "../access/access-outcome-memory";
import { runnerPostRunSelfTagHandSafety } from "../run-analysis/runner-self-tag-safety";
import { hasRiskyUniversalPressure } from "../run-analysis/runner-visible-economy-facts";
import { quoteRunnerRunRoute } from "../run-analysis/runner-run-route-quote";
import { runnerRunResourcePolicy } from "../run-analysis/runner-run-resource-policy";
import { quoteRunnerConsumableRunOpportunity } from "../run-analysis/runner-consumable-run-opportunity";

export function evaluateRunnerRunTarget(
  params: Parameters<typeof evaluateRunnerRunPath>[0],
  projection: InternalRunActionProjection,
  economy: RunnerEconomyPosture,
  riskModel: RunnerOpponentModel["unrezzedIceRiskModel"],
): RunnerRunTargetEvaluation | undefined {
  const options = projection.targetServerId
    ? visibleRunStartRedirects(
        params.input.playerView,
        projection.targetServerId,
      )
    : [];
  const direct = evaluateRunnerIceDeflectionPath(
    options.length ? { ...params, quoteRedirectOutcome: true } : params,
    projection,
    economy,
    riskModel,
  );
  if (!direct?.routeQuote || !direct.redirectOutcome || options.length === 0)
    return direct;

  const makeRun = boundMakeRunEffect(
    params.input,
    projection.action,
    projection.sourceCardId,
  );
  const byTargetAndCost = new Map<
    string,
    RunnerRunTargetEvaluation | undefined
  >();
  const branches = options.map((option) => {
    const key = `${option.targetServerId}:${option.costCredits}`;
    if (!byTargetAndCost.has(key)) {
      byTargetAndCost.set(
        key,
        evaluateRunnerIceDeflectionPath(
          withCorpRedirectPayment(params, option.costCredits),
          retargetRunProjection(projection, option.targetServerId, makeRun, params.input),
          economy,
          riskModel,
        ),
      );
    }
    const branch = byTargetAndCost.get(key);
    return {
      ...option,
      reachability: branch?.routeQuote?.reachability ?? ("unknown" as const),
      ...(branch?.routeQuote
        ? {
            knownCost: branch.routeQuote.knownCost,
            unknownIceCount: branch.routeQuote.unknownIceCount,
          }
        : {}),
      ...(branch?.redirectOutcome
        ? {
            consequence: branch.redirectOutcome,
            ...(branch.redirectOutcome.openingDamage !== undefined
              ? { openingDamage: branch.redirectOutcome.openingDamage }
              : {}),
            ...(branch.redirectOutcome.openingFlatline !== undefined
              ? { openingFlatline: branch.redirectOutcome.openingFlatline }
              : {}),
          }
        : {}),
    };
  });

  const blockingBranch =
    branches.find((branch) => branch.consequence?.lethal) ??
    branches.find(
      (branch) =>
        branch.reachability === "no_access" &&
        ((branch.openingDamage ?? 0) > 0 ||
          (branch.consequence?.programLossRisk ?? 0) > 0),
    );
  const worst = worstRunnerRedirectOutcome([
    direct.redirectOutcome,
    ...branches.map(
      (branch) =>
        branch.consequence ?? {
          reachability: "unknown" as const,
          value: 0,
          damage: 0,
          coreDamage: 0,
          programLossRisk: 0,
          lethal: false,
        },
    ),
  ])!;
  const score = blockingBranch
    ? Math.min(direct.score, 0)
    : direct.score + Math.min(0, worst.value - direct.redirectOutcome.value);
  const reachability =
    direct.routeQuote.reachability === "guaranteed_access"
      ? ("conditional_access" as const)
      : direct.routeQuote.reachability;
  const evidence = [
    `runner_run_start_redirect_declared:${direct.targetServerId}`,
    `runner_run_start_redirect_value:${direct.redirectOutcome.value}:${worst.value}`,
    ...branches.map(
      (branch) =>
        `runner_run_start_redirect:${branch.targetServerId}:${branch.sourceCardInstanceId}:corp_cost=${branch.costCredits}:access=${branch.reachability}:known_cost=${branch.knownCost ?? "unknown"}:unknown_ice=${branch.unknownIceCount ?? "unknown"}:opening_damage=${branch.openingDamage ?? "unknown"}:opening_flatline=${branch.openingFlatline ?? "unknown"}:value=${branch.consequence?.value ?? "unknown"}:damage=${branch.consequence?.damage ?? "unknown"}:core=${branch.consequence?.coreDamage ?? "unknown"}:program_loss=${branch.consequence?.programLossRisk ?? "unknown"}`,
    ),
    ...(blockingBranch
      ? [
          `runner_run_start_redirect_blocked:${blockingBranch.targetServerId}:${blockingBranch.openingFlatline ? "opening_flatline" : blockingBranch.consequence?.lethal ? "lethal_path" : "damaging_no_access"}`,
        ]
      : []),
  ];
  return {
    ...direct,
    runStartRedirects: branches,
    score,
    ...(direct.consumableRunOpportunityQuote
      ? {
          consumableRunOpportunityQuote: {
            ...direct.consumableRunOpportunityQuote,
            rawRouteScore:
              score + direct.consumableRunOpportunityQuote.opportunityCost,
            effectiveRouteScore: score,
          },
        }
      : {}),
    routeQuote: {
      ...direct.routeQuote,
      reachability,
      conditionalReasons: [
        ...direct.routeQuote.conditionalReasons,
        "corp_run_start_redirect",
      ],
      evidence: [
        ...direct.routeQuote.evidence.filter(
          (entry) => !entry.startsWith("route_reachability:"),
        ),
        `route_reachability:${reachability}`,
        ...evidence,
      ],
    },
    ...(blockingBranch
      ? {
          pathPassability: "blocked_by_run_start_redirect" as const,
          recommendation: "do_not_run_now" as const,
        }
      : {}),
    evidence: [
      ...direct.evidence.filter(
        (entry) =>
          !entry.startsWith("route_reachability:") &&
          (!blockingBranch ||
            !(
              entry.startsWith("path_passability:") ||
              entry.startsWith("recommendation:")
            )),
      ),
      `route_reachability:${reachability}`,
      ...(blockingBranch
        ? [
            "path_passability:blocked_by_run_start_redirect",
            "recommendation:do_not_run_now",
          ]
        : []),
      ...evidence,
    ],
  };
}

function retargetRunProjection(
  projection: InternalRunActionProjection,
  destination: string,
  makeRun: ReturnType<typeof boundMakeRunEffect>,
  input: EvaluateRunnerRunTargetsParams["input"],
): InternalRunActionProjection {
  if (destination === projection.targetServerId) return projection;
  const fixedFort =
    makeRun?.target.kind === "central_server" ||
    makeRun?.successfulRunMustMatchChosenTarget === true ||
    (makeRun?.successfulRunAllowedServers !== undefined &&
      !makeRun.successfulRunAllowedServers.some(
        (server) => server === destination,
      ));
  const targetKind = targetKindForServerId(destination);
  if (targetKind === undefined)
    throw new Error(`Invalid Engine run redirect target: ${destination}`);
  const redirectedProjection: InternalRunActionProjection = {
    ...projection,
    targetServerId: destination,
    targetKind,
  };
  if (projection.action.type === "start_run" && projection.action.source === "basic_action" &&
      !projection.action.abilityRef) {
    // A public shunt follows the eventual successful central fort, not a bypassed route.
    const pile = runnerCentralPileShuntDestination(input, destination);
    if (pile) redirectedProjection.accessServerId = pile;
    else delete redirectedProjection.accessServerId;
  } else if (fixedFort || projection.accessServerId === projection.targetServerId) {
    redirectedProjection.accessServerId = destination;
  }
  if (fixedFort) {
    redirectedProjection.accessPayoffSignals = [];
    delete redirectedProjection.accessReplacement;
    delete redirectedProjection.accessReplacementCreditLoss;
    delete redirectedProjection.accessReplacementFortIceStrengthReduction;
    delete redirectedProjection.accessReplacementRequiresCorpCredits;
    delete redirectedProjection.accessReplacementLookCount;
    delete redirectedProjection.conditionalAccessBonus;
    delete redirectedProjection.successfulRunSelfTags;
    delete redirectedProjection.successfulRunRunnerCreditGain;
    delete redirectedProjection.successfulRunHardwareInstallMaxCost;
    delete redirectedProjection.successfulRunArchiveService;
    delete redirectedProjection.successfulRunBeforeAccessCreditGain;
    delete redirectedProjection.successfulRunRunnerCreditGainRequiresOpponentCredits;
  }
  return redirectedProjection;
}

type RunnerRunPathParams = Parameters<typeof evaluateRunnerRunPath>[0];

function withCorpRedirectPayment(
  params: RunnerRunPathParams,
  costCredits: number,
): RunnerRunPathParams {
  return {
    ...params,
    quoteRedirectOutcome: true,
    input: {
      ...params.input,
      playerView: {
        ...params.input.playerView,
        opponent: {
          ...params.input.playerView.opponent,
          credits: params.input.playerView.opponent.credits - costCredits,
        },
      },
    },
  };
}

function quoteReachableIceDeflection(
  params: RunnerRunPathParams,
  projection: InternalRunActionProjection,
) {
  const view = params.input.playerView;
  const server = view.servers.find(
    ({ id }) => id === projection.targetServerId,
  );
  if (
    !server ||
    projection.encounterIceStrengthDelta !== undefined ||
    projection.encounterIceBaseStrengthZeroSubtype !== undefined
  )
    return undefined;
  const ice = projection.bypassFirstIce ? server.ice.slice(0, -1) : server.ice;
  for (let index = ice.length - 1; index >= 0; index--) {
    const source = ice[index]!;
    const quote = source.effectiveRunQuote;
    if (
      !source.known ||
      !source.rezzed ||
      !quote ||
      quote.conditionalEncounterEffects?.length
    )
      return undefined;
    const subroutine = quote.subroutines[0];
    if (subroutine?.type === "deflect_run") {
      const options = visibleClassicDeflectorOptions(view, subroutine);
      if (!options) return undefined;
      const outer = ice.slice(index + 1);
      const bypassed = projection.bypassFirstIce && server.ice.length > 0;
      if (!outer.length && !bypassed)
        return { source, subroutine, options, prefixCost: 0 };
      // Only a cash-funded deterministic prefix can be carried into this
      // pre-run destination quote. Restricted pools and changed rig sources
      // need the actual encounter board before they can be used again.
      const cost = projection.action.costs.reduce(
        (sum, entry) => sum + (entry.credits ?? 0),
        0,
      );
      const credits = view.own.credits - cost;
      if (
        credits < 0 ||
        currentRunnerPrepaidRunQuote(params.input, projection.action)
      )
        return undefined;
      const rig = view.own.rig ?? [];
      const prefix = assessKnownRezzedIcePath(
        outer,
        rig,
        credits,
        visibleInstalledRoot(server),
        view.opponent.credits,
        {
          ...visibleRunnerPathTraceContext(params.input),
          targetServerId: server.id,
          additionalPassedIceCount: bypassed ? 1 : 0,
          prohibitNoisyIcebreakers: projection.noNoisyBreakers,
        },
      );
      if (
        !prefix.canReachAccess ||
        prefix.conditionalAccessReasons?.length ||
        prefix.conditionalRiskReasons?.length ||
        prefix.runEndTrashSourceIds?.length ||
        prefix.maintenanceSourceIds?.length ||
        prefix.futureClicksLost ||
        rig.some(
          (card) =>
            (prefix.carriedBreakerStrengthAfterPath?.[card.instanceId] ?? 0) >
            (card.strength ?? 0),
        )
      )
        return undefined;
      return {
        source,
        subroutine,
        options,
        prefixCost: credits - prefix.creditsAfterPath,
      };
    }
    // A plain hard stop is certified by its actual break cost. Other outer
    // subroutines may change the board, Corp liquidity or the run's timing.
    if (
      quote.subroutines.some(
        ({ type, unbrokenRunEffect }) =>
          type !== "end_the_run" || unbrokenRunEffect !== undefined,
      )
    )
      return undefined;
  }
  return undefined;
}

function evaluateRunnerIceDeflectionPath(
  params: RunnerRunPathParams,
  projection: InternalRunActionProjection,
  economy: RunnerEconomyPosture,
  riskModel: RunnerOpponentModel["unrezzedIceRiskModel"],
): RunnerRunTargetEvaluation | undefined {
  const sourceQuote = quoteReachableIceDeflection(params, projection);
  if (!sourceQuote)
    return evaluateRunnerRunPath(params, projection, economy, riskModel);
  const { source, subroutine, options, prefixCost } = sourceQuote;

  const direct = evaluateRunnerRunPath(
    { ...params, quoteRedirectOutcome: true },
    projection,
    economy,
    riskModel,
  );
  if (!direct?.routeQuote || !direct.redirectOutcome) return direct;

  const makeRun = boundMakeRunEffect(
    params.input,
    projection.action,
    projection.sourceCardId,
  );
  const results = options.destinations.map(({ serverId, entryIndex }) => ({
    serverId,
    evaluation: evaluateRunnerRunPath(
      {
        ...withCorpRedirectPayment(params, options.costCredits),
        iceEntryIndex: entryIndex,
        iceDeflectionPrefixCost: prefixCost,
      },
      {
        ...retargetRunProjection(projection, serverId, makeRun, params.input),
        bypassFirstIce: false,
      },
      economy,
      riskModel,
    ),
  }));
  const decline =
    options.costCredits > 0
      ? evaluateRunnerRunPath(
          {
            ...params,
            quoteRedirectOutcome: true,
            declinedIceDeflection: {
              iceInstanceId: source.instanceId,
              subroutineId: subroutine.id,
            },
          },
          projection,
          economy,
          riskModel,
        )
      : undefined;
  const destinations = results.flatMap(({ serverId, evaluation }) =>
    evaluation?.redirectOutcome
      ? [{ serverId, consequence: evaluation.redirectOutcome }]
      : [],
  );
  if (
    destinations.length !== options.destinations.length ||
    (options.costCredits > 0 && !decline?.redirectOutcome)
  )
    throw new Error("Missing outcome for a visible ICE deflection branch.");

  const worst = worstRunnerRedirectOutcome([
    ...destinations.map(({ consequence }) => consequence),
    ...(decline?.redirectOutcome ? [decline.redirectOutcome] : []),
  ])!;
  const hasSafeAccess =
    !worst.lethal &&
    worst.reachability !== "no_access" &&
    worst.reachability !== "unknown" &&
    worst.value > 0;
  // A single, forced destination can carry its material payoff forward.
  // Distinct Corp choices and paid decline are still evaluated for the risk
  // comparison, but cannot certify access to one specific alternate root.
  const alternative =
    options.costCredits === 0 && results.length === 1
      ? results[0]!.evaluation
      : undefined;
  const verifiedAlternatePayoff =
    alternative?.knownAccessState === "known_payoff";
  const allow =
    alternative?.pathPassability === "reachable" &&
    alternative.accessPayoffContestable !== false &&
    verifiedAlternatePayoff &&
    hasSafeAccess &&
    (direct.pathPassability !== "reachable" ||
      worst.value > direct.redirectOutcome.value);
  const iceDeflection: NonNullable<RunnerRunTargetEvaluation["iceDeflection"]> =
    {
      sourceIceInstanceId: source.instanceId,
      subroutineId: subroutine.id,
      costCredits: options.costCredits,
      prefer: allow
        ? "allow"
        : direct.pathPassability === "reachable"
          ? "break"
          : "avoid",
      destinations,
      ...(decline?.redirectOutcome
        ? { corpDecline: decline.redirectOutcome }
        : {}),
    };
  const evidence = destinations.map(
    ({ serverId, consequence }) =>
      `runner_ice_deflection:${source.instanceId}:${serverId}:cost=${options.costCredits}:access=${consequence.reachability}:damage=${consequence.damage}:program_loss=${consequence.programLossRisk}:lethal=${consequence.lethal}`,
  );
  if (!allow || !alternative?.routeQuote) {
    return {
      ...direct,
      iceDeflection,
      evidence: [...direct.evidence, ...evidence],
    };
  }
  return {
    ...alternative,
    targetServerId: direct.targetServerId,
    targetKind: direct.targetKind,
    actionId: direct.actionId,
    runActionProjection: direct.runActionProjection,
    scoreThreat: false,
    iceDeflection,
    routeQuote: {
      ...alternative.routeQuote,
      reachability: "conditional_access",
      knownCost: alternative.routeQuote.knownCost + prefixCost,
      guaranteedKnownCost:
        alternative.routeQuote.guaranteedKnownCost + prefixCost,
      availableCredits: alternative.routeQuote.availableCredits + prefixCost,
      conditionalReasons: [
        ...alternative.routeQuote.conditionalReasons,
        "corp_ice_deflection",
      ],
    },
    evidence: [
      ...alternative.evidence,
      ...evidence,
      "runner_ice_deflection_prefer_allow",
    ],
  };
}

function evaluateRunnerRunPath(
  params: EvaluateRunnerRunTargetsParams & {
    quotedRunnerGripCount?: number;
    centralPostRunReserve?: number;
    quoteRedirectOutcome?: true;
    iceEntryIndex?: number;
    iceDeflectionPrefixCost?: number;
    declinedIceDeflection?: { iceInstanceId: string; subroutineId: string };
  },
  projection: InternalRunActionProjection,
  economyPosture: RunnerEconomyPosture,
  unrezzedIceRiskModel: RunnerOpponentModel["unrezzedIceRiskModel"],
  quotedPath?: KnownRezzedIcePathAssessment,
): RunnerRunTargetEvaluation | undefined {
  const targetServerId = projection.targetServerId;
  if (!targetServerId) return undefined;
  const targetKind = targetKindForServerId(targetServerId);
  if (!targetKind) return undefined;
  const accessServerId = projection.accessServerId ?? targetServerId;
  const accessTargetKind = targetKindForServerId(accessServerId);
  if (!accessTargetKind) return undefined;
  const server = params.input.playerView.servers.find(
    (candidate) => candidate.id === targetServerId,
  );
  const accessServer = params.input.playerView.servers.find(
    (candidate) => candidate.id === accessServerId,
  );
  const actionCreditCost = projection.action.costs.reduce(
    (sum, cost) => sum + Math.max(0, cost.credits ?? 0),
    0,
  );
  const actionClickCost = projection.action.costs.reduce(
    (sum, cost) => sum + Math.max(0, cost.clicks ?? 0),
    0,
  );
  const prepaidRun = currentRunnerPrepaidRunQuote(
    params.input,
    projection.action,
  );
  // The quoted route is evaluated after entry. Neither the zero clamp nor
  // money opened by the run can pay an unfunded current action.
  const startActionFundingGap = prepaidRun
    ? 0
    : Math.max(0, actionCreditCost - params.input.playerView.own.credits);
  const prefixCost = params.iceDeflectionPrefixCost ?? 0;
  const creditsAfterAction =
    (prepaidRun?.guaranteedNormalCreditsAfterStart ??
      Math.max(0, params.input.playerView.own.credits - actionCreditCost)) +
    (projection.runRepayment?.advance ?? 0) -
    prefixCost;
  const temporaryRunCredits = Math.max(0, projection.temporaryRunCredits ?? 0);
  const badPublicityRunCredits = Math.max(
    0,
    params.input.playerView.own.availableBadPublicityRunCredits ?? 0,
  );
  const runOnlyCredits = temporaryRunCredits + badPublicityRunCredits;
  const creditsAvailableDuringRun = creditsAfterAction + runOnlyCredits;
  const visibleServerIce = server?.ice ?? [];
  const enteredIce =
    params.iceEntryIndex === undefined
      ? visibleServerIce
      : visibleServerIce.slice(0, params.iceEntryIndex + 1);
  const rawRouteIce = projection.bypassFirstIce
    ? enteredIce.slice(0, -1)
    : enteredIce;
  const lockIndex = projection.rezLockTargetPosition;
  const locked =
    lockIndex === undefined ? undefined : visibleServerIce[lockIndex - 1];
  const rezLockRemovesThreat =
    locked !== undefined &&
    !locked.rezzed &&
    rawRouteIce.some((ice) => ice.instanceId === locked.instanceId);
  const routeIce = rawRouteIce.filter(
    (ice) =>
      !visibleIceCannotRez(ice) &&
      (!rezLockRemovesThreat || ice.instanceId !== locked.instanceId),
  );
  const decline = params.declinedIceDeflection;
  const serverIceForVisibleRezProjection = decline
    ? routeIce.map((ice) => {
        if (ice.instanceId !== decline.iceInstanceId || !ice.effectiveRunQuote)
          return ice;
        return {
          ...ice,
          effectiveRunQuote: {
            ...ice.effectiveRunQuote,
            subroutines: ice.effectiveRunQuote.subroutines.filter(
              ({ id }) => id !== decline.subroutineId,
            ),
          },
        };
      })
    : routeIce;
  const iceAfterStrengthProjection =
    projection.encounterIceStrengthDelta === undefined &&
    projection.encounterIceBaseStrengthZeroSubtype === undefined
      ? serverIceForVisibleRezProjection
      : serverIceForVisibleRezProjection.map((ice) =>
          projectRunEncounterIce(params.input, projection.action, ice),
        );
  const projectedServerIce = boundRunnerHardwareTrashRun(params.input, projection.action, "spend")
    ? iceAfterStrengthProjection.map((ice) => !ice.effectiveRunQuote ? ice : ({
        ...ice,
        effectiveRunQuote: {
          ...ice.effectiveRunQuote,
          subroutines: ice.effectiveRunQuote.subroutines.map((subroutine) =>
            nontraceSubroutineDealsDamage(subroutine)
              ? { ...subroutine, runnerBreakProhibited: true as const }
              : subroutine,
          ),
        },
      }))
    : iceAfterStrengthProjection;
  const bypassedFirstIce =
    projection.bypassFirstIce && visibleServerIce.length > 0;
  const stealthCreditsBlocked =
    server?.statuses?.some(
      (status) =>
        status.kind === "run_payment_restriction" &&
        status.restriction === "runner_stealth_bit_payment_sources",
    ) === true;
  const rig = params.input.playerView.own.rig ?? [];
  const breakBudget = (extraFunding = 0) =>
    runnerRunPathCreditBudgetWithVisiblePools(
      creditsAvailableDuringRun + extraFunding,
      rig,
      {
        excludeStealthCredits: stealthCreditsBlocked,
        liquidCredits: creditsAfterAction + extraFunding,
      },
    );
  // Individually financed public rez threats are conditional Engine facts,
  // not fresh unknown information and not a prediction of the Corp's choice.
  const financedKnownIce = projectedServerIce.filter((ice) => {
    const cost = ice.effectiveRezCostQuote;
    return (
      ice.runnerKnownIceRezQuotes === true &&
      ice.known &&
      !ice.rezzed &&
      cost?.complete === true &&
      cost.cardId === ice.instanceId &&
      cost.targetServerId === targetServerId &&
      cost.expiresAtStateVersion === params.input.playerView.stateVersion &&
      cost.costKind === "fixed" &&
      cost.finalCredits <= params.input.playerView.opponent.credits &&
      cost.mandatoryAdditionalCosts.agendaPoints <=
        params.input.playerView.opponent.agendaPoints
    );
  });
  // A single exposed ICE can have two mutually exclusive rez prices.
  // Every funded choice must have a current Engine quote for this position.
  const subtypeBranches = (() => {
    const ice = projectedServerIce[0];
    const cost = ice?.effectiveRezCostQuote;
    const view = params.input.playerView;
    if (
      view.run ||
      projection.sourceKind !== "basic_action" ||
      bypassedFirstIce ||
      server?.ice.length !== 1 ||
      projectedServerIce.length !== 1 ||
      !ice?.known ||
      !ice.runnerKnownIceRezQuotes ||
      ice.rezzed !== false ||
      server.ice[0]?.instanceId !== ice.instanceId ||
      !cost?.complete ||
      cost.context !== "installed" ||
      cost.cardId !== ice.instanceId ||
      cost.targetServerId !== targetServerId ||
      cost.projectedServerId !== targetServerId ||
      cost.expiresAtStateVersion !== view.stateVersion ||
      cost.mandatoryAdditionalCosts.agendaPoints !== 0 ||
      cost.costKind !== "variable" ||
      cost.variableParameter.kind !== "alternate_subtype"
    )
      return undefined;
    const v = cost.variableParameter;
    const branches: typeof projectedServerIce = [];
    for (const [price, subtypes, quote] of [
      [
        v.baseSubtypesFinalCredits,
        v.baseSubtypes,
        ice.runnerSubtypeRezQuotes?.base,
      ],
      [
        v.alternateSubtypesFinalCredits,
        v.alternateSubtypes,
        ice.runnerSubtypeRezQuotes?.alternate,
      ],
    ] as const) {
      if (price > view.opponent.credits) continue;
      if (
        !quote?.complete ||
        quote.context !== "installed_post_rez" ||
        quote.cardId !== ice.instanceId ||
        quote.iceDefinitionId !== ice.definitionId ||
        quote.targetServerId !== targetServerId ||
        quote.projectedServerId !== targetServerId ||
        quote.expiresAtStateVersion !== view.stateVersion ||
        quote.effectiveRunQuote.iceInstanceId !== ice.instanceId ||
        quote.effectiveRunQuote.iceDefinitionId !== ice.definitionId
      )
        return undefined;
      branches.push({
        ...ice,
        subtypes: [...subtypes],
        effectivePostRezRunQuote: quote,
      });
    }
    return branches;
  })();
  const unquotedKnownRezThreat =
    !subtypeBranches &&
    projectedServerIce.some(
      (ice) =>
        ice.runnerKnownIceRezQuotes === true &&
        !ice.rezzed &&
        (ice.effectiveRezCostQuote?.complete !== true ||
          ice.effectiveRezCostQuote.costKind !== "fixed" ||
          (financedKnownIce.includes(ice) &&
            ice.effectivePostRezRunQuote?.complete !== true)),
    );
  const quoteKnownPath = (
    allowRandomBreakAttempts = false,
    extraFunding = 0,
  ) => {
    const assess = (financed: ReadonlySet<string>, path = projectedServerIce) =>
      assessEngineCertifiedPostRezIcePath(
        path,
        targetServerId,
        params.input.playerView.stateVersion,
        financed,
        rig,
        breakBudget(extraFunding),
        visibleInstalledRoot(server),
        params.input.playerView.opponent.credits,
        {
          ...visibleRunnerPathTraceContext(params.input),
          ...(!params.input.playerView.run
            ? {
                futureStrengthFrame: {
                  stateVersion: params.input.playerView.stateVersion,
                  runId: null,
                },
              }
            : {}),
          singleStopFromRig:
            !params.input.playerView.run &&
            projection.sourceKind === "basic_action" &&
            server?.ice.length === 1 &&
            path.length === 1 &&
            server.ice[0]?.instanceId === path[0]?.instanceId,
          quoteNextEncounterDamageForHandBudget: true,
          requireCoreDamageProtection:
            targetKind !== "remote" ||
            !runnerTargetHasTerminalContestThreat(params.input, targetServerId),
          visibleRemoteServerCount: params.input.playerView.servers.filter(
            (candidate) => isRemoteServerId(candidate.id),
          ).length,
          additionalPassedIceCount: bypassedFirstIce ? 1 : 0,
          allowRandomBreakAttempts,
          visibleCorpCredits:
            params.input.playerView.opponent.credits -
            (params.input.playerView.opponent.installRezOnlyCredits ?? 0),
          netOrCoreDamagePreventionRemaining: Math.max(
            0,
            params.input.playerView.own
              .freeNetOrCoreDamagePreventionRemaining ?? 0,
          ),
          runDamagePreventionRemaining: Math.max(
            0,
            projection.damagePreventionPool ?? 0,
          ),
          prohibitNoisyIcebreakers: projection.noNoisyBreakers,
          // A pre-run subtype change cannot depend on the later Corp choice.
          availableRunnerClicks:
            subtypeBranches && subtypeBranches.length > 1
              ? 0
              : Math.max(
                  0,
                  params.input.playerView.own.clicks - actionClickCost,
                ),
          ...(stealthCreditsBlocked
            ? { excludeStealthTraceCredits: true }
            : {}),
          ...(projection.runTraceLinkBonus !== undefined
            ? { runTraceLinkBonus: projection.runTraceLinkBonus }
            : {}),
        },
      );
    // Each branch proves only one current rez response. Never combine several
    // independently affordable quotes into a supposedly financed Corp line.
    const financedBranches = financedKnownIce.length
      ? financedKnownIce.map((ice) => new Set([ice.instanceId]))
      : [new Set<string>()];
    const responsePaths =
      projection.action.runEncounterProjectionQuote === undefined
        ? runnerCorpEncounterResponsePaths(projectedServerIce)
        : [];
    const branches = subtypeBranches?.length
      ? subtypeBranches.map((ice) => assess(new Set([ice.instanceId]), [ice]))
      : financedBranches.flatMap((financed) => [
          assess(financed),
          ...responsePaths.map((path) => assess(financed, path)),
        ]);
    const threat = branches.sort(
      (left, right) =>
        Number(left.canReachAccess) - Number(right.canReachAccess) ||
        (right.visibleBreakCost ?? 0) - (left.visibleBreakCost ?? 0),
    )[0]!;
    return (financedKnownIce.length || subtypeBranches?.length) &&
      threat.canReachAccess
      ? {
          ...threat,
          conditionalAccessReasons: [
            ...(threat.conditionalAccessReasons ?? []),
            "visible_known_ice_rez_response",
          ],
        }
      : threat;
  };
  const standardPath = quotedPath ?? quoteKnownPath();
  const probabilisticPath =
    !quotedPath &&
    !standardPath.canReachAccess &&
    (params.input.playerView.own.rig ?? []).some(
      (card) =>
        card.known &&
        randomBreakOrDamageRiskProfileForDefinitionId(card.definitionId),
    )
      ? quoteKnownPath(true)
      : undefined;
  const beforeTolls = probabilisticPath?.canReachAccess
    ? probabilisticPath
    : standardPath;
  if (!quotedPath && beforeTolls.damageBudgetAlternatives?.length) {
    const { damageBudgetAlternatives, ...selectedPath } = beforeTolls;
    // Reuse this same route evaluation and ranking for the producer's bounded
    // alternatives. Every candidate sees the actual action's complete damage,
    // hand, access and credit reserves before the existing owner compares it.
    return [selectedPath, ...damageBudgetAlternatives]
      .map((candidate) =>
        evaluateRunnerRunPath(
          params,
          projection,
          economyPosture,
          unrezzedIceRiskModel,
          candidate,
        ),
      )
      .filter(
        (target): target is RunnerRunTargetEvaluation => target !== undefined,
      )
      .sort(compareRunnerRunTargets)[0];
  }
  const tolls = projectSuccessfulRunTagTolls(
    params.input,
    targetServerId,
    beforeTolls,
    Math.max(
      0,
      (params.quotedRunnerGripCount ??
        params.input.playerView.own.gripOrHq.length) -
        runActionGripCardCost(params.input, projection),
    ),
    projection.successfulRunSelfTags ?? 0,
  );
  const pathBeforeDamageBudget = tolls.path;
  const creditsAfterRun =
    generalCreditsRemainingAfterRun(
      pathBeforeDamageBudget,
      creditsAfterAction,
      runOnlyCredits,
    ) - tolls.reservedAfterSourceCost;
  const creditsAfterRepayment = projection.runRepayment
    ? Math.max(0, creditsAfterRun - projection.runRepayment.due)
    : creditsAfterRun;
  const replacementPayoff = accessReplacementPayoffForTarget(
    params,
    projection,
    accessServerId,
    accessTargetKind,
    economyPosture,
    creditsAfterRun,
    creditsAfterAction,
    projection.accessReplacement === "trash_rezzed_ice_on_fort_and_tag_runner" &&
      beforeTolls.canReachAccess
      ? Math.max(
          0,
          Math.min(
            creditsAfterAction - generalCreditsRemainingAfterRun(
              beforeTolls, creditsAfterAction, runOnlyCredits,
            ),
            beforeTolls.visibleBreakCost ?? 0,
          ),
        )
      : 0,
  );
  const availableHqInspection =
    targetServerId === "archives" &&
    accessServerId === "archives" &&
    !projection.accessReplacement
      ? runnerArchivesHqInspection(params.input, params.beliefState)
      : undefined;
  const marginalHqRefreshDeferred =
    availableHqInspection?.unknownHqCards === 1 &&
    params.input.playerView.opponent.handCount > 1 &&
    actionClickCost > 0 &&
    (params.input.playerView.own.clicks <= actionClickCost ||
      (creditsAfterRun < economyPosture.desiredCreditReserve &&
        params.input.legalActions.some((a) => a.type === "gain_credit")));
  const hqInspection = marginalHqRefreshDeferred
    ? undefined
    : availableHqInspection;
  const inspectionPayoff: ReturnType<typeof payoffForTarget> | undefined =
    hqInspection && {
      accessPayoff: "access_bonus",
      accessFacts: {
        knownTargetDefinitionIds: [],
        trashBudget: "not_applicable",
      },
      knownAccessState: "known_payoff",
      accessNoveltyRatio: 0,
      scoreAdjustment: 60 * Math.min(3, hqInspection.unknownHqCards),
      evidence: ["archives_hq_inspection_new_information"],
    };
  let payoff =
    replacementPayoff ??
    inspectionPayoff ??
    payoffForTarget(params, accessServerId, accessTargetKind, economyPosture, {
      creditsAfterPath: Math.max(0, creditsAfterRun),
      visibleBreakCost: pathBeforeDamageBudget.visibleBreakCost ?? 0,
      economyReserve: economyPosture.desiredCreditReserve,
      minimumCreditFloor: economyPosture.minimumCreditFloor,
      ...(projection.baseAccessDepth !== undefined
        ? { baseAccessDepth: projection.baseAccessDepth }
        : {}),
    });
  if (
    projection.action.runEncounterProjectionQuote
      ?.ignoreApSubroutinesAndNetCoreDamage &&
    payoff.knownAccessDamage &&
    payoff.knownAccessDamage.damageType !== "meat"
  ) {
    payoff = {
      ...payoff,
      knownAccessDamage: undefined,
      evidence: [
        ...payoff.evidence,
        "run_action_ignores_visible_access_net_core_damage",
      ],
    };
  }
  if (marginalHqRefreshDeferred) {
    payoff = {
      ...payoff,
      evidence: [
        ...payoff.evidence,
        "archives_hq_inspection_marginal_refresh_deferred",
      ],
    };
  }
  const damageCost =
    projection.action.payload?.unpreventableDamage === true
      ? numberPayloadValue(projection.action, ["damageAmount"])
      : 0;
  if (
    damageCost === undefined ||
    !Number.isSafeInteger(damageCost) ||
    damageCost < 0
  )
    return undefined;
  const runActionGripCost =
    runActionGripCardCost(params.input, projection) + damageCost;
  const projectedGripAfterRunAction = Math.max(
    0,
    (params.quotedRunnerGripCount ??
      params.input.playerView.own.gripOrHq.length) -
      runActionGripCost -
      tolls.damage,
  );
  const damageProjectionForPath = (quotedPath: KnownRezzedIcePathAssessment) =>
    projectRunnerVisibleIceDamage(params.input, projectedServerIce, {
      // The known path has already committed access-preserving breaker and
      // encounter costs.  Optional damage avoidance may only spend what is
      // actually left after those commitments.
      generalCredits: quotedPath.creditsAfterPath,
      deferredNextEncounterDamage: quotedPath.deferredNextEncounterDamage,
      ...(quotedPath.paidSubroutineBreaks
        ? { paidSubroutineBreaks: quotedPath.paidSubroutineBreaks }
        : {}),
      ...(quotedPath.fullyBrokenIceInstanceIds
        ? {
            fullyBrokenIceInstanceIds: quotedPath.fullyBrokenIceInstanceIds,
          }
        : {}),
      runDamagePreventionRemaining: Math.max(
        0,
        projection.damagePreventionPool ?? 0,
      ),
      handCount: projectedGripAfterRunAction,
      requiredHandFloor: runnerConfirmedDamageRequiredHandFloor(
        params.input,
        projectedGripAfterRunAction,
      ),
      ...(payoff.knownAccessDamage
        ? {
            postPathDamage: {
              amount: payoff.knownAccessDamage.amount,
              damageType: payoff.knownAccessDamage.damageType,
              sourceDefinitionId: payoff.knownAccessDamage.sourceDefinitionId,
            },
          }
        : {}),
    });
  const damageForPath = (quotedPath: KnownRezzedIcePathAssessment) =>
    damageProjectionForPath(quotedPath).assessment;
  const visibleDamageProjection = damageProjectionForPath(
    pathBeforeDamageBudget,
  );
  const openingIce = projectedServerIce.at(-1);
  const openingSubroutine = openingIce?.effectiveRunQuote?.subroutines[0];
  // An entry roll resolves before this rezzed encounter can be withdrawn
  // from. Price its first damaging subroutine independently of breaks quoted
  // for a successful roll, even if the Runner could act again after the hit.
  const directRunEntry =
    projection.structure === "direct_start_run" ||
    (projection.action.type === "play_event" &&
      projection.action.payload?.runnerEventRun === true &&
      projection.action.payload.serverId === targetServerId);
  const openingLowRollDamage =
    params.input.playerView.timingPoint === "runner_action.main" &&
    directRunEntry &&
    !bypassedFirstIce &&
    (targetKind === "rd" || targetKind === "hq") &&
    payoff.accessPayoff !== "agenda" &&
    pathBeforeDamageBudget.canReachAccess &&
    pathBeforeDamageBudget.conditionalAccessReasons?.includes(
      "visible_random_breaker_strength",
    ) &&
    openingIce?.rezzed === true &&
    openingSubroutine?.type === "do_damage" &&
    openingSubroutine.damageType === "core"
      ? projectRunnerVisibleIceDamage(params.input, [openingIce], {
          openingSubroutineAtMinimumRoll: { breakBudget: breakBudget() },
          runDamagePreventionRemaining: projection.damagePreventionPool ?? 0,
          handCount: projectedGripAfterRunAction,
        }).assessment
      : undefined;
  const visibleLethalIceDamage =
    visibleDamageProjection.assessment ?? openingLowRollDamage;
  // Classify the prerequisite that can remove this exact damage blocker.
  // This hypothetical quote never authorizes the presently unfunded run.
  const exactFundingGap = Math.max(
    0,
    (pathBeforeDamageBudget.visibleBreakCost ?? 0) - creditsAvailableDuringRun,
  );
  const fundedPath =
    visibleLethalIceDamage &&
    pathBeforeDamageBudget.unpayableReason === "ice_unaffordable" &&
    exactFundingGap > 0
      ? quoteKnownPath(
          Boolean(probabilisticPath?.canReachAccess),
          exactFundingGap,
        )
      : undefined;
  const fundingRemovesDamageBlocker = Boolean(
    fundedPath?.canReachAccess && damageForPath(fundedPath) === undefined,
  );
  const path = knownPathAfterDamageBudget(
    pathBeforeDamageBudget,
    visibleLethalIceDamage === undefined,
  );
  const cumulativeVisibleAndKnownAccessDamageLethal = Boolean(
    payoff.knownAccessDamage &&
    visibleLethalIceDamage?.evidenceCode.startsWith(
      "runner_visible_lethal_ice_damage|",
    ),
  );
  const knownCentralAgenda =
    accessTargetKind !== "remote" &&
    payoff.accessPayoff === "agenda" &&
    payoff.accessFacts.knownTargetDefinitionIds.length > 0;
  const needsAgendaStealBudget =
    !replacementPayoff &&
    (knownCentralAgenda ||
      (accessTargetKind === "remote" &&
        (payoff.accessPayoff === "agenda" ||
          payoff.accessPayoff === "unknown")));
  const agendaStealCreditRequirement = needsAgendaStealBudget
    ? runnerAgendaStealCreditRequirement(
        params.input,
        accessServerId,
        payoff.accessPayoff === "agenda" &&
          payoff.accessFacts.knownTargetDefinitionIds.length > 0
          ? payoff.accessFacts.knownTargetDefinitionIds
          : undefined,
      )
    : undefined;
  const agendaStealBudgetBlocked =
    needsAgendaStealBudget &&
    (agendaStealCreditRequirement === undefined ||
      creditsAfterRun < agendaStealCreditRequirement);
  const effectiveAccessPayoffContestable =
    cumulativeVisibleAndKnownAccessDamageLethal || agendaStealBudgetBlocked
      ? false
      : payoff.accessPayoffContestable;
  const scoringRemoteTrashReserve =
    accessTargetKind === "remote" &&
    runnerRunProjectionPreservesNormalAccess(params.input, projection) &&
    payoff.accessPayoff !== "agenda"
      ? runnerScoringRemoteTrashReserve(params.input.playerView, accessServerId)
      : undefined;
  const accessPayoffRequiresFunding =
    agendaStealBudgetBlocked &&
    agendaStealCreditRequirement !== undefined &&
    !cumulativeVisibleAndKnownAccessDamageLethal &&
    payoff.accessPayoffContestable !== false;
  const knownAccessDamageSurvivalCapacityAfterAction =
    payoff.knownAccessDamage === undefined
      ? undefined
      : projectedGripAfterRunAction +
        payoff.knownAccessDamage.preventionRemaining +
        (payoff.knownAccessDamage.damageType === "meat"
          ? 0
          : Math.max(0, projection.damagePreventionPool ?? 0));
  const knownAccessDamageSurvivableAfterAction =
    cumulativeVisibleAndKnownAccessDamageLethal
      ? false
      : payoff.knownAccessDamage === undefined ||
          knownAccessDamageSurvivalCapacityAfterAction === undefined
        ? undefined
        : payoff.knownAccessDamage.amount <=
          knownAccessDamageSurvivalCapacityAfterAction;
  const installedRunPayoff = installedRunPayoffForTarget(
    params.input,
    accessTargetKind,
    creditsAfterRun,
    params.input.playerView.run?.hasPassedIce === true ||
      (params.input.playerView.run
        ? params.input.playerView.run.position?.kind === "ice"
        : visibleServerIce.length > 0),
    runnerTagCreditRunPayoff(
      params.input,
      projection.action,
      creditsAfterRun,
      path.canReachAccess &&
        !path.consumedBreakerId &&
        !path.maintenanceSourceIds?.length &&
        !path.runEndTrashSourceIds?.length &&
        !path.visibleIceRunHazards?.length &&
        visibleServerIce.every(
          (c) => c.known && c.rezzed && c.effectiveRunQuote,
        ),
    ),
  );
  const runActionPayoff = runActionPayoffForTarget(
    params.input,
    projection,
    accessTargetKind,
    bypassedFirstIce,
  );
  const reservePayoff = programReserveRunPayoff(
    {
      ...params.input,
      playerView: {
        ...params.input.playerView,
        own: {
          ...params.input.playerView.own,
          rig: (params.input.playerView.own.rig ?? []).filter(
            (c) =>
              path.consumedBreakerId !== c.instanceId &&
              !path.maintenanceSourceIds?.includes(c.instanceId) &&
              !path.runEndTrashSourceIds?.includes(c.instanceId) &&
              !tolls.consumedSourceIds.includes(c.instanceId),
          ),
        },
      },
    },
    params.input.playerView.run?.successfulServerId ??
      (projection.sourceKind === "basic_action"
        ? projection.targetServerId
        : undefined),
  );
  installedRunPayoff.futureSetupValue += reservePayoff.value;
  installedRunPayoff.scoreBonus = Math.min(
    INSTALLED_RUN_PAYOFF_SCORE_CAP,
    installedRunPayoff.scoreBonus + reservePayoff.value,
  );
  installedRunPayoff.evidence.push(...reservePayoff.evidence);
  const combinedRunPayoff = combineRunPayoffs(
    installedRunPayoff,
    runActionPayoff,
    runnerRunProjectionPreservesNormalAccess(params.input, projection),
  );
  const developsArchiveService = archiveServiceDevelopmentValue(params.input,projection) > 0;
  const bankCredits = installedRunPayoff.centralRunCreditBankCredits ?? 0;
  const earnsCentralBankIncome =
    path.canReachAccess &&
    bankCredits > 0 &&
    creditsAfterRun + bankCredits > params.input.playerView.own.credits;
  if (
    (accessTargetKind === "hq" &&
      payoff.knownAccessState === "known_no_current_payoff" &&
      combinedRunPayoff.scoreBonus - combinedRunPayoff.immediateAccessValue >
        0) ||
    ((reservePayoff.value > 0 || developsArchiveService || earnsCentralBankIncome) &&
      (payoff.knownAccessState === "unknown" ||
        payoff.knownAccessState === "known_no_current_payoff"))
  ) {
    // Successful-run rewards that use neither the identity nor the novelty of
    // an accessed card continue to contribute their own value.
    payoff = {
      ...payoff,
      accessPayoff: "access_bonus",
      knownAccessState: "known_payoff",
      scoreAdjustment: -scoreForPayoff("access_bonus"),
      evidence: [
        ...payoff.evidence,
        developsArchiveService
          ? "archive_service_run_independent_payoff"
          : reservePayoff.value > 0
            ? "program_reserve_run_independent_payoff"
            : earnsCentralBankIncome
              ? "central_success_credit_bank_independent_payoff"
              : "hq_run_independent_payoff",
      ],
    };
  }
  const scoreThreat =
    projection.accessReplacement !==
      "trash_rezzed_ice_on_fort_and_tag_runner" &&
    accessTargetKind === "remote" &&
    remoteHasScoreThreat(accessServer);
  const accessPayoff = accessPayoffWithInstalledRunPayoff({
    basePayoff: payoff.accessPayoff,
    knownAccessState: payoff.knownAccessState,
    accessNoveltyRatio: payoff.accessNoveltyRatio,
    installedRunPayoff: combinedRunPayoff,
    scoreThreat,
  });
  const rankedAccessTarget = rankedAccessTargetForServer(
    params.rankedAccessTargets,
    accessServerId,
  );
  const accessOutcomeMemory =
    params.accessOutcomeMemory ??
    deriveObservedRemoteNoProgressAccessMemory(params.input, accessServerId);
  const selfTagHandSafety = runnerPostRunSelfTagHandSafety({
    input: tolls.consumedSourceIds.length
      ? {
          ...params.input,
          playerView: {
            ...params.input.playerView,
            own: {
              ...params.input.playerView.own,
              rig: (params.input.playerView.own.rig ?? []).filter(
                (c) => !tolls.consumedSourceIds.includes(c.instanceId),
              ),
            },
          },
        }
      : params.input,
    projection: { ...projection, successfulRunSelfTags: tolls.tags },
    preservesAgendaAccess:
      runnerRunProjectionPreservesNormalAccess(params.input, projection) &&
      (accessPayoff === "agenda" ||
        accessPayoff === "score_threat" ||
        scoreThreat ||
        params.input.playerView.own.agendaPoints >=
          params.input.playerView.agendaPointsToWin - 2),
    handAfterAction: Math.max(
      0,
      projectedGripAfterRunAction - (projection.runRepayment?.meatDamage ?? 0),
    ),
    clicksAfterRun: Math.max(
      0,
      params.input.playerView.own.clicks - actionClickCost,
    ),
    creditsAfterRun:
      creditsAfterRepayment +
      (projection.successfulRunBeforeAccessCreditGain ?? 0) +
      ((projection.accessReplacement === "optional_runner_gain_credits" &&
        runnerRunProjectionPreservesNormalAccess(params.input, projection)) ||
      (projection.successfulRunRunnerCreditGainRequiresOpponentCredits &&
        params.input.playerView.opponent.credits <= 0)
        ? 0
        : (projection.successfulRunRunnerCreditGain ?? 0)),
  });
  const randomBreakOrDamageRiskAssessment =
    assessRandomBreakOrDamageRiskForQuotedRunPath(params.input, {
      targetServerId,
      visibleIce: projectedServerIce,
      fullPath: pathBeforeDamageBudget,
      stablePath: quotedPath ? quoteKnownPath() : standardPath,
      handAfterActionCost: projectedGripAfterRunAction,
      accessPayoff,
      scoreThreat,
    });
  const riskyUniversalCoverage =
    hasRiskyUniversalPressure(params) && (server?.ice.length ?? 0) > 0;
  const basePathPassability = pathPassabilityFor(path);
  const spendLimitBlocksPath =
    projection.spendLimit !== undefined &&
    (path.visibleBreakCost ?? 0) > projection.spendLimit;
  const probabilisticUniversalPathReachable = Boolean(
    pathBeforeDamageBudget.canReachAccess &&
    randomBreakOrDamageRiskCanCarryRunPath(randomBreakOrDamageRiskAssessment),
  );
  let pathPassability = randomBreakOrDamageRiskAssessment?.blockedByHandBuffer
    ? "blocked_by_random_break_damage_hand_buffer"
    : probabilisticUniversalPathReachable
      ? "reachable"
      : spendLimitBlocksPath
        ? "blocked_unpayable"
        : basePathPassability;
  if (visibleLethalIceDamage) {
    // Unpaid damage does not erase an exact, structurally supported break
    // quote. Keep its funding blocker so Coverage does not install the same
    // answer again. The damage assessment still forbids starting this run.
    pathPassability = fundingRemovesDamageBlocker
      ? "blocked_unpayable"
      : visibleLethalIceDamage.evidenceCode.startsWith(
            "runner_visible_ice_damage_below_required_hand_floor|",
          )
        ? "blocked_by_visible_damage_hand_buffer"
        : basePathPassability === "blocked_unpayable"
          ? "blocked_unpayable"
          : "blocked_unbreakable";
  }
  if (selfTagHandSafety && pathPassability === "reachable") {
    pathPassability = "blocked_by_visible_damage_hand_buffer";
  }
  if (unquotedKnownRezThreat) pathPassability = "unknown_post_rez";
  if (tolls.fundingGap > 0) pathPassability = "blocked_unpayable";
  if (
    tolls.damage >
    (params.quotedRunnerGripCount ??
      params.input.playerView.own.gripOrHq.length) -
      runActionGripCost
  )
    pathPassability = "blocked_by_visible_damage_hand_buffer";
  if (tolls.unknown) pathPassability = "unknown_tag_receipt";
  const unknownUnrezzedIceCount = projectedServerIce.filter(
    (card) => card.rezzed !== true && card.known === false,
  ).length;
  const unknownUnrezzedIcePositions = projectedServerIce.flatMap(
    (card, index) =>
      card.rezzed !== true && card.known === false ? [index] : [],
  );
  const visibleDuringRunRezSupport =
    server?.statuses?.some(
      (status) => status.kind === "during_run_ice_rez_support",
    ) === true;
  const pathRouteQuote = quoteRunnerRunRoute({
    path,
    availableCredits: creditsAvailableDuringRun,
    unknownIceCount: unknownUnrezzedIceCount,
    runnerGripCount: projectedGripAfterRunAction,
    ...(tolls.finalUnfundedToll !== undefined &&
    !tolls.unknown &&
    !visibleLethalIceDamage &&
    !selfTagHandSafety
      ? { finalUnfundedToll: tolls.finalUnfundedToll }
      : {}),
  });
  // At the minimum toll top-up the entire remaining general balance is
  // consumed. The access conversion needs its own funds.
  const accessConversionFundingGap =
    agendaStealCreditRequirement === undefined
      ? undefined
      : tolls.fundingGap > 0
        ? tolls.fundingGap + agendaStealCreditRequirement
        : Math.max(0, agendaStealCreditRequirement - creditsAfterRun);
  const baseRouteQuote = {
    ...pathRouteQuote,
    fundingGap:
      accessConversionFundingGap === undefined
        ? Math.max(pathRouteQuote.fundingGap, tolls.fundingGap)
        : Math.max(
            pathRouteQuote.fundingGap,
            accessConversionFundingGap,
            tolls.fundingGap,
          ),
    evidence: [
      ...pathRouteQuote.evidence,
      ...tolls.evidence,
      ...(needsAgendaStealBudget
        ? [
            `run_target_agenda_steal_credit_requirement:${agendaStealCreditRequirement ?? "unknown"}`,
            `run_target_agenda_steal_funding_gap:${agendaStealCreditRequirement === undefined ? "unknown" : accessConversionFundingGap}`,
          ]
        : []),
    ],
  };
  const { noAccessReason: _noAccessReason, ...conditionalBaseRouteQuote } =
    baseRouteQuote;
  const routeQuote =
    probabilisticUniversalPathReachable &&
    baseRouteQuote.reachability === "no_access"
      ? {
          ...conditionalBaseRouteQuote,
          reachability: "conditional_access" as const,
          conditionalReasons: ["probabilistic_breaker_route"],
          evidence: [
            ...baseRouteQuote.evidence,
            "route_reachability:conditional_access",
            "route_conditional:probabilistic_breaker_route",
          ],
        }
      : baseRouteQuote;
  if (
    pathPassability === "reachable" &&
    ((routeQuote.reachability === "guaranteed_access" &&
      (routeQuote.fundingGap > 0 || creditsAfterRun < 0)) ||
      routeQuote.noAccessReason ===
        "unaffordable_visible_trace_access_prevention")
  ) {
    pathPassability = "blocked_unpayable";
  }
  const runCommitment =
    unknownUnrezzedIceCount > 0 ? "probe_only" : "full_path";
  const unrezzedIceRisk =
    unrezzedIceRiskModel.find((entry) => entry.serverId === targetServerId)
      ?.risk ?? 0;
  const corpCanRezUnknownIce =
    params.input.playerView.opponent.credits > 0 || visibleDuringRunRezSupport;
  const unrezzedIceRiskCreditBuffer =
    unknownUnrezzedIceCount > 0 && corpCanRezUnknownIce
      ? Math.max(1, Math.ceil(unrezzedIceRisk * 4))
      : 0;
  if (
    pathPassability === "reachable" &&
    unknownUnrezzedIceCount > 0 &&
    visibleDuringRunRezSupport &&
    params.input.playerView.opponent.credits > 0 &&
    creditsAvailableDuringRun <= 0
  ) {
    pathPassability = "blocked_unpayable";
  }
  const multiaccessAvailable = combinedRunPayoff.multiaccessAvailable;
  const stealOrTrashAffordable = stealOrTrashAffordableFor(
    accessPayoff,
    effectiveAccessPayoffContestable,
  );
  const unproductiveVisibleRunPath =
    runnerRunTargetPathIsUnproductive(path) &&
    !probabilisticUniversalPathReachable;
  const visibleTraceEndRunLockUnavoidable =
    path.knownPathBlockedByUnavoidableTraceRunLock === true;
  const visibleIceHazardPenalty = path.visibleIceHazardPenalty ?? 0;
  const visibleIceHazardAvoidanceCost = path.visibleIceHazardAvoidanceCost ?? 0;
  const creditsAfterAvoidingVisibleIceHazards =
    path.creditsAfterAvoidingVisibleIceHazards !== undefined
      ? generalCreditsRemainingAfterRun(
          path,
          creditsAfterAction,
          runOnlyCredits,
        )
      : creditsAfterRun;
  const expectedTagsFromVisibleIce = path.expectedTagsFromVisibleIce ?? 0;
  const unavoidableVisibleIceHazardCount =
    path.unavoidableVisibleIceHazardCount ?? 0;
  const visibleTraceTagHazardUnavoidable =
    path.visibleTraceTagHazardUnavoidable === true;
  const futureClicksLost = path.futureClicksLost ?? 0;
  const runnerMatchpointCentralAccess =
    runnerRunProjectionPreservesNormalAccess(params.input, projection) &&
    (accessTargetKind === "rd" || accessTargetKind === "hq") &&
    payoff.knownAccessState !== "known_no_current_payoff" &&
    params.input.playerView.own.agendaPoints >=
      params.input.playerView.agendaPointsToWin - 2;
  // The reserve uses Grip after damage already accounted for by the path.
  const randomBreakEncounterHandBuffer =
    randomBreakOrDamageRiskAssessment &&
    randomBreakOrDamageRiskAssessment.unbrokenEncounterDamageLikely > 0
      ? Math.max(
          0,
          randomBreakOrDamageRiskAssessment.maxSingleFailureDamage +
            randomBreakOrDamageRiskAssessment.unbrokenEncounterDamageLikely -
            visibleDamageProjection.projectedDamage,
        )
      : 0;
  // Preserve a direct last-click steal chance when there is no funding click.
  const reserveForTrash =
    scoringRemoteTrashReserve !== undefined &&
    (creditsAfterRun >= scoringRemoteTrashReserve ||
      params.input.playerView.own.clicks > actionClickCost ||
      accessServer?.root.every((card) => card.known) === true)
      ? scoringRemoteTrashReserve
      : 0;
  const prerunReserveQuote = quoteRunnerPrerunReserve({
    scoringRemoteTrashCredits: reserveForTrash,
    input: params.input,
    deckCapabilities: params.deckCapabilities,
    projection,
    targetServerId,
    accessPayoff,
    scoreThreat,
    multiaccessAvailable,
    runnerMatchpointCentralAccess,
    knownPathCost: routeQuote.guaranteedKnownCost,
    knownPathHasGuaranteedAccess:
      routeQuote.reachability === "guaranteed_access",
    creditsAfterKnownPath: creditsAfterRun,
    unknownIceCount: unknownUnrezzedIceCount,
    unknownIcePositions: unknownUnrezzedIcePositions,
    unrezzedIceRiskCreditBuffer,
    riskyUniversalCoverage,
    visibleDuringRunRezSupport,
    runnerGripCount: visibleDamageProjection.projectedHandAfterDamage,
    projectedKnownDamage: visibleDamageProjection.projectedDamage,
    requiredEncounterHandBuffer: Math.max(
      randomBreakEncounterHandBuffer,
      path.deferredNextEncounterDamage?.length
        ? (visibleLethalIceDamage?.requiredHandFloor ?? 0)
        : 0,
    ),
  });
  // The unknown remainder requires both liquid credits and a surviving grip.
  // Known damage avoidance may spend only the money outside that same reserve.
  const visibleDamageViolatesPrerunReserve =
    prerunReserveQuote.requiredHandBuffer > 0
      ? runnerVisibleLethalIceDamageAssessment(
          params.input,
          projectedServerIce,
          {
            generalCredits: Math.max(
              0,
              path.creditsAfterPath - prerunReserveQuote.requiredCredits,
            ),
            ...(path.paidSubroutineBreaks
              ? { paidSubroutineBreaks: path.paidSubroutineBreaks }
              : {}),
            ...(path.fullyBrokenIceInstanceIds
              ? { fullyBrokenIceInstanceIds: path.fullyBrokenIceInstanceIds }
              : {}),
            runDamagePreventionRemaining: Math.max(
              0,
              projection.damagePreventionPool ?? 0,
            ),
            handCount: projectedGripAfterRunAction,
            deferredNextEncounterDamage: path.deferredNextEncounterDamage,
            requiredHandFloor: prerunReserveQuote.requiredHandBuffer,
          },
        )
      : undefined;
  if (visibleDamageViolatesPrerunReserve && pathPassability === "reachable") {
    pathPassability = "blocked_by_visible_damage_hand_buffer";
  }
  if (
    pathPassability === "reachable" &&
    projection.runRepayment &&
    visibleDamageProjection.projectedHandAfterDamage <
      projection.runRepayment.meatDamage
  )
    pathPassability = "blocked_by_visible_damage_hand_buffer";
  if (startActionFundingGap > 0 && pathPassability === "reachable") {
    pathPassability = "blocked_unpayable";
  }
  const unrezzedIceRiskUnderfunded = prerunReserveQuote.creditGap > 0;
  const outerIce = visibleServerIce.at(-1);
  const remoteBypassHasGuaranteedPath =
    accessTargetKind === "remote" &&
    accessPayoff === "unknown" &&
    payoff.knownAccessState === "unknown" &&
    effectiveAccessPayoffContestable === true &&
    bypassedFirstIce &&
    pathPassability === "reachable" &&
    routeQuote.reachability === "guaranteed_access" &&
    routeQuote.fundingGap === 0 &&
    routeQuote.effects.length === 0 &&
    prerunReserveQuote.status !== "blocked" &&
    economyPosture.creditReservePolicy.remoteScoreThreat !== "urgent";
  const emergencyReserve = economyPosture.creditReservePolicy.emergencyReserve;
  const fundedRezzedBypass =
    outerIce?.known === true &&
    outerIce.rezzed === true &&
    creditsAfterRun >= emergencyReserve;
  // Funding would use the only click that can take this quoted access.
  const lastClickBypassReserve =
    remoteBypassHasGuaranteedPath &&
    fundedRezzedBypass &&
    actionClickCost > 0 &&
    params.input.playerView.own.clicks === actionClickCost &&
    creditsAfterRun < economyPosture.minimumCreditFloor
      ? emergencyReserve
      : undefined;
  const guaranteedRemoteBypassAccess =
    remoteBypassHasGuaranteedPath &&
    (lastClickBypassReserve !== undefined ||
      (creditsAfterRun >= economyPosture.minimumCreditFloor &&
        (fundedRezzedBypass ||
          (outerIce?.known === false &&
            outerIce.rezzed === false &&
            corpCanRezUnknownIce))));
  const knownRemoteAgenda =
    accessServer?.root.length === 1 ? accessServer.root[0] : undefined;
  const certifiedTerminalRepaymentRun =
    projection.runRepayment !== undefined &&
    accessTargetKind === "remote" &&
    accessPayoff === "agenda" &&
    knownRemoteAgenda?.known === true &&
    knownRemoteAgenda.type === "agenda" &&
    typeof knownRemoteAgenda.agendaPoints === "number" &&
    params.input.playerView.own.agendaPoints + knownRemoteAgenda.agendaPoints >=
      params.input.playerView.agendaPointsToWin &&
    pathPassability === "reachable" &&
    routeQuote.reachability === "guaranteed_access" &&
    routeQuote.fundingGap === 0 &&
    routeQuote.effects.length === 0 &&
    (routeQuote.conditionalRiskReasons?.length ?? 0) === 0 &&
    payoff.knownAccessDamage === undefined &&
    visibleDamageProjection.projectedHandAfterDamage >=
      projection.runRepayment.meatDamage &&
    !agendaStealBudgetBlocked &&
    prerunReserveQuote.status !== "blocked";
  // A current, exact strength-adjusting activation can spend the reserve
  // only when its normal access ends the game without a risky branch.
  const currentEncounterQuote = projection.action?.runEncounterProjectionQuote;
  const certifiedTerminalStrengthRun =
    projection.action?.type === "activated_card_ability" &&
    projection.action.expiresAtStateVersion ===
      params.input.playerView.stateVersion &&
    currentEncounterQuote?.targetServerId === accessServer?.id &&
    currentEncounterQuote !== undefined &&
    ((currentEncounterQuote.encounterIceStrengthDelta ?? 0) < 0 ||
      currentEncounterQuote.encounterIceBaseStrengthZeroSubtype !==
        undefined) &&
    runnerRunProjectionPreservesNormalAccess(params.input, projection) &&
    accessTargetKind === "remote" &&
    accessPayoff === "agenda" &&
    knownRemoteAgenda?.known === true &&
    knownRemoteAgenda.type === "agenda" &&
    typeof knownRemoteAgenda.agendaPoints === "number" &&
    params.input.playerView.own.agendaPoints + knownRemoteAgenda.agendaPoints >=
      params.input.playerView.agendaPointsToWin &&
    pathPassability === "reachable" &&
    routeQuote.reachability === "guaranteed_access" &&
    routeQuote.fundingGap === 0 &&
    routeQuote.unknownIceCount === 0 &&
    routeQuote.effects.length === 0 &&
    routeQuote.conditionalReasons.length === 0 &&
    (routeQuote.conditionalRiskReasons?.length ?? 0) === 0 &&
    creditsAfterRepayment >= 0 &&
    payoff.knownAccessDamage === undefined &&
    !agendaStealBudgetBlocked;
  const certifiedTerminalLicensedAgenda =
    projection.action?.type === "start_run" &&
    accessTargetKind === "remote" &&
    accessPayoff === "agenda" &&
    knownRemoteAgenda?.known === true &&
    knownRemoteAgenda.type === "agenda" &&
    knownRemoteAgenda.runnerAgendaSubtypeStealBonus === 1 &&
    typeof knownRemoteAgenda.agendaPoints === "number" &&
    params.input.playerView.own.agendaPoints +
      knownRemoteAgenda.agendaPoints +
      1 >=
      params.input.playerView.agendaPointsToWin &&
    runnerRunProjectionPreservesNormalAccess(params.input, projection) &&
    pathPassability === "reachable" &&
    routeQuote.reachability === "guaranteed_access" &&
    routeQuote.fundingGap === 0 &&
    routeQuote.unknownIceCount === 0 &&
    routeQuote.effects.length === 0 &&
    routeQuote.conditionalReasons.length === 0 &&
    (routeQuote.conditionalRiskReasons?.length ?? 0) === 0 &&
    payoff.knownAccessDamage === undefined &&
    !agendaStealBudgetBlocked;
  const boundPostRunReserve =
    certifiedTerminalLicensedAgenda ||
    certifiedTerminalStrengthRun ||
    certifiedTerminalRepaymentRun ||
    runnerRunResourcePolicy(prerunReserveQuote) === "terminal_contest"
      ? 0
      : (lastClickBypassReserve ?? params.centralPostRunReserve);
  const targetFundingNeed = runnerRunTargetFundingNeed({
    startActionFundingGap,
    routeQuote,
    prerunReserveQuote,
    creditsAfterRun: creditsAfterRepayment,
    economyPosture,
    ...(boundPostRunReserve !== undefined ? { boundPostRunReserve } : {}),
    consumeCurrentGoalReserve:
      guaranteedRemoteBypassAccess ||
      (scoreThreat &&
        economyPosture.creditReservePolicy.remoteScoreThreat === "urgent" &&
        creditsAfterRun >= economyPosture.minimumCreditFloor) ||
      // A matchpoint central access spends its run budget. With no current
      // remote threat, the desired refill target is not a post-run liability.
      (runnerMatchpointCentralAccess &&
        economyPosture.creditReservePolicy.remoteScoreThreat === "none"),
  });
  const recommendation =
    certifiedTerminalLicensedAgenda ||
    certifiedTerminalStrengthRun ||
    certifiedTerminalRepaymentRun
      ? "run_now"
      : recommendationForRunTarget({
          targetKind: accessTargetKind,
          accessPayoff,
          ...(effectiveAccessPayoffContestable !== undefined
            ? { accessPayoffContestable: effectiveAccessPayoffContestable }
            : {}),
          ...(knownAccessDamageSurvivableAfterAction !== undefined
            ? {
                knownAccessDamageSurvivable:
                  knownAccessDamageSurvivableAfterAction,
              }
            : {}),
          knownAccessState: payoff.knownAccessState,
          accessNoveltyRatio: payoff.accessNoveltyRatio,
          pathPassability,
          creditsAfterRun: creditsAfterRepayment,
          economyPosture,
          installedRunPayoff: combinedRunPayoff,
          scoreThreat,
          unproductiveVisibleRunPath,
          visibleIceHazardPenalty,
          futureClicksLost,
          visibleIceHazardAvoidanceCost,
          creditsAfterAvoidingVisibleIceHazards,
          expectedTagsFromVisibleIce,
          unavoidableVisibleIceHazardCount,
          visibleTraceTagHazardUnavoidable,
          ...(futureClicksLost > 0 ? { futureClicksLost } : {}),
          runnerMatchpointCentralAccess,
          routeQuote,
          targetFundingNeed,
          unrezzedIceRiskUnderfunded,
          prerunReserveQuote,
          ...(accessOutcomeMemory ? { accessOutcomeMemory } : {}),
          ...(rankedAccessTarget ? { rankedAccessTarget } : {}),
          ...(randomBreakOrDamageRiskAssessment
            ? { randomBreakOrDamageRiskAssessment }
            : {}),
        });
  const rawRouteScore = scoreRunTargetEvaluation({
    targetKind: accessTargetKind,
    accessPayoff,
    guaranteedRemoteBypassAccess,
    knownAccessState: payoff.knownAccessState,
    pathPassability,
    creditsAfterRun: creditsAfterRepayment,
    economyPosture,
    scoreThreat,
    recommendation,
    multiaccessAvailable,
    installedRunPayoffScore: combinedRunPayoff.scoreBonus,
    installedImmediateAccessValue: combinedRunPayoff.immediateAccessValue,
    accessNoveltyRatio: payoff.accessNoveltyRatio,
    accessPayoffScoreAdjustment:
      payoff.scoreAdjustment +
      (certifiedTerminalLicensedAgenda ||
      certifiedTerminalStrengthRun ||
      certifiedTerminalRepaymentRun
        ? 400
        : 0),
    creditDenialReplacesAccess: replacesAccessWithCreditDenial(
      params.input,
      projection,
    ),
    visibleIceHazardPenalty,
    futureClicksLost,
    ...(accessOutcomeMemory ? { accessOutcomeMemory } : {}),
    ...(randomBreakOrDamageRiskAssessment
      ? { randomBreakOrDamageRiskAssessment }
      : {}),
  });
  const consumableRunOpportunityQuote = quoteRunnerConsumableRunOpportunity({
    input: params.input,
    projection,
    bypassedFirstIce,
    accessPayoff,
    scoreThreat,
    multiaccessAvailable,
    runnerMatchpointCentralAccess,
    rawRouteScore,
  });
  const nuisance = params.input.playerView.own.runnerCyberPsychosis?.markers;
  const routeValue = consumableRunOpportunityQuote?.effectiveRouteScore ?? rawRouteScore;
  // Three die faces keep the route, two may redirect, and one always ends it.
  // Never claim a random alternate pile as an assured payoff.
  const cyberPsychosisRoutePenalty = nuisance ? 18 + Math.floor(Math.max(0, routeValue) / 3) : 0;
  const visibleLoop = projectedServerIce.length > 0 && visibleInstalledRoot(params.input.playerView.servers
    .find((server) => server.id === targetServerId)).some((card) =>
      card.known && card.rezzed && !card.maintenance && card.definitionId !== undefined &&
      planningCardByDefinitionId(card.definitionId)?.engine.corpFortLastIceLoop !== undefined,
    );
  // Public risk only; the engine owns the independent roll after the last pass.
  const shanghaiRisk = visibleLoop ? 8 + Math.min(42, Math.ceil(routeQuote.guaranteedKnownCost * 2)) : 0;
  const score = routeValue - cyberPsychosisRoutePenalty - shanghaiRisk;
  const publicProjection = publicRunActionProjection(projection);
  return {
    schemaVersion: RUNNER_RUN_TARGET_EVALUATION_SCHEMA_VERSION,
    targetServerId,
    targetKind,
    accessServerId,
    accessTargetKind,
    actionId: projection.actionId,
    accessPayoff,
    accessFacts: payoff.accessFacts,
    ...(payoff.fortIceTrashObjective
      ? { fortIceTrashObjective: payoff.fortIceTrashObjective }
      : {}),
    ...(accessPayoffRequiresFunding
      ? { accessPayoffRequiresFunding: true as const }
      : {}),
    ...(effectiveAccessPayoffContestable !== undefined
      ? { accessPayoffContestable: effectiveAccessPayoffContestable }
      : {}),
    knownAccessState: payoff.knownAccessState,
    accessNoveltyRatio: payoff.accessNoveltyRatio,
    ...(payoff.hqAccess ? { hqAccess: payoff.hqAccess } : {}),
    ...(hqInspection ? { hqInspection } : {}),
    multiaccessAvailable,
    pathPassability,
    ...(path.missingCoverage?.length
      ? { missingCoverage: path.missingCoverage }
      : {}),
    pathCost: routeQuote.guaranteedKnownCost + prefixCost,
    ...(futureClicksLost > 0 ? { futureClicksLost } : {}),
    routeQuote,
    ...(routeQuote.reachability === "guaranteed_access" &&
    path.runEndTrashSourceIds?.length
      ? { guaranteedRunEndTrashSourceIds: path.runEndTrashSourceIds }
      : {}),
    ...(params.quoteRedirectOutcome
      ? {
          redirectOutcome: quoteRunnerRedirectOutcome({
            input: params.input,
            ice: projectedServerIce,
            path,
            route: routeQuote,
            accessValue: Math.max(
              0,
              scoreForPayoff(accessPayoff) +
                payoff.scoreAdjustment +
                combinedRunPayoff.scoreBonus +
                (scoreThreat ? 180 : 0),
            ),
            entryCredits: creditsAvailableDuringRun,
            paymentCost: prefixCost,
            handCount: projectedGripAfterRunAction,
            preventedDamagePool: projection.damagePreventionPool ?? 0,
            ...(payoff.knownAccessDamage
              ? { accessDamage: payoff.knownAccessDamage }
              : {}),
          }),
        }
      : {}),
    creditsAfterRun: creditsAfterRepayment,
    runCommitment,
    unknownUnrezzedIceCount,
    unrezzedIceRisk,
    unrezzedIceRiskCreditBuffer,
    unrezzedIceRiskUnderfunded,
    visibleDuringRunRezSupport,
    prerunReserveQuote,
    fundingNeed: targetFundingNeed,
    ...(path.visibleIceRunHazards?.length
      ? { visibleIceRunHazards: path.visibleIceRunHazards }
      : {}),
    visibleIceHazardPenalty,
    visibleIceHazardAvoidanceCost,
    creditsAfterAvoidingVisibleIceHazards,
    expectedTagsFromVisibleIce,
    unavoidableVisibleIceHazardCount,
    visibleTraceTagHazardUnavoidable,
    stealOrTrashAffordable,
    installedRunPayoff,
    ...(reservePayoff.value > 0
      ? {
          programReserveRecovery: {
            value: reservePayoff.value,
            sourceCardInstanceIds: reservePayoff.sourceCardInstanceIds,
            targetCardInstanceIds: reservePayoff.targetCardInstanceIds,
          },
        }
      : {}),
    runActionPayoff,
    runActionProjection: publicProjection,
    ...(consumableRunOpportunityQuote ? { consumableRunOpportunityQuote } : {}),
    bypassedFirstIce,
    riskyUniversalCoverage,
    ...(randomBreakOrDamageRiskAssessment
      ? { randomBreakOrDamageRiskAssessment }
      : {}),
    scoreThreat,
    recommendation,
    score,
    evidence: [
      `target:${targetServerId}`,
      ...(nuisance ? [`cyber_psychosis_random_route_penalty:${cyberPsychosisRoutePenalty}`] : []),
      ...(visibleLoop ? [`visible_fort_last_ice_loop_penalty:${shanghaiRisk}`] : []),
      `target_kind:${targetKind}`,
      `access_server:${accessServerId}`,
      `access_target_kind:${accessTargetKind}`,
      `access_payoff:${accessPayoff}`,
      ...(effectiveAccessPayoffContestable !== undefined
        ? [`access_payoff_contestable:${effectiveAccessPayoffContestable}`]
        : []),
      `known_access_state:${payoff.knownAccessState}`,
      `central_access_novelty_ratio:${payoff.accessNoveltyRatio}`,
      `path_passability:${pathPassability}`,
      ...(unquotedKnownRezThreat
        ? ["runner_known_ice_post_rez_quote_unavailable"]
        : []),
      ...(visibleDamageViolatesPrerunReserve
        ? [
            `runner_visible_damage_violates_prerun_reserve:${targetServerId}`,
            visibleDamageViolatesPrerunReserve.evidenceCode,
          ]
        : []),
      ...(openingLowRollDamage
        ? ["runner_minimum_run_start_strength_opening_core_damage"]
        : []),
      ...(visibleLethalIceDamage
        ? [
            `runner_visible_lethal_ice_damage_blocks_run_start:${targetServerId}`,
            ...(cumulativeVisibleAndKnownAccessDamageLethal
              ? [
                  `runner_visible_ice_and_known_access_damage_blocks_run_start:${targetServerId}`,
                ]
              : []),
            visibleLethalIceDamage.evidenceCode,
          ]
        : []),
      ...(path.missingCoverage?.length
        ? [`missing_coverage:${path.missingCoverage.join("|")}`]
        : []),
      `path_cost:${routeQuote.guaranteedKnownCost}`,
      `visible_break_cost:${path.visibleBreakCost ?? 0}`,
      ...routeQuote.evidence,
      ...(params.centralPostRunReserve !== undefined
        ? ["runner_central_same_access_uses_compared_reserve"]
        : []),
      ...(lastClickBypassReserve !== undefined
        ? ["runner_last_click_rezzed_bypass_uses_access_budget"]
        : []),
      `run_action_credit_cost:${actionCreditCost}`,
      `run_action_grip_cost:${runActionGripCost}`,
      `grip_after_run_action:${projectedGripAfterRunAction}`,
      ...(selfTagHandSafety ? [selfTagHandSafety] : []),
      ...tolls.evidence,
      ...(tolls.unknown ? [tolls.unknown] : []),
      ...(knownAccessDamageSurvivalCapacityAfterAction !== undefined
        ? [
            `known_remote_access_damage_survival_capacity_after_action:${knownAccessDamageSurvivalCapacityAfterAction}`,
            `known_remote_access_damage_survivable_after_action:${knownAccessDamageSurvivableAfterAction}`,
          ]
        : []),
      `credits_after_run_action:${creditsAfterAction}`,
      `temporary_run_credits:${temporaryRunCredits}`,
      `bad_publicity_run_credits:${badPublicityRunCredits}`,
      `credits_after_run:${creditsAfterRepayment}`,
      ...(certifiedTerminalRepaymentRun
        ? ["runner_repayment_run_certified_winning_access"]
        : []),
      ...(projection.runRepayment
        ? [
            `runner_credit_advance:${projection.runRepayment.advance}`,
            `runner_credit_repayment_due:${projection.runRepayment.due}`,
            `runner_credit_available_before_repayment:${creditsAfterRun}`,
          ]
        : []),
      ...(economyPosture.creditReservePolicy.remotePressureReserveActive ===
      true
        ? [
            `remote_pressure_liquid_credits_after_run:${creditsAfterRun}`,
            `rd_pressure_runway_ready:${
              economyPosture.creditReservePolicy.liquidCredits >=
              (economyPosture.creditReservePolicy.pressureRunwayTarget ?? 0)
            }`,
            `rd_preserves_remote_pressure_reserve:${
              accessTargetKind !== "rd" ||
              (economyPosture.creditReservePolicy.liquidCredits >=
                (economyPosture.creditReservePolicy.pressureRunwayTarget ??
                  0) &&
                creditsAfterRun >=
                  (economyPosture.creditReservePolicy.remotePressureReserve ??
                    0))
            }`,
          ]
        : []),
      `unknown_unrezzed_ice_count:${unknownUnrezzedIceCount}`,
      ...(projection.eventApproachIceExposeBeforeRez
        ? ["run_approach_ice_expose_before_rez:true"]
        : []),
      ...(projection.corpRezCostSurcharge
        ? [`run_corp_rez_surcharge:${projection.corpRezCostSurcharge.kind}`]
        : []),
      ...(projection.runnerCreditGainOnCorpRez !== undefined
        ? [
            `run_runner_credit_gain_on_corp_rez:${projection.runnerCreditGainOnCorpRez}`,
          ]
        : []),
      `run_commitment:${runCommitment}`,
      `unrezzed_ice_risk:${unrezzedIceRisk}`,
      `unrezzed_ice_risk_credit_buffer:${unrezzedIceRiskCreditBuffer}`,
      `unrezzed_ice_risk_underfunded:${unrezzedIceRiskUnderfunded}`,
      ...prerunReserveQuote.evidence,
      `visible_during_run_rez_support:${visibleDuringRunRezSupport}`,
      `visible_ice_hazard_penalty:${visibleIceHazardPenalty}`,
      `visible_ice_hazard_avoidance_cost:${visibleIceHazardAvoidanceCost}`,
      `credits_after_avoiding_visible_ice_hazards:${creditsAfterAvoidingVisibleIceHazards}`,
      `expected_tags_from_visible_ice:${expectedTagsFromVisibleIce}`,
      `unavoidable_visible_ice_hazard_count:${unavoidableVisibleIceHazardCount}`,
      `visible_trace_tag_hazard_unavoidable:${visibleTraceTagHazardUnavoidable}`,
      `runner_matchpoint_central_access:${runnerMatchpointCentralAccess}`,
      `run_target_funding_need:${targetFundingNeed.reason}`,
      ...(startActionFundingGap > 0
        ? [`run_target_start_action_funding_gap:${startActionFundingGap}`]
        : []),
      `run_target_route_funding_gap:${targetFundingNeed.routeFundingGap}`,
      `run_target_post_run_floor_gap:${targetFundingNeed.postRunFloorGap}`,
      `run_target_protected_liquid_reserve:${targetFundingNeed.protectedLiquidReserve}`,
      `global_economy_funding_need:${economyPosture.fundingNeed}`,
      ...(path.visibleIceRunHazards ?? [])
        .flatMap((hazard) => hazard.evidence)
        .slice(0, 16),
      `multiaccess_available:${multiaccessAvailable}`,
      `installed_run_payoff_score:${installedRunPayoff.scoreBonus}`,
      `run_action_payoff_score:${runActionPayoff.scoreBonus}`,
      `combined_run_payoff_score:${combinedRunPayoff.scoreBonus}`,
      `access_payoff_score_adjustment:${payoff.scoreAdjustment}`,
      `run_action_projection_status:${projection.projectionStatus}`,
      `run_action_projection_source_kind:${projection.sourceKind}`,
      `run_action_projection_structure:${projection.structure}`,
      ...(projection.sourceCardId
        ? [`run_action_projection_source_card:${projection.sourceCardId}`]
        : []),
      ...(projection.spendLimit !== undefined
        ? [`run_action_projection_spend_limit:${projection.spendLimit}`]
        : []),
      `run_action_projection_spend_limit_blocks_path:${spendLimitBlocksPath}`,
      `run_action_projection_no_noisy_breakers:${projection.noNoisyBreakers}`,
      `run_action_projection_bypass_first_ice:${projection.bypassFirstIce}`,
      `run_action_projection_bypassed_first_ice:${bypassedFirstIce}`,
      ...(rezLockRemovesThreat
        ? [`run_action_rez_locked_ice_position:${lockIndex}`]
        : []),
      `server_stealth_credits_blocked:${stealthCreditsBlocked}`,
      `risky_universal_coverage:${riskyUniversalCoverage}`,
      `probabilistic_universal_path_reachable:${probabilisticUniversalPathReachable}`,
      ...(randomBreakOrDamageRiskAssessment?.evidence ?? []),
      `unproductive_visible_run_path:${unproductiveVisibleRunPath}`,
      `future_clicks_lost:${futureClicksLost}`,
      `visible_trace_end_run_lock_unavoidable:${visibleTraceEndRunLockUnavoidable}`,
      ...(path.hardUnbrokenRunEffects?.length
        ? [`hard_unbroken_run_effect:${path.hardUnbrokenRunEffects.join("|")}`]
        : []),
      ...(path.hardUnbrokenEffectIceTitle
        ? [`hard_unbroken_run_effect_ice:${path.hardUnbrokenEffectIceTitle}`]
        : []),
      `score_threat:${scoreThreat}`,
      `recommendation:${recommendation}`,
      ...accessOutcomeMemoryEvaluationEvidence(accessOutcomeMemory),
      ...(accessOutcomeMemorySuppressesCurrentPayoff({
        accessPayoff,
        knownAccessState: payoff.knownAccessState,
        ...(accessOutcomeMemory ? { accessOutcomeMemory } : {}),
      })
        ? []
        : accessOutcomeMemory?.applies === true &&
            accessOutcomeMemory.suppressesPlanBonus
          ? ["run_target_access_memory_overridden_by_current_payoff:true"]
          : []),
      ...rankedAccessTargetEvaluationEvidence(rankedAccessTarget),
      ...economyPosture.creditReservePolicy.evidence.slice(0, 12),
      ...payoff.evidence.slice(0, 36),
      ...installedRunPayoff.evidence.slice(0, 8),
      ...runActionPayoff.evidence.slice(0, 8),
      ...projection.evidence.slice(0, 12),
      ...(consumableRunOpportunityQuote?.evidence ?? []),
    ],
  };
}
