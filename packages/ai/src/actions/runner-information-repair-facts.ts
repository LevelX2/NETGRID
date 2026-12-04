import { planningCardByDefinitionId } from "@netgrid/cards/planning";
import {
  runnerMaintenancePayment,
  type AiDecisionInput,
  type LegalAction,
} from "@netgrid/shared";
import type { ActionSemanticCandidate } from "../action-semantic-candidate-types";
import { actionMatchesCurrentDecision } from "./current-legal-action";

function informationRepairOffer(
  action: LegalAction,
  definitionId: number | undefined,
) {
  if (
    action.side !== "runner" ||
    action.type !== "repair_card" ||
    action.timingPoint !== "runner_action.main" ||
    typeof action.source !== "string" ||
    action.payload?.cardId !== action.source ||
    definitionId === undefined ||
    action.targetRequirements.length ||
    action.choiceRequirements?.length
  )
    return undefined;
  const card = planningCardByDefinitionId(definitionId),
    engine = card?.engine,
    repair = engine?.maintenance?.repair;
  if (
    card?.side !== "runner" ||
    !repair ||
    !engine?.abilities?.length ||
    !engine.abilities.every(
      (a) =>
        a.kind === "activated" &&
        a.timing === "runner_main" &&
        a.effects.length === 1 &&
        a.effects[0]?.kind === "expose_installed_card" &&
        a.effects[0].cardType === "ice",
    )
  )
    return undefined;
  const cost = action.costs.length === 1 ? action.costs[0] : undefined;
  if (
    !cost ||
    Object.keys(cost).some((k) => k !== "clicks" && k !== "credits") ||
    cost.clicks !== repair.actions ||
    !Number.isSafeInteger(cost.credits) ||
    cost.credits! < 0
  )
    return undefined;
  return {
    sourceCardInstanceId: action.source,
    sourceDefinitionId: definitionId,
    cost: {
      clicks: cost.clicks!,
      credits: runnerMaintenancePayment(action)?.poolCredits ?? cost.credits!,
    },
  };
}

export function currentRunnerInformationRepairFacts(
  input: AiDecisionInput,
  action: LegalAction,
) {
  const source = input.playerView.own.rig?.find(
    (c) => c.instanceId === action.source,
  );
  const offer = informationRepairOffer(action, source?.definitionId);
  if (
    !offer ||
    input.side !== "runner" ||
    input.playerView.run ||
    !actionMatchesCurrentDecision(input, action) ||
    !source?.known ||
    source.maintenance !== true ||
    source.owner !== "runner" ||
    source.controller !== "runner"
  )
    return undefined;
  return { ...offer, source };
}

export function applyRunnerInformationRepairFacts(
  candidate: ActionSemanticCandidate,
  action: LegalAction,
): ActionSemanticCandidate {
  const offer = informationRepairOffer(action, candidate.sourceDefinitionId);
  if (
    !offer ||
    candidate.sourceCardInstanceId !== offer.sourceCardInstanceId ||
    candidate.stateVersion !== action.expiresAtStateVersion
  )
    return candidate;
  return {
    ...candidate,
    semanticActionType: "card_state.repair",
    confidence: "high",
    primaryProjectionStatus: "projected",
    projectionIssues: candidate.projectionIssues.filter(
      (i) =>
        ![
          "ability_unresolved",
          "card_semantics_unavailable",
          "schema_gap",
        ].includes(i),
    ),
    evidence: [
      ...candidate.evidence,
      "Current Engine repair restores a canonical ICE-information tool; later uses require fresh legal offers",
    ],
  };
}
