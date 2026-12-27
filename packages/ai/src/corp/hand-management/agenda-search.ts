import { corpGeneralCredits } from "../../plans/corp-credit-obligation";
import type { AiDecisionInput } from "@netgrid/shared";
import type { ActionSemanticCandidate } from "../../action-semantic-candidate-types";
import {
  latestCorpMandatoryDrawIndex,
  corpOptionalStartDrawTakenInEventTailThisTurn,
} from "../../runtime/corp-economy/corp-defensive-draw";
import type { observeAgendaSearch } from "../../plans/corp-decision-observation";
import {
  corpCandidateProjectsCardDraw,
  currentCorpSearchDrawIncome,
  exactCurrentCorpDrawAdmissionProjection,
} from "../../runtime/corp-draw-action-facts";
import { corpVoluntaryDrawLeavesUnsafeMandatoryHorizon } from "../../runtime/corp-draw-admission";
import { corpFundedCentralProtectionReserve } from "../defense/corp-server-protection-reserve";
import { currentCorpPlaybook, termBudget } from "../../corp-deck-playbook";
import type { CorpScoreProjectSignal } from "../../plans/corp-score-contracts";
import {
  scoreAgendaSearchNeed,
  possibleRdScoreAfterSearch,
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
  agendaCount: number,
  projects: readonly CorpScoreProjectSignal[],
  note?: ReturnType<typeof observeAgendaSearch>,
) {
  return evaluateSearch(
    agendaCount > 0,
    input,
    candidates,
    allocation,
    agendaCount,
    projects,
    note,
  );
}

// Private counterfactual. Change only the veto at Score. The actual count
// remains on the offer and the input, including the draw history, is unchanged.
export function searchWithoutHqVeto(
  ...args: Parameters<typeof agendaSearchSignals>
) {
  return evaluateSearch(false, ...args);
}

function evaluateSearch(
  inHq: boolean,
  input: AiDecisionInput,
  candidates: readonly ActionSemanticCandidate[],
  allocation: CorpCentralDefenseAllocation | undefined,
  agendaCount: number,
  projects: readonly CorpScoreProjectSignal[],
  note?: ReturnType<typeof observeAgendaSearch>,
) {
  const { own, timingPoint, corpMandatoryGrossDrawCount } = input.playerView;
  if (timingPoint !== "corp_action.main") return;
  if (own.clicks < 2)
    return note?.("capacity", "no_follow_up_click", "not_recommended");
  if (own.gripOrHq.length > own.maxHandSize + 1)
    return note?.("capacity", "existing_overflow", "not_recommended");
  if (!corpMandatoryGrossDrawCount)
    return note?.("capacity", "missing_mandatory_draw", "unknown");
  const central = corpFundedCentralProtectionReserve(input);
  const need = scoreAgendaSearchNeed(
    input,
    central,
    allocation,
    inHq,
    projects,
  );
  const window = need.kind === "funded_fort" ? need.window : undefined;
  const reuse = need.kind === "funded_fort" && need.reuse;
  const opening = need.kind === "opening";
  const staged = need.kind === "staged" ? need.site : undefined;
  const race = need.kind === "race";
  const transfer =
    need.kind === "check_transfer" &&
    hasFundedTransferSetup(input, candidates, central);
  const prepared =
    need.kind === "check_transfer" &&
    !transfer &&
    central === 0 &&
    spareSearchBeforeInstallments(input) &&
    hasPreparedTransferForSearch(input);
  if (!window && !staged && !race && !opening && !transfer && !prepared) {
    if (need.kind === "check_transfer")
      return note?.("route", "no_funded_search_or_transfer", "not_recommended");
    return note?.(
      "need",
      need.kind,
      need.kind === "unknown_rd" || need.kind === "unknown_hq_timing"
        ? "unknown"
        : "not_recommended",
    );
  }
  const events = input.eventTail ?? [];
  const last = latestCorpMandatoryDrawIndex(input);
  if (last < 0) return note?.("history", "missing_turn_start", "unknown");
  if (prepared && drewThenSavedLastTurn(input, last))
    return note?.("history", "previous_draw_then_save", "not_recommended");
  if (corpOptionalStartDrawTakenInEventTailThisTurn(input, last))
    return note?.("history", "optional_start_draw", "not_recommended");
  if (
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
    return note?.("history", "draw_already_attempted", "not_recommended");
  // Keep the normal search available, but do not defer central defense
  // twice in a row without rebuilding any development reserve.
  const financedSearch =
    staged !== undefined ||
    opening ||
    transfer ||
    (reuse &&
      (termBudget(input, own.credits).creditsAfter > central ||
        !drewThenSavedLastTurn(input, last)));
  const spendable = corpGeneralCredits(own) - central - (window?.rez ?? 0);
  if (!race && !prepared && spendable < 1)
    return note?.("budget", "no_credit_after_reserves", "not_recommended");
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
  let canDeferCentralFunding = false;
  let rejectedDraw = false;
  function reject(
    action: string,
    reason: string,
    category: "unknown" | "not_recommended" = "not_recommended",
  ): never[] {
    rejectedDraw = true;
    note?.("route", reason, category, action);
    return [];
  }
  const signals = candidates.flatMap(
    (candidate): CorpHandManagementSignal[] => {
      if (
        candidate.actionType !== "draw_card" &&
        candidate.actionType !== "play_operation"
      )
        return [];
      const q = exactCurrentCorpDrawAdmissionProjection(input, candidate);
      const cost = candidate.costProfile.creditCost;
      const action = candidate.actionId;
      if (!q) {
        if (
          note &&
          (candidate.actionType === "draw_card" ||
            corpCandidateProjectsCardDraw(candidate))
        )
          return reject(action, "unknown_draw_projection", "unknown");
        return [];
      }
      if (
        singleDrawOnly &&
        (candidate.actionType !== "draw_card" || q.cardsDrawn !== 1)
      )
        return reject(action, "single_draw_only");
      if (cost === undefined)
        return reject(action, "unknown_draw_cost", "unknown");
      if (race || prepared || financedSearch ? cost !== 0 : cost >= spendable)
        return reject(action, "draw_cost_exceeds_budget");
      if (q.clickCost + 1 > own.clicks)
        return reject(action, "draw_click_budget");
      if (
        q.netDeckConsumption !== q.cardsDrawn ||
        q.hqCardsRecycledBeforeDrawCount ||
        q.selfContainedDispositionCount
      )
        return reject(action, "draw_changes_other_zones");
      if (q.cardsDrawn > own.maxHandSize)
        return reject(action, "draw_exceeds_capacity");
      const creditsGained = currentCorpSearchDrawIncome(input, candidate, q);
      if (creditsGained === undefined)
        return reject(action, "unsupported_draw_effect");
      const gross = q.mandatoryGrossDrawCount ?? corpMandatoryGrossDrawCount;
      const base =
        q.mandatoryBaseDrawCount ??
        input.playerView.corpMandatoryBaseDrawQuote?.baseCount;
      const after = own.stackOrRdCount - q.netDeckConsumption;
      const possibleMatchpointAfterMandatoryDraw =
        !!window &&
        !financedSearch &&
        after < Math.max(3, 2 * gross) &&
        base !== undefined &&
        gross >= base &&
        after >= gross &&
        possibleRdScoreAfterSearch(
          input,
          own.clicks - q.clickCost,
          spendable - cost + creditsGained,
          true,
        ) === true;
      if (after < 2 * gross && !possibleMatchpointAfterMandatoryDraw)
        return reject(action, "draw_horizon");
      // Defense sees the offer before draw admission. A funded search
      // already blocked by the deck horizon cannot displace HQ or R&D
      // funding. Keep the offer for the full hand arbitration and trace.
      canDeferCentralFunding ||=
        financedSearch &&
        !corpVoluntaryDrawLeavesUnsafeMandatoryHorizon({
          remainingDeckCardsBeforeDraw: own.stackOrRdCount,
          netDeckConsumption: q.netDeckConsumption,
          mandatoryBaseDrawCount: base,
          mandatoryGrossDrawCount: gross,
          terminalNeedBeforeMandatoryDraw: false,
        });
      return [
        {
          phase: "search_agenda",
          searchDraw: {
            cardsDrawn: q.cardsDrawn,
            netHandDelta: q.netHandDelta,
            netDeckConsumption: q.netDeckConsumption,
            creditsGained,
            possibleMatchpointAfterMandatoryDraw,
          },
          handPlanId: `search-agenda:${window?.serverId ?? staged ?? (opening ? "financed-opening" : transfer ? "funded-transfer" : prepared ? "prepared-transfer" : "fast-advance")}:${candidate.actionId}`,
          actionIds: [candidate.actionId],
          exactActionRoute: true,
          ...(candidate.sourceCardInstanceId
            ? { sourceInstanceId: candidate.sourceCardInstanceId }
            : {}),
          agendaCount,
          handSize: own.gripOrHq.length,
          maximumHandSize: own.maxHandSize,
          priorityClass: "P5",
          value: q.cardsDrawn * 10 - cost + creditsGained + (tempo ? 10 : 0),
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
  if (note) {
    if (!signals.length && !rejectedDraw)
      note("route", "no_draw_candidate", "impossible");
    for (const signal of signals)
      note(
        "route",
        transfer
          ? "funded_transfer"
          : prepared
            ? "prepared_transfer"
            : need.kind,
        null,
        signal.actionIds[0]!,
        signal.handPlanId,
        { site: window?.serverId ?? staged, financedSearch },
      );
  }
  return signals.length ? { signals, canDeferCentralFunding } : undefined;
}
