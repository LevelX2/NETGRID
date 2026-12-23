import { currentRepairDraw } from "../../actions/maintenance-reserve";
import { visibleInstalledRoot } from "../../runtime/visible-server-cards";
import { visibleRunnerNextTurnPreparationCreditGain } from "@netgrid/engine";
import type {
  AiDecisionInput,
  CorpRepairedActiveIceFact,
} from "@netgrid/shared";
import type { ActionSemanticCandidate } from "../../action-semantic-candidate-types";
import type { CorpGenericDefenseSignal } from "../../plans/corp-defense-contracts";
import type { CorpScoreProjectSignal } from "../../plans/corp-score-contracts";
import type { CorpCentralDefenseAllocation } from "./corp-central-defense-allocation";
import { validateIceMaintenanceRepairQuote } from "../../actions/ice-maintenance-repair-facts";
import { actionMatchesCurrentDecision } from "../../actions/current-legal-action";
import { PlanResolutionFailure } from "../../plans/plan-resolution-failure";
import {
  assessCorpScoreProtection,
  compareExactProbabilities,
} from "../../runtime/corp-score-protection-assessment";
import { visibleRunnerHeapBreakerPreparations } from "../../runtime/corp-public-heap-breaker-preparation";
import { sameStructure } from "./current-encounter-strength-quote";
import { corpCardRoutePreservesScoreReserve } from "./defense-discovery-support";
import { corpSpendConsumesKnownCentralRezReserve } from "./corp-defense-domain-signals";
import { currentMaintenanceRepairEffectFacts } from "../../actions/maintenance-repair-effect-facts";

/** ICE restoration belongs to the same Defense owner as installation/rez.
 * A deferred repair remains classified; restoring an ICE is never compulsory. */
export function assessIceMaintenanceRepair(
  input: AiDecisionInput,
  candidate: ActionSemanticCandidate,
  scoreProjects: readonly CorpScoreProjectSignal[] | undefined,
  allocation?: CorpCentralDefenseAllocation,
): { signal?: CorpGenericDefenseSignal; evidenceCode: string } | undefined {
  if (input.side !== "corp") return;
  const action = input.legalActions.find(
    (a) => a.actionId === candidate.actionId,
  );
  const operation =
    candidate.actionType === "play_operation" &&
    action?.payload?.cardImplementationEffectKind === "repair_maintained_cards";
  if (candidate.actionType !== "repair_card" && !operation) return;
  const targetId = operation
    ? action?.payload?.targetCardId
    : candidate.sourceCardInstanceId;
  const fort = input.playerView.servers.find((s) =>
    s.ice.some((c) => c.instanceId === targetId),
  );
  const source = fort?.ice.find((c) => c.instanceId === targetId);
  if (!source || source.type !== "ice") return;
  const fail = (): never => {
    throw new PlanResolutionFailure("engine_quote_contract_failed", {
      side: input.side,
      stateVersion: input.playerView.stateVersion,
      timingPoint: input.playerView.timingPoint,
      legalActionTypes: input.legalActions.map((a) => a.type),
      unresolvedActionIds: [candidate.actionId],
      owner: "rules_contract",
      removalCondition:
        "Supply the exact current ICE maintenance repair source, fort orders, cost, budget and active-ICE outcome quote.",
    });
  };
  if (!action || !Array.isArray(scoreProjects)) return fail();
  let q;
  try {
    q = validateIceMaintenanceRepairQuote(action);
  } catch {
    return fail();
  }
  const view = input.playerView;
  const effectFacts = operation
    ? currentMaintenanceRepairEffectFacts(input, action)
    : undefined;
  if (
    !q ||
    !actionMatchesCurrentDecision(input, action) ||
    view.activeSide !== "corp" ||
    view.timingPoint !== "corp_action.main" ||
    view.run ||
    !source.known ||
    !source.maintenance ||
    source.owner !== "corp" ||
    source.controller !== "corp" ||
    source.instanceId !== q.targetCardInstanceId ||
    source.definitionId !== q.targetDefinitionId ||
    candidate.sourceCardInstanceId !== q.sourceCardInstanceId ||
    candidate.sourceDefinitionId !== q.sourceDefinitionId ||
    (operation &&
      (!effectFacts ||
        effectFacts.targets[0]?.card.instanceId !== source.instanceId ||
        effectFacts.cost.clicks !== q.currentCost.clicks ||
        effectFacts.cost.credits !== q.currentCost.credits)) ||
    q.targetRezzed !== (source.rezzed === true) ||
    q.serverId !== fort!.id ||
    !sameStructure(
      q.iceOrder,
      fort!.ice.map((c) => c.instanceId),
    ) ||
    !sameStructure(
      q.rootOrder,
      visibleInstalledRoot(fort).map((c) => c.instanceId),
    ) ||
    q.creditsBeforeRepair !== view.own.credits ||
    q.actionsBeforeRepair !== view.own.clicks ||
    q.currentCost.clicks !== candidate.costProfile.clickCost ||
    q.currentCost.credits !== candidate.costProfile.creditCost
  )
    return fail();
  const defer = (reason: string) => ({
    evidenceCode: `corp_ice_maintenance_repair_deferred_${reason}:${fort!.id}:${source.instanceId}`,
  });
  if (!q.complete) return defer(q.reason);
  const active = fort!.ice.filter((c) => c.rezzed && !c.maintenance);
  if (
    !sameStructure(
      q.activeIceBefore.map((c) => c.instanceId),
      active.map((c) => c.instanceId),
    ) ||
    q.activeIceBefore.some(
      (c) =>
        !sameStructure(
          c.effectiveRunQuote,
          active.find((a) => a.instanceId === c.instanceId)?.effectiveRunQuote,
        ),
    ) ||
    !sameStructure(
      q.activeIceAfter.map((c) => c.instanceId),
      fort!.ice
        .filter(
          (c) =>
            c.rezzed &&
            (!c.maintenance ||
              c.instanceId === source.instanceId ||
              effectFacts?.targets.some(
                (t) => t.card.instanceId === c.instanceId,
              )),
        )
        .map((c) => c.instanceId),
    ) ||
    [...q.activeIceBefore, ...q.activeIceAfter].some(
      (c) =>
        fort!.ice.find((a) => a.instanceId === c.instanceId)?.definitionId !==
        c.definitionId,
    )
  )
    return fail();
  if (!q.targetRezzed) return defer("unrezzed_source_future_rez_required");
  if (
    fort!.id !== "hq" &&
    fort!.id !== "rd" &&
    !fort!.root.some((c) => c.known && c.type === "agenda")
  )
    return defer("no_current_protected_target");
  const rig = view.opponent.rig,
    preparation = view.runnerNextTurnCreditClicks;
  if (!rig || preparation === undefined)
    return defer("runner_preparation_facts_unknown");
  const assess = (ice: CorpRepairedActiveIceFact[], immediate = false) =>
    assessCorpScoreProtection({
      serverIce: ice.map((c) => ({ ...c, known: true, rezzed: true })),
      serverRoot: visibleInstalledRoot(fort!),
      runnerRig: rig,
      runnerCredits: view.opponent.credits,
      runnerRunOnlyCredits: view.runnerNextRunBadPublicityCredits ?? 0,
      runnerCreditPoolHorizon: "next_runner_turn",
      ...(immediate
        ? { runnerActionsAfterRunStart: preparation }
        : {
            runnerPublicPreparedBreakers:
              visibleRunnerHeapBreakerPreparations(input),
            runnerPreparationCreditClicks:
              visibleRunnerNextTurnPreparationCreditGain(rig, preparation),
          }),
      runnerSetAside: immediate ? [] : (view.specialZones?.setAside ?? []),
      ...(view.opponent.memoryUsed !== undefined
        ? { runnerMemoryUsed: view.opponent.memoryUsed }
        : {}),
      ...(view.opponent.memoryLimit !== undefined
        ? { runnerMemoryLimit: view.opponent.memoryLimit }
        : {}),
      maximumRunnerAccessSuccessProbability: { numerator: 0, denominator: 1 },
    });
  const before = assess(q.activeIceBefore),
    after = assess(q.activeIceAfter);
  if (before.knowledge !== "known" || after.knowledge !== "known")
    return defer("restored_path_projection_unknown");
  const denial =
    compareExactProbabilities(
      after.runnerAccessSuccessProbability,
      before.runnerAccessSuccessProbability,
    ) === -1;
  if (
    !denial &&
    (before.runnerAccessSuccessProbability.numerator === 0 ||
      compareExactProbabilities(
        after.runnerAccessSuccessProbability,
        before.runnerAccessSuccessProbability,
      ) !== 0)
  )
    return defer("insufficient_visible_defense_gain");
  const tax =
    before.runnerCreditsRemainingOnBestAccessPath -
    after.runnerCreditsRemainingOnBestAccessPath;
  // One basic income action is the comparison unit. A spent source costs
  // one opportunity to replace, never an assumed future install price.
  const spent = (path: typeof after) => path.spentBreakerIds?.length ?? 0;
  let pressure = tax + spent(after) - spent(before);
  const cost = q.currentCost.credits + q.currentCost.clicks;
  // Also compare an immediate run. It cannot bank the same actions as
  // income first. A cheaper late run remains reachable, not denied.
  if (
    !denial &&
    pressure < cost &&
    preparation > 0 &&
    q.activeIceAfter.some((card) =>
      card.effectiveRunQuote?.subroutines.some(
        (sub) => sub.type === "runner_lose_actions",
      ),
    )
  ) {
    const earlyBefore = assess(q.activeIceBefore, true);
    const earlyAfter = assess(q.activeIceAfter, true);
    if (
      earlyBefore.knowledge === "known" &&
      earlyAfter.knowledge === "known" &&
      earlyAfter.runnerAccessSuccessProbability.numerator > 0 &&
      compareExactProbabilities(
        earlyAfter.runnerAccessSuccessProbability,
        earlyBefore.runnerAccessSuccessProbability,
      ) === 0
    ) {
      pressure = Math.max(
        pressure,
        earlyBefore.runnerCreditsRemainingOnBestAccessPath -
          earlyAfter.runnerCreditsRemainingOnBestAccessPath +
          spent(earlyAfter) -
          spent(earlyBefore) +
          (earlyAfter.runnerActionsLost ?? 0) -
          (earlyBefore.runnerActionsLost ?? 0),
      );
    }
  }
  if (!denial && pressure < cost)
    return defer("insufficient_visible_defense_gain");
  if (
    !corpCardRoutePreservesScoreReserve(
      input,
      candidate,
      fort!.id,
      scoreProjects,
    ).preservesReserve ||
    corpSpendConsumesKnownCentralRezReserve(
      input,
      allocation,
      q.creditsAfterRepair,
      q.actionsAfterRepair,
    )
  )
    return defer("score_or_central_reserve_required");
  const draw = currentRepairDraw(input, action);
  const evidenceCode = `corp_ice_maintenance_repair_${denial ? "conditional_access_denial" : "material_path_tax"}:${fort!.id}:${source.instanceId}`;
  return {
    evidenceCode,
    signal: {
      kind: "generic",
      defenseId: `repair-maintained-ice:${source.instanceId}:${q.sourceCardInstanceId}:${q.actionId}`,
      phase: "repair_ice_maintenance",
      serverId: fort!.id,
      sourceDefinitionIds: [q.sourceDefinitionId],
      sourceCardInstanceId: q.sourceCardInstanceId,
      targetIceInstanceId: source.instanceId,
      actionIds: [q.actionId],
      urgent:
        denial &&
        fort!.root.some(
          (c) =>
            c.known &&
            c.type === "agenda" &&
            typeof c.agendaPoints === "number" &&
            c.agendaPoints + view.opponent.agendaPoints >=
              view.agendaPointsToWin,
        ),
      ...((fort!.id === "rd" ||
        (fort!.id === "hq" &&
          view.own.gripOrHq.some((c) => c.type === "agenda"))) &&
      (q.activeIceBefore.length === 0 || (draw && fort!.id === "hq"))
        ? { centralPressure: "material" as const }
        : {}),
      value: (denial ? 160 : pressure * 8) + (draw ? 8 : 0),
      evidenceCode,
    },
  };
}
export function iceMaintenanceRepairSignal(
  input: AiDecisionInput,
  candidate: ActionSemanticCandidate,
  scoreProjects: readonly CorpScoreProjectSignal[],
  allocation?: CorpCentralDefenseAllocation,
) {
  return assessIceMaintenanceRepair(input, candidate, scoreProjects, allocation)
    ?.signal;
}
