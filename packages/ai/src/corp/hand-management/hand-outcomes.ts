import type { AiDecisionInput } from "@netgrid/shared";
import type { ActionSemanticCandidate } from "../../action-semantic-candidate-types";
import { corpGeneralCredits } from "../../plans/corp-credit-obligation";
import type { CorpPlanDomain } from "../../plans/corp-tactical-plan-contracts";
import {
  corpCandidateProjectsCardDraw,
  currentCorpSearchDrawIncome,
  exactCurrentBasicCorpDrawCandidate,
  exactCurrentCorpDrawAdmissionProjection,
} from "../../runtime/corp-draw-action-facts";
import {
  corpFundedCentralProtectionReserve,
  corpServerAgendaExposure,
} from "../defense/corp-server-protection-reserve";
import { corpPlannedHqAccessCount } from "../defense/corp-central-defense-facts-adapter";
import {
  rdScoreSupplyAfterSearch,
  cheapestAgendaSearchStop,
} from "../score/score-start-draw-need";
import { handPosition } from "./hand-inventory-facts";
import { handReleaseCapacity, requiredHandCards } from "./hand-reserve";
import { basicDrawOpportunity } from "./independent-draw";
import { drawInventory } from "./stock-draw-terms";

// Read the action itself, even when another plan owns it or Hand declined
// to recommend it. Neither the old priority nor the reason text is an input.
export function prepareHandAlternatives(
  input: AiDecisionInput,
  domain: CorpPlanDomain,
  actionCandidates: readonly ActionSemanticCandidate[],
) {
  const view = input.playerView;
  const before = handPosition(view);
  const required = requiredHandCards(domain);
  const capacity = handReleaseCapacity(input, required);
  const hold = capacity();
  const records = new Map(
    domain.handInventoryFacts?.records.map((r) => [r.sourceInstanceId, r]),
  );
  const hq = {
    accesses: corpPlannedHqAccessCount(input) ?? null,
    exposure: corpServerAgendaExposure(input, "hq") ?? null,
  };
  function supply() {
    const inventory = drawInventory(input);
    const central = corpFundedCentralProtectionReserve(input);
    const fort = cheapestAgendaSearchStop(input, central);
    return { inventory, central, fort };
  }
  let stock: ReturnType<typeof supply> | undefined;
  let basic: ReturnType<typeof basicDrawOpportunity> | undefined;
  function drawTerms(candidate: ActionSemanticCandidate) {
    if (!corpCandidateProjectsCardDraw(candidate)) return;
    const q = exactCurrentCorpDrawAdmissionProjection(input, candidate);
    const cost = candidate.costProfile.creditCost;
    if (!q || cost === undefined) return { status: "unknown" as const };
    const gain = currentCorpSearchDrawIncome(input, candidate, q);
    const mandatory = q.mandatoryGrossDrawCount ?? before.mandatory;
    const base =
      q.mandatoryBaseDrawCount ?? view.corpMandatoryBaseDrawQuote?.baseCount;
    const left = before.stock - q.netDeckConsumption;
    const clicks = view.own.clicks - q.clickCost;
    const size = before.size + q.netHandDelta;
    const discards = Math.max(0, size - before.limit);
    const simple =
      gain !== undefined &&
      !q.visibleDrawReplacement &&
      !q.selfContainedDispositionCount &&
      !q.hqCardsRecycledBeforeDrawCount &&
      q.netDeckConsumption === q.cardsDrawn;
    const { inventory, central, fort } = (stock ??= supply());
    const available = simple
      ? capacity(candidate.sourceCardInstanceId, gain - cost)
      : undefined;
    const free = simple
      ? corpGeneralCredits(view.own) - cost + gain - central
      : undefined;
    const safe =
      base !== undefined && base > 0 && mandatory !== null && mandatory >= base
        ? left >= mandatory
        : null;
    const due = view.own.corpEndTurnCreditObligation?.creditsDue ?? 0;
    const score =
      safe && inventory && free !== undefined && fort && clicks > 0
        ? rdScoreSupplyAfterSearch(input, clicks, free - fort.rez)
        : undefined;
    return {
      status: "observation" as const,
      count: q.cardsDrawn,
      consumed: q.netDeckConsumption,
      delta: q.netHandDelta,
      cost,
      income: gain ?? null,
      clicks,
      size,
      discards,
      left,
      mandatory,
      preservesMandatory: safe,
      availableDiscards: available?.available ?? null,
      placementReserve: available?.reserve ?? null,
      // No credit for the new card before the observation. This describes
      // the current cash and slot requirements, not future site legality.
      centralReserve: central,
      fortReserve: fort?.rez ?? null,
      fort: fort?.serverId ?? null,
      supply:
        inventory && simple
          ? {
              agendas: inventory.agendas,
              points: inventory.points,
              payableIncome:
                free !== undefined && clicks > 0 && safe
                  ? inventory.incomes.reduce(
                      (n, item) =>
                        n + (item.cost + due <= free ? item.copies : 0),
                      0,
                    )
                  : null,
              nextScore: score ?? null,
            }
          : null,
    };
  }
  return (candidate: ActionSemanticCandidate) => {
    const record = candidate.sourceCardInstanceId
      ? records.get(candidate.sourceCardInstanceId)
      : undefined;
    const delta = record?.actionHandDeltas.find(
      (row) => row.actionId === candidate.actionId,
    );
    const draw = drawTerms(candidate);
    return {
      before,
      hq,
      hold,
      ...(draw?.status === "observation" &&
      draw.preservesMandatory &&
      exactCurrentBasicCorpDrawCandidate(input, candidate)
        ? {
            basic: (basic ??= basicDrawOpportunity({ input, actionCandidates }))
              .terms,
          }
        : {}),
      source: record
        ? {
            required: required.has(record.sourceInstanceId),
            solePlacementCard:
              hold.retained === true &&
              !capacity(record.sourceInstanceId).retained,
            copies: record.duplicateCount,
            needs: record.relatedNeedIds.length,
            horizon: record.retentionHorizon,
            executableUses: record.domainClaims.filter(
              (x) => x.readiness === "executable_now",
            ).length,
            netChange: delta?.netHandDelta ?? null,
            released: delta
              ? Math.min(before.discards, Math.max(0, -delta.netHandDelta))
              : null,
          }
        : null,
      ...(draw ? { draw } : {}),
    };
  };
}

export type HandAlternative = ReturnType<
  ReturnType<typeof prepareHandAlternatives>
>;
