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
import { currentCorpHandPreparationQuote } from "../../actions/corp-hand-preparation-quote";
import { corpHandArchiveFunction } from "../../actions/corp-hand-archive-facts";
import { currentCorpInstalledDrawQuote } from "../../actions/corp-installed-draw-quote";

/** The Hand owner prepares only a currently needed, funded function.
 * Installation and rez remain current actions; each follow-up is rediscovered.
 */
export function corpHandArchivePreparationSignals(
  input: AiDecisionInput,
  candidates: readonly ActionSemanticCandidate[],
  scoreProjects: readonly CorpScoreProjectSignal[],
  allocation: CorpCentralDefenseAllocation | undefined,
): CorpHandManagementSignal[] {
  return [
    ...corpHandInstallPreparationSignals(
      input,
      candidates,
      scoreProjects,
      allocation,
    ),
    ...input.legalActions.flatMap((action) => {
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
    }),
  ];
}

function corpHandInstallPreparationSignals(
  input: AiDecisionInput,
  candidates: readonly ActionSemanticCandidate[],
  scoreProjects: readonly CorpScoreProjectSignal[],
  allocation: CorpCentralDefenseAllocation | undefined,
): CorpHandManagementSignal[] {
  return input.legalActions.flatMap((action) => {
    const facts = currentCorpHandPreparationQuote(input, action);
    if (!facts?.quote.complete) return [];
    const q = facts.quote,
      candidate = candidates.find((c) => c.actionId === action.actionId);
    const obligation = input.playerView.own.corpEndTurnCreditObligation;
    if (
      !candidate ||
      candidate.costProfile.costKnownStatus !== "known" ||
      candidate.costProfile.additionalCosts.length ||
      q.handCountAfterPreparation > 2 ||
      q.netHandGain <= 0 ||
      q.handCountAfterPreparation + q.netHandGain >
        q.handLimitAfterPreparation ||
      q.clicksAfterPreparation < 1 ||
      q.rdCountAfterPreparation < q.draw.requiredRdCount ||
      (obligation &&
        (obligation.expiresAtStateVersion !== input.playerView.stateVersion ||
          !Number.isSafeInteger(obligation.creditsDue) ||
          obligation.creditsDue < 0 ||
          q.generalCreditsAfterPreparation < obligation.creditsDue)) ||
      input.playerView.servers
        .flatMap((s) => s.root)
        .some((c) => {
          if (!c.rezzed || c.maintenance || !c.definitionId) return false;
          const ability = corpHandArchiveFunction(c.definitionId),
            effect = ability?.effects[0];
          if (
            !ability ||
            (effect?.kind !== "corp_draw_then_discard" &&
              effect?.kind !== "corp_rd_top_reorder_then_draw")
          )
            return false;
          const active = currentCorpInstalledDrawQuote(
            input,
            c,
            ability.capabilityKey,
            effect.drawCount,
          );
          return (
            q.rdCountAfterPreparation >= active.requiredRdCount &&
            active.netRdConsumption -
              (effect.kind === "corp_draw_then_discard"
                ? effect.discardCount
                : 0) >
              0
          );
        }) ||
      !corpCardRoutePreservesScoreReserve(
        input,
        candidate,
        q.serverId,
        scoreProjects,
        "P5",
        q.rezCredits,
      ).preservesReserve ||
      corpSpendConsumesKnownCentralRezReserve(
        input,
        allocation,
        q.creditsAfterPreparation,
        q.clicksAfterPreparation - 1,
      )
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
        concretePurposeCode:
          "Install the needed hand function with its native rez and draw horizon funded, then revalidate.",
        priorityClass: "P5",
        value: 200 - q.installCost.credits - q.rezCredits,
        evidenceCode: "corp_hand_archive_prepare_install:refill_thin_hq",
      } satisfies CorpHandManagementSignal,
    ];
  });
}
