import { noRemainingIceTarget } from "./optional-root-rez";
import { isRemoteServerId } from "@netgrid/shared";
import { corpCurrentRunAccessServerId } from "./corp-central-defense-facts-adapter";
import {
  accessExposure,
  currentInstalledAccess,
} from "../ambush/ambush-access-facts";
import { currentRunBypassesIce } from "../../run-analysis/current-run-bypass";
import type { AiDecisionInput } from "@netgrid/shared";
import type { ActionSemanticCandidate } from "../../action-semantic-candidate-types";
import type { CorpDefenseSignal } from "../../plans/corp-defense-contracts";
import type { CorpScoreProjectSignal } from "../../plans/corp-score-contracts";
import type { CorpPlanDomain } from "../../plans/corp-tactical-plan-contracts";
import { candidateTargetIds } from "../../actions/action-candidate-facts";
import { actionMatchesCurrentDecision } from "../../actions/current-legal-action";
import {
  knownPaidRezFreePass,
  projectExactCorpIceRezRoute,
} from "../../runtime/corp-exact-ice-rez-route";
import {
  isServerId,
  requireVisibleCandidateSource,
  serverForInstalledCard,
  visibleKnownCardType,
} from "../../runtime/visible-action-facts";
import { assessCorpExactIceRezAgainstScoreReserves } from "./corp-defense-score-reserve";
import { corpCardRoutePreservesScoreReserve } from "./defense-discovery-support";
import { corpAgendaSafekeepingCreditReserve } from "./agenda-safekeeping-reserve";
import { corpCentralRezShortfall } from "./corp-defense-domain-signals";
import { corpPersistentRezTerminalReserveAfterAction } from "./corp-agenda-window-risk";
import { currentCorpCreditObligation } from "../../plans/corp-credit-obligation";
import type { CorpCentralDefenseAllocation } from "./corp-central-defense-allocation";
import {
  corpExactCardRezSupportAssessment,
  corpFutureEncounterRezSupportAssessment,
  corpRezEstablishesPersistentDefenseSupport,
} from "./defense-run-response";

// At the last ICE, declining keeps the payment available and the Runner
// can still jack out. Do not trade away a separate protected payload.
export function accessInsteadOfIce(
  input: AiDecisionInput,
  needs: readonly CorpDefenseSignal[],
) {
  const view = input.playerView;
  const run = view.run;
  if (
    !run ||
    run.position?.kind !== "ice" ||
    run.position.iceIndex !== 0 ||
    !isRemoteServerId(run.attackedServerId) ||
    corpCurrentRunAccessServerId(input) !== run.attackedServerId
  )
    return;
  const server = view.servers.find((s) => s.id === run.attackedServerId);
  if (!server || server.root.length !== 1) return;
  const source = server.root[0]!;
  if (source.type !== "asset" || source.maintenance || !source.known) return;
  const effect = currentInstalledAccess(input, source);
  if (
    !effect ||
    effect.status !== "complete" ||
    !effect.damage ||
    effect.corpCanPayActivation === false
  )
    return;
  const price = effect.activationCreditCost ?? 0;
  if (price > view.own.credits - (view.own.installRezOnlyCredits ?? 0)) return;
  const exposure = accessExposure(input, effect);
  if (exposure.threat === null || !exposure.damage?.exceedsGrip) return;
  const conflict = needs.some(
    (n) =>
      n.kind === "generic" &&
      n.rezRoute &&
      n.rezRoute.targetServerId === server.id &&
      n.rezRoute.sourceCardInstanceId === server.ice[0]?.instanceId &&
      (n.rezRoute.routeKind === "access_reduction" ||
        n.rezRoute.routeKind === "trace_access_block" ||
        n.rezRoute.totalRezCredits + price > view.own.credits),
  );
  if (conflict) return { source: source.instanceId, price };
}

/** Complete the existing Defense admission check for a discretionary root rez
 * at turn close. A reserve-invalid support must not suppress the real close
 * route and then fail only at the TurnPlanner's obligation gate. Reuse its
 * existing terminal-claim and exact repricing proofs, never an action fallback. */
export function closingRootRezConsumesTerminalReserve(
  input: AiDecisionInput,
  candidate: ActionSemanticCandidate,
  scoreProjects: readonly CorpScoreProjectSignal[],
  allocation: CorpCentralDefenseAllocation | undefined,
): boolean {
  const view = input.playerView;
  const own = view.own;
  const cost = candidate.costProfile;
  const action = input.legalActions.find(
    (a) => a.actionId === candidate.actionId,
  );
  if (
    view.activeSide !== "corp" ||
    view.timingPoint !== "corp_action.main" ||
    view.run ||
    view.pendingChoice ||
    own.clicks !== 0 ||
    (own.installRezOnlyCredits ?? 0) !== 0 ||
    (own.corpCreditGainDebt ?? 0) !== 0 ||
    currentCorpCreditObligation(input) !== undefined ||
    candidate.actorSide !== "corp" ||
    candidate.stateVersion !== view.stateVersion ||
    candidate.semanticActionType !== "corp_window.rez" ||
    candidate.actionType !== "rez_card" ||
    !actionMatchesCurrentDecision(input, action) ||
    action?.type !== "rez_card" ||
    action.payload?.rootRez !== true ||
    action.source !== candidate.sourceCardInstanceId ||
    action.payload.cardId !== action.source ||
    action.targetRequirements.length !== 0 ||
    (action.choiceRequirements?.length ?? 0) !== 0 ||
    cost.costKnownStatus !== "known" ||
    cost.clickCost !== 0 ||
    cost.paidBy !== "corp" ||
    cost.additionalCosts.length !== 0 ||
    cost.creditCost === undefined ||
    !Number.isSafeInteger(cost.creditCost) ||
    cost.creditCost <= 0 ||
    own.credits < cost.creditCost ||
    action.costs.length !== 1 ||
    Object.keys(action.costs[0]!).length !== 1 ||
    action.costs[0]!.credits !== cost.creditCost ||
    candidate.economyProjection?.kind !== "non_economy" ||
    candidate.economyProjection.creditRestriction !== "general" ||
    candidate.economyProjection.creditCost !== cost.creditCost ||
    candidate.economyProjection.clickCost !== 0 ||
    (candidate.economyProjection.grossLiquidCreditGain ?? 0) > 0 ||
    (candidate.economyProjection.netLiquidCreditGain ?? 0) > 0 ||
    candidate.economyProjection.restrictedCreditPayout
  )
    return false;
  const afterCredits = own.credits - cost.creditCost;
  const loss = corpCentralRezShortfall(
    input,
    allocation,
    { credits: afterCredits, clicks: 0, corpCreditGainDebt: 0 },
    {
      kind: "discretionary_head",
      protectTax: false,
      paidIceInstanceId: candidate.sourceCardInstanceId,
    },
  );
  if (!loss) return false;
  const protection =
    corpAgendaSafekeepingCreditReserve(input, scoreProjects, "P5") ?? 0;
  const repriced = corpPersistentRezTerminalReserveAfterAction(
    input,
    candidate,
    protection,
  );
  return (
    repriced === undefined || afterCredits < Math.max(protection, repriced)
  );
}

export function buildCorpRezDefenseSignals(
  input: AiDecisionInput,
  candidate: ActionSemanticCandidate,
  scoreProjects: CorpScoreProjectSignal[],
  ambushes: CorpPlanDomain["ambushes"],
  centralDefenseAllocation?: CorpCentralDefenseAllocation,
): CorpDefenseSignal[] {
  const visibleSource = requireVisibleCandidateSource(input, candidate);
  const targetId = candidate.sourceCardInstanceId;
  const rezServerId =
    (targetId ? serverForInstalledCard(input, targetId) : undefined) ??
    candidateTargetIds(candidate).find(isServerId) ??
    input.playerView.run?.attackedServerId ??
    "unknown";
  const sourceType = visibleKnownCardType(input, visibleSource);
  if (
    sourceType === "asset" &&
    visibleSource &&
    noRemainingIceTarget(input, visibleSource)
  )
    return [];
  const persistentDefenseSupport =
    sourceType === "upgrade" &&
    corpRezEstablishesPersistentDefenseSupport(input, candidate, rezServerId);
  const futureEncounterDefenseSupport =
    sourceType === "upgrade" && visibleSource
      ? corpFutureEncounterRezSupportAssessment(
          input,
          candidate,
          visibleSource,
          rezServerId,
        )
      : undefined;
  const exactCardRezSupportWithoutReserve =
    sourceType !== "ice"
      ? corpExactCardRezSupportAssessment(
          input,
          candidate,
          visibleSource,
          rezServerId,
        )
      : undefined;
  const exactCardRezReserve = exactCardRezSupportWithoutReserve
    ? corpCardRoutePreservesScoreReserve(
        input,
        candidate,
        rezServerId,
        scoreProjects,
      )
    : undefined;
  const exactCardRezSupport =
    exactCardRezSupportWithoutReserve?.productive === true &&
    exactCardRezReserve?.preservesReserve !== true
      ? {
          ...exactCardRezSupportWithoutReserve,
          productive: false,
          value: 0,
          evidenceCode: `corp_rez_exact_card_support_breaks_score_reserve:${exactCardRezReserve?.requiredCreditsAfterAction ?? "unknown"}`,
        }
      : exactCardRezSupportWithoutReserve;
  if (
    sourceType !== "ice" &&
    !persistentDefenseSupport &&
    futureEncounterDefenseSupport?.productive !== true &&
    exactCardRezSupport?.productive !== true
  ) {
    return [];
  }
  if (persistentDefenseSupport)
    return [
      {
        kind: "generic",
        defenseId: `rez-defense-support:${targetId ?? candidate.actionId}`,
        serverId: rezServerId,
        phase: "rez_response" as const,
        sourceDefinitionIds: visibleSource.definitionId
          ? [visibleSource.definitionId]
          : [],
        actionIds: [candidate.actionId],
        ...(targetId ? { targetIceInstanceId: targetId } : {}),
        urgent: false,
        rezWindowVerdict: "productive" as const,
        value: 120,
        evidenceCode: "corp_rez_persistent_server_defense_support",
      },
    ];
  if (futureEncounterDefenseSupport?.productive)
    return [
      {
        kind: "generic",
        defenseId: `rez-future-encounter-support:${targetId ?? candidate.actionId}`,
        serverId: rezServerId,
        phase: "rez_response" as const,
        sourceDefinitionIds: visibleSource.definitionId
          ? [visibleSource.definitionId]
          : [],
        actionIds: [candidate.actionId],
        ...(targetId ? { targetIceInstanceId: targetId } : {}),
        urgent: true,
        rezWindowVerdict: "productive" as const,
        value: 140,
        evidenceCode: futureEncounterDefenseSupport.evidenceCode,
      },
    ];
  if (exactCardRezSupport?.productive &&
      closingRootRezConsumesTerminalReserve(input, candidate, scoreProjects, centralDefenseAllocation))
    return [];
  if (exactCardRezSupport?.productive)
    return [
      {
        kind: "generic",
        defenseId: `rez-exact-card-support:${targetId ?? candidate.actionId}`,
        serverId: exactCardRezSupport.serverId,
        phase: "rez_response" as const,
        sourceDefinitionIds: visibleSource.definitionId
          ? [visibleSource.definitionId]
          : [],
        actionIds: [candidate.actionId],
        ...(targetId ? { targetIceInstanceId: targetId } : {}),
        urgent: input.playerView.run !== undefined,
        rezWindowVerdict: "productive" as const,
        ...(exactCardRezSupport.blocksCurrentTerminalSteal
          ? { blocksCurrentTerminalSteal: true as const }
          : {}),
        value: exactCardRezSupport.value,
        evidenceCode: exactCardRezSupport.evidenceCode,
      },
    ];
  const exactIceRezRoute =
    sourceType === "ice"
      ? projectExactCorpIceRezRoute({
          input,
          candidate,
          sourceCard: visibleSource,
          targetServerId: rezServerId,
          bluffDefenseNeed: ambushes.find(
            (ambush) =>
              ambush.serverId === rezServerId &&
              ambush.defenseNeed?.iceInstanceId === visibleSource.instanceId,
          )?.defenseNeed,
        })
      : undefined;
  const scoreReserveAdmission = exactIceRezRoute
    ? assessCorpExactIceRezAgainstScoreReserves({
        input,
        route: exactIceRezRoute,
        scoreProjects,
      })
    : undefined;
  const productiveIceRezRoute =
    exactIceRezRoute && scoreReserveAdmission?.preservesReserve
      ? exactIceRezRoute
      : undefined;
  if (sourceType === "ice" && !productiveIceRezRoute) {
    return [
      {
        kind: "generic",
        defenseId: `rez-nonproductive:${targetId ?? candidate.actionId}`,
        serverId: rezServerId,
        phase: "rez_response" as const,
        sourceDefinitionIds: candidate.sourceDefinitionId
          ? [candidate.sourceDefinitionId]
          : [],
        actionIds: [candidate.actionId],
        ...(targetId ? { targetIceInstanceId: targetId } : {}),
        urgent: false,
        rezWindowVerdict: "nonproductive" as const,
        ...(scoreReserveAdmission
          ? { rezReserveAssessment: scoreReserveAdmission }
          : {}),
        value: 0,
        evidenceCode:
          scoreReserveAdmission?.opportunity.reason === "defer_empty_fort"
            ? "corp_ice_rez_defer_empty_fort"
            : scoreReserveAdmission?.opportunity.reason === "cheaper_inner_stop"
              ? `corp_ice_rez_cheaper_inner_stop:${scoreReserveAdmission.currentRunFollowupIceId}:${scoreReserveAdmission.requiredCreditsAfterRez}`
              : scoreReserveAdmission?.opportunity.reason ===
                  "terminal_access_unchanged"
                ? "corp_paid_ice_rez_keeps_terminal_steal_affordable"
                : exactIceRezRoute
                  ? `corp_ice_rez_preserves_score_reserve_required:${scoreReserveAdmission?.requiredCreditsAfterRez ?? "unknown"}:opportunity:${scoreReserveAdmission?.opportunity.reason}:protected_servers:${scoreReserveAdmission?.opportunity.claims.map((c) => `${c.serverId}=${c.credits}`).join(",")}:unknown:${scoreReserveAdmission?.opportunity.unknownServerIds.join(",")}`
                  : currentRunBypassesIce(input.playerView.run, targetId)
                    ? "corp_ice_rez_current_encounter_automatically_passed"
                    : knownPaidRezFreePass({
                          input,
                          candidate,
                          sourceCard: visibleSource,
                          targetServerId: rezServerId,
                        })
                      ? "corp_ice_rez_known_paid_free_pass"
                      : "corp_ice_rez_resource_exchange_unknown",
      },
    ];
  }
  return [
    {
      kind: "generic",
      defenseId: `rez:${targetId ?? "unknown"}:${candidate.actionId}`,
      serverId: rezServerId,
      phase: "rez_response" as const,
      sourceDefinitionIds: candidate.sourceDefinitionId
        ? [candidate.sourceDefinitionId]
        : [],
      actionIds: [candidate.actionId],
      ...(targetId ? { targetIceInstanceId: targetId } : {}),
      urgent: input.playerView.run !== undefined,
      ...(scoreReserveAdmission
        ? { rezReserveAssessment: scoreReserveAdmission }
        : {}),
      ...(productiveIceRezRoute ? { rezRoute: productiveIceRezRoute } : {}),
      rezWindowVerdict: productiveIceRezRoute
        ? ("productive" as const)
        : ("open" as const),
      value: productiveIceRezRoute ? 1 : 0,
      evidenceCode: productiveIceRezRoute
        ? productiveIceRezRoute.routeKind === "trace_access_block"
          ? `engine_certified_ice_rez_trace_access_block:${rezServerId}:${candidate.actionId}`
          : productiveIceRezRoute.routeKind === "access_reduction"
            ? `engine_certified_ice_rez_access_reduction:${rezServerId}:${candidate.actionId}`
            : productiveIceRezRoute.routeKind === "exact_resource_exchange"
              ? productiveIceRezRoute.resourceExchange
                  ?.layeredCentralPathTax === true
                ? `engine_certified_ice_rez_layered_central_path_tax:${rezServerId}:tax_${productiveIceRezRoute.resourceExchange.runnerNormalCreditsLostOnAccessPath}:other_rezzed_${productiveIceRezRoute.resourceExchange.otherRezzedIceCount ?? 0}:${candidate.actionId}`
                : `engine_certified_ice_rez_exact_resource_exchange:${rezServerId}:${candidate.actionId}`
              : productiveIceRezRoute.routeKind === "free_persistent_defense"
                ? `engine_certified_ice_rez_free_persistent_defense:${rezServerId}:${candidate.actionId}`
                : productiveIceRezRoute.routeKind === "known_access_path_tax"
                  ? `engine_certified_ice_rez_known_access_path_tax:${rezServerId}:${productiveIceRezRoute.knownAccessPathTax ?? 0}:${candidate.actionId}`
                  : productiveIceRezRoute.routeKind ===
                      "costless_immediate_credit_gain"
                    ? `engine_certified_ice_rez_costless_immediate_credit_gain:${rezServerId}:${productiveIceRezRoute.immediateCorpCreditGain}:${candidate.actionId}`
                    : `engine_certified_ice_rez_qualitative_encounter_defense:${rezServerId}:${candidate.actionId}`
        : "visible_non_ice_rez_window",
    },
  ];
}
