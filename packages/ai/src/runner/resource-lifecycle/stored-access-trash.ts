import { planningCardByDefinitionId } from "@netgrid/cards/planning";
import type { AiDecisionInput, LegalAction } from "@netgrid/shared";
import type { ActionSemanticCandidate } from "../../action-semantic-candidate-types";
import { actionMatchesCurrentDecision } from "../../actions/current-legal-action";
import type { RunnerRunTargetEvaluation } from "../../run-analysis/runner-run-target-types";
import type { RunnerResourceLifecycleSignal } from "./resource-lifecycle-types";

export function storedAccessTrashSignal(
  input: AiDecisionInput,
  candidate: ActionSemanticCandidate,
  action: LegalAction | undefined,
  runTargets: readonly RunnerRunTargetEvaluation[],
): RunnerResourceLifecycleSignal | undefined {
  const p = action?.payload;
  const mode = p?.runnerAbility;
  if (
    mode !== "bank_stored_access_trash_run" &&
    mode !== "shuffle_grip_and_redraw"
  )
    return;
  const definitionId = candidate.sourceDefinitionId;
  const sourceCardInstanceId = candidate.sourceCardInstanceId;
  if (
    !definitionId ||
    !sourceCardInstanceId ||
    candidate.planOwnerBinding?.owner !== "runner.resource_lifecycle" ||
    !actionMatchesCurrentDecision(input, action)
  )
    return;
  const rule =
    planningCardByDefinitionId(definitionId)?.engine.runnerUtilityLongtail;
  if (
    !rule ||
    rule.kind !== "central_stored_access_trash_and_grip_redraw" ||
    p?.cardImplementationAbilityKey !== rule.capabilityKey ||
    action.source !== sourceCardInstanceId ||
    p.sourceDefinitionId !== definitionId
  )
    throw Error("runner_stored_access_trash_semantic_binding_invalid");
  const own = input.playerView.own;
  const grip = own.gripOrHq.length;
  const rezzedVisibleProhibition = (own.rig ?? []).some(
    (c) =>
      c.known &&
      !c.maintenance &&
      c.controller === "runner" &&
      !!c.definitionId &&
      planningCardByDefinitionId(c.definitionId)?.engine.modifiers?.some(
        (m) => m.kind === "runner_corp_trash_prohibition",
      ),
  );
  const productiveRoutes = runTargets.filter(
    (route) =>
      (route.targetServerId === "hq" || route.targetServerId === "rd") &&
      route.routeQuote?.reachability === "guaranteed_access" &&
      route.pathPassability === "reachable" &&
      route.pathCost <= 1 &&
      route.unknownUnrezzedIceCount === 0 &&
      (route.visibleIceHazardPenalty ?? 0) === 0 &&
      route.knownAccessState !== "known_no_current_payoff" &&
      (route.targetServerId === "hq"
        ? input.playerView.opponent.handCount
        : input.playerView.opponent.deckCount) > 0,
  );
  let productive: boolean;
  let reason: string;
  if (mode === "bank_stored_access_trash_run") {
    if (
      action.type !== "trigger_ability" ||
      action.costs.length ||
      p.storedAccessTrashHandSizeBefore !== own.maxHandSize ||
      p.storedAccessTrashHandSizeAfter !==
        own.maxHandSize - rule.handSizeReduction ||
      !(own.rig ?? []).some(
        (card) =>
          card.known &&
          card.instanceId === sourceCardInstanceId &&
          card.definitionId === definitionId,
      )
    )
      throw Error("runner_stored_access_trash_hand_size_quote_invalid");
    productive =
      !rezzedVisibleProhibition &&
      own.maxHandSize - rule.handSizeReduction >= 3 &&
      grip >= 3 &&
      productiveRoutes.some(
        (r) => r.runActionProjection.sourceKind === "basic_action",
      );
    reason = productive
      ? "runner_banks_safe_stored_access_with_safe_hand_limit"
      : "runner_retains_hand_limit_without_profitable_legal_central";
  } else {
    if (
      action.type !== "trigger_ability" ||
      action.costs.length !== 1 ||
      action.costs[0]?.clicks !== rule.redrawCost.clicks ||
      action.costs[0]?.credits !== rule.redrawCost.credits ||
      p.storedAccessTrashDrawRequested !== rule.redrawCount ||
      p.storedAccessTrashCurrentGripSize !== grip ||
      !(own.rig ?? []).some(
        (card) =>
          card.known &&
          card.instanceId === sourceCardInstanceId &&
          card.definitionId === definitionId,
      )
    )
      throw Error("runner_stored_access_trash_redraw_quote_invalid");
    productive =
      grip <= 1 &&
      own.maxHandSize >= rule.redrawCount &&
      own.stackOrRdCount + grip >= rule.redrawCount &&
      own.credits >= rule.redrawCost.credits + 1;
    reason = productive
      ? "runner_rebuilds_an_almost_empty_grip"
      : "runner_keeps_useful_existing_grip_or_credit_reserve";
  }
  return {
    lifecycleId: `stored-access-trash:${sourceCardInstanceId}:${mode}:${definitionId}`,
    sourceCardInstanceId,
    definitionId,
    phase: productive ? "programme" : "retain",
    actionIds: productive ? [action.actionId] : [],
    ...(!productive ? { rejectedActionIds: [action.actionId] } : {}),
    priorityClass: "P3",
    value: productive ? 525 : 0,
    evidenceCodes: [reason],
  };
}
