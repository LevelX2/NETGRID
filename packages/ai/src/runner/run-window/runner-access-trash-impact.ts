import { planningCardByDefinitionId } from "@netgrid/cards/planning";
import type { AiDecisionInput, LegalAction } from "@netgrid/shared";
import {
  assessRunnerAccessTrashImpactFromPlanningCard,
  type RunnerAccessTrashImpactAssessment,
} from "../../access/runner-access-trash-impact";
import { runnerAccessScorePrevention } from "../../access/runner-access-score-prevention";
import { actionMatchesCurrentDecision } from "../../actions/current-legal-action";
import {
  remoteTrashActionTotalCost,
  remoteTrashQuotedDedicatedCredits,
} from "../../runtime/remote-trash-cost";

export function assessRunnerAccessTrashImpact(params: {
  input: AiDecisionInput;
  trashAction: LegalAction;
  economyReserve: number;
  minimumCreditFloor?: number;
  parentReservedCredits?: number;
}): RunnerAccessTrashImpactAssessment | undefined {
  const { input, trashAction } = params;
  if (
    input.side !== "runner" ||
    !actionMatchesCurrentDecision(input, trashAction) ||
    trashAction.type !== "trash_accessed_card"
  )
    return undefined;
  const accessed = input.playerView.run?.accessedCard;
  if (
    accessed?.known !== true ||
    !accessed.definitionId ||
    trashAction.source !== accessed.instanceId
  )
    return undefined;
  const planningCard = planningCardByDefinitionId(accessed.definitionId);
  if (!planningCard || planningCard.side !== "corp") return undefined;
  const trashCost = remoteTrashActionTotalCost(params.trashAction);
  const dedicatedTrashCredits = remoteTrashQuotedDedicatedCredits(
    trashAction,
    accessed,
  );
  const supplied = input.playerView.run?.agendaImpactQuote;
  const agendaImpact =
    supplied?.trashActionId === trashAction.actionId ? supplied : undefined;
  const impact = assessRunnerAccessTrashImpactFromPlanningCard({
    decisionContext: input,
    scorePrevention: runnerAccessScorePrevention(
      input.playerView,
      trashAction.actionId,
    ),
    agendaStealImpact: agendaImpact?.steal,
    planningCard,
    accessed,
    trashCost,
    dedicatedTrashCredits,
    finiteSoloGrant:
      typeof trashAction.payload?.cyberpunkBreachTrashSource === "number" &&
      Number(trashAction.payload.cyberpunkBreachFreeTrashes) > 0 &&
      trashCost === 0,
    runnerCredits: params.input.playerView.own.credits,
    economyReserve: params.economyReserve,
    ...(params.minimumCreditFloor === undefined
      ? {}
      : { minimumCreditFloor: params.minimumCreditFloor }),
    parentReservedCredits: params.parentReservedCredits ?? 0,
  });
  if (!impact || agendaImpact?.score?.status !== "unavailable") return impact;
  return {
    ...impact,
    evidenceCodes: [
      ...impact.evidenceCodes,
      `runner_access_score_prevention_unavailable:${agendaImpact.score.reason}`,
    ],
  };
}
