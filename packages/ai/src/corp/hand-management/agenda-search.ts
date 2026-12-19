import type { AiDecisionInput } from "@netgrid/shared";
import type { ActionSemanticCandidate } from "../../action-semantic-candidate-types";
import {
  latestCorpMandatoryDrawIndex,
  corpOptionalStartDrawTakenInEventTailThisTurn,
} from "../../runtime/corp-economy/corp-defensive-draw";
import { exactCurrentCorpDrawAdmissionProjection } from "../../runtime/corp-draw-action-facts";
import { corpFundedCentralProtectionReserve } from "../defense/corp-server-protection-reserve";
import { currentCorpPlaybook, termBudget } from "../../corp-deck-playbook";
import { planningCardByDefinitionId } from "@netgrid/cards/planning";
import {
  cheapestAgendaSearchStop,
  searchForFastAdvance,
  searchForOpeningAgenda,
  searchForStagedScore,
  searchAfterScore,
  hasAgendaSearchMaterial,
  runnerHasNoVisibleBreakerPreparation,
} from "../score/score-start-draw-need";
import type { CorpCentralDefenseAllocation } from "../defense/corp-central-defense-allocation";
import { spareSearchBeforeInstallments } from "../defense/central-installment-budget";
import {
  hasPreparedTransferForSearch,
  hasFundedTransferSetup,
} from "../score/corp-counter-bank-score-plan";
import type { CorpHandManagementSignal } from "./hand-management-types";

// Use only the previous completed Corp turn. A draw followed by basic
// income can leave the contracted fort in the same position each turn.
function drewThenSavedLastTurn(input: AiDecisionInput, last: number) {
  const events = input.eventTail;
  if (!events) return false;
  let saved = false;
  for (let i = last - 1; i >= 0; i--) {
    const event = events[i]!;
    if (event.publicPayload?.actor !== "corp") continue;
    if (event.type === "mandatory_draw") return false;
    if (event.type === "draw_card") return saved;
    if (event.type === "gain_credit") saved = true;
  }
  return false;
}

// Score supplies a funded fort, an opening opportunity, a transfer or a reviewed race.
// Hand admits at most one search and replans after seeing the result.
export function agendaSearchSignals(
  input: AiDecisionInput,
  candidates: readonly ActionSemanticCandidate[],
  allocation: CorpCentralDefenseAllocation | undefined,
) {
  const { own, timingPoint, corpMandatoryGrossDrawCount } = input.playerView;
  if (
    timingPoint !== "corp_action.main" ||
    own.clicks < 2 ||
    own.gripOrHq.length > own.maxHandSize + 1 ||
    !corpMandatoryGrossDrawCount
  )
    return;
  const central = corpFundedCentralProtectionReserve(input);
  const window = cheapestAgendaSearchStop(input, central);
  const reuse =
    window?.rez === 0 && searchAfterScore(input, window.serverId, central);
  const opening = !window && searchForOpeningAgenda(input, central);
  const staged =
    !window && !opening
      ? searchForStagedScore(input, central, allocation)
      : undefined;
  const race =
    !window &&
    !opening &&
    !staged &&
    own.clicks >= 3 &&
    searchForFastAdvance(input);
  const transfer =
    !staged &&
    !window &&
    !opening &&
    !race &&
    own.clicks >= 3 &&
    hasAgendaSearchMaterial(input) &&
    hasFundedTransferSetup(input, candidates, central);
  const prepared =
    !staged &&
    !window &&
    !race &&
    !opening &&
    !transfer &&
    central === 0 &&
    spareSearchBeforeInstallments(input) &&
    hasAgendaSearchMaterial(input) &&
    hasPreparedTransferForSearch(input);
  if (!window && !staged && !race && !opening && !transfer && !prepared) return;
  const events = input.eventTail ?? [];
  const last = latestCorpMandatoryDrawIndex(input);
  if (
    last < 0 ||
    (prepared && drewThenSavedLastTurn(input, last)) ||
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
    return;
  // Keep the normal search available, but do not defer central defense
  // twice in a row without rebuilding any development reserve.
  const financedSearch =
    staged !== undefined ||
    opening ||
    transfer ||
    (reuse &&
      (termBudget(input, own.credits).creditsAfter > central ||
        !drewThenSavedLastTurn(input, last)));
  const spendable =
    own.credits -
    (own.installRezOnlyCredits ?? 0) -
    central -
    (window?.rez ?? 0);
  if (!race && !prepared && spendable < 1) return;
  const singleDrawOnly =
    prepared ||
    race ||
    financedSearch ||
    own.gripOrHq.length > own.maxHandSize ||
    !runnerHasNoVisibleBreakerPreparation(input);
  const tempo =
    currentCorpPlaybook(input)?.preferFourAdvanceWindow === true &&
    own.clicks >= 3 &&
    spendable >= 3;
  const signals = candidates.flatMap(
    (candidate): CorpHandManagementSignal[] => {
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
        (race || prepared || financedSearch ? cost !== 0 : cost >= spendable) ||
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
        const abilities = planningCardByDefinitionId(
          candidate.sourceDefinitionId,
        )?.engine.abilities;
        if (abilities?.length !== 1) return [];
        const [ability] = abilities;
        if (
          ability?.kind !== "on_play" ||
          ability.costs !== "printed" ||
          ability.condition !== undefined ||
          !ability.effects.length ||
          !ability.effects.every(
            (effect) =>
              effect.kind === "draw_cards" && effect.recipient === "controller",
          ) ||
          input.legalActions.find((a) => a.actionId === candidate.actionId)
            ?.payload?.drawCardsAmount !== q.cardsDrawn
        )
          return [];
      }
      return [
        {
          phase: "search_agenda",
          handPlanId: `search-agenda:${window?.serverId ?? staged ?? (opening ? "financed-opening" : transfer ? "funded-transfer" : prepared ? "prepared-transfer" : "fast-advance")}:${candidate.actionId}`,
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
          concretePurposeCode: staged
            ? `Search once for an agenda before financing ${staged} and recheck the contract after the draw.`
            : window
              ? `Search for an agenda for ${window.serverId} once and replan after the draw.`
              : opening
                ? "Search once for an agenda while the first ICE and contract are funded."
                : transfer
                  ? "Search once for a short agenda with a funded counter source in HQ."
                  : prepared
                    ? "Search once for an agenda with an installed counter source before installments."
                    : "Search once for a short agenda or counter transfer after free passage.",
          evidenceCode: staged
            ? `corp_search_agenda_for_staged_lease:${staged}`
            : window
              ? `corp_search_agenda_for_funded_remote:${window.serverId}`
              : opening
                ? "corp_search_agenda_for_financed_opening"
                : transfer
                  ? "corp_search_agenda_for_funded_transfer"
                  : prepared
                    ? "corp_search_agenda_for_prepared_transfer"
                    : "corp_search_fast_advance_after_free_pass",
        },
      ];
    },
  );
  return signals.length ? { signals, financedSearch } : undefined;
}
