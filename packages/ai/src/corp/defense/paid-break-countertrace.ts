import {
  PAID_BREAK_COUNTERTRACE_SOURCE,
  isRunId,
  type AiDecisionInput,
  type LegalAction,
  type PaidBreakCountertraceChoiceQuote,
  type ServerId,
  isBoundChoiceSource,
} from "@netgrid/shared";
import { planningCardByDefinitionId } from "@netgrid/cards/planning";
import type { ActionSemanticCandidate } from "../../action-semantic-candidate-types";
import type { CorpGenericDefenseSignal } from "../../plans/corp-defense-contracts";
import type { ResidentPlanPortfolio } from "../../plans/resident-plan-portfolio";
import type { EngineWindowResolution, PlanSchedulerContext } from "../../plans/plan-scheduler";
import type { PlanExecutionOrigin } from "../../plans/plan-continuation";
import { exactCurrentChoiceAction, unresolvedChoiceFailure, type PendingChoice } from "../../runtime/plan-bound-choice-contract";

type ReactionChoiceResolution = Extract<
  NonNullable<CorpGenericDefenseSignal["choiceResolution"]>,
  { kind: "paid_break_countertrace" }
>;

function boundOffers(input: AiDecisionInput, action: LegalAction, choice: PendingChoice) {
  const view = input.playerView;
  const run = view.run;
  const iceId = run?.encounteredIce?.instanceId;
  const serverId = run?.attackedServerId;
  if (
    input.side !== "corp" || !iceId || !serverId || !isRunId(run?.runId) ||
    choice.source !== PAID_BREAK_COUNTERTRACE_SOURCE ||
    exactCurrentChoiceAction(input, choice) !== action
  ) throw unresolvedChoiceFailure(input, action, "Bind the paid-break reaction to the current encounter and exact Corp choice.");
  const offered = choice.options.filter((option) => option.selectable !== false);
  const decline = offered.find((option) => option.id === "decline" && option.value === "decline");
  const alternatives = offered.filter((option) => option.id !== "decline").map((option) => {
    const quote = option.paidBreakCountertraceQuote;
    if (
      !quote || quote.stateVersion !== view.stateVersion ||
      quote.runId !== run!.runId || quote.iceId !== iceId ||
      quote.traceProfile !== view.traceRulesProfile ||
      quote.sourceId !== option.id || quote.sourceId !== option.value ||
      !(quote.hostedAgenda
        ? view.own.scoreArea.some(card=>card.known && card.instanceId===quote.hostedAgenda?.cardId &&
            card.definitionId===quote.hostedAgenda?.definitionId) &&
          view.specialZones?.setAside.some(card=>card.known && card.instanceId===quote.sourceId &&
            card.definitionId===quote.sourceDefinitionId && card.hostedOn===quote.hostedAgenda?.cardId &&
            card.type==="operation")
        : view.own.gripOrHq.some(card=>card.known && card.instanceId===quote.sourceId &&
            card.definitionId===quote.sourceDefinitionId && card.type==="operation")) ||
      !planningCardByDefinitionId(quote.sourceDefinitionId)?.engine.runEncounterInterventions?.some(
        (effect) => effect.kind === "paid_break_prevention_trace",
      )
    ) throw unresolvedChoiceFailure(input, action, "Keep every paid-break reaction quote on its exact HQ source, ICE and run.");
    return { option, quote };
  });
  if (!decline || !alternatives.length)
    throw unresolvedChoiceFailure(input, action, "Require a decline and at least one current reaction option.");
  return { decline, alternatives, runId: run!.runId, iceId, serverId };
}

function reactionProducesDefense(
  quote: PaidBreakCountertraceChoiceQuote,
  input: AiDecisionInput,
  serverId: Exclude<ServerId, "new_remote">,
) {
  const view = input.playerView;
  const bid = quote.guaranteedBidCredits;
  if (
    bid === undefined ||
    quote.playCredits + bid > view.own.credits ||
    !quote.firstSubroutineEndsRun ||
    quote.retryAdditionalCreditCost <= bid + quote.playCredits
  ) return false;
  const threatened = (serverId === "hq" && view.own.gripOrHq.some((card) => card.type === "agenda")) ||
    view.servers.some((server) => server.id === serverId && server.root.some((card) => card.known && card.type === "agenda"));
  // A hard blocker at the current printed ETR can justify the future ICE and
  // action loss. Otherwise keep a shot for an agenda run or a stronger tax.
  return view.opponent.credits < quote.retryAdditionalCreditCost || threatened;
}

export function corpPaidBreakCountertraceSignals(
  input: AiDecisionInput,
  candidates: readonly ActionSemanticCandidate[],
): CorpGenericDefenseSignal[] {
  const choice = input.playerView.pendingChoice;
  if (input.side !== "corp" || choice?.source !== PAID_BREAK_COUNTERTRACE_SOURCE) return [];
  const action = exactCurrentChoiceAction(input, choice);
  if (!action) return [];
  const { decline, alternatives, serverId, runId, iceId } = boundOffers(input, action, choice);
  if (!candidates.some((candidate) => candidate.actionId === action.actionId && candidate.semanticActionType === "choice.resolve"))
    throw unresolvedChoiceFailure(input, action, "Materialize the exact countertrace choice as Corp Defense's current route.");
  const selected = alternatives
    .filter(({ quote }) => reactionProducesDefense(quote, input, serverId))
    .sort((a,b) => a.quote.playCredits + a.quote.guaranteedBidCredits! - b.quote.playCredits - b.quote.guaranteedBidCredits! || a.option.id.localeCompare(b.option.id))[0];
  return [{
    kind: "generic",
    defenseId: `paid-break-countertrace:${choice.choiceId}`,
    serverId,
    phase: "resolve_paid_break_countertrace",
    sourceDefinitionIds: selected ? [selected.quote.sourceDefinitionId] : [],
    actionIds: [action.actionId],
    urgent: true,
    value: 1000,
    evidenceCode: selected ? "corp_paid_break_countertrace_funded_end_run_pressure" : "corp_paid_break_countertrace_preserve_ice_and_action",
    choiceResolution: {
      kind: "paid_break_countertrace",
      choiceId: choice.choiceId,
      sourceStateVersion: input.playerView.stateVersion,
      runId,
      iceId,
      selectedOptionId: selected?.option.id ?? decline.id,
      ...(selected ? { played: {
        sourceDefinitionId: selected.quote.sourceDefinitionId,
        bidCredits: selected.quote.guaranteedBidCredits!,
        traceLimit: selected.quote.traceLimit,
        traceProfile: selected.quote.traceProfile,
      }} : {}),
    },
  }];
}

function owningSignal(portfolio: ResidentPlanPortfolio | undefined, actionId?: string) {
  const executor = portfolio?.instances.find((instance) =>
    instance.instanceId === portfolio.executorInstanceId &&
    instance.moduleId === "corp.defend_servers" && instance.executionState === "executor",
  );
  const moduleState = executor?.moduleState as { kind?: string; signals?: CorpGenericDefenseSignal[] } | undefined;
  const signals = moduleState?.kind === "defense" ? moduleState.signals?.filter((signal) =>
    signal.kind === "generic" && signal.phase === "resolve_paid_break_countertrace" &&
    signal.actionIds?.length === 1 && (!actionId || signal.actionIds[0] === actionId),
  ) : undefined;
  const resolution = signals?.length === 1 ? signals[0]?.choiceResolution : undefined;
  return executor && resolution?.kind === "paid_break_countertrace" ? { executor, resolution } : undefined;
}

export function boundCorpPaidBreakCountertraceOption(
  input: AiDecisionInput,
  action: LegalAction,
  choice: PendingChoice,
  portfolio: ResidentPlanPortfolio | undefined,
): string[] {
  const current = boundOffers(input, action, choice);
  const binding = owningSignal(portfolio, action.actionId)?.resolution;
  const selected = current.alternatives.find(({ option }) => option.id === binding?.selectedOptionId);
  if (
    !binding || portfolio?.stateVersion !== input.playerView.stateVersion ||
    binding.sourceStateVersion !== input.playerView.stateVersion ||
    binding.choiceId !== choice.choiceId ||
    binding.runId !== current.runId || binding.iceId !== current.iceId ||
    (binding.played ? (
      !selected || binding.played.sourceDefinitionId !== selected.quote.sourceDefinitionId ||
      binding.played.bidCredits !== selected.quote.guaranteedBidCredits ||
      binding.played.traceLimit !== selected.quote.traceLimit ||
      binding.played.traceProfile !== selected.quote.traceProfile
    ) : binding.selectedOptionId !== current.decline.id)
  ) throw unresolvedChoiceFailure(input, action, "Transfer only the current Corp Defense-selected countertrace option.");
  return [binding.selectedOptionId];
}

function matchingBid(input: AiDecisionInput, resolution: ReactionChoiceResolution) {
  const trace = input.playerView.trace;
  const choice = input.playerView.pendingChoice;
  const played = resolution.played;
  if (
    !played || input.side !== "corp" || !trace || trace.phase !== "corp_bid" ||
    trace.traceId !== resolution.sourceStateVersion + 1 ||
    trace.sourceCardInstanceId !== resolution.selectedOptionId ||
    trace.sourceDefinitionId !== played.sourceDefinitionId ||
    trace.printedTrace !== played.traceLimit ||
    trace.sourceRunId !== resolution.runId ||
    trace.profile !== played.traceProfile ||
    input.playerView.run?.runId !== resolution.runId ||
    choice?.kind !== "bid_amount" ||
    !isBoundChoiceSource(choice.source, "trace", { traceId: trace.traceId })
  )
    return undefined;
  const option = choice.options.find(
    (item) => item.selectable !== false && item.value === played.bidCredits,
  );
  return option ? { trace, choice, option } : undefined;
}

export function resolveCorpPaidBreakCountertraceBid(
  context: PlanSchedulerContext,
  previous: ResidentPlanPortfolio | undefined,
): EngineWindowResolution | undefined {
  const bound = owningSignal(previous);
  const bid = bound && matchingBid(context.input, bound.resolution);
  if (!bound || !bid) return undefined;
  const action = exactCurrentChoiceAction(context.input, bid.choice);
  if (!action) return undefined;
  const stateVersion = context.input.playerView.stateVersion;
  return {
    actionId: action.actionId,
    reasonCode: "corp_defense_paid_break_countertrace_bid",
    origin: {
      rootPlanInstanceId: bound.executor.instanceId,
      leafPlanInstanceId: bound.executor.instanceId,
      side: "corp",
      windowKind: "trace",
      windowId: String(bid.trace.traceId),
      stateVersion,
      timingPoint: context.input.playerView.timingPoint,
    },
  };
}

export function boundCorpPaidBreakCountertraceBid(
  input: AiDecisionInput,
  action: LegalAction,
  origin: PlanExecutionOrigin,
  portfolio: ResidentPlanPortfolio | undefined,
): { choiceId: string; selectedOptionIds: string[] } | undefined {
  const bound = owningSignal(portfolio);
  const bid = bound && matchingBid(input, bound.resolution);
  if (!bound || !bid) return undefined;
  if (
    exactCurrentChoiceAction(input, bid.choice) !== action ||
    origin.rootPlanInstanceId !== bound.executor.instanceId ||
    origin.leafPlanInstanceId !== bound.executor.instanceId ||
    origin.windowKind !== "trace" || origin.windowId !== String(bid.trace.traceId) ||
    origin.side !== "corp" || origin.stateVersion !== input.playerView.stateVersion
  ) throw unresolvedChoiceFailure(input, action, "Preserve the priced countertrace bid from the current Defense executor.");
  return { choiceId: bid.choice.choiceId, selectedOptionIds: [bid.option.id] };
}
