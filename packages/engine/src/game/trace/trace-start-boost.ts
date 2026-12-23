import { bindChoiceSource } from "@netgrid/shared";
import type {
  GameState,
  LegalAction,
  PlayerAction,
  TraceState,
} from "@netgrid/shared";
import { cardImplementationForDefinitionId } from "../../card-implementations/registry";
import {
  canPayMaintenanceEntryCost,
  payMaintenanceEntryCost,
} from "../../mechanics/maintenance-state";
import { definitionFor } from "../state/card-server-lookup";
import { selectedChoiceIds } from "../choices/choice-validation";
import { traceCorpBaseStrength } from "./trace-rules-profile";

type Binding = NonNullable<TraceState["startBoostSources"]>[number];

/** The quote and the real choice pay the same state cost and apply the same boost. */
function payTraceStartBoost(state: GameState, binding: Binding): void {
  if (!state.trace || !currentBinding(state, binding))
    throw Error("trace_boost_payment_binding_invalid");
  payMaintenanceEntryCost(state, binding.sourceCardInstanceId);
  state.trace.baseStrengthBonus =
    (state.trace.baseStrengthBonus ?? 0) + binding.amount;
}

export function projectCapturedTraceStartBoosts(
  state: GameState,
): NonNullable<
  import("@netgrid/shared").VisibleTraceState["startBoostQuote"]
>["sequence"] {
  const bindings = state.trace?.startBoostSources;
  if (!bindings?.length || state.trace?.status !== "corp_start_reaction")
    throw Error("trace_boost_sequence_unbound");
  const all = structuredClone(state),
    remaining = structuredClone(state);
  for (const [index, binding] of bindings.entries()) {
    payTraceStartBoost(all, binding);
    if (index > 0) payTraceStartBoost(remaining, binding);
    if (
      all.pendingMaintenanceEntryCreditRewards ||
      remaining.pendingMaintenanceEntryCreditRewards
    )
      return { complete: false, reason: "source_cost_response_required" };
  }
  return {
    complete: true,
    baseAfterAllBoosts: traceCorpBaseStrength(all.trace!),
    baseAfterRemainingBoosts: traceCorpBaseStrength(remaining.trace!),
    remainingSources: bindings.slice(1).map((b) => ({
      sourceCardInstanceId: b.sourceCardInstanceId,
      sourceDefinitionId: b.sourceDefinitionId,
      amount: b.amount,
    })),
  };
}

function currentBinding(state: GameState, binding: Binding): boolean {
  const card = state.cardInstances[binding.sourceCardInstanceId];
  const ability =
    card &&
    cardImplementationForDefinitionId(card.definitionId)?.abilities?.[
      binding.abilityIndex
    ];
  const effect = ability?.effects[0];
  return (
    !!card &&
    card.owner === "corp" &&
    card.controller === "corp" &&
    card.definitionId === binding.sourceDefinitionId &&
    canPayMaintenanceEntryCost(state, card.instanceId) &&
    ability?.kind === "activated" &&
    ability.timing === "trace_start_window" &&
    ability.costs.length === 1 &&
    ability.costs[0]?.kind === "enter_maintenance" &&
    ability.costs[0].amount === 1 &&
    ability.effects.length === 1 &&
    effect?.kind === "increase_trace_base_strength" &&
    effect.amount === binding.amount
  );
}

/** Called exactly once by each native trace initializer, before any reaction. */
export function captureTraceStartBoostSources(state: GameState): void {
  const trace = state.trace;
  if (!trace || trace.status !== "corp_bid" || trace.startBoostSources)
    throw Error("trace_boost_capture_binding_invalid");
  const sources = state.corp.servers
    .flatMap((s) => [...s.root, ...s.ice])
    .sort()
    .flatMap((id) => {
      const card = state.cardInstances[id];
      if (
        !card ||
        card.controller !== "corp" ||
        !canPayMaintenanceEntryCost(state, id)
      )
        return [];
      return (
        cardImplementationForDefinitionId(card.definitionId)?.abilities ?? []
      ).flatMap((ability, abilityIndex) => {
        const effect = ability.effects[0];
        if (
          ability.kind !== "activated" ||
          ability.timing !== "trace_start_window" ||
          effect?.kind !== "increase_trace_base_strength"
        )
          return [];
        const binding: Binding = {
          sourceCardInstanceId: id,
          sourceDefinitionId: card.definitionId,
          abilityIndex,
          amount: effect.amount,
        };
        if (!currentBinding(state, binding))
          throw Error("trace_boost_capability_invalid");
        return [binding];
      });
    });
  if (sources.length) trace.startBoostSources = sources;
}

/** Each captured source gets its own optional decision; never discover later sources. */
export function openTraceStartBoost(
  state: GameState,
  action?: LegalAction,
): boolean {
  const trace = state.trace,
    binding = trace?.startBoostSources?.[0];
  if (!trace || !binding) return false;
  if (!currentBinding(state, binding))
    throw Error("trace_boost_source_changed");
  trace.status = "corp_start_reaction";
  const title = definitionFor(state, binding.sourceCardInstanceId).title;
  state.pendingChoice = {
    choiceId: `${trace.traceId}.boost.${binding.sourceCardInstanceId}.${state.stateVersion + 1}`,
    source: bindChoiceSource("trace_start_boost", { traceId: trace.traceId }),
    side: "corp",
    kind: "select_option",
    presentationKey: "trace_start_boost",
    prompt: "Quelle für diesen Trace überlasten?",
    options: [
      { id: "pass", value: "pass", label: "Quelle aktiv lassen" },
      {
        id: "boost",
        value: binding.sourceCardInstanceId,
        label: `${title}: Überlastung für +${binding.amount} Trace-Basisstärke`,
        metadata: {
          sourceCardInstanceId: binding.sourceCardInstanceId,
          sourceDefinitionId: binding.sourceDefinitionId,
          amount: binding.amount,
          cardTitle: title,
        },
      },
    ],
    minSelections: 1,
    maxSelections: 1,
    stateVersion: state.stateVersion + 1,
    visibility: "public",
  };
  state.activeSide = "corp";
  if (action)
    action.payload = {
      ...action.payload,
      traceBoostOfferedSourceDefinitionId: binding.sourceDefinitionId,
      traceBoostOfferedAmount: binding.amount,
      traceBoostTraceSourceDefinitionId: trace.sourceDefinitionId,
    };
  return true;
}

export function resolveTraceStartBoost(
  state: GameState,
  action: LegalAction,
  player: PlayerAction,
): void {
  const trace = state.trace,
    choice = state.pendingChoice,
    binding = trace?.startBoostSources?.[0];
  if (
    !trace ||
    trace.status !== "corp_start_reaction" ||
    !binding ||
    trace.corpBid !== undefined ||
    trace.runnerBid !== undefined ||
    trace.corpBidPaymentCommitment ||
    trace.runnerBidPaymentCommitment ||
    trace.corpBidPaymentSelection ||
    trace.runnerBidPaymentSelection ||
    trace.bidsRevealed ||
    choice?.source !==
      bindChoiceSource("trace_start_boost", { traceId: trace.traceId }) ||
    choice.side !== "corp" ||
    choice.stateVersion !== state.stateVersion ||
    action.side !== "corp" ||
    action.payload?.choiceId !== choice.choiceId ||
    action.expiresAtStateVersion !== state.stateVersion ||
    !currentBinding(state, binding)
  )
    throw Error("trace_boost_choice_binding_invalid");
  const ids = selectedChoiceIds(player.selectedChoices),
    selected = ids[0];
  const offered = choice.options.find((o) => o.id === "boost");
  if (
    ids.length !== 1 ||
    (selected !== "boost" && selected !== "pass") ||
    offered?.value !== binding.sourceCardInstanceId ||
    offered.metadata?.amount !== binding.amount ||
    offered.metadata?.sourceDefinitionId !== binding.sourceDefinitionId
  )
    throw Error("trace_boost_option_binding_invalid");
  const before = traceCorpBaseStrength(trace);
  if (selected === "boost") {
    payTraceStartBoost(state, binding);
  }
  trace.startBoostSources!.shift();
  if (!trace.startBoostSources!.length) delete trace.startBoostSources;
  trace.status = "corp_bid";
  delete state.pendingChoice;
  action.payload = {
    ...action.payload,
    traceBoostDecision: selected === "boost" ? "used" : "declined",
    traceBoostSourceCardId: binding.sourceCardInstanceId,
    traceBoostSourceDefinitionId: binding.sourceDefinitionId,
    traceBoostTraceSourceDefinitionId: trace.sourceDefinitionId,
    traceBoostAmount: selected === "boost" ? binding.amount : 0,
    traceBoostBaseBefore: before,
    traceBoostBaseAfter: traceCorpBaseStrength(trace),
    traceId: trace.traceId,
  };
}
