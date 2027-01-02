import { isRemoteServerId } from "@netgrid/shared";
import { planningCardByDefinitionId } from "@netgrid/cards/planning";
import { corpCurrentRunAccessServerId } from "./corp-central-defense-facts-adapter";
import { visibleInstalledRoot } from "../../runtime/visible-server-cards";
import type { CorpScoreProjectSignal } from "../../plans/corp-score-contracts";
import { boundInstalledPostRezIce } from "../../actions/installed-post-rez-ice";
import { visibleRunnerRunOnlyCredits } from "../../run-analysis/visible-run-credit-budget";
import { assessCorpTerminalAgendaDefense } from "./corp-terminal-agenda-defense";
import type {
  AiDecisionInput,
  VisibleCard,
  CorpRestrictedCreditRouteQuote,
} from "@netgrid/shared";

import {
  assessCorpScoreProtection,
  compareExactProbabilities,
  type KnownCorpScoreProtectionAssessment,
} from "../../runtime/corp-score-protection-assessment";
import {
  readExactCurrentInstalledCorpIceRezQuote,
  type CorpExactIceRezRouteProjection,
} from "../../runtime/corp-exact-ice-rez-route";
import {
  assessCorpRezOpportunityCost,
  corpCurrentRunAgendaExposure,
  corpServerProtectionClaims,
  type CorpRezOpportunityAssessment,
} from "./corp-server-protection-reserve";

// A straight run into an empty remote can still be worth stopping.
// Limit deferral to a paid, pure end-the-run encounter and an ordinary
// public start. Source runs, redirections and success rewards stay priced.
function deferEmptyFortStop(
  input: AiDecisionInput,
  route: Omit<CorpExactIceRezRouteProjection, "actionId">,
) {
  const view = input.playerView,
    run = view.run;
  const start = input.eventTail.at(-1);
  if (
    !run ||
    run.phase !== "approach_ice" ||
    run.position?.kind !== "ice" ||
    !isRemoteServerId(route.targetServerId) ||
    run.attackedServerId !== route.targetServerId ||
    run.position.serverId !== route.targetServerId ||
    run.successfulServerId !== route.targetServerId ||
    corpCurrentRunAccessServerId(input) !== route.targetServerId ||
    run.followupRunOpportunity ||
    run.pendingSequenceRunCount ||
    run.successfulRunFortIceTrashQuote ||
    run.hasPassedIce ||
    run.bypassFirstIceRemaining ||
    run.corpRezCostSurcharge ||
    start?.stateVersionAfter !== view.stateVersion ||
    start.type !== "start_run" ||
    start.publicPayload.actor !== "runner" ||
    start.publicPayload.serverId !== route.targetServerId ||
    !route.accessBlock ||
    route.routeKind !== "access_reduction" ||
    route.totalRezCredits <= 0 ||
    route.quote.costKind !== "fixed" ||
    route.quote.mandatoryAdditionalCosts.agendaPoints ||
    route.stateCostOpportunity ||
    route.iceRezPayment ||
    route.bluffDefenseNeed ||
    route.immediateCorpCreditGain ||
    route.continuationRezCredits ||
    view.own.installRezOnlyCredits
  )
    return false;
  const server = view.servers.find((s) => s.id === route.targetServerId);
  if (!server || visibleInstalledRoot(server).length || server.ice.length !== 1)
    return false;
  const ice = server.ice[run.position.iceIndex];
  if (!ice || ice.instanceId !== route.sourceCardInstanceId || ice.rezzed)
    return false;
  const quote = boundInstalledPostRezIce(ice, server, view)?.effectiveRunQuote;
  if (
    !quote ||
    quote.conditionalEncounterEffects?.length ||
    quote.subroutines.length !==
      route.accessBlock.hardEndTheRunSubroutineCount ||
    !quote.subroutines.every((sub) => sub.type === "end_the_run")
  )
    return false;
  const rig = view.opponent.rig;
  if (!rig) return false;
  return rig.every((card) => {
    if (!card.known || !card.definitionId) return false;
    const traits = planningCardByDefinitionId(card.definitionId)?.engine;
    return (
      !!traits &&
      !traits.successfulRunFollowups?.length &&
      !traits.fortRunWindows?.length &&
      traits.uniqueDirectLongtail?.kind !==
        "successful_run_end_credit_resource" &&
      traits.runnerUtilityLongtail?.kind !==
        "successful_run_fort_counter_expose"
    );
  });
}

type ScoreTurn = "next" | "second" | "outside";

export type CorpDefenseScoreReserveAssessment = Readonly<{
  scoreTiming?: Readonly<{ pass: ScoreTurn; rez: ScoreTurn }>;
  preservesReserve: boolean;
  requiredCreditsAfterRez: number;
  availableCreditsAfterRez: number;
  scoreProjectIds: readonly string[];
  immediateRezIceIds: readonly string[];
  currentRunFollowupIceId?: string;
  opportunity: CorpRezOpportunityAssessment;
}>;

type ScoreContinuationClaim = Readonly<{
  projectId: string;
  serverId: string;
  agendaPoints: number;
  terminalScore: boolean;
  remainingAdvancementCounters: number;
  requiredCreditsBeforeNextCorpTurn: number;
  requiredCreditsForSecondCorpTurn?: number;
}>;

type ImmediateRezClaim = Readonly<{
  scoreProjectId: string;
  serverId: string;
  iceId: string;
  credits: number;
}>;

/**
 * `corp.defend_servers` consumes, but never derives, the score continuation
 * cash request. The same owner combines it with exact stopping-path reserves
 * for other agenda servers the Runner can still attack this turn.
 */
export function assessCorpExactIceRezAgainstScoreReserves(params: {
  input: AiDecisionInput;
  route: Omit<CorpExactIceRezRouteProjection, "actionId">;
  scoreProjects: readonly CorpScoreProjectSignal[];
  restrictedCreditFunding?: CorpRestrictedCreditRouteQuote;
}): CorpDefenseScoreReserveAssessment {
  const { input, route } = params;
  const availableCreditsAfterRez = params.restrictedCreditFunding
    ? params.restrictedCreditFunding.consumer
        .generalCreditsRemainingAfterConsumer
    : input.playerView.own.credits -
      (route.iceRezPayment?.regularCredits ?? route.totalRezCredits) +
      (route.immediateCorpCreditGain ?? 0);
  if (!params.restrictedCreditFunding && deferEmptyFortStop(input, route)) {
    return {
      preservesReserve: false,
      requiredCreditsAfterRez: 0,
      availableCreditsAfterRez,
      scoreProjectIds: [],
      immediateRezIceIds: [],
      opportunity: {
        reason: "defer_empty_fort",
        preservesReserve: false,
        requiredCredits: 0,
        claims: [],
        unknownServerIds: [],
      },
    };
  }
  // Price the real pass branch separately. Paying for the outer ICE can
  // invalidate the very continuation that made the cheaper stop possible.
  const view = input.playerView;
  const run = view.run;
  if (
    route.routeKind === "access_reduction" &&
    route.totalRezCredits > 0 &&
    route.quote.costKind === "fixed" &&
    route.quote.mandatoryAdditionalCosts.agendaPoints === 0 &&
    !route.iceRezPayment &&
    !params.restrictedCreditFunding &&
    !route.immediateCorpCreditGain &&
    !route.stateCostOpportunity &&
    !route.continuationRezCredits &&
    !route.bluffDefenseNeed &&
    !view.own.installRezOnlyCredits &&
    run?.phase === "approach_ice" &&
    !run.bypassFirstIceRemaining &&
    run.position?.kind === "ice" &&
    run.position.iceIndex > 0 &&
    run.attackedServerId === route.targetServerId &&
    run.position.serverId === run.attackedServerId &&
    view.servers.find((s) => s.id === run.attackedServerId)?.ice[
      run.position.iceIndex
    ]?.instanceId === route.sourceCardInstanceId &&
    routePreventsImmediateAccess(route)
  ) {
    const inner = exactCurrentRunFollowupStoppingRez(
      input,
      route.sourceCardInstanceId,
      true,
    );
    if (inner && inner.credits < route.totalRezCredits) {
      return {
        preservesReserve: false,
        requiredCreditsAfterRez: inner.credits,
        availableCreditsAfterRez,
        scoreProjectIds: [],
        immediateRezIceIds: [inner.iceId],
        currentRunFollowupIceId: inner.iceId,
        opportunity: {
          reason: "cheaper_inner_stop",
          preservesReserve: false,
          requiredCredits: inner.credits,
          claims: [],
          unknownServerIds: [],
        },
      };
    }
  }
  const exposure = corpCurrentRunAgendaExposure(input, route.targetServerId);
  if (
    !routePreventsImmediateAccess(route) &&
    input.playerView.run?.attackedServerId === route.targetServerId &&
    exposure &&
    exposure.maximumPoints + input.playerView.opponent.agendaPoints >=
      input.playerView.agendaPointsToWin
  ) {
    const unchangedStealCredits = knownStillAffordableStealCredits(input, route);
    const fundedDefense = unchangedStealCredits !== undefined
      ? assessCorpTerminalAgendaDefense(
          input,
          route.targetServerId,
          "current-terminal-run",
        )
      : undefined;
    const contributesToFundedDefense =
      unchangedStealCredits !== undefined &&
      fundedDefense !== undefined &&
      fundedDefense.best.selectedRezCosts.some(
        (cost) => cost.iceInstanceId === route.sourceCardInstanceId,
      ) &&
      (fundedDefense.best.protection.runnerAccessSuccessProbability.numerator <
        fundedDefense.best.protection.runnerAccessSuccessProbability.denominator ||
        fundedDefense.best.protection.runnerCreditsRemainingOnBestAccessPath <
          unchangedStealCredits);
    if (unchangedStealCredits !== undefined && !contributesToFundedDefense) {
      return {
        preservesReserve: false,
        requiredCreditsAfterRez: 0,
        availableCreditsAfterRez,
        scoreProjectIds: [],
        immediateRezIceIds: [],
        opportunity: {
          reason: "terminal_access_unchanged",
          preservesReserve: false,
          requiredCredits: 0,
          claims: [],
          unknownServerIds: [],
        },
      };
    }

    // A certified full stop from paying several ICE beats a partial inner
    // tax. Without that independent proof, a skipped-outer quote can only
    // compete as an alternative and cannot buy both encounters.
    const defense =
      fundedDefense ??
      assessCorpTerminalAgendaDefense(
        input,
        route.targetServerId,
        "current-terminal-run",
      );
    const jointStop =
      defense?.best.fundedProtection &&
      defense.best.protection.runnerAccessSuccessProbability.numerator === 0 &&
      defense.best.selectedRezCosts.length >= 2 &&
      defense.best.selectedRezCosts.some(
        (cost) => cost.iceInstanceId === route.sourceCardInstanceId,
      );
    const betterInner =
      !jointStop &&
      route.after &&
      currentRunFollowupRezAssessments(
        input,
        route.sourceCardInstanceId,
      ).filter((alternative) => {
        const comparison = compareExactProbabilities(
          alternative.after.runnerAccessSuccessProbability,
          route.after!.runnerAccessSuccessProbability,
        );
        return (
          comparison !== undefined &&
          (comparison < 0 ||
            (comparison === 0 &&
              alternative.after.runnerCreditsRemainingOnBestAccessPath <
                route.after!.runnerCreditsRemainingOnBestAccessPath))
        );
      })[0];
    if (betterInner) {
      const requiredCreditsAfterRez =
        betterInner.credits +
        (route.currentEncounterDefense?.activationCredits ?? 0);
      // A zero-resource current defense can keep the cash milestone on its
      // own merit; this does not certify the conditional inner composition.
      const independentFreeHead =
        route.totalRezCredits === 0 &&
        (route.currentEncounterDefense?.activationCredits ?? 0) === 0 &&
        route.quote.mandatoryAdditionalCosts.agendaPoints === 0;
      // Price only this encounter. A conditional inner quote reserves cash,
      // never proves that both encounters will occur. Requote on approach.
      const exchange = route.resourceExchange;
      const independentTax =
        input.profileId === "corp-maestro-v0.1-hard" &&
        exchange?.layeredCentralPathTax === true &&
        route.quote.costKind === "fixed" &&
        route.quote.mandatoryAdditionalCosts.agendaPoints === 0 &&
        route.totalRezCredits > 0 &&
        exchange.runnerNormalCreditsLostOnAccessPath >= route.totalRezCredits &&
        betterInner.after.runnerAccessSuccessProbability.numerator ===
          betterInner.after.runnerAccessSuccessProbability.denominator &&
        !route.stateCostOpportunity && !params.restrictedCreditFunding &&
        !route.iceRezPayment && !view.own.installRezOnlyCredits;
      const preservesReserve =
        (independentFreeHead || independentTax ||
          betterInner.requiresUnrezzedIceIds?.includes(
            route.sourceCardInstanceId,
          ) !== true) &&
        availableCreditsAfterRez >= requiredCreditsAfterRez;
      return {
        preservesReserve,
        requiredCreditsAfterRez,
        availableCreditsAfterRez,
        scoreProjectIds: [],
        immediateRezIceIds: [betterInner.iceId],
        currentRunFollowupIceId: betterInner.iceId,
        opportunity: {
          reason: "current_terminal_access",
          preservesReserve,
          requiredCredits: requiredCreditsAfterRez,
          claims: [],
          unknownServerIds: [],
        },
      };
    }

    if (
      defense &&
      (defense.best.protection.runnerAccessSuccessProbability.numerator <
        defense.best.protection.runnerAccessSuccessProbability.denominator ||
        (route.before !== undefined &&
          route.after !== undefined &&
          route.after.runnerAccessSuccessProbability.numerator ===
            route.after.runnerAccessSuccessProbability.denominator &&
          defense.best.protection.runnerCreditsRemainingOnBestAccessPath <
            route.before.runnerCreditsRemainingOnBestAccessPath))
    ) {
      const selected = defense.best.selectedRezCosts.find(
        (cost) => cost.iceInstanceId === route.sourceCardInstanceId,
      );
      const requiredCreditsAfterRez =
        defense.best.totalSelectedRezCost - (selected?.credits ?? 0);
      const costlessImmediateIncome =
        route.totalRezCredits === 0 &&
        (route.currentEncounterDefense?.activationCredits ?? 0) === 0 &&
        route.quote.mandatoryAdditionalCosts.agendaPoints === 0 &&
        (route.immediateCorpCreditGain ?? 0) > 0;
      const preservesReserve =
        (costlessImmediateIncome ||
          (selected !== undefined &&
            route.totalRezCredits <= selected.credits &&
            route.quote.mandatoryAdditionalCosts.agendaPoints <=
              (selected.agendaPoints ?? 0))) &&
        availableCreditsAfterRez >= requiredCreditsAfterRez;
      return {
        preservesReserve,
        requiredCreditsAfterRez,
        availableCreditsAfterRez,
        scoreProjectIds: [],
        immediateRezIceIds: defense.best.selectedRezCosts.map(
          (cost) => cost.iceInstanceId,
        ),
        opportunity: {
          reason: "current_terminal_access",
          preservesReserve,
          requiredCredits: requiredCreditsAfterRez,
          claims: [],
          unknownServerIds: [],
        },
      };
    }
  }
  const opportunity = assessCorpRezOpportunityCost(
    input,
    route,
    availableCreditsAfterRez,
  );
  const scoreClaims = scoreContinuationClaims(params.scoreProjects);
  const primaryScoreClaim = scoreClaims[0];
  const activeServerScoreClaim = scoreClaims.find(
    (claim) => claim.serverId === route.targetServerId,
  );
  // A current productive rez on the attacked agenda server prevents the loss
  // that would make the score continuation meaningless. It therefore outranks
  // that same agenda's later advancement cash; the score module revalidates
  // its continuation after the protected run.
  const competingScore =
    activeServerScoreClaim === undefined &&
    opportunity.reason !== "current_terminal_access"
      ? primaryScoreClaim
      : undefined;
  const activeServerId = input.playerView.run?.attackedServerId;
  const remainingRunnerRuns =
    safeNonNegativeInteger(input.playerView.opponent.clicks) +
    (input.playerView.run?.pendingSequenceRunCount ?? 0) +
    Number(
      input.playerView.run?.followupRunOpportunity === "after_run" ||
        (!routePreventsImmediateAccess(route) &&
          input.playerView.run?.followupRunOpportunity ===
            "after_successful_run"),
    );
  const immediateRezClaims = scoreClaims
    .filter(
      (claim) =>
        claim.serverId !== activeServerId &&
        opportunity.reason !== "current_terminal_access" &&
        !opportunity.claims.some((other) => other.serverId === claim.serverId),
    )
    .flatMap((claim) => {
      const route = exactStoppingRezForServer(input, claim.serverId);
      return route
        ? [
            {
              scoreProjectId: claim.projectId,
              serverId: claim.serverId,
              iceId: route.iceId,
              credits: route.credits,
            },
          ]
        : [];
    });
  const currentRunFollowup = routePreventsImmediateAccess(route)
    ? undefined
    : exactCurrentRunFollowupStoppingRez(input, route.sourceCardInstanceId);
  const defenseCredits =
    Math.max(
      route.bluffDefenseNeed?.encounterCredits ?? 0,
      route.currentEncounterDefense?.activationCredits ?? 0,
    ) +
    [
      ...immediateRezClaims.map((claim) => claim.credits),
      ...opportunity.claims.map((claim) => claim.credits),
    ]
      .sort((a, b) => b - a)
      .slice(0, remainingRunnerRuns)
      .reduce((sum, cost) => sum + cost, 0) +
    Math.max(
      currentRunFollowup?.credits ?? 0,
      route.continuationRezCredits ?? 0,
    );
  // Passing spends nothing on this route. Only relax the one-turn request
  // if even that upper bound cannot score next turn. The paid line still
  // has to fund every retained encounter and follow-up claim.
  const cashAfterDefense = availableCreditsAfterRez - defenseCredits;
  const scoreTiming =
    competingScore?.requiredCreditsForSecondCorpTurn !== undefined &&
    route.quote.mandatoryAdditionalCosts.agendaPoints === 0 &&
    !route.immediateCorpCreditGain &&
    !route.iceRezPayment &&
    !route.stateCostOpportunity &&
    !params.restrictedCreditFunding
      ? {
          pass: scoreTurn(competingScore, input.playerView.own.credits),
          rez: scoreTurn(competingScore, cashAfterDefense),
        }
      : undefined;
  const protectsPoints =
    exposure !== undefined &&
    exposure.expectedPoints > 0 &&
    routePreventsImmediateAccess(route) &&
    route.before !== undefined &&
    route.before.runnerAccessSuccessProbability.numerator > 0;
  const secondTurnMinimum =
    scoreTiming?.pass === "second" &&
    protectsPoints &&
    scoreClaims.every(
      (claim) =>
        claim === competingScore ||
        cashAfterDefense >= claim.requiredCreditsBeforeNextCorpTurn,
    )
      ? competingScore?.requiredCreditsForSecondCorpTurn
      : undefined;
  const scoreCredits =
    secondTurnMinimum ?? competingScore?.requiredCreditsBeforeNextCorpTurn ?? 0;
  const preservesScore =
    secondTurnMinimum !== undefined
      ? scoreTiming?.rez === "second"
      : cashAfterDefense >= scoreCredits;
  const requiredCreditsAfterRez = scoreCredits + defenseCredits;
  const consumesNoReservedResources =
    route.totalRezCredits === 0 &&
    (route.currentEncounterDefense?.activationCredits ?? 0) === 0 &&
    route.quote.mandatoryAdditionalCosts.agendaPoints === 0;
  return {
    preservesReserve:
      consumesNoReservedResources ||
      (opportunity.preservesReserve && preservesScore),
    requiredCreditsAfterRez,
    availableCreditsAfterRez,
    ...(scoreTiming ? { scoreTiming } : {}),
    scoreProjectIds: scoreClaims.map((claim) => claim.projectId),
    immediateRezIceIds: immediateRezClaims.map((claim) => claim.iceId),
    opportunity,
    ...(currentRunFollowup
      ? { currentRunFollowupIceId: currentRunFollowup.iceId }
      : {}),
  };
}

function scoreTurn(claim: ScoreContinuationClaim, cash: number): ScoreTurn {
  if (cash >= claim.requiredCreditsBeforeNextCorpTurn) return "next";
  if (
    claim.requiredCreditsForSecondCorpTurn !== undefined &&
    cash >= claim.requiredCreditsForSecondCorpTurn
  ) return "second";
  return "outside";
}

function knownStillAffordableStealCredits(
  input: AiDecisionInput,
  route: Omit<CorpExactIceRezRouteProjection, "actionId">,
): number | undefined {
  const view = input.playerView;
  const run = view.run;
  const cost = run?.corpKnownAgendaStealCreditCeiling;
  const exchange = route.resourceExchange;
  const creditTaxOnly =
    route.routeKind === "known_access_path_tax" ||
    (route.routeKind === "exact_resource_exchange" &&
      exchange !== undefined &&
      exchange.runnerConsumedCardInstanceIds.length === 0 &&
      (exchange.runnerRandomConsequences?.length ?? 0) === 0);
  if (
    !creditTaxOnly ||
    (route.totalRezCredits === 0 &&
      route.quote.mandatoryAdditionalCosts.agendaPoints === 0) ||
    !route.before ||
    !route.after ||
    route.before.runnerAccessSuccessProbability.numerator !==
      route.before.runnerAccessSuccessProbability.denominator ||
    route.after.runnerAccessSuccessProbability.numerator !==
      route.after.runnerAccessSuccessProbability.denominator ||
    !run ||
    !cost ||
    cost.runId !== run.runId ||
    cost.stateVersion !== view.stateVersion ||
    cost.serverId !== (run.breach?.serverId ?? run.accessServerOverride ?? run.attackedServerId) ||
    !isNonNegativeSafeInteger(cost.credits) ||
    route.after.runnerCreditsRemainingOnBestAccessPath < cost.credits
  ) {
    return undefined;
  }
  return cost.credits;
}

export function scoreContinuationClaims(
  projects: readonly CorpScoreProjectSignal[],
): ScoreContinuationClaim[] {
  return projects
    .flatMap((project) => {
      const reserve = project.continuationReserve;
      if (
        !reserve ||
        reserve.serverId !== project.serverId ||
        !isNonNegativeSafeInteger(reserve.requiredCreditsBeforeNextCorpTurn) ||
        !isNonNegativeSafeInteger(reserve.remainingAdvancementCounters) ||
        !isNonNegativeSafeInteger(project.agendaPoints)
      ) {
        return [];
      }
      return [
        {
          projectId: project.projectId,
          serverId: reserve.serverId,
          agendaPoints: project.agendaPoints,
          terminalScore: project.terminalScore,
          remainingAdvancementCounters: reserve.remainingAdvancementCounters,
          requiredCreditsBeforeNextCorpTurn:
            reserve.requiredCreditsBeforeNextCorpTurn,
          ...(isNonNegativeSafeInteger(reserve.requiredCreditsForSecondCorpTurn) &&
          reserve.requiredCreditsForSecondCorpTurn <=
            reserve.requiredCreditsBeforeNextCorpTurn
            ? {
                requiredCreditsForSecondCorpTurn:
                  reserve.requiredCreditsForSecondCorpTurn,
              }
            : {}),
        },
      ];
    })
    .sort(compareScoreContinuationClaims);
}

function compareScoreContinuationClaims(
  left: ScoreContinuationClaim,
  right: ScoreContinuationClaim,
): number {
  if (left.terminalScore !== right.terminalScore)
    return left.terminalScore ? -1 : 1;
  if (
    left.remainingAdvancementCounters !== right.remainingAdvancementCounters
  ) {
    return (
      left.remainingAdvancementCounters - right.remainingAdvancementCounters
    );
  }
  if (left.agendaPoints !== right.agendaPoints)
    return right.agendaPoints - left.agendaPoints;
  return left.projectId.localeCompare(right.projectId);
}

function exactStoppingRezForServer(
  input: AiDecisionInput,
  serverId: string,
): { iceId: string; credits: number } | undefined {
  const server = input.playerView.servers.find(
    (candidate) => candidate.id === serverId,
  );
  if (!server) return undefined;
  // A post-rez stop alone does not establish that the additional layer
  // is needed. Retain the owner's positive proof for the unmodified site.
  if (corpServerProtectionClaims(input).stoppedWithoutRez.includes(serverId))
    return undefined;
  const routes = server.ice.flatMap((ice) => {
    const quote = readExactCurrentInstalledCorpIceRezQuote({
      input,
      sourceCard: ice,
      targetServerId: server.id,
    });
    if (!quote) return [];
    const after = assessProtectionAfterRezzing(
      input,
      server,
      server.ice,
      ice.instanceId,
      input.playerView.runnerNextRunBadPublicityCredits ?? 0,
    );
    return after && after.runnerAccessSuccessProbability.numerator === 0
      ? [{ iceId: ice.instanceId, credits: quote.totalRezCredits }]
      : [];
  });
  return routes.sort(
    (left, right) =>
      left.credits - right.credits || left.iceId.localeCompare(right.iceId),
  )[0];
}

export function exactCurrentRunFollowupStoppingRez(
  input: AiDecisionInput,
  currentIceId: string,
  fixedOnly = false,
): { iceId: string; credits: number } | undefined {
  return currentRunFollowupRezAssessments(input, currentIceId, fixedOnly)
    .filter(
      (route) => route.after.runnerAccessSuccessProbability.numerator === 0,
    )
    .map(({ iceId, credits }) => ({ iceId, credits }))
    .sort((a, b) => a.credits - b.credits || a.iceId.localeCompare(b.iceId))[0];
}

function currentRunFollowupRezAssessments(
  input: AiDecisionInput,
  currentIceId: string,
  fixedOnly = false,
): Array<{
  iceId: string;
  credits: number;
  after: KnownCorpScoreProtectionAssessment;
  requiresUnrezzedIceIds?: readonly string[];
}> {
  const position = input.playerView.run?.position;
  if (!position || position.kind !== "ice") return [];
  const server = input.playerView.servers.find(
    (candidate) => candidate.id === position.serverId,
  );
  if (!server) return [];
  const futureIce = server.ice.slice(0, Math.max(0, position.iceIndex));
  return futureIce
    .filter((ice) => ice.instanceId !== currentIceId)
    .flatMap((ice) => {
      const quote = readExactCurrentInstalledCorpIceRezQuote({
        input,
        sourceCard: ice,
        targetServerId: server.id,
      });
      // Preserve a stopping continuation only when declining the current rez
      // can actually fund it. An already unaffordable inner ICE cannot claim
      // cash from an independently productive current encounter.
      if (
        !quote ||
        (fixedOnly && quote.quote.costKind !== "fixed") ||
        quote.quote.mandatoryAdditionalCosts.agendaPoints !== 0 ||
        quote.totalRezCredits > input.playerView.own.credits
      )
        return [];
      const after = assessProtectionAfterRezzing(
        input,
        server,
        futureIce,
        ice.instanceId,
        visibleRunnerRunOnlyCredits(input.playerView.run),
      );
      const postRez = ice.effectivePostRezRunQuote;
      const continuation = postRez?.complete
        ? postRez.unrezzedOuterContinuation
        : undefined;
      return after
        ? [
            {
              iceId: ice.instanceId,
              credits: quote.totalRezCredits,
              after,
              ...(continuation
                ? { requiresUnrezzedIceIds: continuation.skippedIceIds }
                : {}),
            },
          ]
        : [];
    })
    .sort(
      (left, right) =>
        compareExactProbabilities(
          left.after.runnerAccessSuccessProbability,
          right.after.runnerAccessSuccessProbability,
        )! ||
        left.after.runnerCreditsRemainingOnBestAccessPath -
          right.after.runnerCreditsRemainingOnBestAccessPath ||
        left.credits - right.credits ||
        left.iceId.localeCompare(right.iceId),
    );
}

function assessProtectionAfterRezzing(
  input: AiDecisionInput,
  server: AiDecisionInput["playerView"]["servers"][number],
  ice: readonly VisibleCard[],
  rezzedIceId: string,
  runnerRunOnlyCredits: number,
): KnownCorpScoreProtectionAssessment | undefined {
  const source = ice.find((card) => card.instanceId === rezzedIceId);
  const projected =
    source && boundInstalledPostRezIce(source, server, input.playerView);
  if (!projected) return undefined;
  const result = assessCorpScoreProtection({
    serverIce: ice.map((card) =>
      card.instanceId === rezzedIceId ? projected : card,
    ),
    serverRoot: visibleInstalledRoot(server),
    runnerRunOnlyCredits,
    runnerRig: input.playerView.opponent.rig ?? [],
    runnerCredits: input.playerView.opponent.credits,
    maximumRunnerAccessSuccessProbability: { numerator: 0, denominator: 1 },
  });
  return result.knowledge === "known" ? result : undefined;
}

function routePreventsImmediateAccess(
  route: Omit<CorpExactIceRezRouteProjection, "actionId">,
): boolean {
  return (
    route.accessBlock !== undefined ||
    route.traceAccessBlock !== undefined ||
    route.after?.runnerAccessSuccessProbability.numerator === 0
  );
}

function safeNonNegativeInteger(value: unknown): number {
  return typeof value === "number" && Number.isSafeInteger(value) && value >= 0
    ? value
    : 0;
}

function isNonNegativeSafeInteger(value: unknown): value is number {
  return typeof value === "number" && Number.isSafeInteger(value) && value >= 0;
}
