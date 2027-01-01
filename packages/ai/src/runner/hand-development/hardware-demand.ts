import { actionClickCost } from "../../runtime/action-cost";
import { visibleInstalledRoot } from "../../runtime/visible-server-cards";
import type { AiDecisionInput, LegalAction } from "@netgrid/shared";
import { planningCardByDefinitionId } from "@netgrid/cards/planning";
import {
  assessKnownRezzedIcePath,
  runnerRunPathCreditBudgetWithVisiblePools,
} from "../../visible-run-analysis";
import { visibleRunnerPathTraceContext } from "../../run-analysis/trace-rules-profile-planning";
import type { RunnerHandDevelopmentEvaluation } from "./runner-hand-development-types";
import { workshopFollowUp } from "./workshop-follow-up";

export function hasHardwareSale(input: AiDecisionInput) {
  return input.playerView.own.gripOrHq.some(
    (c) =>
      c.known &&
      c.definitionId &&
      planningCardByDefinitionId(c.definitionId)?.engine.abilities?.some(
        (a) =>
          a.kind === "on_play" &&
          typeof a.costs === "object" &&
          a.costs.additionalInstalledCardTrash?.cardType === "hardware" &&
          a.effects.some((e) => e.kind === "gain_credits"),
      ),
  );
}

// A nonrenewable pool is prepaid. Value only expenditure on today's known
// breaker path, with an independent use for the hardware after the run.
export function finiteBreakerDemand(
  input: AiDecisionInput,
  id: number,
  price: number,
  searchCost = 0,
) {
  const card = planningCardByDefinitionId(id),
    engine = card?.engine;
  const pool = engine?.restrictedHostedCreditSource;
  const charge = engine?.lifecycle?.on_install?.find(
    (e) => e.kind === "add_hosted_credits" && e.target === "source",
  );
  if (
    card?.cardType !== "hardware" ||
    !pool ||
    pool.refresh ||
    pool.onEmpty !== "retain" ||
    pool.availability !== "runner_installed" ||
    pool.requireHostedBreakerForIcebreakerUse ||
    pool.requireSelfBreakerForIcebreakerUse ||
    !pool.usableFor.includes("using_icebreaker_during_run") ||
    charge?.kind !== "add_hosted_credits" ||
    charge.amount <= 0
  )
    return;
  const { own, servers, opponent } = input.playerView,
    rig = own.rig ?? [];
  const cash = own.credits - price - searchCost;
  if (
    cash < 0 ||
    own.tags ||
    own.clicks < 1 ||
    rig.some(
      (c) => c.definitionId === id && (c.counters?.[pool.counterType] ?? 0) > 0,
    )
  )
    return;
  const resale = hasHardwareSale(input);
  const space =
    own.memoryLimit !== undefined &&
    own.memoryUsed !== undefined &&
    own.memoryLimit - own.memoryUsed <= 1 &&
    engine?.modifiers?.some(
      (m) => m.kind === "memory_units" && m.operation === "increase",
    );
  if (!resale && !space) return;
  for (const server of servers) {
    if (
      !["hq", "rd"].includes(server.id) ||
      !server.ice.length ||
      !server.ice.every((c) => c.known && c.rezzed && !c.maintenance)
    )
      continue;
    const budget = runnerRunPathCreditBudgetWithVisiblePools(cash, rig);
    budget.icebreakerCredits = (budget.icebreakerCredits ?? 0) + charge.amount;
    const path = assessKnownRezzedIcePath(
      server.ice,
      rig,
      budget,
      visibleInstalledRoot(server),
      opponent.credits,
      visibleRunnerPathTraceContext(input),
    );
    if (
      !path.canReachAccess ||
      path.blocked ||
      path.conditionalAccessReasons?.length ||
      path.conditionalRiskReasons?.length ||
      path.unavoidableVisibleIceHazardCount ||
      path.postEncounterBreakerBranches?.length ||
      path.futureClicksLost
    )
      continue;
    if (!path.creditBudgetAfterPath || path.preRunPreparation?.clicks) continue;
    // Existing sources pay first. Count only the marginal restricted pool
    // actually consumed on this path, never ordinary cash or a trace bid.
    const useful = Math.min(
      path.visibleBreakCost ?? 0,
      charge.amount - (path.creditBudgetAfterPath.icebreakerCredits ?? 0),
    );
    if (useful > 0 && useful >= price)
      return {
        server: server.id,
        useful,
        receivers: server.ice.map((c) => c.instanceId),
      };
  }
  return;
}

export function finiteHardwareEvaluation(
  input: AiDecisionInput,
  action: LegalAction | undefined,
  e: RunnerHandDevelopmentEvaluation,
): RunnerHandDevelopmentEvaluation {
  const p = e.persistentInstallEvaluation;
  if (
    !p ||
    e.cardType !== "hardware" ||
    !e.definitionId ||
    !action ||
    action.type !== "install_card" ||
    action.source !== e.cardInstanceId ||
    action.expiresAtStateVersion !== input.playerView.stateVersion ||
    e.availability !== "legal_now" ||
    (e.deferReason !== "no_current_need" && e.deferReason !== "none") ||
    p.displacementPenalty < 0 ||
    p.reservePenalty < 0 ||
    p.handBufferPenalty < 0 ||
    p.creditsAfterInstall < (p.protectedCreditReserve ?? 0) ||
    input.playerView.own.clicks <=
      actionClickCost(action)
  )
    return e;
  const demand = finiteBreakerDemand(input, e.definitionId, p.installCost);
  if (!demand) return e;
  const value = 100 + demand.useful * 30;
  const reason = "runner_prepaid_breaker_path:" + demand.server;
  return {
    ...e,
    currentNeed: "useful_now",
    deferReason: "none",
    priority: value,
    installPreparation: {
      kind: "finite_breaker_pool",
      actionId: action.actionId,
      receiverCardIds: demand.receivers,
      priorityClass: "P4",
      value,
    },
    persistentInstallEvaluation: {
      ...p,
      finalInstallFit: p.finalInstallFit + value,
      evidence: [...p.evidence, reason],
    },
    evidence: [reason, ...e.evidence],
  };
}

export function needsWorkshopMaterial(
  input: AiDecisionInput,
  setupCost = 0,
  found?: string,
) {
  const { own } = input.playerView;
  if (
    own.gripOrHq.some(
      (c) => c.instanceId !== found && c.subtypes?.includes("chip"),
    )
  )
    return false;
  return (
    own.rig?.some((source) => {
      const p = source.definitionId
        ? planningCardByDefinitionId(source.definitionId)?.engine
            .runnerReserveTrade
        : undefined;
      return (
        !!p &&
        !input.playerView.specialZones?.setAside?.some(
          (c) => c.programReserve?.sourceCardId === source.instanceId,
        ) &&
        source.rezzed &&
        !source.maintenance &&
        p.fromZone === "heap" &&
        p.trashGripSubtype === "chip" &&
        p.target.includes("hardware") &&
        own.heapOrArchives.some(
          (c) =>
            c.known &&
            c.faceup &&
            c.type === "hardware" &&
            workshopFollowUp(input, c, p.installDiscount, setupCost),
        )
      );
    }) === true
  );
}
