import { visibleInstalledRoot } from "../../runtime/visible-server-cards";
import type {
  AiDecisionInput,
  CorpMaintenancePreparationQuote,
} from "@netgrid/shared";
import type { ActionSemanticCandidate } from "../../action-semantic-candidate-types";
import type { CorpPlanDomain } from "../../plans/corp-tactical-plan-contracts";
import type { CorpScoreProjectSignal } from "../../plans/corp-score-contracts";
import type { CorpCentralDefenseAllocation } from "./corp-central-defense-allocation";
import { corpCardRoutePreservesScoreReserve } from "./defense-discovery-support";
import { corpSpendConsumesKnownCentralRezReserve } from "./corp-defense-domain-signals";
import { PlanResolutionFailure } from "../../plans/plan-resolution-failure";
import { assessPostPassIceMoveDefense } from "./post-pass-ice-move-defense";
import { assessCorpPaidEncounterDefense } from "./corp-paid-encounter-defense";

export type MaintenanceReceiverSupport = Readonly<{
  actionId: string;
  sourceCardInstanceId: string;
  serverId: string;
  stateVersion: number;
  ownerModuleId: "corp.defend_servers" | "corp.economy";
}>;
export type MaintenanceCurrentHead =
  | { status: "admitted"; reason: string; receiverIds: string[]; value: number }
  | { status: "deferred" | "unknown"; reason: string };

export function maintenanceCurrentDomainFacts(
  input: AiDecisionInput,
  value: unknown,
) {
  const facts = value as Partial<CorpPlanDomain> | undefined;
  if (
    !facts ||
    !Array.isArray(facts.scoreProjects) ||
    !Array.isArray(facts.defenseNeeds) ||
    !Array.isArray(facts.economyNeeds) ||
    !Object.hasOwn(facts, "centralDefenseAllocation")
  ) {
    throw new PlanResolutionFailure("missing_plan_module_coverage", {
      side: input.side,
      stateVersion: input.playerView.stateVersion,
      timingPoint: input.playerView.timingPoint,
      legalActionTypes: input.legalActions.map((a) => a.type),
      owner: "plan_module",
      removalCondition:
        "Provide actual current Score, Defense, Economy and central-reserve facts before materializing Maintenance protection.",
    });
  }
  return facts as Pick<
    CorpPlanDomain,
    | "scoreProjects"
    | "defenseNeeds"
    | "economyNeeds"
    | "centralDefenseAllocation"
  >;
}

/** Already produced, current non-Maintenance portfolio routes only. */
export function maintenanceReceiverSupports(
  input: AiDecisionInput,
  domain: Pick<CorpPlanDomain, "defenseNeeds" | "economyNeeds">,
): MaintenanceReceiverSupport[] {
  const result: MaintenanceReceiverSupport[] = [];
  const groups = [
    {
      owner: "corp.defend_servers" as const,
      signals: domain.defenseNeeds.filter(
        (s) => s.kind === "generic" && s.phase !== "prepare_access_protection",
      ),
    },
    { owner: "corp.economy" as const, signals: domain.economyNeeds },
  ];
  for (const group of groups)
    for (const signal of group.signals) {
      if (!("actionIds" in signal) || !signal.actionIds) continue;
      for (const actionId of signal.actionIds) {
        const action = input.legalActions.find(
          (a) =>
            a.actionId === actionId &&
            a.expiresAtStateVersion === input.playerView.stateVersion,
        );
        const fort =
          action &&
          input.playerView.servers.find(
            (s) =>
              visibleInstalledRoot(s).some((c) => c.instanceId === action.source) ||
              action.payload?.serverId === s.id,
          );
        if (
          action?.side === "corp" &&
          action.timingPoint === input.playerView.timingPoint &&
          fort &&
          (!("serverId" in signal) ||
            signal.serverId === undefined ||
            signal.serverId === fort.id) &&
          (!("sourceCardInstanceId" in signal) ||
            signal.sourceCardInstanceId === undefined ||
            signal.sourceCardInstanceId === action.source)
        )
          result.push({
            actionId,
            sourceCardInstanceId: action.source,
            serverId: fort.id,
            stateVersion: input.playerView.stateVersion,
            ownerModuleId: group.owner,
          });
      }
    }
  return result;
}

export function assessMaintenanceCurrentHead(
  input: AiDecisionInput,
  candidate: ActionSemanticCandidate,
  q: CorpMaintenancePreparationQuote,
  scoreProjects: readonly CorpScoreProjectSignal[],
  allocation: CorpCentralDefenseAllocation | undefined,
  supports: readonly MaintenanceReceiverSupport[],
): MaintenanceCurrentHead {
  const unknown = (reason: string): MaintenanceCurrentHead => ({
    status: "unknown",
    reason,
  });
  const defer = (reason: string): MaintenanceCurrentHead => ({
    status: "deferred",
    reason,
  });
  if (
    q.currentReceiverIds === null ||
    q.currentReceiverFunctions === null ||
    q.currentPreparationExpenses === null ||
    q.currentCost === null
  )
    return unknown("current_function_binding_unavailable");
  const fort = input.playerView.servers.find((s) => s.id === q.targetServerId);
  const fail = (): never => {
    throw new PlanResolutionFailure("engine_quote_contract_failed", {
      side: input.side,
      stateVersion: input.playerView.stateVersion,
      timingPoint: input.playerView.timingPoint,
      owner: "rules_contract",
      legalActionTypes: input.legalActions.map((a) => a.type),
      unresolvedActionIds: [candidate.actionId],
      removalCondition:
        "Bind current receiver-function prerequisites to the exact own root, fort ICE, HQ and StateVersion.",
    });
  };
  const ownHqIce = input.playerView.own.gripOrHq
    .filter((c) => c.known && c.type === "ice")
    .map((c) => c.instanceId)
    .sort();
  const unrez =
    fort?.ice.filter((c) => !c.rezzed).map((c) => c.instanceId) ?? [];
  const same = (a: unknown, b: unknown) =>
    JSON.stringify(a) === JSON.stringify(b);
  const purposes: string[] = [];
  let unresolved = false,
    activationCredits = 0;
  for (const f of q.currentReceiverFunctions) {
    const receiver = visibleInstalledRoot(fort).find((c) => c.instanceId === f.cardInstanceId);
    if (
      !receiver?.known ||
      receiver.owner !== "corp" ||
      receiver.controller !== "corp" ||
      receiver.definitionId !== f.definitionId ||
      f.active !== (receiver.rezzed === true && receiver.maintenance !== true)
    )
      fail();
    if (f.kind === "unknown") {
      unresolved = true;
      continue;
    }
    if (f.kind === "encounter_ice_strength_response") {
      const actions = input.legalActions.filter(
        (action) =>
          action.source === f.cardInstanceId &&
          action.type === "activated_card_ability",
      );
      if (
        !same(
          f.actionIds,
          actions.map((action) => action.actionId),
        ) ||
        (actions.length > 0 && !f.active) ||
        actions.some(
          (action) =>
            action.side !== "corp" ||
            action.timingPoint !== input.playerView.timingPoint ||
            action.expiresAtStateVersion !== q.stateVersion ||
            action.abilityRef?.sourceCardInstanceId !== f.cardInstanceId,
        )
      )
        fail();
      const purposeful = actions.some(
        (action) =>
          supports.some(
            (support) =>
              support.ownerModuleId === "corp.defend_servers" &&
              support.stateVersion === q.stateVersion &&
              support.serverId === q.targetServerId &&
              support.sourceCardInstanceId === f.cardInstanceId &&
              support.actionId === action.actionId,
          ) &&
          assessCorpPaidEncounterDefense(input, action)?.productive === true,
      );
      if (purposeful) purposes.push(f.cardInstanceId);
      continue;
    }
    if (f.kind === "fort_ice_install_and_postpass_move") {
      const bound = supports.filter(
        (support) =>
          support.ownerModuleId === "corp.defend_servers" &&
          support.stateVersion === q.stateVersion &&
          support.serverId === q.targetServerId,
      );
      const currentInstallations = f.installTargets.map((target) => {
        const card = input.playerView.own.gripOrHq.find(
          (card) => card.instanceId === target.cardInstanceId,
        );
        const action = input.legalActions.find(
          (action) =>
            action.type === "install_card" &&
            action.source === target.cardInstanceId &&
            action.payload?.placement === "ice" &&
            action.payload.serverId === q.targetServerId,
        );
        if (
          !f.active ||
          !card?.known ||
          card.type !== "ice" ||
          card.owner !== "corp" ||
          card.controller !== "corp" ||
          !action ||
          !action.payload ||
          action.side !== "corp" ||
          action.timingPoint !== input.playerView.timingPoint ||
          action.expiresAtStateVersion !== q.stateVersion ||
          input.playerView.activeSide !== "corp" ||
          input.playerView.timingPoint !== "corp_action.main" ||
          input.playerView.run ||
          input.playerView.own.clicks < 1 ||
          action.payload.cardId !== target.cardInstanceId ||
          action.payload.iceInstallTotalCost !== target.creditsWithSource ||
          typeof action.payload.iceInstallReductionSourceDefinitionIds !==
            "string" ||
          !action.payload.iceInstallReductionSourceDefinitionIds
            .split(",")
            .includes(String(f.definitionId)) ||
          action.costs.some(
            (cost) =>
              Object.keys(cost).some(
                (key) => !["clicks", "credits"].includes(key),
              ) ||
              (cost.credits !== undefined &&
                (!Number.isSafeInteger(cost.credits) || cost.credits < 0)) ||
              (cost.clicks !== undefined &&
                (!Number.isSafeInteger(cost.clicks) || cost.clicks < 0)),
          ) ||
          action.costs.reduce((sum, cost) => sum + (cost.clicks ?? 0), 0) !==
            1 ||
          action.costs.reduce((sum, cost) => sum + (cost.credits ?? 0), 0) !==
            target.creditsWithSource
        )
          fail();
        return { target, action: action! };
      });
      const currentMoves = f.postPassTargetIceIds.map((iceId) => {
        const action = input.legalActions.find(
          (action) =>
            action.type === "trigger_ability" &&
            action.source === f.cardInstanceId &&
            action.payload?.fortRunWindowAbility ===
              "move_rezzed_ice_from_other_fort_to_innermost" &&
            action.payload.targetCardId === iceId &&
            action.payload.targetServerId === q.targetServerId,
        );
        if (
          !f.active ||
          !action ||
          action.side !== "corp" ||
          action.expiresAtStateVersion !== q.stateVersion ||
          action.timingPoint !== input.playerView.timingPoint
        )
          fail();
        return action!;
      });
      // A passive saving needs an already admitted real installation; movement
      // needs the existing current-run Defense assessment and its bound route.
      // Neither an inactive receiver nor a future window creates current value.
      const installationPurpose = currentInstallations.some(
        ({ target, action }) =>
          bound.some(
            (support) =>
              support.actionId === action.actionId &&
              support.sourceCardInstanceId === target.cardInstanceId,
          ) &&
          input.playerView.own.clicks - q.currentCost!.clicks >= 1 &&
          input.playerView.own.credits -
            q.currentPreparationExpenses!.credits -
            q.currentPreparationExpenses!.remainingRezCredits >=
            target.creditsWithSource,
      );
      const movementPurpose = currentMoves.some(
        (action) =>
          bound.some(
            (support) =>
              support.actionId === action.actionId &&
              support.sourceCardInstanceId === f.cardInstanceId,
          ) && assessPostPassIceMoveDefense(input, action)?.productive === true,
      );
      if (installationPurpose || movementPurpose)
        purposes.push(f.cardInstanceId);
      continue;
    }
    if (
      f.kind === "hosted_credit_income" &&
      f.hostedCredits !== Math.max(0, receiver!.counters?.bit ?? 0)
    )
      fail();
    if (
      f.kind === "fort_ice_swap" &&
      (input.playerView.own.gripOrHq.some(
        (c) => !c.known || c.type === undefined,
      ) ||
        fort?.ice.some((c) => !c.known) ||
        !same(f.hqIceIds, ownHqIce) ||
        !same(f.unrezzedFortIceIds, unrez))
    )
      fail();
    const prerequisites =
      f.kind === "hosted_credit_income"
        ? f.hostedCredits > 0
        : f.hqIceIds.length > 0 && f.unrezzedFortIceIds.length > 0;
    const bound = supports.filter(
      (s) =>
        s.stateVersion === q.stateVersion && s.serverId === q.targetServerId,
    );
    const activation = bound
      .filter((s) => s.sourceCardInstanceId === f.cardInstanceId)
      .map((s) =>
        input.legalActions.find(
          (a) =>
            a.actionId === s.actionId &&
            a.expiresAtStateVersion === q.stateVersion,
        ),
      )
      .find(
        // This bounded support path admits only a current zero-click
        // activation. A normal one-click repair/setup needs a separate typed
        // resource route and remains unknown here; it is never made free.
        (a) =>
          a &&
          a.side === "corp" &&
          a.timingPoint === input.playerView.timingPoint &&
          ["rez_card", "repair_card"].includes(a.type) &&
          a.source === f.cardInstanceId &&
          a.costs.every(
            (c) =>
              Object.keys(c).every((key) =>
                ["clicks", "credits"].includes(key),
              ) &&
              (c.clicks === undefined || c.clicks === 0) &&
              (c.credits === undefined ||
                (Number.isSafeInteger(c.credits) && c.credits >= 0)),
          ),
      );
    if (prerequisites && (f.active || activation)) {
      purposes.push(f.cardInstanceId);
      activationCredits +=
        activation && !f.active
          ? activation.costs.reduce((n, c) => n + (c.credits ?? 0), 0)
          : 0;
    }
    // A known function without its current prerequisites or a ready bound
    // activation supplies no current protection purpose. Defer this head;
    // its later value remains a separate, possibly unknown assessment.
  }
  if (!q.currentReceiverIds.length) return defer("no_current_receiver");
  if (!purposes.length)
    return unresolved
      ? unknown("receiver_current_purpose_unresolved")
      : defer(
          "receiver_current_function_has_no_prerequisites_or_bound_support",
        );
  const credits =
    q.currentPreparationExpenses.credits +
    q.currentPreparationExpenses.remainingRezCredits +
    activationCredits;
  if (credits > input.playerView.own.credits)
    return defer("current_preparation_not_funded");
  const preparation = {
    ...candidate,
    costProfile: { ...candidate.costProfile, creditCost: credits },
  };
  if (
    !corpCardRoutePreservesScoreReserve(
      input,
      preparation,
      q.targetServerId,
      scoreProjects,
    ).preservesReserve
  )
    return defer("current_preparation_consumes_score_reserve");
  if (
    corpSpendConsumesKnownCentralRezReserve(
      input,
      allocation,
      input.playerView.own.credits - credits,
      input.playerView.own.clicks - q.currentCost.clicks,
    )
  )
    return defer("current_preparation_consumes_central_rez_reserve");
  // Existing Defense development milestones use progress1. Unknown later
  // entry/Denial receives no additional benefit or value certificate.
  return {
    status: "admitted",
    reason: "bound_current_receiver_function",
    receiverIds: purposes,
    value: 1,
  };
}
