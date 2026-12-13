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
  searchForFastAdvance,
  runnerHasNoVisibleBreakerPreparation,
} from "../score/score-start-draw-need";
import type { CorpHandManagementSignal } from "./hand-management-types";

// Score supplies a funded fort or a reviewed race for a quick score.
// Hand admits at most one search and replans after seeing the result.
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
  if (!window && (own.clicks < 3 || !searchForFastAdvance(input))) return [];
  const race = window === undefined;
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
    own.credits -
    (own.installRezOnlyCredits ?? 0) -
    central -
    (window?.rez ?? 0);
  if (!race && spendable < 1) return [];
  const singleDrawOnly =
    race ||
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
      (race ? cost !== 0 : cost >= spendable) ||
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
        handPlanId: `search-agenda:${window?.serverId ?? "fast-advance"}:${candidate.actionId}`,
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
        concretePurposeCode: race
          ? "Search once for a short agenda or counter transfer after free passage."
          : `Search for an agenda for ${window.serverId} once and replan after the draw.`,
        evidenceCode: race
          ? "corp_search_fast_advance_after_free_pass"
          : `corp_search_agenda_for_funded_remote:${window.serverId}`,
      },
    ];
  });
}
