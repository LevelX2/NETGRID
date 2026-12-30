import {
  planningCardByDefinitionId,
  planningCardFactsByDefinitionId,
} from "@netgrid/cards/planning";
import { AI_HINTS_BY_CARD } from "../../ai-hints";
import { corpImmediateEconomyGainFromHint } from "../../runtime/corp-canonical-credit-facts";
import {
  corpGeneralCredits,
  currentCorpCreditObligation,
} from "../../plans/corp-credit-obligation";
import type { CorpPlanDomain } from "../../plans/corp-tactical-plan-contracts";
import {
  corpFundedCentralProtectionReserve,
  corpServerAgendaExposure,
} from "../defense/corp-server-protection-reserve";
import {
  corpExactCurrentBasicLiquidCreditCandidate,
  corpVisibleLiquidityDemandTarget,
} from "../economy/economy-domain-signals";
import type { PlanSchedulerContext } from "../../plans/plan-scheduler";
import {
  exactCurrentBasicCorpDrawCandidate,
  corpCandidatePreservesVoluntaryDrawHorizon,
} from "../../runtime/corp-draw-action-facts";
import {
  knownCorpRdDefinitionCounts,
  corpPlannedHqAccessCount,
  readCorpHqVisibleDrawProtection,
} from "../defense/corp-central-defense-facts-adapter";
import type { CorpHandManagementSignal } from "./hand-management-types";
/** Printed conditional opportunity only: actual next play is always a new
 * native offer. No unseen identity, ordering, seed or probability is used. */
export function fixedIncomeOpportunity(id: number) {
  const card = planningCardByDefinitionId(id),
    hint = AI_HINTS_BY_CARD.get(id);
  const cost = planningCardFactsByDefinitionId(id)?.playCost,
    abilities = card?.engine.abilities;
  if (
    card?.side !== "corp" ||
    card.cardType !== "operation" ||
    cost?.kind !== "fixed" ||
    !Number.isSafeInteger(cost.credits) ||
    cost.credits < 0 ||
    hint?.quality?.hintReviewed !== true ||
    hint.quality.needsHumanReview === true ||
    abilities?.length !== 1
  )
    return;
  const ability = abilities[0];
  if (
    ability?.kind !== "on_play" ||
    ability.costs !== "printed" ||
    ability.condition !== undefined ||
    ability.effects.length !== 1
  )
    return;
  const effect = ability.effects[0];
  if (
    effect?.kind !== "gain_credits" ||
    effect.condition !== undefined ||
    effect.recipient !== "controller" ||
    effect.visibility !== "public" ||
    !Number.isSafeInteger(effect.amount) ||
    effect.amount <= cost.credits ||
    corpImmediateEconomyGainFromHint(hint) !== effect.amount
  )
    return;
  return { cost: cost.credits, net: effect.amount - cost.credits };
}
function ownStockOpportunity(
  context: PlanSchedulerContext,
  stock: ReadonlyMap<number, number> | undefined,
  extraDiscards: number,
  agendaCount: number,
) {
  const { input } = context,
    d = context.domain as CorpPlanDomain,
    own = input.playerView.own;
  let incomeCopies = 0,
    agendaCopies = 0,
    minimumPrintedNet = Infinity,
    maximumPrintedCost = 0;
  let eligibleNetImprovement = 0,
    affordableCopies = 0;
  let stockAgendaPoints = 0,
    maxDrawnAgendaPoints = 0,
    stockPointTermsKnown = true;
  const incomeTerms: { count: number; cost: number; net: number }[] = [];
  if (stock)
    for (const [id, count] of stock) {
      if (count <= 0) continue;
      if (planningCardByDefinitionId(id)?.cardType === "agenda") {
        agendaCopies += count;
        const points = planningCardFactsByDefinitionId(id)?.agendaPoints;
        if (
          typeof points !== "number" ||
          !Number.isSafeInteger(points) ||
          points < 0
        )
          stockPointTermsKnown = false;
        else {
          stockAgendaPoints += points * count;
          maxDrawnAgendaPoints = Math.max(maxDrawnAgendaPoints, points);
        }
      }
      const income = fixedIncomeOpportunity(id);
      if (income) {
        incomeCopies += count;
        incomeTerms.push({ count, ...income });
        minimumPrintedNet = Math.min(minimumPrintedNet, income.net);
        maximumPrintedCost = Math.max(maximumPrintedCost, income.cost);
      }
    }
  const base = {
    ...(stock ? { incomeCopies, agendaCopies } : {}),
    ...(incomeCopies ? { minimumPrintedNet, maximumPrintedCost } : {}),
  };
  const activeDiversion = input.playerView.servers.some((s) =>
    s.root.some(
      (c) =>
        c.rezzed &&
        c.known &&
        c.definitionId &&
        planningCardByDefinitionId(c.definitionId)?.engine
          .remainingReplacementLongtail?.kind ===
          "basic_credit_diversion_to_recurring_credits",
    ),
  );
  const reserve =
    Math.max(
      corpFundedCentralProtectionReserve(input),
      currentCorpCreditObligation(input) ?? 0,
    ) + corpVisibleLiquidityDemandTarget(input);
  const basic = context.actionCandidates.find((c) =>
    corpExactCurrentBasicLiquidCreditCandidate(input, c),
  );
  const noOtherPurpose =
    !d.economyNeeds.some(
      (n) =>
        n.actionIds.length &&
        !(n.kind === "develop_liquidity" && n.residualCapacityOnly),
    ) &&
    !d.handManagement.some(
      (n) =>
        n.phase !== "independent_draw" &&
        n.routeAllowed !== false &&
        n.actionIds.length,
    ) &&
    !d.scoreProjects.some((p) => p.feasible && p.actionIds?.length) &&
    !d.defenseNeeds.some((n) =>
      n.kind === "generic" ? n.actionIds?.length : !!n.actionId,
    ) &&
    !d.ambushes.some((p) => p.actionIds.length) &&
    !d.punishCampaigns.some((p) => p.feasible);
  // Model only the next two free clicks. On a non-income draw the
  // conditional fallback is the ordinary basic credit; this is not a
  // prediction of a hidden card, future legal offer, or agenda outcome.
  for (const { count, cost, net } of incomeTerms) {
    if (corpGeneralCredits(own) - cost < reserve || net <= 1) continue;
    affordableCopies += count;
    eligibleNetImprovement += count * (net - 1);
  }
  const ratio =
    stock !== undefined && own.stackOrRdCount > 0
      ? {
          numerator: own.stackOrRdCount + eligibleNetImprovement,
          denominator: own.stackOrRdCount,
        }
      : null;
  // The existing central owner supplies the current conditional HQ access
  // count and exposure. A draw changes that population, not the native
  // access quote. Compare the same-count *scenario* only, and independently
  // bound total added points even if the new card is immediately stolen.
  const hqPoints = own.gripOrHq.every(
    (c) =>
      c.known && (c.type !== "agenda" || Number.isSafeInteger(c.agendaPoints)),
  )
    ? own.gripOrHq.reduce(
        (n, c) => n + (c.type === "agenda" ? c.agendaPoints! : 0),
        0,
      )
    : undefined;
  const hqAccesses = corpPlannedHqAccessCount(input),
    currentHqExposure = corpServerAgendaExposure(input, "hq");
  const knownAgendaStock =
    stock !== undefined && stockPointTermsKnown && own.stackOrRdCount > 0;
  const currentPopulation = own.gripOrHq.length;
  const beforeDenominator = Math.max(1, currentPopulation);
  const beforeNumerator =
    hqAccesses !== undefined && hqPoints !== undefined
      ? Math.min(hqAccesses, currentPopulation) * hqPoints
      : undefined;
  const fixedCountScenario =
    knownAgendaStock &&
    beforeNumerator !== undefined &&
    hqAccesses !== undefined &&
    hqPoints !== undefined &&
    currentHqExposure &&
    Math.abs(
      currentHqExposure.expectedPoints - beforeNumerator / beforeDenominator,
    ) < 1e-9
      ? {
          before: {
            numerator: beforeNumerator,
            denominator: beforeDenominator,
          },
          after: {
            numerator:
              Math.min(hqAccesses, currentPopulation + 1) *
              (hqPoints * own.stackOrRdCount + stockAgendaPoints),
            denominator: (currentPopulation + 1) * own.stackOrRdCount,
          },
        }
      : null;
  const visibleAccess =
    agendaCount || agendaCopies
      ? readCorpHqVisibleDrawProtection(input)
      : undefined;
  // Use a conservative maximum after one possible draw. No exchange rate
  // between agenda points and credits. A new matchpoint even on an unknown
  // future breach is not traded away for an expected cash gain.
  const maximumAfter = currentHqExposure
    ? currentHqExposure.maximumPoints + maxDrawnAgendaPoints
    : undefined;
  const needed =
    input.playerView.agendaPointsToWin - input.playerView.opponent.agendaPoints;
  const safeAgendaDraw =
    !!fixedCountScenario &&
    maximumAfter !== undefined &&
    maximumAfter < needed &&
    (visibleAccess?.numerator === 0 ||
      (maximumAfter <= currentHqExposure!.maximumPoints &&
        fixedCountScenario.after.numerator *
          fixedCountScenario.before.denominator <=
          fixedCountScenario.before.numerator *
            fixedCountScenario.after.denominator));
  const hqRisk = {
    currentHqAccessCount: hqAccesses ?? null,
    currentConditionalExposure: currentHqExposure ?? null,
    futureAccessRequiresRequote: true as const,
    stock: knownAgendaStock
      ? {
          agendaDrawFrequency: {
            numerator: agendaCopies,
            denominator: own.stackOrRdCount,
          },
          addedPointsIfStolenUpper: {
            numerator: stockAgendaPoints,
            denominator: own.stackOrRdCount,
          },
          maximumAddedPoints: maxDrawnAgendaPoints,
        }
      : null,
    fixedCountScenario,
    visibleAccess: visibleAccess ?? null,
    maximumAfterSingleDraw: maximumAfter ?? null,
    safeAgendaDraw,
  };
  const blocked = !stock
    ? "unknown_own_stock"
    : own.clicks < 2
      ? "no_follow_up_click"
      : own.stackOrRdCount < 2
        ? "mandatory_draw_horizon"
        : extraDiscards > 0
          ? "additional_discard"
          : (agendaCount || agendaCopies) && !safeAgendaDraw
            ? "hq_agenda_exposure_unpriced"
            : !noOtherPurpose
              ? "other_owner_purpose"
              : activeDiversion ||
                  (own.corpCreditGainDebt ?? 0) ||
                  (own.installRezOnlyCredits ?? 0)
                ? "conditional_credit_source"
                : basic?.economyProjection?.netLiquidCreditGain !== 1
                  ? "no_current_basic_credit_baseline"
                  : corpGeneralCredits(own) < reserve
                    ? "liquidity_reserve"
                    : null;
  const eligible =
    blocked === null &&
    ratio !== null &&
    ratio.numerator > 2 * ratio.denominator;
  const strict =
    incomeCopies === own.stackOrRdCount &&
    minimumPrintedNet > 2 &&
    affordableCopies === incomeCopies;
  const incrementalCredits = ratio
    ? ratio.numerator / ratio.denominator - 2
    : 0;

  return {
    ...base,
    requiredLiquidReserve: reserve,
    mixedEstimate: {
      status: blocked
        ? ("unpriced" as const)
        : ("conditional_estimate" as const),
      reason: blocked,
      affordableCopies,
      fallbackCreditNet: 1,
      twoActionCreditBaseline: 2,
      expectedTwoActionNet: ratio,
      hqRisk,
      revalidateAfterDraw: true as const,
    },
    preference: eligible
      ? {
          kind: strict
            ? ("strict_stock_lower_bound" as const)
            : ("mixed_stock_estimate" as const),
          ...(strict
            ? { conditionalMinimumTwoActionNet: minimumPrintedNet }
            : { conditionalExpectedTwoActionNet: ratio! }),
          ordinaryTwoCreditNet: 2,
          incrementalCredits: strict
            ? minimumPrintedNet - 2
            : incrementalCredits,
          revalidateAfterDraw: true as const,
        }
      : null,
  };
}
export function independentCorpDraw(
  context: PlanSchedulerContext,
  actionId: string,
): { signal: CorpHandManagementSignal } | { reason: string } {
  const { input } = context,
    candidate = context.actionCandidates.find((c) => c.actionId === actionId);
  if (!candidate || !exactCurrentBasicCorpDrawCandidate(input, candidate))
    return { reason: "not_exact_basic_draw" };
  if (!corpCandidatePreservesVoluntaryDrawHorizon(input, candidate))
    return { reason: "unsafe_mandatory_draw_horizon" };
  const own = input.playerView.own;
  const stock = knownCorpRdDefinitionCounts(input);
  const extraDiscards =
    Math.max(0, own.gripOrHq.length + 1 - own.maxHandSize) -
    Math.max(0, own.gripOrHq.length - own.maxHandSize);
  const agendaCount = own.gripOrHq.filter(
    (c) => c.known && c.type === "agenda",
  ).length;
  const opportunity = ownStockOpportunity(
    context,
    stock,
    extraDiscards,
    agendaCount,
  );
  return {
    signal: {
      phase: "independent_draw",
      handPlanId: `maestro-independent-draw:${actionId}`,
      actionIds: [actionId],
      exactActionRoute: true,
      agendaCount: own.gripOrHq.filter((c) => c.known && c.type === "agenda")
        .length,
      handSize: own.gripOrHq.length,
      maximumHandSize: own.maxHandSize,
      priorityClass: "P6",
      value: opportunity.preference?.incrementalCredits ?? 0,
      concretePurposeCode:
        "Observe one legally drawn own card, then replan without predicting its identity.",
      evidenceCode: opportunity.preference
        ? "corp_independent_draw_own_stock_credit_opportunity"
        : "corp_independent_draw_observation",
      independentDraw: {
        actionId,
        stateVersion: input.playerView.stateVersion,
        stockKnown: stock !== undefined,
        remaining: own.stackOrRdCount,
        extraDiscards:
          Math.max(0, own.gripOrHq.length + 1 - own.maxHandSize) -
          Math.max(0, own.gripOrHq.length - own.maxHandSize),
        remainingClicksAfter: own.clicks - 1,
        ...opportunity,
      },
    },
  };
}
