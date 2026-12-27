import type { AiDecisionInput } from "@netgrid/shared";
import type { CorpPlanDomain } from "./corp-tactical-plan-contracts";
import type { TurnPlanningHeadCandidate } from "./turn-planning-contracts";
import type { PlanSchedulerPlanningRouteCandidate } from "./plan-scheduler";
import { exactCreditDelta } from "./turn-projection";
import { PlanResolutionFailure } from "./plan-resolution-failure";

// A credit receipt can serve several plans, but the selected executor has
// exactly one purpose. Never infer the recipient from the amount or action ID.
export function corpFundingOrder(
  input: AiDecisionInput,
  domain: CorpPlanDomain,
  head: TurnPlanningHeadCandidate,
  route: PlanSchedulerPlanningRouteCandidate,
) {
  if (head.moduleId !== "corp.economy") return;
  const signal = domain.economyNeeds.find(
    (n) => n.needId === route.instance.dedupeKey,
  );
  const c = route.candidate;
  const projection = c.economyProjection;
  if (
    !signal ||
    projection?.kind !== "immediate_liquid" ||
    projection.reliability !== "guaranteed" ||
    projection.creditRestriction !== "general" ||
    projection.timing !== "immediate" ||
    projection.cardsDrawn ||
    !signal.actionIds.includes(c.actionId)
  )
    return;
  const gain = exactCreditDelta(
    c,
    undefined,
    input.playerView.own.corpCreditGainDebt,
  );
  if (gain <= 0) return;
  const current = input.playerView.own.credits;
  const receipt = { funding: signal.needId, gain, balance: current + gain };
  const milestone = (target: number) => ({
    ...receipt,
    target,
    remaining: Math.max(0, target - receipt.balance),
  });
  const invalid = (): never => {
    throw new PlanResolutionFailure("plan_materialization_failed", {
      side: "corp",
      timingPoint: input.playerView.timingPoint,
      stateVersion: input.playerView.stateVersion,
      legalActionTypes: [c.actionType],
      unresolvedActionIds: [c.actionId],
      owner: "plan_module",
      removalCondition:
        "Bind guaranteed income to the exact current parent, need and funding milestone.",
    });
  };
  if (signal.kind === "develop_liquidity") {
    if (
      head.rootPlanInstanceId !== route.instance.instanceId ||
      signal.revalidation.stateVersion !== input.playerView.stateVersion ||
      signal.currentCreditsAtRevalidation !== current
    )
      return invalid();
    return signal.residualCapacityOnly
      ? { kind: "remaining_capacity" as const, ...receipt }
      : { kind: "liquidity" as const, ...milestone(signal.targetCredits) };
  }
  if (signal.kind === "prepare_immediate_operation") {
    const t = signal.threshold;
    if (
      t.currentCredits !== current ||
      t.fundingGap !== t.operationCreditCost - current ||
      signal.funding.find((option) => option.actionId === c.actionId)
        ?.creditsAfterFunding !== receipt.balance ||
      t.operationCreditCost > receipt.balance
    )
      return invalid();
    return {
      kind: "prepare_operation" as const,
      ...milestone(t.operationCreditCost),
      operation: signal.sourceInstanceId,
    };
  }
  if (
    signal.kind === "convert_immediate_operation" ||
    signal.kind === "convert_visible_card_payout"
  )
    return { kind: "income" as const, ...receipt };
  if (
    signal.kind !== "parent_funding" ||
    (!signal.scoreFundingMilestone && !signal.incrementalDefenseReserve)
  )
    return;
  if (
    head.rootPlanInstanceId !== signal.parentPlanInstanceId ||
    head.executorParentPlanInstanceId !== signal.parentPlanInstanceId ||
    !signal.parentNeedId ||
    head.executorParentNeedId !== signal.parentNeedId ||
    head.rootPlanModuleId !== signal.parentPlanModuleId
  )
    return invalid();
  const need = signal.parentNeedId;
  if (signal.scoreFundingMilestone) {
    const m = signal.scoreFundingMilestone;
    const project = domain.scoreProjects.find(
      (p) => p.projectId === head.rootPlanDedupeKey,
    );
    if (
      !project ||
      m.observedCredits !== current ||
      m.remainingGap !== signal.gap ||
      m.targetCredits !== current + signal.gap
    )
      return invalid();
    return {
      kind: "score" as const,
      ...milestone(m.targetCredits),
      need,
      project: project.projectId,
      agenda: project.agendaInstanceId,
      fort: project.serverId,
      basis: m.basis.kind,
      deadline: m.deadline,
    };
  }
  const reserve = signal.incrementalDefenseReserve!;
  const defense = domain.defenseNeeds.find((n) => n.defenseId === need);
  if (
    defense?.kind !== "generic" ||
    defense.serverId !== reserve.serverId ||
    reserve.targetCredits !== current + signal.gap
  )
    return invalid();
  const pair = defense.centralPair;
  const install = defense.installRoute?.projection;
  if (
    pair &&
    (!install ||
      install.sourceCardInstanceId !== reserve.iceInstanceId ||
      pair.target !== reserve.targetCredits ||
      pair.stateVersion !== input.playerView.stateVersion ||
      receipt.balance < pair.target ||
      projection.clickCost +
        install.installClicks +
        install.after.hardClickReserve >
        input.playerView.own.clicks)
  )
    return invalid();
  return {
    kind: "defense" as const,
    ...milestone(reserve.targetCredits),
    need,
    fort: reserve.serverId,
    ice: reserve.iceInstanceId,
    step: defense.phase,
    ...(pair && install
      ? {
          pair,
          reservation: {
            requiredCredits: pair.target,
            requiredClicks:
              install.installClicks + install.after.hardClickReserve,
          },
        }
      : {}),
  };
}

export type CorpFundingOrder = NonNullable<ReturnType<typeof corpFundingOrder>>;

export function fundedCard(input: AiDecisionInput, order: CorpFundingOrder) {
  const copy =
    order.kind === "score"
      ? order.agenda
      : order.kind === "defense"
        ? order.ice
        : undefined;
  if (!copy) return null;
  const visible = input.playerView.own.gripOrHq.find(
    (c) => c.known && c.instanceId === copy,
  );
  return { copy, title: visible?.title ?? null };
}

// Private comparison and continuation key. A revalidated need can keep
// its identity while the amount still missing changes after a payment.
export function basicCreditPurpose(
  input: AiDecisionInput,
  order: CorpFundingOrder | undefined,
  binding: { action: string; need: string | null },
) {
  if (
    !order ||
    !input.legalActions.some(
      (a) => a.type === "gain_credit" && a.actionId === binding.action,
    )
  )
    return;
  switch (order.kind) {
    case "score":
      if (binding.need === order.need && order.agenda)
        return JSON.stringify([
          order.kind,
          order.need,
          order.agenda,
          order.fort,
        ]);
      return;
    case "defense":
      if (binding.need === order.need && order.ice)
        return JSON.stringify([order.kind, order.need, order.ice, order.fort]);
      return;
    case "remaining_capacity":
    case "liquidity":
      if (binding.need === null) return "liquidity";
      return;
    case "prepare_operation":
      return;
  }
}
