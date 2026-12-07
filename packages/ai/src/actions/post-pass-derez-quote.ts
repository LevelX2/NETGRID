import { validRunnerRunContinuationBoard } from "./runner-run-continuation-board";
import { canonicalCapabilityId } from "@netgrid/cards/planning";
import type { AiDecisionInput, LegalAction } from "@netgrid/shared";
import type { RunnerPostPassDerezPreparationFacts } from "@netgrid/shared";
import { isRunId } from "@netgrid/shared";
import { continuingPostBreakDerezProfile } from "../run-analysis/post-break-derez-profile";
import { PlanResolutionFailure } from "../plans/plan-resolution-failure";
import { actionMatchesCurrentDecision } from "./current-legal-action";
const integer = (v: unknown): v is number =>
  Number.isSafeInteger(v) && Number(v) >= 0;

function validDerezSourceFacts(
  q: Pick<
    RunnerPostPassDerezPreparationFacts,
    "sourceDefinitionId" | "capabilityKey" | "capabilityId" | "cost"
  >,
) {
  const profile = continuingPostBreakDerezProfile(q.sourceDefinitionId);
  return (
    !!profile &&
    q.capabilityKey === profile.capabilityKey &&
    q.capabilityId ===
      canonicalCapabilityId(q.sourceDefinitionId, profile.capabilityKey) &&
    q.cost?.kind === profile.cost.kind &&
    (q.cost.kind === "trash_source"
      ? Object.keys(q.cost).length === 1
      : profile.cost.kind === "credit" &&
        q.cost.amount === profile.cost.amount &&
        q.cost.enterMaintenance === true &&
        Object.keys(q.cost).every((k) =>
          ["kind", "amount", "enterMaintenance"].includes(k),
        ))
  );
}
export function validPostPassDerezPreparationFacts(
  q: RunnerPostPassDerezPreparationFacts,
) {
  if (
    !q ||
    !validDerezSourceFacts(q) ||
    !validRunnerRunContinuationBoard(q.prepared) ||
    !Array.isArray(q.outcomes) ||
    q.outcomes.some((o) => !o) ||
    new Set(q.outcomes.map((o) => o.targetIceId)).size !== q.outcomes.length
  )
    return false;
  const preparedSource = q.prepared.own.rig?.find(
    (c) => c.instanceId === q.sourceCardInstanceId,
  );
  if (
    !preparedSource?.known ||
    preparedSource.definitionId !== q.sourceDefinitionId ||
    preparedSource.maintenance
  )
    return false;
  return q.outcomes.every((o) => {
    if (
      !o ||
      Object.keys(o).some(
        (k) =>
          ![
            "targetIceId",
            "targetServerId",
            "targetIceIndex",
            "complete",
            "reason",
            "after",
          ].includes(k),
      )
    )
      return false;
    const target = q.prepared.servers.find((s) => s.id === o.targetServerId)
      ?.ice[o.targetIceIndex];
    if (
      !integer(o.targetIceIndex) ||
      !target?.known ||
      target.instanceId !== o.targetIceId ||
      !target.rezzed
    )
      return false;
    if (!o.complete)
      return ["unfunded_activation", "unresolved_transition"].includes(
        o.reason,
      );
    const afterSource = o.after?.own?.rig?.find(
      (c) => c.instanceId === q.sourceCardInstanceId,
    );
    return (
      validRunnerRunContinuationBoard(o.after) &&
      o.after.own.credits ===
        q.prepared.own.credits -
          (q.cost.kind === "credit" ? q.cost.amount : 0) &&
      (q.cost.kind === "trash_source"
        ? !afterSource
        : afterSource?.maintenance === true) &&
      o.after.servers.find((s) => s.id === o.targetServerId)?.ice[
        o.targetIceIndex
      ]?.rezzed === false
    );
  });
}

export function validatePostPassDerezQuote(action: LegalAction) {
  const q = action.runnerPostPassDerezQuote;
  const sourceProfile = continuingPostBreakDerezProfile(
    typeof action.payload?.sourceDefinitionId === "number"
      ? action.payload.sourceDefinitionId
      : undefined,
  );
  const claimed =
    action.side === "runner" &&
    action.type === "trigger_ability" &&
    (action.payload?.runnerUtilityAbility === "derez_fully_broken_passed_ice" ||
      (!!sourceProfile &&
        action.payload?.cardImplementationAbilityKey ===
          sourceProfile.capabilityKey));
  if (!q && !claimed) return;
  const fail = (): never => {
    throw new PlanResolutionFailure("engine_quote_contract_failed", {
      side: action.side,
      stateVersion: action.expiresAtStateVersion,
      timingPoint: action.timingPoint,
      legalActionTypes: [action.type],
      unresolvedActionIds: [action.actionId],
      owner: "action_semantics",
      removalCondition:
        "Bind the complete source-cost/derez Engine board facts to this action, capability, run, state and target.",
    });
  };
  if (!q) return fail();
  if (
    Object.keys(q).some(
      (k) =>
        ![
          "schemaVersion",
          "visibility",
          "context",
          "condition",
          "actionId",
          "actionType",
          "stateVersion",
          "timingPoint",
          "runId",
          "sourceCardInstanceId",
          "sourceDefinitionId",
          "capabilityKey",
          "capabilityId",
          "cost",
          "complete",
          "reason",
          "prepared",
          "outcomes",
        ].includes(k),
    ) ||
    q.schemaVersion !== "runner-post-pass-derez-v1" ||
    q.visibility !== "runner_private" ||
    action.side !== "runner" ||
    q.actionId !== action.actionId ||
    q.actionType !== action.type ||
    q.stateVersion !== action.expiresAtStateVersion ||
    q.timingPoint !== action.timingPoint ||
    q.sourceCardInstanceId !== action.source ||
    !validDerezSourceFacts(q) ||
    (q.context === "current_post_pass"
      ? !claimed ||
        !isRunId(q.runId) ||
        q.condition !== "after_current_source_cost_and_derez" ||
        action.payload?.cardImplementationAbilityId !== q.capabilityId ||
        action.abilityRef?.sourceAbilityId !== q.capabilityId ||
        action.abilityRef.sourceCardInstanceId !== q.sourceCardInstanceId
      : q.runId !== null ||
        q.condition !==
          "same_prepared_board_after_conditional_full_break_and_source_cost" ||
        !["prepare_install", "prepare_repair"].includes(q.context) ||
        action.type !==
          (q.context === "prepare_install" ? "install_card" : "repair_card"))
  )
    return fail();
  if (!q.complete) {
    if (
      !["additional_preparation_costs", "unresolved_preparation"].includes(
        q.reason,
      )
    )
      return fail();
    return structuredClone(q);
  }
  if (
    !validPostPassDerezPreparationFacts(q) ||
    (q.context === "current_post_pass" &&
      (q.outcomes.length !== 1 ||
        q.outcomes[0]?.targetIceId !== action.payload?.targetIceId ||
        (q.cost.kind === "trash_source"
          ? action.costs.length !== 0 ||
            action.payload?.cardImplementationTrashSourceCost !== true
          : action.costs.length !== 2 ||
            Object.keys(action.costs[0]!).some((k) => k !== "credits") ||
            action.costs[0]!.credits !== q.cost.amount ||
            Object.keys(action.costs[1]!).length !== 1 ||
            action.costs[1]!.maintenanceSourceCardId !==
              q.sourceCardInstanceId ||
            action.payload?.paymentAmount !== q.cost.amount)))
  )
    return fail();
  return structuredClone(q);
}
export function currentPostPassDerezQuote(
  input: AiDecisionInput,
  action: LegalAction,
) {
  const q = validatePostPassDerezQuote(action);
  if (
    !actionMatchesCurrentDecision(input, action) ||
    !input.legalActions.includes(action) ||
    input.side !== "runner"
  )
    return;
  const source = [
    ...input.playerView.own.gripOrHq,
    ...(input.playerView.own.rig ?? []),
  ].find((c) => c.instanceId === action.source);
  if (!q) {
    if (
      continuingPostBreakDerezProfile(source?.definitionId) &&
      ["install_card", "repair_card"].includes(action.type)
    )
      throw new PlanResolutionFailure("engine_quote_contract_failed", {
        side: input.side,
        stateVersion: input.playerView.stateVersion,
        timingPoint: input.playerView.timingPoint,
        owner: "action_semantics",
        legalActionTypes: [action.type],
        unresolvedActionIds: [action.actionId],
        removalCondition:
          "Supply the current Engine preparation quote for this continuing-derez source.",
      });
    return;
  }
  if (q.runId !== (input.playerView.run?.runId ?? null)) return;
  if (!source?.known || source.definitionId !== q.sourceDefinitionId) return;
  if (
    q.complete &&
    q.context === "current_post_pass" &&
    (q.prepared.own.credits !== input.playerView.own.credits ||
      q.prepared.own.memoryUsed !== input.playerView.own.memoryUsed ||
      q.prepared.own.memoryLimit !== input.playerView.own.memoryLimit ||
      q.prepared.own.maxHandSize !== input.playerView.own.maxHandSize ||
      JSON.stringify(q.prepared.own.rig?.map((c) => c.instanceId)) !==
        JSON.stringify(input.playerView.own.rig?.map((c) => c.instanceId)) ||
      q.outcomes[0]?.targetServerId !== input.playerView.run?.attackedServerId)
  )
    return;
  if (
    q.complete &&
    q.prepared.servers.some((s) => {
      const before = input.playerView.servers.find((b) => b.id === s.id);
      return (
        !before ||
        JSON.stringify(s.ice.map((c) => c.instanceId)) !==
          JSON.stringify(before.ice.map((c) => c.instanceId)) ||
        JSON.stringify(s.root.map((c) => c.instanceId)) !==
          JSON.stringify(before.root.map((c) => c.instanceId))
      );
    })
  )
    return;
  return q;
}
