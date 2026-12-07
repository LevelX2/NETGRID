import {
  RUNNER_DRAW_PROJECTION_SCHEMA_VERSION,
  type AiDecisionInput,
  type LegalAction,
} from "@netgrid/shared";
import { planningCardByDefinitionId } from "@netgrid/cards/planning";
import { PlanResolutionFailure } from "../plans/plan-resolution-failure";
import type { AiHintStructuredEffect } from "../hint-ontology";
import { actionMatchesCurrentDecision } from "./current-legal-action";

const count = (v: unknown): v is number =>
  typeof v === "number" && Number.isSafeInteger(v) && v >= 0;

export function onlyNormalMaintenanceDraw(
  effects: readonly AiHintStructuredEffect[] | undefined,
) {
  return (
    !!effects?.length &&
    effects.every(
      (e) =>
        e.kind === "draw" &&
        e.scope === "runner" &&
        e.timing === "after_normal_maintenance",
    )
  );
}

export function validateRunnerNormalMaintenanceDrawQuote(action: LegalAction) {
  const q = action.runnerNormalMaintenanceDrawQuote;
  if (q === undefined) return;
  if (
    !q ||
    q.schemaVersion !== 1 ||
    action.side !== "runner" ||
    q.stateVersion !== action.expiresAtStateVersion ||
    q.actionId !== action.actionId ||
    !count(q.stateVersion) ||
    q.sourceCardInstanceId !== action.source ||
    q.assumption !== "other_optional_rewards_declined" ||
    (q.mode === "install_reward_source"
      ? action.type !== "install_card"
      : q.mode !== "normal_repair" || action.type !== "repair_card") ||
    (q.complete !== true &&
      (q.complete !== false ||
        ![
          "installation_response_required",
          "repair_response_required",
        ].includes(q.reason))) ||
    (q.complete &&
      (!Array.isArray(q.options) ||
        q.options.some((o) => {
          if (!o) return true;
          const reward = planningCardByDefinitionId(o.rewardSourceDefinitionId)
            ?.engine.normalMaintenanceReward;
          return (
            !o ||
            typeof o.targetCardId !== "string" ||
            typeof o.rewardSourceCardId !== "string" ||
            !reward ||
            reward.effect.amount !== o.amount ||
            !o.repairCost ||
            ![
              o.amount,
              o.repairCost.clicks,
              o.repairCost.credits,
              o.creditsAfterRepair,
              o.clicksAfterRepair,
              o.handCountAfterPreparation,
              o.handLimitAfterRepair,
            ].every(count) ||
            !o.draw ||
            o.draw.schemaVersion !== RUNNER_DRAW_PROJECTION_SCHEMA_VERSION ||
            ![
              o.draw.projectedGrossDrawCount,
              o.draw.projectedPostDrawDispositionCount,
              o.draw.projectedNetHandDelta,
              o.draw.visibleDrawTaxSourceCount,
            ].every(count) ||
            o.draw.projectedGrossDrawCount -
              o.draw.projectedPostDrawDispositionCount !==
              o.draw.projectedNetHandDelta ||
            (q.mode === "install_reward_source" &&
              o.rewardSourceCardId !== action.source) ||
            (q.mode === "normal_repair" && o.targetCardId !== action.source)
          );
        })))
  )
    throw new PlanResolutionFailure("engine_quote_contract_failed", {
      side: action.side,
      stateVersion: action.expiresAtStateVersion,
      timingPoint: action.timingPoint,
      legalActionTypes: [action.type],
      unresolvedActionIds: [action.actionId],
      owner: "action_semantics",
      removalCondition:
        "Bind maintenance preparation to the current install/repair and one optional reward after actual costs.",
    });
  const binding = {
    schemaVersion: q.schemaVersion,
    actionId: q.actionId,
    stateVersion: q.stateVersion,
    sourceCardInstanceId: q.sourceCardInstanceId,
    mode: q.mode,
    assumption: q.assumption,
  };
  return q.complete
    ? {
        ...binding,
        complete: true as const,
        options: q.options.map((o) => ({
          targetCardId: o.targetCardId,
          rewardSourceCardId: o.rewardSourceCardId,
          rewardSourceDefinitionId: o.rewardSourceDefinitionId,
          amount: o.amount,
          repairCost: {
            clicks: o.repairCost.clicks,
            credits: o.repairCost.credits,
          },
          creditsAfterRepair: o.creditsAfterRepair,
          clicksAfterRepair: o.clicksAfterRepair,
          handCountAfterPreparation: o.handCountAfterPreparation,
          handLimitAfterRepair: o.handLimitAfterRepair,
          draw: {
            schemaVersion: o.draw.schemaVersion,
            projectedGrossDrawCount: o.draw.projectedGrossDrawCount,
            projectedPostDrawDispositionCount:
              o.draw.projectedPostDrawDispositionCount,
            projectedNetHandDelta: o.draw.projectedNetHandDelta,
            visibleDrawTaxSourceCount: o.draw.visibleDrawTaxSourceCount,
          },
        })),
      }
    : { ...binding, complete: false as const, reason: q.reason };
}

export function currentNormalMaintenanceDrawPreparation(
  input: AiDecisionInput,
  action: LegalAction,
) {
  const q = validateRunnerNormalMaintenanceDrawQuote(action);
  if (
    !q ||
    !q.complete ||
    input.side !== "runner" ||
    !actionMatchesCurrentDecision(input, action) ||
    input.playerView.run ||
    input.playerView.pendingChoice ||
    input.playerView.timingPoint !== "runner_action.main" ||
    input.playerView.stateVersion !== q.stateVersion
  )
    return;
  for (const option of q.options) {
    const target = input.playerView.own.rig?.find(
      (c) => c.instanceId === option.targetCardId,
    );
    const reward = (
      q.mode === "install_reward_source"
        ? input.playerView.own.gripOrHq
        : input.playerView.own.rig
    )?.find((c) => c.instanceId === option.rewardSourceCardId);
    if (
      !target?.known ||
      !target.maintenance ||
      target.controller !== "runner" ||
      !reward?.known ||
      reward.controller !== "runner" ||
      reward.definitionId !== option.rewardSourceDefinitionId
    )
      throw new PlanResolutionFailure("engine_quote_contract_failed", {
        side: input.side,
        stateVersion: input.playerView.stateVersion,
        timingPoint: input.playerView.timingPoint,
        legalActionTypes: [action.type],
        unresolvedActionIds: [action.actionId],
        owner: "action_semantics",
        removalCondition:
          "Bind preparation targets and reward sources to the current entitled hand and rig.",
      });
  }
  return q.options
    .filter(
      (o) =>
        o.draw.projectedNetHandDelta > 0 &&
        o.handCountAfterPreparation + o.draw.projectedNetHandDelta <=
          o.handLimitAfterRepair &&
        o.draw.projectedGrossDrawCount * o.draw.visibleDrawTaxSourceCount <=
          o.creditsAfterRepair,
    )
    .sort(
      (a, b) =>
        b.draw.projectedNetHandDelta - a.draw.projectedNetHandDelta ||
        a.repairCost.clicks - b.repairCost.clicks ||
        a.repairCost.credits - b.repairCost.credits ||
        a.targetCardId.localeCompare(b.targetCardId),
    )[0];
}
