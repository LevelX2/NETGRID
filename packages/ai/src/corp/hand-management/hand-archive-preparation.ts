import type { AiDecisionInput } from "@netgrid/shared";
import type { ActionSemanticCandidate } from "../../action-semantic-candidate-types";
import { currentCorpHandArchiveRez } from "../../actions/corp-hand-archive-facts";
import type { CorpScoreProjectSignal } from "../../plans/corp-score-contracts";
import type { CorpCentralDefenseAllocation } from "../defense/corp-central-defense-allocation";
import { corpCardRoutePreservesScoreReserve } from "../defense/defense-discovery-support";
import { corpSpendConsumesKnownCentralRezReserve } from "../defense/corp-defense-domain-signals";
import {
  corpHandArchiveCurrentNeed,
  corpHandArchivePriority,
  corpHandArchiveRequiredUses,
} from "./hand-archive-owner";
import { corpFaceupNonAgendaArchives } from "../../actions/corp-hand-archive-facts";
import type { CorpHandManagementSignal } from "./hand-management-types";

/** The Hand owner prepares only a currently needed, funded installed function.
 * The current action just rezzes; its actual follow-up is rediscovered afterwards.
 */
export function corpHandArchivePreparationSignals(
  input: AiDecisionInput,
  candidates: readonly ActionSemanticCandidate[],
  scoreProjects: readonly CorpScoreProjectSignal[],
  allocation: CorpCentralDefenseAllocation | undefined,
): CorpHandManagementSignal[] {
  return input.legalActions.flatMap((action) => {
    const facts = currentCorpHandArchiveRez(input, action);
    const candidate = candidates.find((c) => c.actionId === action.actionId);
    const need = facts && corpHandArchiveCurrentNeed(input, facts.source);
    if (
      !facts ||
      !candidate ||
      !need ||
      candidate.costProfile.costKnownStatus !== "known" ||
      candidate.costProfile.additionalCosts.length ||
      candidate.costProfile.creditCost !== facts.cost.credits ||
      candidate.costProfile.clickCost !== facts.cost.clicks ||
      input.playerView.own.clicks <
        facts.cost.clicks + corpHandArchiveRequiredUses(input, need) ||
      (need === "restore_mandatory_draw_horizon" &&
        corpFaceupNonAgendaArchives(input).length <
          corpHandArchiveRequiredUses(input, need)) ||
      input.playerView.own.credits < facts.cost.credits
    )
      return [];
    const priority = corpHandArchivePriority(input, need);
    if (
      !corpCardRoutePreservesScoreReserve(
        input,
        candidate,
        facts.serverId,
        scoreProjects,
        priority,
      ).preservesReserve ||
      (priority !== "P2" &&
        corpSpendConsumesKnownCentralRezReserve(
          input,
          allocation,
          input.playerView.own.credits - facts.cost.credits,
          input.playerView.own.clicks - facts.cost.clicks,
        ))
    )
      return [];
    return [
      {
        handPlanId: `prepare-hand-archive:${facts.source.instanceId}`,
        phase: "hand_archive_preparation",
        sourceInstanceId: facts.source.instanceId,
        sourceDefinitionIds: [facts.source.definitionId!],
        actionIds: [action.actionId],
        exactActionRoute: true,
        routeAllowed: true,
        agendaCount: input.playerView.own.gripOrHq.filter(
          (c) => c.type === "agenda",
        ).length,
        handSize: input.playerView.own.gripOrHq.length,
        maximumHandSize: input.playerView.own.maxHandSize,
        concretePurposeCode: `Rez the installed source for ${need}, preserve one actual function action, then revalidate.`,
        priorityClass: priority,
        value: 200 - facts.cost.credits,
        evidenceCode: `corp_hand_archive_prepare_rez:${need}`,
      } satisfies CorpHandManagementSignal,
    ];
  });
}
