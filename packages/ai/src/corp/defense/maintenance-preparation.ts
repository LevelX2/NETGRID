import { visibleInstalledRoot } from "../../runtime/visible-server-cards";
import type {
  AiDecisionInput,
  CorpMaintenancePreparationQuote,
} from "@netgrid/shared";
import { planningCardByDefinitionId } from "@netgrid/cards/planning";
import type { ActionSemanticCandidate } from "../../action-semantic-candidate-types";
import type { CorpGenericDefenseSignal } from "../../plans/corp-defense-contracts";
import type { CorpScoreProjectSignal } from "../../plans/corp-score-contracts";
import type { CorpCentralDefenseAllocation } from "./corp-central-defense-allocation";
import { validateMaintenancePreparationQuote } from "../../actions/maintenance-preparation-facts";
import { actionMatchesCurrentDecision } from "../../actions/current-legal-action";
import { PlanResolutionFailure } from "../../plans/plan-resolution-failure";
import { sameStructure } from "./current-encounter-strength-quote";
import { corpCardRoutePreservesScoreReserve } from "./defense-discovery-support";
import { corpSpendConsumesKnownCentralRezReserve } from "./corp-defense-domain-signals";
import { maintenanceEntryMatchesActor } from "./maintenance-entry-binding";
import {
  assessMaintenanceCurrentHead,
  type MaintenanceCurrentHead,
  type MaintenanceReceiverSupport,
} from "./maintenance-current-head";
import {
  assessStaticEntryBudget,
  type StaticEntryBudgetAssessment,
} from "../../run-analysis/static-entry-budget";

/** The same Defense owner evaluates all current preparation heads. The quote
 * is conditional, never evidence that a future run/access will occur. */
function readConditionalMaintenancePreparation(
  input: AiDecisionInput,
  candidate: ActionSemanticCandidate,
  scoreProjects: readonly CorpScoreProjectSignal[] = [],
  allocation?: CorpCentralDefenseAllocation,
) {
  if (
    !["install_card", "rez_card", "repair_card"].includes(
      candidate.actionType,
    ) ||
    !candidate.sourceDefinitionId ||
    !planningCardByDefinitionId(candidate.sourceDefinitionId)?.engine
      .maintenance?.accessProtection
  )
    return;
  const action = input.legalActions.find(
    (a) => a.actionId === candidate.actionId,
  );
  const fail = (): never => {
    throw new PlanResolutionFailure("engine_quote_contract_failed", {
      side: input.side,
      stateVersion: input.playerView.stateVersion,
      timingPoint: input.playerView.timingPoint,
      legalActionTypes: input.legalActions.map((a) => a.type),
      owner: "rules_contract",
      unresolvedActionIds: [candidate.actionId],
      removalCondition:
        "Supply the exact closed current maintenance preparation fact bound to source, fort, root/ICE order, version and costs.",
    });
  };
  if (
    !action ||
    input.side !== "corp" ||
    !actionMatchesCurrentDecision(input, action)
  )
    return fail();
  const q = validateMaintenancePreparationQuote(action);
  if (!q) return fail();
  const view = input.playerView,
    fort = view.servers.find((s) => s.id === q.targetServerId),
    source =
      q.context === "install"
        ? view.own.gripOrHq.find((c) => c.instanceId === q.sourceCardInstanceId)
        : visibleInstalledRoot(fort).find((c) => c.instanceId === q.sourceCardInstanceId);
  if (
    q.stateVersion !== view.stateVersion ||
    q.runId !== (view.run?.runId ?? null) ||
    !source?.known ||
    source.owner !== "corp" ||
    source.controller !== "corp" ||
    source.definitionId !== q.sourceDefinitionId ||
    source.type !== "upgrade" ||
    candidate.sourceCardInstanceId !== q.sourceCardInstanceId ||
    candidate.sourceDefinitionId !== q.sourceDefinitionId ||
    q.sourceRezzed !== (source.rezzed === true) ||
    q.sourceInMaintenance !== (source.maintenance === true) ||
    !sameStructure(q.rootOrder, visibleInstalledRoot(fort).map((c) => c.instanceId)) ||
    !sameStructure(q.iceOrder, fort?.ice.map((c) => c.instanceId) ?? [])
  )
    return fail();
  if (q.currentReceiverIds !== null) {
    const root = visibleInstalledRoot(fort);
    if (
      !q.currentCost ||
      q.currentCost.clicks > view.own.clicks ||
      q.currentCost.credits > view.own.credits ||
      candidate.costProfile.clickCost !== q.currentCost.clicks ||
      candidate.costProfile.creditCost !== q.currentCost.credits ||
      root.some((c) => !c.known || c.type === undefined) ||
      !sameStructure(
        q.currentReceiverIds,
        root
          .filter(
            (c) =>
              c.instanceId !== q.sourceCardInstanceId &&
              (c.type === "asset" || c.type === "upgrade"),
          )
          .map((c) => c.instanceId),
      )
    )
      return fail();
  }
  const currentTargetsKnownEmpty = q.currentReceiverIds?.length === 0;
  let entryBudget: StaticEntryBudgetAssessment | undefined;
  const profileAdmissions: Array<{
    kind: "current" | "fixed_rez";
    rezIceInstanceId: string | null;
    additionalRezCredits: number;
    status: "funded" | "not_funded" | "lost_funded_route";
    reason: string;
  }> = [];
  const result = (
    productive: boolean,
    reason: string,
    options: { unknown?: boolean; rejected?: boolean } = {},
  ) => ({
    productive,
    unknown:
      options.unknown ??
      (!q.complete || (q.iceOrder.length > 0 && !entryBudget?.complete)),
    conditionalPriceKnown: q.complete,
    entryStatus: entryBudget?.complete
      ? ("conditional_model_evaluated" as const)
      : q.entryStatus,
    entryBudget: entryBudget ?? null,
    profileAdmissions,
    currentTargetsKnownEmpty,
    currentSetupRejected: options.rejected ?? currentTargetsKnownEmpty,
    serverId: q.targetServerId,
    quote: q,
    evidenceCode: `corp_maintenance_preparation_${currentTargetsKnownEmpty ? "no_current_receiver" : reason}:${q.targetServerId}:${q.actionId}`,
    conditionalDenial: productive
      ? { status: "known_positive" as const, orderingValue: 100 }
      : { status: "not_valued" as const },
    parentPotential: {
      status: "unknown" as const,
      reason: "future_run_choice_and_parent_value_not_evaluated" as const,
    },
  });
  if (!q.complete) return result(false, `unresolved_${q.reason}`);
  const visibleRig = view.opponent.rig;
  if (
    !Array.isArray(visibleRig) ||
    visibleRig.length !== q.runnerRigSnapshot.length ||
    q.runnerRigSnapshot.some(
      (c) =>
        !visibleRig.some(
          (v) =>
            v.known &&
            v.instanceId === c.instanceId &&
            v.definitionId === c.definitionId,
        ),
    )
  )
    return fail();
  if (!maintenanceEntryMatchesActor(input, q)) return fail();
  if (
    view.run ||
    view.timingPoint !== "corp_action.main" ||
    q.runnerCredits !== view.opponent.credits ||
    q.corpCreditsAfterPreparation !==
      view.own.credits - q.currentCost.credits - q.remainingRezCredits ||
    q.currentCost.clicks > view.own.clicks ||
    (q.context === "repair" ? !source.maintenance : q.sourceInMaintenance) ||
    (q.context === "rez" && source.rezzed)
  )
    return fail();
  for (const target of q.targets) {
    const card = visibleInstalledRoot(fort).find((c) => c.instanceId === target.cardInstanceId);
    if (
      !card?.known ||
      card.definitionId !== target.definitionId ||
      !["asset", "upgrade"].includes(card.type ?? "") ||
      card.trashCost !== target.before.baseCost ||
      target.before.baseCost !== target.after.baseCost ||
      target.before.canTrash !== q.runnerCredits >= target.before.totalCost ||
      target.after.canTrash !== q.runnerCredits >= target.after.totalCost ||
      (target.protectedHostedCredits > 0 &&
        target.protectedHostedCredits !==
          (card.rezzed && !card.maintenance
            ? Math.max(0, card.counters?.bit ?? 0)
            : 0))
    )
      return fail();
  }
  let denied = q.targets.filter((t) => t.before.canTrash && !t.after.canTrash);
  if (
    currentTargetsKnownEmpty ||
    (q.iceOrder.length === 0 && denied.length === 0)
  )
    return result(false, "conditional_no_new_trash_denial", { rejected: true });
  // Engine facts plus the complete supported public payment model; actual
  // future Runner actions/hand/run choices remain outside the condition.
  entryBudget = assessStaticEntryBudget(
    q.entryFacts,
    visibleRig,
    q.runnerCredits,
  );
  if (!entryBudget.complete)
    return result(false, `conditional_entry_unresolved_${entryBudget.reason}`, {
      unknown: true,
    });
  let hasUnknownReceiverValue = false;
  let hasUsefulProfile = false;
  let hasReachableAdmittedProfile = false;
  for (const profile of entryBudget.profiles) {
    const additional = profile.additionalRezCredits;
    const claimScope =
      profile.kind === "fixed_rez"
        ? {
            kind: "bound_fixed_rez_profile" as const,
            paidIceInstanceId: profile.rezIceInstanceId!,
          }
        : undefined;
    const preserves = (preparation: boolean) => {
      const cost =
        additional +
        (preparation ? q.currentCost.credits + q.remainingRezCredits : 0);
      const credits = view.own.credits - cost;
      if (!Number.isSafeInteger(cost) || credits < 0) return "credits";
      if (
        !corpCardRoutePreservesScoreReserve(
          input,
          {
            ...candidate,
            costProfile: { ...candidate.costProfile, creditCost: cost },
          },
          q.targetServerId,
          scoreProjects,
        ).preservesReserve
      )
        return "score_reserve";
      if (
        corpSpendConsumesKnownCentralRezReserve(
          input,
          allocation,
          credits,
          view.own.clicks - (preparation ? q.currentCost.clicks : 0),
          claimScope,
        )
      )
        return "central_rez_reserve";
      return null;
    };
    const before = preserves(false),
      after = preserves(true);
    const status =
      after === null
        ? "funded"
        : before === null
          ? "lost_funded_route"
          : "not_funded";
    profileAdmissions.push({
      kind: profile.kind,
      rezIceInstanceId: profile.rezIceInstanceId,
      additionalRezCredits: additional,
      status,
      reason: after ?? "exact_expenses_and_reserves_admitted",
    });
    if (status !== "funded") continue;
    // Current cash and the explicitly separate refill frame stay in this same
    // own rez profile. Never maximize a wallet across different own rez choices.
    const cashBounds = profile.frames.flatMap((f) =>
      f.maximumRemainingNormalCredits === null
        ? []
        : [f.maximumRemainingNormalCredits],
    );
    if (!cashBounds.length) continue;
    hasReachableAdmittedProfile = true;
    const maximumCash = Math.max(...cashBounds);
    const profileDenied = q.targets.filter(
      (t) =>
        maximumCash >= t.before.totalCost && maximumCash < t.after.totalCost,
    );
    if (profileDenied.some((t) => t.protectedHostedCredits === 0))
      hasUnknownReceiverValue = true;
    if (
      profileDenied.some(
        (t) =>
          t.protectedHostedCredits >
          q.currentCost.credits +
            q.remainingRezCredits +
            additional +
            q.repairCost.credits,
      )
    )
      hasUsefulProfile = true;
  }
  if (profileAdmissions.some((p) => p.status === "lost_funded_route"))
    return result(
      false,
      "conditional_preparation_consumes_funded_rez_profile",
      { unknown: false, rejected: true },
    );
  if (hasUsefulProfile)
    return result(true, "conditional_valuable_access_denial");
  if (hasUnknownReceiverValue)
    return result(false, "conditional_receiver_valuation_required", {
      unknown: true,
    });
  if (!profileAdmissions.some((p) => p.status === "funded"))
    return result(false, "conditional_no_reserve_admitted_profile", {
      unknown: false,
      rejected: true,
    });
  if (!hasReachableAdmittedProfile)
    return result(false, "conditional_static_entry_blocked", {
      unknown: false,
      rejected: true,
    });
  return result(false, "conditional_no_new_trash_denial_after_entry", {
    unknown: false,
    rejected: true,
  });
}

export type MaintenanceFutureAssessment = NonNullable<
  ReturnType<typeof readConditionalMaintenancePreparation>
>;
export type MaintenancePreparationAssessment = {
  quote: CorpMaintenancePreparationQuote;
  currentHead: MaintenanceCurrentHead;
  futureAssessment: MaintenanceFutureAssessment;
};

export function assessMaintenancePreparation(
  input: AiDecisionInput,
  candidate: ActionSemanticCandidate,
  scoreProjects: readonly CorpScoreProjectSignal[],
  allocation?: CorpCentralDefenseAllocation,
  supports: readonly MaintenanceReceiverSupport[] = [],
): MaintenancePreparationAssessment | undefined {
  const futureAssessment = readConditionalMaintenancePreparation(
    input,
    candidate,
    scoreProjects,
    allocation,
  );
  if (!futureAssessment) return;
  let currentHead = assessMaintenanceCurrentHead(
    input,
    candidate,
    futureAssessment.quote,
    scoreProjects,
    allocation,
    supports,
  );
  if (
    currentHead.status !== "deferred" &&
    futureAssessment.quote.currentReceiverFunctions !== null &&
    futureAssessment.quote.currentReceiverFunctions.every(
      (f) => f.kind !== "unknown",
    ) &&
    futureAssessment.currentSetupRejected &&
    !futureAssessment.unknown
  )
    currentHead = {
      status: "deferred",
      reason: `known_conditional_refusal:${futureAssessment.evidenceCode}`,
    };
  return {
    quote: futureAssessment.quote,
    currentHead,
    futureAssessment,
  };
}

export function maintenancePreparationSignal(
  input: AiDecisionInput,
  candidate: ActionSemanticCandidate,
  scoreProjects: readonly CorpScoreProjectSignal[],
  allocation: CorpCentralDefenseAllocation | undefined,
  supports: readonly MaintenanceReceiverSupport[] = [],
): CorpGenericDefenseSignal | undefined {
  const assessment = assessMaintenancePreparation(
    input,
    candidate,
    scoreProjects,
    allocation,
    supports,
  );
  if (!assessment || assessment.currentHead.status !== "admitted") return;
  const q = assessment.quote;
  return {
    kind: "generic",
    phase: "prepare_access_protection",
    defenseId: `maintenance-preparation:${q.sourceCardInstanceId}:${q.targetServerId}`,
    serverId: q.targetServerId,
    sourceDefinitionIds: [q.sourceDefinitionId],
    sourceCardInstanceId: q.sourceCardInstanceId,
    actionIds: [q.actionId],
    urgent: false,
    value:
      assessment.futureAssessment.conditionalDenial.status === "known_positive"
        ? assessment.futureAssessment.conditionalDenial.orderingValue
        : assessment.currentHead.value,
    evidenceCode: `corp_maintenance_current_head:${assessment.currentHead.reason}:${q.targetServerId}:${q.actionId}`,
  };
}
