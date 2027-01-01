import { runnerDrawTaxCreditsRequired, visibleRunnerDrawTaxSourceCosts } from "@netgrid/engine";
import { hasNormalMaintenanceDiscount } from "./maintenance-discount-profile";
import { validRunnerRunContinuationBoard } from "./runner-run-continuation-board";
import { validPostPassDerezPreparationFacts } from "./post-pass-derez-quote";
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

export function providesNormalMaintenanceFunding(
  effects: readonly AiHintStructuredEffect[] | undefined,
) {
  return (
    effects?.some(
      (e) =>
        e.scope === "runner" &&
        e.resource === "credits" &&
        e.economyMode === "restricted_credit" &&
        e.target === "normal_maintenance",
    ) === true
  );
}

export function validateRunnerNormalMaintenancePreparationQuote(
  action: LegalAction,
) {
  const q = action.runnerNormalMaintenancePreparationQuote;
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
    (q.mode === "install_reward_source" ||
    q.mode === "install_funding_source" ||
    q.mode === "install_discount_source"
      ? action.type !== "install_card"
      : q.mode !== "normal_repair" || action.type !== "repair_card") ||
    (q.complete !== true &&
      (q.complete !== false ||
        ![
          "installation_response_required",
          "repair_response_required",
          "preparation_budget_exhausted",
        ].includes(q.reason))) ||
    (q.complete &&
      q.mode === "install_discount_source" &&
      (!Array.isArray(q.discountOptions) ||
        q.discountOptions.some(
          (o) =>
            !o ||
            !Array.isArray(o.repairTargetIds) ||
            o.repairTargetIds.length < 1 ||
            o.repairTargetIds.length > 3 ||
            o.repairTargetIds.some((id) => typeof id !== "string" || !id) ||
            new Set(o.repairTargetIds).size !== o.repairTargetIds.length ||
            !count(o.boardStateVersion) ||
            o.boardStateVersion < q.stateVersion ||
            !count(o.creditsSaved) ||
            o.creditsSaved <= 0 ||
            !count(o.clicksAfterPreparation) ||
            !o.repairCost ||
            ![
              o.repairCost.clicks,
              o.repairCost.credits,
              o.repairCost.poolCredits,
            ].every(count) ||
            o.repairCost.poolCredits > o.repairCost.credits ||
            !validRunnerRunContinuationBoard(o.prepared, o.boardStateVersion),
        ))) ||
    (q.complete &&
      (!Array.isArray(q.fundingOptions) ||
        q.fundingOptions.some(
          (f) =>
            !f ||
            typeof f.targetCardId !== "string" ||
            !Array.isArray(f.repairTargetIds) ||
            f.repairTargetIds.length > 3 ||
            f.repairTargetIds.some((id) => typeof id !== "string" || !id) ||
            !f.repairTargetIds.includes(f.targetCardId) ||
            new Set(f.repairTargetIds).size !== f.repairTargetIds.length ||
            !f.repairCost ||
            ![
              f.boardStateVersion,
              f.fundingSourceCredits,
              f.repairCost.clicks,
              f.repairCost.credits,
              f.repairCost.poolCredits,
              f.clicksAfterPreparation,
            ].every(count) ||
            f.boardStateVersion < q.stateVersion ||
            f.fundingSourceCredits <= 0 ||
            f.fundingSourceCredits > f.repairCost.credits ||
            f.repairCost.poolCredits > f.repairCost.credits ||
            f.fundingSourceCredits >
              f.repairCost.credits - f.repairCost.poolCredits ||
            !validRunnerRunContinuationBoard(f.prepared, f.boardStateVersion) ||
            (f.derez &&
              (f.derez.complete
                ? !f.derez.facts ||
                  f.derez.facts.sourceCardInstanceId !== f.targetCardId ||
                  !validPostPassDerezPreparationFacts({
                    ...f.derez.facts,
                    prepared: f.prepared,
                  })
                : ![
                    "additional_preparation_costs",
                    "unresolved_preparation",
                  ].includes(f.derez.reason))),
        ))) ||
    (q.complete &&
      (!Array.isArray(q.options) ||
        q.options.some((o) => {
          if (!o) return true;
          const engine = planningCardByDefinitionId(
            o.rewardSourceDefinitionId,
          )?.engine;
          const funding = engine?.restrictedHostedCreditSource;
          const amount =
            funding?.availability === "runner_installed" &&
            funding.drawAfterLastMaintenanceCredit !== undefined
              ? funding.drawAfterLastMaintenanceCredit
              : engine?.normalMaintenanceReward?.effect.amount;
          return (
            !o ||
            typeof o.targetCardId !== "string" ||
            typeof o.rewardSourceCardId !== "string" ||
            !amount ||
            amount !== o.amount ||
            !o.repairCost ||
            ![
              o.amount,
              o.repairCost.clicks,
              o.repairCost.credits,
              o.fundingSourceCredits,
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
            (q.mode === "install_funding_source" &&
              (o.fundingSourceCredits <= 0 ||
                o.fundingSourceCredits > o.repairCost.credits)) ||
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
        ...(q.mode === "install_discount_source"
          ? {
              discountOptions: q.discountOptions!.map((o) => ({
                boardStateVersion: o.boardStateVersion,
                repairTargetIds: o.repairTargetIds.slice(),
                creditsSaved: o.creditsSaved,
                repairCost: {
                  clicks: o.repairCost.clicks,
                  credits: o.repairCost.credits,
                  poolCredits: o.repairCost.poolCredits,
                },
                prepared: structuredClone(o.prepared),
                clicksAfterPreparation: o.clicksAfterPreparation,
              })),
            }
          : {}),
        fundingOptions: q.fundingOptions.map((f) => ({
          boardStateVersion: f.boardStateVersion,
          targetCardId: f.targetCardId,
          repairTargetIds: f.repairTargetIds.slice(),
          fundingSourceCredits: f.fundingSourceCredits,
          repairCost: {
            clicks: f.repairCost.clicks,
            credits: f.repairCost.credits,
            poolCredits: f.repairCost.poolCredits,
          },
          prepared: structuredClone(f.prepared),
          clicksAfterPreparation: f.clicksAfterPreparation,
          ...(f.derez
            ? {
                derez: f.derez.complete
                  ? {
                      complete: true as const,
                      facts: {
                        sourceCardInstanceId:
                          f.derez.facts.sourceCardInstanceId,
                        sourceDefinitionId: f.derez.facts.sourceDefinitionId,
                        capabilityKey: f.derez.facts.capabilityKey,
                        capabilityId: f.derez.facts.capabilityId,
                        cost: structuredClone(f.derez.facts.cost),
                        outcomes: structuredClone(f.derez.facts.outcomes),
                      },
                    }
                  : { complete: false as const, reason: f.derez.reason },
              }
            : {}),
        })),
        options: q.options.map((o) => ({
          targetCardId: o.targetCardId,
          rewardSourceCardId: o.rewardSourceCardId,
          rewardSourceDefinitionId: o.rewardSourceDefinitionId,
          amount: o.amount,
          repairCost: {
            clicks: o.repairCost.clicks,
            credits: o.repairCost.credits,
          },
          fundingSourceCredits: o.fundingSourceCredits,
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

function currentNormalMaintenancePreparationQuote(
  input: AiDecisionInput,
  action: LegalAction,
) {
  const q = validateRunnerNormalMaintenancePreparationQuote(action);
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
  if (q.mode === "install_funding_source" || q.fundingOptions.length > 0) {
    const source = input.playerView.own.gripOrHq.find(
      (c) => c.instanceId === action.source,
    );
    if (
      !source?.known ||
      !source.definitionId ||
      planningCardByDefinitionId(
        source.definitionId,
      )?.engine.restrictedHostedCreditSource?.usableFor.includes(
        "normal_maintenance",
      ) !== true
    )
      throw new PlanResolutionFailure("engine_quote_contract_failed", {
        side: input.side,
        stateVersion: input.playerView.stateVersion,
        timingPoint: input.playerView.timingPoint,
        legalActionTypes: [action.type],
        unresolvedActionIds: [action.actionId],
        owner: "action_semantics",
        removalCondition:
          "Bind the conditional maintenance funding to its current eligible hand source.",
      });
  }
  for (const option of q.options) {
    const target = input.playerView.own.rig?.find(
      (c) => c.instanceId === option.targetCardId,
    );
    const reward = (
      q.mode === "install_reward_source" ||
      (option.rewardSourceCardId === action.source &&
        action.type === "install_card")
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
  for (const option of q.fundingOptions) {
    for (const id of option.repairTargetIds) {
      const before = input.playerView.own.rig?.find((c) => c.instanceId === id),
        after = option.prepared.own.rig?.find((c) => c.instanceId === id);
      if (
        !before?.known ||
        !before.maintenance ||
        !after?.known ||
        after.maintenance ||
        after.definitionId !== before.definitionId
      )
        throw new PlanResolutionFailure("engine_quote_contract_failed", {
          side: input.side,
          stateVersion: input.playerView.stateVersion,
          timingPoint: input.playerView.timingPoint,
          legalActionTypes: [action.type],
          owner: "action_semantics",
          removalCondition:
            "Bind every receiver of the finite repair prefix to its current installed maintenance state.",
        });
    }
    const target = input.playerView.own.rig?.find(
      (c) => c.instanceId === option.targetCardId,
    );
    const restored = option.prepared.own.rig?.find(
      (c) => c.instanceId === option.targetCardId,
    );
    if (
      !target?.known ||
      !target.maintenance ||
      target.controller !== "runner" ||
      !restored?.known ||
      restored.definitionId !== target.definitionId ||
      restored.maintenance
    )
      throw new PlanResolutionFailure("engine_quote_contract_failed", {
        side: input.side,
        stateVersion: input.playerView.stateVersion,
        timingPoint: input.playerView.timingPoint,
        legalActionTypes: [action.type],
        owner: "action_semantics",
        removalCondition:
          "Bind the restored function to its current installed maintenance consumer.",
      });
  }
  return q;
}
export function currentMaintenanceFundingPreparations(
  input: AiDecisionInput,
  action: LegalAction,
) {
  return currentNormalMaintenancePreparationQuote(input, action)
    ?.fundingOptions;
}
export function currentNormalMaintenanceDrawPreparation(
  input: AiDecisionInput,
  action: LegalAction,
) {
  const q = currentNormalMaintenancePreparationQuote(input, action);
  if (!q) return;
  return q.options
    .filter(
      (o) =>
        o.draw.projectedNetHandDelta > 0 &&
        o.handCountAfterPreparation + o.draw.projectedNetHandDelta <=
          o.handLimitAfterRepair &&
        runnerDrawTaxCreditsRequired(o.draw.projectedGrossDrawCount, visibleRunnerDrawTaxSourceCosts(input.playerView.servers)) <=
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

export function currentMaintenanceDiscountPreparations(
  input: AiDecisionInput,
  action: LegalAction,
) {
  if (
    action.type === "install_card" &&
    !action.runnerNormalMaintenancePreparationQuote &&
    input.playerView.own.gripOrHq.some(
      (c) =>
        c.instanceId === action.source &&
        c.known &&
        hasNormalMaintenanceDiscount(c.definitionId),
    )
  )
    throw new PlanResolutionFailure("engine_quote_contract_failed", {
      side: input.side,
      stateVersion: input.playerView.stateVersion,
      timingPoint: input.playerView.timingPoint,
      legalActionTypes: [action.type],
      unresolvedActionIds: [action.actionId],
      owner: "action_semantics",
      removalCondition:
        "Provide the current Engine maintenance-discount preparation quote for its canonical install source.",
    });
  const q = currentNormalMaintenancePreparationQuote(input, action);
  if (!q || q.mode !== "install_discount_source") return;
  const source = input.playerView.own.gripOrHq.find(
    (c) => c.instanceId === action.source,
  );
  const valid =
    source?.known &&
    hasNormalMaintenanceDiscount(source.definitionId) &&
    q.discountOptions?.every((o) => {
      const installed = o.prepared.own.rig?.find(
        (c) => c.instanceId === source.instanceId,
      );
      return (
        installed?.known &&
        installed.definitionId === source.definitionId &&
        !installed.maintenance &&
        o.repairTargetIds.every((id) => {
          const before = input.playerView.own.rig?.find(
            (c) => c.instanceId === id,
          );
          const after = o.prepared.own.rig?.find((c) => c.instanceId === id);
          return (
            before?.known &&
            before.controller === "runner" &&
            before.maintenance &&
            after?.known &&
            after.definitionId === before.definitionId &&
            !after.maintenance
          );
        })
      );
    });
  if (!valid)
    throw new PlanResolutionFailure("engine_quote_contract_failed", {
      side: input.side,
      stateVersion: input.playerView.stateVersion,
      timingPoint: input.playerView.timingPoint,
      legalActionTypes: [action.type],
      unresolvedActionIds: [action.actionId],
      owner: "action_semantics",
      removalCondition:
        "Bind a maintenance-discount setup to its current source and every genuinely restored receiver.",
    });
  return q.discountOptions;
}
