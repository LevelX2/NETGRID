import { planningCardByDefinitionId } from "@netgrid/cards/planning";
import type {
  AiDecisionInput,
  ChoiceOption,
  VisibleCard,
  VisiblePrintedTraceResponse,
} from "@netgrid/shared";
import { modeFactNatural as natural } from "./printed-mode-fact-validation";
import { sanitizePrintedTraceResponseFrontier } from "./printed-mode-trace-response-facts";

type ModeQuote = NonNullable<ChoiceOption["subroutineModeQuote"]>;
type Pool = { counter: "bit" | "recurring_credit"; amount: number };

/** Relational public-fact boundary, not a second Trace resolver or chooser.
 * Mode income is already paid by the Engine quote. Each reply must continue
 * that same cash ledger and the actual public rig's finite counter pools. */
export function printedModeTraceResponsesMatchView(
  input: AiDecisionInput,
  quote: ModeQuote,
): boolean {
  const view = input.playerView,
    choice = view.pendingChoice,
    run = view.run;
  if (
    input.side !== "corp" ||
    view.side !== "corp" ||
    view.activeSide !== "corp" ||
    choice?.side !== "corp" ||
    choice.source !== "printed_subroutine.mode" ||
    choice.stateVersion !== view.stateVersion ||
    quote.stateVersion !== view.stateVersion ||
    choice.choiceId !== quote.choiceId ||
    !run ||
    run.phase !== "encounter_ice" ||
    quote.runId !== run.runId ||
    quote.sourceCardInstanceId !== run.encounteredIce?.instanceId ||
    choice.sourceCardInstanceId !== quote.sourceCardInstanceId ||
    choice.sourceCardDefinitionId !== quote.sourceDefinitionId ||
    !choice.options.some(
      (option) => option.id === quote.optionId && option.selectable !== false,
    )
  )
    return false;
  const trace = quote.outcomeQuote?.trace;
  if (quote.subroutine.type !== "initiate_trace") return trace === undefined;
  if (!trace || trace.profile !== view.traceRulesProfile) return false;
  const frontier = sanitizePrintedTraceResponseFrontier(
    trace.publicResponseFrontier,
  );
  if (!frontier || frontier.profile !== trace.profile) return false;
  // An explicitly incomplete quote has no numeric or closed-response claim.
  if (!frontier.complete) return true;
  if (
    !natural(trace.regularCreditBalance) ||
    !natural(trace.regularCreditBidLimit) ||
    trace.regularCreditBidLimit > trace.regularCreditBalance ||
    !natural(view.opponent.credits)
  )
    return false;
  const expectedBids = new Set([0]);
  if (trace.guaranteedSuccessBid !== undefined) {
    if (
      !natural(trace.guaranteedSuccessBid) ||
      trace.guaranteedSuccessBid > trace.regularCreditBidLimit
    )
      return false;
    expectedBids.add(trace.guaranteedSuccessBid);
  }
  if (
    frontier.bids.length !== expectedBids.size ||
    frontier.bids.some(
      (entry) =>
        !expectedBids.has(entry.bid) ||
        entry.bid > trace.regularCreditBidLimit!,
    )
  )
    return false;
  const rig = view.opponent.rig;
  if (
    !rig ||
    rig.some(
      (card) =>
        !card.known ||
        !card.definitionId ||
        card.controller !== "runner" ||
        card.concealed === true ||
        card.hiddenRunnerResource === true,
    ) ||
    new Set(rig.map((card) => card.instanceId)).size !== rig.length
  )
    return false;
  const cards = new Map(rig.map((card) => [card.instanceId, card]));
  const pools = currentPublicTracePools(rig);
  if (!pools) return false;
  return frontier.bids.every((entry) =>
    entry.responses.every(
      (response) =>
        (entry.bid !== trace.guaranteedSuccessBid ||
          response.outcome === "success") &&
        response.corpGeneralCreditsSpent ===
          (response.kind === "trace_start_failure" ? 0 : entry.bid) &&
        trace.regularCreditBalance! - response.corpGeneralCreditsSpent ===
          response.remainingCorpGeneralCredits &&
        view.opponent.credits -
          response.runnerGeneralCreditsSpent -
          response.runnerCreditsLost +
          response.runnerCreditsGained ===
          response.remainingRunnerGeneralCredits &&
        response.runnerGeneralCreditsSpent <= view.opponent.credits &&
        response.consumedPublicSourceIds.every((id) => cards.has(id)) &&
        response.tappedPublicSourceIds.every(
          (id) =>
            cards.has(id) &&
            cards.get(id)!.tapped !== true &&
            !response.consumedPublicSourceIds.includes(id),
        ) &&
        responsePoolsMatch(response, pools),
    ),
  );
}

function currentPublicTracePools(
  rig: readonly VisibleCard[],
): Map<string, Pool> | undefined {
  const result = new Map<string, Pool>();
  for (const card of rig) {
    const profile = planningCardByDefinitionId(card.definitionId!)?.engine
      .restrictedHostedCreditSource;
    if (!profile || !profile.usableFor.includes("increase_link")) continue;
    if (
      profile.counterType !== "bit" ||
      (!profile.refresh && profile.availability !== "runner_installed")
    )
      return undefined;
    const amount = card.counters?.[profile.counterType] ?? 0;
    if (!natural(amount)) return undefined;
    if (amount === 0) continue;
    const displays = card.counterDisplays?.filter(
      (display) =>
        display.counterType === profile.counterType &&
        display.creditPool?.uses?.includes("increase_link"),
    );
    if (displays?.length !== 1 || displays[0]!.amount !== amount)
      return undefined;
    result.set(card.instanceId, { counter: profile.counterType, amount });
  }
  return result;
}

function responsePoolsMatch(
  response: VisiblePrintedTraceResponse,
  pools: Map<string, Pool>,
): boolean {
  // Exhausted pools remain explicit zero entries, so the next ICE cannot reuse
  // a stale public CounterDisplay. Counter names are never guessed from amount.
  if (response.remainingTraceCreditSources.length !== pools.size) return false;
  let spent = 0;
  for (const source of response.remainingTraceCreditSources) {
    const original = pools.get(source.sourceCardInstanceId);
    if (
      !original ||
      source.counter !== original.counter ||
      source.amount > original.amount
    )
      return false;
    // A source whose remaining money is destroyed needs a separate loss receipt;
    // the current closed Trace family has no such mixed payment/source cost.
    if (response.consumedPublicSourceIds.includes(source.sourceCardInstanceId))
      return false;
    spent += original.amount - source.amount;
  }
  return spent === response.runnerRestrictedCreditsSpent;
}
