import {
  corpGeneralCredits,
  currentCorpCreditObligation,
  preservesGeneralCreditPayment,
} from "../../plans/corp-credit-obligation";
import { scoreOpenedByRemoval } from "../score/score-after-removal";
import { findVisibleCorpServerCard } from "../../runtime/visible-card-lookup";
import { isBoundSingleVirusRemoval } from "../../actions/corp-virus-hand-mode-facts";
import { actionMatchesCurrentDecision } from "../../actions/current-legal-action";
import type { AiDecisionInput } from "@netgrid/shared";
import type { CorpVirusPressureSignal } from "./virus-pressure-types";
import { selectiveDrawRescue } from "../defense/selective-virus-removal";
import { actionClickCost, actionCreditCost } from "../../runtime/action-cost";
import { createCorpPurgeImpactEvaluator } from "./corp-purge-impact";

// Legacy urgency is local to the recommendation. Maestro consumes the draw facts.
const DRAW_RESCUE_IMPACT = 16000;

// A reduction printed on a target cannot certify the continuation.
export function hasVirusDrawRescue(signal: CorpVirusPressureSignal) {
  return !!(
    signal.removesMandatoryDrawShortfall ||
    signal.drawRoute ||
    signal.selectiveDrawRescue
  );
}

export function virusPressureAdmitted(signal: CorpVirusPressureSignal) {
  return (
    signal.purgeUseful &&
    (signal.virusCounters > 0 || signal.selectiveDrawRescue === true)
  );
}

export function virusPressureReason(signal: CorpVirusPressureSignal) {
  if (signal.evidenceCode === "virus_removal_spends_mandatory_payment")
    return signal.evidenceCode;
  if (signal.selectiveDrawRescue) return "select_draw_rescue";
  if (!signal.virusCounters) return "no_counters";
  if (!signal.purgeUseful) return "no_purge_benefit";
  if (signal.opensScore) return "opens_agenda_score";
  if (signal.fundingNeedId) return "fund_draw_rescue";
  if (signal.drawRoute && signal.drawRoute.removals > 1)
    return "prepare_draw_rescue";
  if (signal.removesMandatoryDrawShortfall) return "mandatory_draw_rescue";
  return signal.critical ? "critical_pressure" : "useful_purge";
}

export function buildCorpVirusPressureSignals(
  input: AiDecisionInput,
): CorpVirusPressureSignal[] {
  if (input.side !== "corp") return [];
  const { stateVersion } = input.playerView;
  const assessPurge = createCorpPurgeImpactEvaluator(input);
  const quotes = (input.corpVirusRemovalQuotes ?? []).filter(
    (q) => q.stateVersion === stateVersion,
  );
  const sources = new Map<
    string,
    ReturnType<typeof findVisibleCorpServerCard>
  >();
  const signals = input.legalActions.flatMap(
    (action): CorpVirusPressureSignal[] => {
      if (
        action.payload?.cardImplementationEffectKind ===
          "remove_one_public_virus_counter" &&
        actionMatchesCurrentDecision(input, action)
      ) {
        if (!sources.has(action.source))
          sources.set(
            action.source,
            findVisibleCorpServerCard(input, action.source),
          );
        const current = sources.get(action.source)?.card;
        const reduction =
          action.payload.singleVirusCounterMandatoryDrawReduction;
        const count = action.payload.singleVirusCounterTargetCount;
        const draws = input.playerView.corpMandatoryGrossDrawCount;
        const deck = input.playerView.own.stackOrRdCount;
        const cost = action.costs.reduce(
          (sum, item) => sum + (item.credits ?? 0),
          0,
        );
        if (
          !current?.rezzed ||
          !isBoundSingleVirusRemoval(action, current.definitionId) ||
          typeof count !== "number" ||
          !Number.isSafeInteger(count) ||
          count <= 0 ||
          typeof reduction !== "number" ||
          !Number.isSafeInteger(reduction) ||
          reduction < 0 ||
          !Number.isSafeInteger(cost) ||
          cost <= 0
        )
          return [];
        const proof = quotes.find(
          (q) =>
            q.actionId === action.actionId &&
            q.sourceId === action.source &&
            q.abilityId === action.abilityRef?.sourceAbilityId,
        );
        const drawRescue = proof?.effect.kind === "draw";
        const opensScore =
          proof?.effect.kind === "score"
            ? scoreOpenedByRemoval(input, action, proof)
            : undefined;
        // A paid removal spends only general credits. Reject it before
        // deferring completion, unless its bound score wins before settlement.
        const due = currentCorpCreditObligation(input);
        const general = corpGeneralCredits(input.playerView.own);
        const spendsPayment =
          due !== undefined &&
          !opensScore?.wins &&
          !preservesGeneralCreditPayment(general, general - cost, due);
        const value = drawRescue
          ? DRAW_RESCUE_IMPACT
          : opensScore
            ? opensScore.points * 1000
            : reduction &&
                draws &&
                draws > 1 &&
                deck >= draws &&
                deck - draws <= 2
              ? 1100 - cost * 150
              : 0;
        return [
          {
            pressureId: `visible-single-virus-removal:${action.actionId}`,
            actionId: action.actionId,
            stateVersion,
            actionCost: 0,
            virusCounters: 1,
            impactValue: spendsPayment ? 0 : value,
            critical: !spendsPayment && drawRescue,
            purgeUseful: !spendsPayment && value > 0,
            ...(opensScore && !spendsPayment ? { opensScore } : {}),
            ...(!spendsPayment && drawRescue
              ? {
                  drawRoute: proof,
                  ...(proof.removals === 1
                    ? { removesMandatoryDrawShortfall: true as const }
                    : {}),
                }
              : {}),
            evidenceCode: spendsPayment
              ? "virus_removal_spends_mandatory_payment"
              : opensScore
                ? "virus_removal_opens_score"
                : drawRescue
                  ? proof.removals === 1
                    ? "purge_removes_mandatory_draw_shortfall"
                    : "virus_removal_sequence"
                  : "one_public_virus_counter_removal",
          },
        ];
      }
      if (selectiveDrawRescue(input, action)) {
        const general = corpGeneralCredits(input.playerView.own);
        const due = currentCorpCreditObligation(input);
        const payable =
          due === undefined ||
          preservesGeneralCreditPayment(
            general,
            general - actionCreditCost(action),
            due,
          );
        return [
          {
            pressureId: `visible-selective-removal:${action.actionId}`,
            actionId: action.actionId,
            stateVersion,
            actionCost: actionClickCost(action),
            virusCounters: 0, // No individual marker has been selected yet.
            impactValue: payable ? DRAW_RESCUE_IMPACT : 0,
            critical: payable,
            purgeUseful: payable,
            ...(payable ? { selectiveDrawRescue: true as const } : {}),
            evidenceCode: payable
              ? "selective_virus_draw_rescue"
              : "virus_removal_spends_mandatory_payment",
          },
        ];
      }
      const impact = assessPurge(action);
      if (!impact) return [];
      const {
        activeCounterTotal,
        recurringActionLoss,
        clickCost,
        value,
        minimumClicks,
        removesMandatoryDrawShortfall,
        ...counters
      } = impact;
      return [
        {
          pressureId: `visible-virus-pressure:${action.actionId}`,
          actionId: action.actionId,
          stateVersion,
          actionCost: clickCost,
          ...(minimumClicks !== undefined ? { minimumClicks } : {}),
          scope: { ...counters, activeCounterTotal, recurringActionLoss },
          virusCounters: activeCounterTotal,
          impactValue: value,
          critical:
            removesMandatoryDrawShortfall ||
            activeCounterTotal >= 3 ||
            recurringActionLoss > 0,
          purgeUseful: value > 0,
          ...(removesMandatoryDrawShortfall
            ? { removesMandatoryDrawShortfall: true }
            : {}),
          evidenceCode: removesMandatoryDrawShortfall
            ? "purge_removes_mandatory_draw_shortfall"
            : "visible_runner_virus_counters",
        },
      ];
    },
  );
  // A funding head is an Economy action. The virus owner publishes the
  // unmet objective only, never an invented future removal.
  for (const proof of quotes) {
    if (
      proof.effect.kind !== "draw" ||
      !proof.fundingClicks ||
      !input.legalActions.some(
        (a) =>
          a.actionId === proof.actionId &&
          a.type === "gain_credit" &&
          actionMatchesCurrentDecision(input, a),
      )
    )
      continue;
    const pressureId = `virus-draw:${proof.sourceId}:${proof.abilityId}:${proof.effect.counterType}`;
    signals.push({
      pressureId,
      actionId: proof.actionId,
      stateVersion,
      actionCost: proof.fundingClicks,
      virusCounters: proof.removals,
      impactValue: DRAW_RESCUE_IMPACT,
      critical: true,
      purgeUseful: true,
      drawRoute: proof,
      fundingNeedId: `virus-funding:${pressureId}`,
      evidenceCode: "virus_removal_funding",
    });
  }
  return signals;
}
