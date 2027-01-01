import { corpGeneralCredits } from "../../plans/corp-credit-obligation";
import type { AiDecisionInput, VisibleCard } from "@netgrid/shared";
import { actionMatchesCurrentDecision } from "../../actions/current-legal-action";
import type { CorpScoreProjectSignal } from "../../plans/corp-score-contracts";
import { corpConditionalScoreCreditProfile } from "../../runtime/corp-canonical-credit-facts";
import { currentCorpScoreCreditGain } from "../../actions/corp-score-credit-gain";
import { corpFundedCentralProtectionReserve } from "../defense/corp-server-protection-reserve";
import { corpSpendConsumesKnownCentralRezReserve } from "../defense/corp-defense-domain-signals";
import { PlanResolutionFailure } from "../../plans/plan-resolution-failure";
import { corpExactCurrentBasicLiquidCreditAction } from "../economy/economy-domain-signals";
import { agendaScoreWinsMatch } from "../../runtime/visible-agenda-facts";
import { openTerminalTax } from "../defense/score-open-tax";
import {
  protectedScoreShuffle,
  scoreShuffleAlternatives,
} from "../defense/score-shuffle-protection";
import {
  corpScoredAgendaFreeRezProfile,
  corpScoredAgendaHqShuffleProfile,
} from "../../runtime/corp-canonical-card-facts";
import {
  fixedScoreRezTarget,
  scoredFreeRezCoversCentralReserve,
} from "../defense/scored-agenda-free-rez-defense-target";

// The on-score choice is still pending. Only an uninterrupted series of
// basic advances may budget for its current target. The real Score action
// binds that target anew. No future credits are available to pay this line.
export function freeRezForInstalledCloseout(
  input: AiDecisionInput,
  project: CorpScoreProjectSignal,
) {
  const { own, stateVersion } = input.playerView;
  const cost = project.sameTurnConversionResourceCost;
  if (
    !project.feasible ||
    !project.sameTurnCloseout ||
    project.sameTurnConversionProof !== "engine_quoted_path" ||
    project.terminalScore ||
    project.phase !== "advance_agenda" ||
    !project.agendaInstanceId ||
    !project.serverId ||
    project.actionIds?.length !== 1 ||
    project.sameTurnFundingActionIds ||
    (project.fundingGap ?? 0) > 0 ||
    own.installRezOnlyCredits ||
    own.corpEndTurnCreditObligation?.creditsDue ||
    !cost ||
    cost.stateVersion !== stateVersion ||
    cost.credits > own.credits ||
    cost.clicks > own.clicks ||
    !corpScoredAgendaFreeRezProfile(project.agendaDefinitionId)
  )
    return;
  const endCredits = own.credits - cost.credits;
  const horizon = project.sameTurnConversionCreditHorizon;
  if (
    horizon &&
    (horizon.stateVersion !== stateVersion ||
      horizon.creditsBeforeScorePayout !== endCredits)
  )
    return;
  const agenda = input.playerView.servers
    .find((server) => server.id === project.serverId)
    ?.root.find((card) => card.instanceId === project.agendaInstanceId);
  if (!agenda || agenda.definitionId !== project.agendaDefinitionId) return;
  const direct = corpInstalledScoreResourceCost(
    input,
    agenda,
    project.serverId,
  );
  const [actionId] = project.actionIds;
  const action = input.legalActions.find((a) => a.actionId === actionId);
  const line = action?.corpScoreDevelopmentQuote;
  if (
    !direct ||
    direct.credits !== cost.credits ||
    direct.clicks !== cost.clicks ||
    !agenda.scoreContinuationQuote?.complete ||
    agenda.scoreContinuationQuote.scoreTimingBlockedThisTurn ||
    !actionMatchesCurrentDecision(input, action) ||
    action.type !== "advance_card" ||
    action.source !== agenda.instanceId ||
    !line?.complete ||
    line.stateVersion !== stateVersion ||
    line.actionId !== action.actionId ||
    line.agendaCardId !== agenda.instanceId ||
    line.targetServerId !== project.serverId ||
    line.serverId !== project.serverId ||
    !line.serverRemains ||
    line.outcome.kind !== "revalidate" ||
    line.outcome.reason !== "observation" ||
    line.steps.length + 1 !==
      agenda.scoreContinuationQuote.remainingAdvancementCounters ||
    line.steps.some((step) => step !== "advance_agenda") ||
    line.before.advancement !== (agenda.advancementCounters ?? 0) ||
    line.after.advancement !== agenda.advancementRequirement ||
    line.before.clicks !== own.clicks ||
    line.after.clicks !== own.clicks - cost.clicks ||
    line.before.liquidCredits !== own.credits ||
    line.after.liquidCredits !== endCredits
  )
    return;
  const target = fixedScoreRezTarget(input, agenda.instanceId);
  if (target) return { agendaId: agenda.instanceId, target };
}

/** Score admits a complete route against Defense's current funded claim.
 * Apply after reconciliation so a direct sibling cannot erase the rejection.
 */
export function withCorpSameTurnScoreDefenseReserve(
  input: AiDecisionInput,
  project: CorpScoreProjectSignal,
): CorpScoreProjectSignal {
  if (
    !project.feasible ||
    !project.sameTurnCloseout ||
    project.sameTurnConversionProof !== "engine_quoted_path" ||
    project.terminalScore
  )
    return project;
  // A pre-existing claim can disappear between two steps as cash is spent.
  // Continue to compare the reachable inventories until the score window.
  const shuffle = corpScoredAgendaHqShuffleProfile(project.agendaDefinitionId);
  const fixed = project.sameTurnConversionResourceCost;
  if (
    input.profileId === "corp-maestro-v0.1-hard" &&
    shuffle &&
    project.agendaInstanceId &&
    fixed &&
    fixed.clicks <= input.playerView.own.clicks &&
    fixed.credits <= input.playerView.own.credits &&
    !project.sameTurnFundingActionIds &&
    fixed.stateVersion === input.playerView.stateVersion
  ) {
    const before = input.playerView.own.credits - fixed.credits;
    const horizon = project.sameTurnConversionCreditHorizon;
    if (
      !horizon ||
      (horizon.stateVersion === fixed.stateVersion &&
        horizon.creditsBeforeScorePayout === before)
    ) {
      const view = input.playerView;
      const scored = {
        ...input,
        playerView: {
          ...view,
          own: {
            ...view.own,
            agendaPoints: view.own.agendaPoints + project.agendaPoints,
          },
        },
      };
      const available = view.own.gripOrHq
        .filter(
          (c) =>
            c.known && c.type === "agenda" && !agendaScoreWinsMatch(scored, c),
        )
        .map((c) => c.instanceId)
        .sort();
      const lines = scoreShuffleAlternatives(
        input,
        project.agendaInstanceId,
        shuffle.creditPerAgendaPoint,
        before,
        available,
      );
      const scoreShuffle = protectedScoreShuffle(lines);
      if (scoreShuffle)
        return {
          ...project,
          scoreShuffle,
          evidenceCode: `${project.evidenceCode}:score_shuffle_defense:${scoreShuffle.reserved}`,
        };
    }
  }
  const reserve = corpFundedCentralProtectionReserve(
    input,
    project.agendaInstanceId,
    project.preventsTerminalSteal ? project.agendaPoints : undefined,
  );
  const terminalTaxClaim = project.preventsTerminalSteal
    ? undefined
    : {
        kind: "funded_terminal_score_admission" as const,
        ...(project.agendaInstanceId === undefined
          ? {}
          : { leavingHqCardId: project.agendaInstanceId }),
      };
  // Defense also owns funded terminal tax/disruption claims, even when the
  // visible Runner could eventually break the whole central path.
  if (
    reserve === 0 &&
    (!terminalTaxClaim ||
      !corpSpendConsumesKnownCentralRezReserve(
        input,
        undefined,
        0,
        0,
        terminalTaxClaim,
      ))
  )
    return project;
  const horizon = project.sameTurnConversionCreditHorizon;
  const cost = project.sameTurnConversionResourceCost;
  const creditsBeforePayout = horizon
    ? horizon.creditsBeforeScorePayout
    : cost
      ? input.playerView.own.credits - cost.credits
      : undefined;
  if (
    creditsBeforePayout === undefined ||
    !Number.isSafeInteger(creditsBeforePayout) ||
    creditsBeforePayout < 0 ||
    (horizon ? horizon.stateVersion : cost?.stateVersion) !==
      input.playerView.stateVersion
  )
    throw new PlanResolutionFailure("resource_claim_conflict", {
      side: input.side,
      stateVersion: input.playerView.stateVersion,
      timingPoint: input.playerView.timingPoint,
      legalActionTypes: input.legalActions.map((action) => action.type),
      unresolvedActionIds: project.actionIds ?? [],
      owner: "plan_module",
      removalCondition:
        "Bind every funded same-turn score admission to its complete current Engine-quoted liquid credit horizon.",
    });
  const gain = currentCorpScoreCreditGain(input, project);
  if (gain.status === "unknown")
    return {
      ...project,
      feasible: false,
      routeAssessment: "corp_score_credit_horizon_unknown",
      evidenceCode: `corp_score_credit_horizon_unknown:${gain.reason}`,
    };
  const payout = gain.status === "known" ? gain.amount : 0;
  const conditional = corpConditionalScoreCreditProfile(
    project.agendaDefinitionId,
  );
  // A known threshold score can erase the balance instead of adding income.
  // Every funding alternative must cross the threshold before the score; a
  // credit added below it does not survive into the Runner's rez window.
  const creditsAfterScore = (before: number) =>
    conditional
      ? before >= conditional.threshold
        ? before + conditional.gainAmount
        : 0
      : before + payout;
  const endCredits = creditsAfterScore(creditsBeforePayout);
  // Only an actual, fully quoted closeout can trade marginal break costs
  // for points. The zero-credit preflight above must still require a horizon.
  const closeoutClaim = terminalTaxClaim && {
    ...terminalTaxClaim,
    securedAgendaPoints: project.agendaPoints,
  };
  const consumesTerminalTax =
    closeoutClaim !== undefined &&
    corpSpendConsumesKnownCentralRezReserve(
      input,
      undefined,
      endCredits,
      0,
      closeoutClaim,
    );
  if (endCredits >= reserve && !consumesTerminalTax) return project;
  const covered =
    endCredits < reserve
      ? freeRezForInstalledCloseout(input, project)
      : undefined;
  if (
    covered &&
    scoredFreeRezCoversCentralReserve(
      input,
      covered.agendaId,
      reserve,
      covered.target,
    )
  )
    return {
      ...project,
      evidenceCode: `${project.evidenceCode}:score_rez_covers_claim:${covered.target.iceInstanceId}:${reserve}`,
    };
  // A complete fixed-cost route may spend spare current clicks on native
  // Economy support before scoring. Fund the route and the existing Defense
  // claim together; no future-turn income or score payout pays earlier costs.
  const basicCredit = input.legalActions.find((action) =>
    corpExactCurrentBasicLiquidCreditAction(input, action),
  );
  if (
    basicCredit &&
    cost &&
    cost.stateVersion === input.playerView.stateVersion &&
    Number.isSafeInteger(cost.clicks) &&
    cost.clicks >= 0 &&
    (project.fundingGap ?? 0) === 0 &&
    project.sameTurnFundingActionIds === undefined
  ) {
    const spareClicks = input.playerView.own.clicks - cost.clicks;
    for (let gap = 1; gap <= spareClicks; gap++) {
      const fundedEnd = creditsAfterScore(creditsBeforePayout + gap);
      if (
        fundedEnd >= reserve &&
        (!closeoutClaim ||
          !corpSpendConsumesKnownCentralRezReserve(
            input,
            undefined,
            fundedEnd,
            0,
            closeoutClaim,
          ))
      )
        return {
          ...project,
          fundingGap: gap,
          sameTurnFundingActionIds: [basicCredit.actionId],
          sameTurnConversionCreditHorizon: {
            stateVersion: input.playerView.stateVersion,
            creditsBeforeScorePayout: creditsBeforePayout + gap,
          },
          sameTurnConversionResourceCost: {
            ...cost,
            clicks: cost.clicks + gap,
          },
          evidenceCode: `corp_same_turn_score_joint_defense_funding:${gap}:${reserve}`,
        };
    }
  }
  if (
    project.agendaInstanceId &&
    cost &&
    cost.clicks <= input.playerView.own.clicks &&
    cost.credits <= input.playerView.own.credits &&
    cost.stateVersion === input.playerView.stateVersion &&
    !reserve &&
    consumesTerminalTax &&
    !shuffle &&
    project.agendaPoints > 0
  ) {
    const taxTrade = openTerminalTax(
      input,
      project.agendaInstanceId,
      endCredits,
    );
    if (taxTrade)
      return {
        ...project,
        taxTrade,
        evidenceCode: `${project.evidenceCode}:score_open_terminal_tax:${taxTrade.perRun}`,
      };
  }
  return {
    ...project,
    feasible: false,
    routeAssessment: "corp_same_turn_score_consumes_funded_defense_reserve",
    evidenceCode: `corp_same_turn_score_consumes_funded_defense_reserve:${creditsBeforePayout}:${endCredits - creditsBeforePayout}:${reserve}${consumesTerminalTax ? ":funded_terminal_tax_or_disruption" : ""}`,
  };
}

/** Installed agendas use their own Engine continuation quote, including every
 * remaining advance and the score itself, rather than next-turn credit needs.
 */
export function corpInstalledScoreResourceCost(
  input: AiDecisionInput,
  agenda: VisibleCard,
  serverId: string | undefined,
): CorpScoreProjectSignal["sameTurnConversionResourceCost"] {
  const quote = agenda.scoreContinuationQuote;
  if (
    !agenda.known ||
    agenda.type !== "agenda" ||
    quote?.context !== "installed_agenda" ||
    !quote.complete ||
    quote.agendaCardId !== agenda.instanceId ||
    quote.serverId !== serverId ||
    quote.expiresAtStateVersion !== input.playerView.stateVersion ||
    ![
      quote.remainingAdvancementCounters,
      quote.advancementCreditCostPerCounter,
      quote.advancementClickCostPerCounter,
      quote.scoreActionCreditCost,
      quote.scoreActionClickCost,
    ].every((n) => Number.isSafeInteger(n) && n >= 0)
  )
    return undefined;
  const credits =
    quote.remainingAdvancementCounters * quote.advancementCreditCostPerCounter +
    quote.scoreActionCreditCost;
  const clicks =
    quote.remainingAdvancementCounters * quote.advancementClickCostPerCounter +
    quote.scoreActionClickCost;
  if (!Number.isSafeInteger(credits) || !Number.isSafeInteger(clicks))
    return undefined;
  return { stateVersion: input.playerView.stateVersion, credits, clicks };
}

/** A funded fixed-cost score can restore liquid defense cash before any run
 * window. This is a horizon proof, never cash available to pay the route now.
 */
export function corpScoreRestoresRezReserveBeforeRunnerTurn(
  input: AiDecisionInput,
  projects: readonly CorpScoreProjectSignal[],
  targetCredits: number,
): boolean {
  if (
    input.playerView.run ||
    input.side !== "corp" ||
    input.playerView.activeSide !== "corp" ||
    input.playerView.timingPoint !== "corp_action.main" ||
    !Number.isSafeInteger(targetCredits) ||
    targetCredits <= input.playerView.own.credits
  )
    return false;
  // A temporary install/rez pool is removed before the Runner can contest.
  // Only a route affordable with general liquidity independently certifies
  // this reserve; its persisted credit-cost quote has no per-step pool split.
  const currentCredits = input.playerView.own.credits;
  const restrictedCredits = input.playerView.own.installRezOnlyCredits ?? 0;
  if (
    !Number.isSafeInteger(restrictedCredits) ||
    restrictedCredits < 0 ||
    restrictedCredits > currentCredits
  )
    return false;
  const generalCredits = corpGeneralCredits(input.playerView.own);
  return projects.some((project) => {
    const cost = project.sameTurnConversionResourceCost;
    if (
      !(
        project.feasible &&
        project.sameTurnCloseout &&
        project.sameTurnConversionProof === "engine_quoted_path" &&
        (project.phase === "install_agenda" ||
          project.phase === "convert_agenda" ||
          project.phase === "advance_agenda" ||
          project.phase === "score_agenda") &&
        (project.fundingGap ?? 0) === 0 &&
        cost !== undefined &&
        cost.stateVersion === input.playerView.stateVersion &&
        Number.isSafeInteger(cost.credits) &&
        cost.credits >= 0 &&
        Number.isSafeInteger(cost.clicks) &&
        cost.clicks >= 0 &&
        cost.credits <= generalCredits &&
        cost.clicks <= input.playerView.own.clicks &&
        input.legalActions.some(
          (action) =>
            actionMatchesCurrentDecision(input, action) &&
            project.actionIds?.includes(action.actionId),
        )
      )
    )
      return false;
    const gain = currentCorpScoreCreditGain(input, project);
    return (
      gain.status === "known" &&
      generalCredits - cost.credits + gain.amount >= targetCredits
    );
  });
}
