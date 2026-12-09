import type { AiDecisionInput } from "@netgrid/shared";
import type { ActionSemanticCandidate } from "../../action-semantic-candidate-types";
import { currentCorpHandArchiveRez } from "../../actions/corp-hand-archive-facts";
import type { CorpScoreProjectSignal } from "../../plans/corp-score-contracts";
import type { CorpCentralDefenseAllocation } from "../defense/corp-central-defense-allocation";
import { corpCardRoutePreservesScoreReserve } from "../defense/defense-discovery-support";
import { corpSpendConsumesKnownCentralRezReserve } from "../defense/corp-defense-domain-signals";
import {
  corpHandArchiveCurrentNeed,
  corpHandArchiveNeedIsFunded,
} from "./hand-archive-owner";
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
  const candidatesById = new Map(candidates.map((c) => [c.actionId, c]));
  return [
    ...corpHandInstallPreparationSignals(
      input,
      candidatesById,
      scoreProjects,
      allocation,
    ),
    ...input.legalActions.flatMap((action) => {
      const facts = currentCorpHandArchiveRez(input, action);
      if (!facts) return [];
      const candidate = candidatesById.get(action.actionId);
      const need = corpHandArchiveCurrentNeed(input, facts.source);
      if (
        !candidate ||
        !need ||
        candidate.costProfile.costKnownStatus !== "known" ||
        candidate.costProfile.additionalCosts.length ||
        candidate.costProfile.creditCost !== facts.cost.credits ||
        candidate.costProfile.clickCost !== facts.cost.clicks ||
        !corpHandArchiveNeedIsFunded(
          need,
          input.playerView.own.clicks - facts.cost.clicks,
        ) ||
        input.playerView.own.credits < facts.cost.credits
      )
        return [];
      const priority = need.priority;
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
          routeValues: { [action.actionId]: 200 - facts.cost.credits },
          exactActionRoute: true,
          routeAllowed: true,
          agendaCount: input.playerView.own.gripOrHq.filter(
            (c) => c.type === "agenda",
          ).length,
          handSize: input.playerView.own.gripOrHq.length,
          maximumHandSize: input.playerView.own.maxHandSize,
          concretePurposeCode: `Rez the installed source for ${need.kind} with its required function actions funded, then revalidate.`,
          priorityClass: priority,
          value: 200 - facts.cost.credits,
          evidenceCode: `corp_hand_archive_prepare_rez:${need.kind}`,
        } satisfies CorpHandManagementSignal,
      ];
    }),
  ];
}

function corpHandInstallPreparationSignals(
  input: AiDecisionInput,
  candidatesById: ReadonlyMap<string, ActionSemanticCandidate>,
  scoreProjects: readonly CorpScoreProjectSignal[],
  allocation: CorpCentralDefenseAllocation | undefined,
): CorpHandManagementSignal[] {
  const bySource = new Map<
    string,
    {
      definitionId: number;
      routes: Array<{ actionId: string; value: number }>;
    }
  >();
  for (const action of input.legalActions) {
    const facts = currentCorpHandPreparationQuote(input, action);
    if (!facts?.quote.complete) continue;
    const q = facts.quote,
      candidate = candidatesById.get(action.actionId);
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
        // The Archives root projects discarded cards, not installed sources.
        .filter((server) => server.id !== "archives")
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
      continue;
    const route = {
      actionId: action.actionId,
      value: 200 - q.installCost.credits - q.rezCredits,
    };
    const existing = bySource.get(facts.source.instanceId);
    if (existing) existing.routes.push(route);
    else
      bySource.set(facts.source.instanceId, {
        definitionId: q.sourceDefinitionId,
        routes: [route],
      });
  }
  const { gripOrHq, maxHandSize } = input.playerView.own;
  const agendaCount = gripOrHq.filter((c) => c.type === "agenda").length;
  return [...bySource].map(([sourceInstanceId, { definitionId, routes }]) => ({
    handPlanId: `prepare-hand-archive:${sourceInstanceId}`,
    phase: "hand_archive_preparation",
    sourceInstanceId,
    sourceDefinitionIds: [definitionId],
    actionIds: routes.map((route) => route.actionId),
    routeValues: Object.fromEntries(
      routes.map((route) => [route.actionId, route.value]),
    ),
    exactActionRoute: true,
    routeAllowed: true,
    agendaCount,
    handSize: gripOrHq.length,
    maximumHandSize: maxHandSize,
    concretePurposeCode:
      "Install the needed hand function with its native rez and draw horizon funded, then revalidate.",
    priorityClass: "P5",
    value: Math.max(...routes.map((route) => route.value)),
    evidenceCode: "corp_hand_archive_prepare_install:refill_thin_hq",
  }));
}
