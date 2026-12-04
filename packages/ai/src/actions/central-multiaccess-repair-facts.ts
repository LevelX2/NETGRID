import { planningCardByDefinitionId } from "@netgrid/cards/planning";
import {
  runnerMaintenancePayment,
  type AiDecisionInput,
  type LegalAction,
} from "@netgrid/shared";
import { actionMatchesCurrentDecision } from "./current-legal-action";
import { PlanResolutionFailure } from "../plans/plan-resolution-failure";
import type { ActionSemanticCandidate } from "../action-semantic-candidate-types";

/** A reusable, pure central multiaccess activation; no income prefix, unknown
 * condition, use limit or other effect is projected through restoration. */
export function centralMultiaccessRunProfile(definitionId: number | undefined) {
  if (definitionId === undefined) return;
  const engine = planningCardByDefinitionId(definitionId)?.engine;
  if (!engine?.maintenance) return;
  const abilities = engine.abilities?.filter((a) => a.kind === "activated");
  if (abilities?.length !== 1) return;
  const ability = abilities[0]!;
  if (
    ability.kind !== "activated" ||
    ability.timing !== "runner_main" ||
    ability.condition ||
    ability.limit ||
    ability.effects.length !== 1
  )
    return;
  const effect = ability.effects[0]!;
  if (
    effect.kind !== "make_run" ||
    effect.target.kind !== "chosen_server" ||
    !effect.successfulRunMustMatchChosenTarget ||
    !Number.isSafeInteger(effect.accessCount) ||
    effect.accessCount! < 2
  )
    return;
  const allowedServers = effect.target.allowedServers;
  if (
    !allowedServers?.length ||
    allowedServers.some((server) => server !== "hq" && server !== "rd")
  )
    return;
  let clicks = 0,
    credits = 0,
    overloads = 0;
  for (const cost of ability.costs) {
    if (!Number.isSafeInteger(cost.amount) || cost.amount < 0) return;
    if (cost.kind === "action") clicks += cost.amount;
    else if (cost.kind === "credit") credits += cost.amount;
    else if (cost.kind === "enter_maintenance" && cost.amount === 1)
      overloads++;
    else return;
  }
  if (clicks < 1 || overloads !== 1) return;
  return { clicks, credits, accessCount: effect.accessCount!, allowedServers };
}

/** The current Engine action proves restoration and payment. A later run is
 * conditional and must obtain its own fresh Engine offer. */
export function currentCentralMultiaccessRepairFacts(
  input: AiDecisionInput,
  action: LegalAction,
) {
  if (input.side !== "runner" || action.type !== "repair_card") return;
  const source = input.playerView.own.rig?.find(
    (c) => c.instanceId === action.source,
  );
  const profile = centralMultiaccessRunProfile(source?.definitionId);
  if (
    !profile ||
    !source?.known ||
    !source.maintenance ||
    source.owner !== "runner" ||
    source.controller !== "runner" ||
    source.rezzed !== true ||
    input.playerView.run ||
    input.playerView.pendingChoice ||
    input.playerView.activeSide !== "runner" ||
    input.playerView.timingPoint !== "runner_action.main"
  )
    return;
  const cost = action.costs.length === 1 ? action.costs[0] : undefined;
  if (
    !actionMatchesCurrentDecision(input, action) ||
    action.payload?.cardId !== source.instanceId ||
    action.targetRequirements.length ||
    action.choiceRequirements?.length ||
    !cost ||
    Object.keys(cost).some((key) => key !== "clicks" && key !== "credits") ||
    !Number.isSafeInteger(cost.clicks) ||
    cost.clicks! < 1 ||
    !Number.isSafeInteger(cost.credits) ||
    cost.credits! < 0
  ) {
    throw new PlanResolutionFailure("engine_quote_contract_failed", {
      side: input.side,
      stateVersion: input.playerView.stateVersion,
      timingPoint: input.playerView.timingPoint,
      owner: "action_semantics",
      legalActionTypes: [action.type],
      unresolvedActionIds: [action.actionId],
      removalCondition:
        "Bind central multiaccess restoration to its current installed source and complete Engine payment.",
    });
  }
  return {
    source,
    sourceDefinitionId: source.definitionId!,
    sourceCardInstanceId: source.instanceId,
    profile,
    cost: {
      clicks: cost.clicks!,
      credits: runnerMaintenancePayment(action)?.poolCredits ?? cost.credits!,
    },
  };
}

export function applyCentralMultiaccessRepairFacts(
  candidate: ActionSemanticCandidate,
  action: LegalAction,
): ActionSemanticCandidate {
  if (
    action.type !== "repair_card" ||
    action.side !== "runner" ||
    !centralMultiaccessRunProfile(candidate.sourceDefinitionId)
  )
    return candidate;
  const cost = action.costs.length === 1 ? action.costs[0] : undefined;
  if (
    !cost ||
    action.timingPoint !== "runner_action.main" ||
    action.payload?.cardId !== action.source ||
    action.targetRequirements.length ||
    action.choiceRequirements?.length ||
    candidate.actorSide !== "runner" ||
    candidate.sourceCardInstanceId !== action.source ||
    candidate.stateVersion !== action.expiresAtStateVersion ||
    Object.keys(cost).some((key) => key !== "clicks" && key !== "credits") ||
    !Number.isSafeInteger(cost.clicks) ||
    cost.clicks! < 1 ||
    !Number.isSafeInteger(cost.credits) ||
    cost.credits! < 0 ||
    candidate.costProfile.creditCost !==
      (runnerMaintenancePayment(action)?.poolCredits ?? cost.credits) ||
    candidate.costProfile.clickCost !== cost.clicks ||
    candidate.costProfile.additionalCosts.length
  )
    return candidate;
  return {
    ...candidate,
    semanticActionType: "card_state.repair",
    primaryProjectionStatus: "projected",
    confidence: "high",
    projectionIssues: candidate.projectionIssues.filter(
      (issue) =>
        ![
          "ability_unresolved",
          "card_semantics_unavailable",
          "schema_gap",
        ].includes(issue),
    ),
    evidence: [
      ...candidate.evidence,
      "The current Engine offer restores a known central multiaccess source; its later run still needs a fresh offer",
    ],
  };
}
