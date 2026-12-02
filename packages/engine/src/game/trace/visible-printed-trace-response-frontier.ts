import type {
  GameState,
  VisiblePrintedTraceResponse,
  VisiblePrintedTraceResponseFrontier,
} from "@netgrid/shared";
import { cloneGameStateForAction } from "../apply-action-state";
import { runnerInstalledCardIds } from "../state/card-server-lookup";
import { spendCredits } from "../state/economy-mutation";
import { runnerCostPenaltySupportCreditCapacity } from "../payment/runner-payment-support";
import { visibleRunnerRigCardForViewer } from "../view/card-view";
import { trashRunnerInstalledCardToHeap } from "../damage/damage-runtime-context";
import { traceAutoSuccessSource } from "./trace-auto-success";
import { definitionFor } from "../state/card-server-lookup";
import { installedTraceStartFailureSources } from "./trace-start-reaction";
import { rabbitTraceLimitReductionForIceTrace } from "./ice-trace-limit";
import {
  traceComparisonIsSuccessful,
  traceCorpBaseStrength,
  traceRulesDefinitionForState,
} from "./trace-rules-profile";
import {
  hasUnmodeledTraceWindow,
  projectTracePayments,
  publicBaseLinkChoices,
  traceLinkPaymentAmounts,
  type PaidTraceResponse,
  type PrintedTraceInput,
} from "./printed-trace-response-payments";
import {
  projectTraceEffects,
  traceResponseFact,
} from "./printed-trace-response-effects";

type UnknownReason = Extract<
  VisiblePrintedTraceResponseFrontier,
  { complete: false }
>["unknownReason"];
export type PrintedTraceResponseProjection = {
  quote: VisiblePrintedTraceResponseFrontier;
  /** Private material projections for the exact response. They do not execute
   * the mode twice or advertise a future Action/Run transition. */
  branches: Array<{ corpBid: number; responseId: string; state: GameState }>;
};

function unknown(
  state: GameState,
  reason: UnknownReason,
): PrintedTraceResponseProjection {
  const rules = traceRulesDefinitionForState(state);
  return {
    quote: {
      schemaVersion: 1,
      profile: rules.profile,
      corpBidVisibility: rules.corpBidVisibility,
      complete: false,
      unknownReason: reason,
      bids: [],
    },
    branches: [],
  };
}

/**
 * Public neutral response frontier for the printed tag/credit-loss family.
 * The caller already paid the mode and drained automatic income on its clone.
 * Accepting success, minimum paid defeat, source allocations and final
 * cancellation are physical alternatives, never an opponent chooser.
 */
export function projectPrintedTraceResponseBranches(
  stateAfterMode: GameState,
  input: PrintedTraceInput,
): PrintedTraceResponseProjection {
  const state = stateAfterMode,
    subroutine = input.subroutine;
  if (
    !state.run ||
    state.run.encounteredIceId !== input.sourceId ||
    state.trace
  )
    throw Error("printed_trace_response_encounter_binding_invalid");
  if (
    subroutine.type !== "initiate_trace" ||
    !Number.isSafeInteger(subroutine.traceLimit) ||
    subroutine.traceLimit! < 0 ||
    !subroutine.traceSuccessEffect ||
    !["add_tag", "add_tags_and_lose_credits"].includes(
      subroutine.traceSuccessEffect.type,
    )
  )
    return unknown(state, "additional_trace_response");
  const ids = runnerInstalledCardIds(state);
  // Physical visibility precedes every definition-based support lookup. A
  // private identity substitution on a face-down slot must not turn an unknown
  // public response set into a numeric one, even if that identity lacks Hidden.
  if (
    ids.some(
      (id) =>
        state.cardInstances[id]?.faceup !== true ||
        !visibleRunnerRigCardForViewer(state, id, "corp").known,
    )
  )
    return unknown(state, "hidden_runner_support");
  if (
    state.pendingCorpCreditGainReplacement ||
    state.pendingMaintenanceEntryCreditRewards
  )
    return unknown(state, "credit_gain_replacement_choice_required");
  if (
    hasUnmodeledTraceWindow(state) ||
    runnerCostPenaltySupportCreditCapacity(state) > 0 ||
    state.run.runCreditSpendCap
  )
    return unknown(state, "additional_trace_response");
  const bases = publicBaseLinkChoices(state, input);
  if (!bases) return unknown(state, "additional_trace_response");
  const rules = traceRulesDefinitionForState(state);
  const corpBase = traceCorpBaseStrength({
    traceLimit: subroutine.traceLimit!,
    traceRulesProfile: rules.profile,
  });
  const automatic = traceAutoSuccessSource({
    runnerInstalledCardIds: () => ids,
    definitionFor: (id) => definitionFor(state, id),
  });
  const regular =
    state.corp.credits - (state.corpTemporaryInstallRezCredits?.remaining ?? 0);
  const bidLimit =
    rules.corpBidLimitMode === "payment_capacity"
      ? regular
      : Math.min(
          regular,
          Math.max(
            0,
            subroutine.traceLimit! -
              rabbitTraceLimitReductionForIceTrace(state),
          ),
        );
  const bids = [...new Set([0, ...input.bids])].sort((a, b) => a - b);
  if (
    bids.some((bid) => !Number.isSafeInteger(bid) || bid < 0 || bid > bidLimit)
  )
    throw Error("printed_trace_response_bid_invalid");
  const projection: PrintedTraceResponseProjection = {
    quote: {
      schemaVersion: 1,
      profile: rules.profile,
      corpBidVisibility: rules.corpBidVisibility,
      complete: true,
      bids: [],
    },
    branches: [],
  };
  for (const bid of bids) {
    const responses = new Map<string, VisiblePrintedTraceResponse>();
    const paidCorp = cloneGameStateForAction(state);
    spendCredits(paidCorp, "corp", bid);
    const add = (
      paid: PaidTraceResponse,
      successful: boolean,
      kind: VisiblePrintedTraceResponse["kind"],
      reward: number,
    ): boolean => {
      const effects = projectTraceEffects(
        paid.state,
        input,
        successful,
        automatic?.additionalTagAmount ?? 0,
        reward,
      );
      if (!effects) return false;
      for (const effect of effects) {
        const responseId =
          "trace-response:" +
          bid +
          ":" +
          paid.id +
          ":prevent:" +
          effect.preventionId;
        if (responses.has(responseId)) continue;
        const response = traceResponseFact(
          effect.state,
          {
            responseId,
            kind: effect.preventionId ? "prevent_tag" : kind,
            successful,
            corpSpent: bid,
            generalSpent: paid.generalSpent,
            restrictedSpent: paid.restrictedSpent,
            effect,
          },
          state,
        );
        responses.set(responseId, response);
        projection.branches.push({
          corpBid: bid,
          responseId,
          state: effect.state,
        });
      }
      return true;
    };
    const core = bases[0]!;
    const baseline = projectTracePayments(paidCorp, input, core, 0);
    for (const paid of baseline)
      if (
        !add(
          paid,
          !!automatic ||
            traceComparisonIsSuccessful(
              rules.profile,
              corpBase + bid,
              core.link,
            ),
          "zero_payment",
          0,
        )
      )
        return unknown(state, "unmodeled_tag_prevention");
    if (!automatic) {
      for (const base of bases) {
        const payment = traceLinkPaymentAmounts(paidCorp, base).find(
          (option) =>
            !traceComparisonIsSuccessful(
              rules.profile,
              corpBase + bid,
              base.link + option.linkDelta,
            ),
        );
        if (!payment) continue;
        for (const paid of projectTracePayments(
          paidCorp,
          input,
          base,
          payment.paymentAmount,
        ))
          if (!add(paid, false, "pay_link", base.rewardCredits))
            return unknown(state, "unmodeled_tag_prevention");
      }
    }
    // This optional reaction happens before either bid is paid, including in
    // blind profiles. Its branch starts from the original paid-mode state.
    for (const source of installedTraceStartFailureSources(state)) {
      const cancelled = cloneGameStateForAction(state);
      trashRunnerInstalledCardToHeap(cancelled, source.cardId);
      const effect = projectTraceEffects(cancelled, input, false, 0, 0);
      if (!effect) return unknown(state, "unmodeled_tag_prevention");
      const leaf = effect[0]!;
      const responseId =
        "trace-response:" + bid + ":start-failure:" + source.cardId;
      responses.set(
        responseId,
        traceResponseFact(
          leaf.state,
          {
            responseId,
            kind: "trace_start_failure",
            successful: false,
            corpSpent: 0,
            generalSpent: 0,
            restrictedSpent: 0,
            effect: leaf,
          },
          state,
        ),
      );
      projection.branches.push({ corpBid: bid, responseId, state: leaf.state });
    }
    if (!projection.quote.complete)
      throw Error("printed_trace_response_internal_discriminant");
    projection.quote.bids.push({ bid, responses: [...responses.values()] });
  }
  return projection;
}

export function visiblePrintedTraceResponseFrontier(
  stateAfterMode: GameState,
  input: PrintedTraceInput,
): VisiblePrintedTraceResponseFrontier {
  return projectPrintedTraceResponseBranches(stateAfterMode, input).quote;
}
