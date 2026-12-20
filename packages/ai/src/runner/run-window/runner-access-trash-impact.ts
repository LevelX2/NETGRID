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
  const p = trashAction.payload;
  let creditedAfterActualTrash = 0;
  if (p?.runnerTrashRewardOfferCredits !== undefined) {
    const sources = (input.playerView.own.rig ?? []).flatMap((c) => {
      if (
        !c.known ||
        c.controller !== "runner" ||
        c.rezzed !== true ||
        c.maintenance ||
        !c.definitionId
      )
        return [];
      const rule = planningCardByDefinitionId(c.definitionId)?.engine
        .runnerCorpTrashReward;
      return rule ? [{ id: c.definitionId, credits: rule.creditsPerCard }] : [];
    });
    const quotedIds = p.runnerTrashRewardOfferSourceDefinitionIds;
    if (
      (accessed.type !== "asset" && accessed.type !== "upgrade") ||
      typeof quotedIds !== "string" ||
      !sources.length ||
      quotedIds.split(",").sort().join(",") !==
        sources
          .map((c) => c.id)
          .sort()
          .join(",") ||
      p.runnerTrashRewardOfferCredits !==
        sources.reduce((n, c) => n + c.credits, 0)
    )
      throw Error("runner_access_trash_reward_offer_unbound");
    creditedAfterActualTrash = Number(p.runnerTrashRewardOfferCredits);
  }
  const supplied = input.playerView.run?.agendaImpactQuote;
  const agendaImpact =
    supplied?.trashActionId === trashAction.actionId ? supplied : undefined;
  const serverId = input.playerView.run?.breach?.serverId;
  const server = input.playerView.servers.find((s) => s.id === serverId);
  const impact = assessRunnerAccessTrashImpactFromPlanningCard({
    decisionContext: input,
    ...((serverId === "hq" || serverId === "rd") &&
    server &&
    !server.root.some((c) => c.instanceId === accessed.instanceId)
      ? { centralZone: serverId }
      : {}),
    scorePrevention: runnerAccessScorePrevention(
      input.playerView,
      trashAction.actionId,
    ),
    agendaStealImpact: agendaImpact?.steal,
    planningCard,
    accessed,
    trashCost,
    dedicatedTrashCredits,
    creditedAfterActualTrash,
    finiteSoloGrant:
      trashCost === 0 && (
        (typeof p?.cyberpunkBreachTrashSource === "number" && Number(p.cyberpunkBreachFreeTrashes) > 0) ||
        (typeof p?.storedAccessTrashOfferSourceDefinitionId === "number" &&
          planningCardByDefinitionId(p.storedAccessTrashOfferSourceDefinitionId)?.engine.runnerUtilityLongtail?.kind === "central_stored_access_trash_and_grip_redraw")
      ),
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
