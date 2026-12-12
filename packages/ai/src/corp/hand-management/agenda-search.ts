import type { AiDecisionInput } from "@netgrid/shared";
import type { ActionSemanticCandidate } from "../../action-semantic-candidate-types";
import {
  latestCorpMandatoryDrawIndex,
  corpOptionalStartDrawTakenInEventTailThisTurn,
} from "../../runtime/corp-economy/corp-defensive-draw";
import { exactCurrentCorpDrawAdmissionProjection } from "../../runtime/corp-draw-action-facts";
import { corpFundedCentralProtectionReserve } from "../defense/corp-server-protection-reserve";
import { currentCorpPlaybook } from "../../corp-deck-playbook";
import { planningCardByDefinitionId } from "@netgrid/cards/planning";
import {
  cheapestAgendaSearchStop,
  runnerHasNoVisibleBreakerPreparation,
} from "../score/score-start-draw-need";
import type { CorpHandManagementSignal } from "./hand-management-types";

// Score identifies the vacant fort. Hand may spend one draw action while
// Defense still sees a funded stop. Nothing beyond the observation is promised.
export function agendaSearchSignals(
  input: AiDecisionInput,
  candidates: readonly ActionSemanticCandidate[],
): CorpHandManagementSignal[] {
  const { own, timingPoint, corpMandatoryGrossDrawCount } = input.playerView;
  if (
    timingPoint !== "corp_action.main" ||
    own.clicks < 2 ||
    own.gripOrHq.length > own.maxHandSize + 1 ||
    !corpMandatoryGrossDrawCount
  )
    return [];
  const central = corpFundedCentralProtectionReserve(input);
  const window = cheapestAgendaSearchStop(input, central);
  if (!window) return [];
  const { serverId, rez } = window;
  const events = input.eventTail ?? [];
  const last = latestCorpMandatoryDrawIndex(input);
  if (
    last < 0 ||
    corpOptionalStartDrawTakenInEventTailThisTurn(input) ||
    events
      .slice(last + 1)
      .some(
        (e) =>
          e.publicPayload?.actor === "corp" &&
          (e.type === "draw_card" ||
            e.publicPayload.corpRdDrawnToHqCount ||
            e.publicPayload.corpRdDrawOrderUnresolved),
      )
  )
    return [];
  const spendable =
    own.credits - (own.installRezOnlyCredits ?? 0) - central - rez;
  if (spendable < 1) return [];
  const singleDrawOnly =
    own.gripOrHq.length > own.maxHandSize ||
    !runnerHasNoVisibleBreakerPreparation(input);
  const tempo =
    currentCorpPlaybook(input)?.preferFourAdvanceWindow === true &&
    own.clicks >= 3 &&
    spendable >= 3;
  return candidates.flatMap((candidate): CorpHandManagementSignal[] => {
    if (
      candidate.actionType !== "draw_card" &&
      candidate.actionType !== "play_operation"
    )
      return [];
    const q = exactCurrentCorpDrawAdmissionProjection(input, candidate);
    const cost = candidate.costProfile.creditCost;
    if (
      !q ||
      (singleDrawOnly &&
        (candidate.actionType !== "draw_card" || q.cardsDrawn !== 1)) ||
      cost === undefined ||
      cost >= spendable ||
      q.clickCost !== 1 ||
      q.netDeckConsumption !== q.cardsDrawn ||
      q.hqCardsRecycledBeforeDrawCount ||
      q.selfContainedDispositionCount ||
      (q.cardsDrawn > 1 && own.clicks < 3) ||
      q.cardsDrawn > own.maxHandSize ||
      own.stackOrRdCount - q.netDeckConsumption <
        2 * (q.mandatoryGrossDrawCount ?? corpMandatoryGrossDrawCount)
    )
      return [];
    if (candidate.actionType === "play_operation") {
      if (!candidate.sourceDefinitionId) return [];
      const abilities = planningCardByDefinitionId(candidate.sourceDefinitionId)
        ?.engine.abilities;
      if (abilities?.length !== 1) return [];
      const [ability] = abilities;
      if (
        ability?.kind !== "on_play" ||
        ability.costs !== "printed" ||
        ability.condition !== undefined ||
        ability.effects.length !== 1
      )
        return [];
      const [effect] = ability.effects;
      if (
        effect?.kind !== "draw_cards" ||
        effect.recipient !== "controller" ||
        effect.amount !== q.cardsDrawn
      )
        return [];
    }
    return [
      {
        phase: "search_agenda",
        handPlanId: `search-agenda:${serverId}:${candidate.actionId}`,
        actionIds: [candidate.actionId],
        exactActionRoute: true,
        ...(candidate.sourceCardInstanceId
          ? { sourceInstanceId: candidate.sourceCardInstanceId }
          : {}),
        agendaCount: 0,
        handSize: own.gripOrHq.length,
        maximumHandSize: own.maxHandSize,
        priorityClass: "P5",
        value: q.cardsDrawn * 10 - cost + (tempo ? 10 : 0),
        concretePurposeCode: `Search for an agenda for ${serverId} once and replan after the draw.`,
        evidenceCode: `corp_search_agenda_for_funded_remote:${serverId}`,
      },
    ];
  });
}
