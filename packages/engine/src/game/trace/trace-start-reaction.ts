import {
  captureTraceStartBoostSources,
  openTraceStartBoost,
} from "./trace-start-boost";
import { traceAutoSuccessSource } from "./trace-auto-success";
import type { ActivatedCardAbilityImplementation } from "../../ability-engine/definition-types";
import { activatedAbilityAtTiming } from "../../ability-engine/definition-types";
import { canPayActivatedCardImplementationCosts } from "../../ability-engine/card-implementation-runtime-activated-costs";
import { cardImplementationForDefinitionId } from "../../card-implementations/registry";
import type {
  CardInstanceId,
  GameState,
  LegalAction,
  PlayerAction,
  TraceState,
  Side,
  VisibleTraceStartFailureQuote,
} from "@netgrid/shared";
import {
  definitionFor,
  runnerInstalledCardIds,
} from "../state/card-server-lookup";
import { selectedChoiceIds } from "../choices/choice-validation";

export function traceStartFailureCandidates(state: GameState) {
  const trace = state.trace,
    run = state.run;
  if (
    !trace ||
    !run ||
    (trace.status !== "corp_bid" && trace.status !== "start_reaction") ||
    trace.corpBid !== undefined ||
    trace.runnerBid !== undefined ||
    trace.corpBidPaymentCommitment ||
    trace.runnerBidPaymentCommitment ||
    trace.corpBidPaymentSelection ||
    trace.runnerBidPaymentSelection ||
    trace.bidsRevealed ||
    (trace.sourceRunId !== undefined && trace.sourceRunId !== run.runId) ||
    (trace.status === "start_reaction" &&
      trace.startReactionRunId !== run.runId)
  )
    return [];
  return installedTraceStartFailureSources(state);
}

/** Eligibility shared by the real trace window and public pre-resolution quotes. */
export function installedTraceStartFailureSources(state: GameState) {
  return runnerInstalledCardIds(state)
    .slice()
    .sort()
    .flatMap((cardId) => {
      const instance = state.cardInstances[cardId];
      if (
        !instance ||
        instance.owner !== "runner" ||
        instance.controller !== "runner" ||
        instance.zone.side !== "runner" ||
        instance.zone.zone !== "rig"
      )
        return [];
      const definition = definitionFor(state, cardId),
        implementation = cardImplementationForDefinitionId(definition.id);
      return (implementation?.abilities ?? []).flatMap((ability, index) => {
        if (
          ability.kind !== "activated" ||
          activatedAbilityAtTiming(ability, "trace_start_window") ===
            undefined ||
          !exactTraceStartFailureAbility(ability) ||
          !canPayActivatedCardImplementationCosts(
            state,
            "runner",
            cardId,
            ability,
          )
        )
          return [];
        return [
          {
            cardId,
            definitionId: definition.id,
            index,
            title: definition.title,
            ability,
          },
        ];
      });
    });
}
function exactTraceStartFailureAbility(
  a: ActivatedCardAbilityImplementation,
): boolean {
  const effect = a.effects[0],
    cost = a.costs[0];
  return (
    Object.keys(a).every((key) =>
      [
        "kind",
        "timing",
        "costs",
        "effects",
        "label",
        "capabilityKey",
        "addressability",
      ].includes(key),
    ) &&
    a.timing === "trace_start_window" &&
    a.condition === undefined &&
    a.additionalTimings === undefined &&
    a.limit === undefined &&
    a.costs.length === 1 &&
    cost?.kind === "trash_source" &&
    cost.amount === 1 &&
    Object.keys(cost).length === 2 &&
    a.effects.length === 1 &&
    effect?.kind === "finish_trace_unsuccessfully" &&
    effect.priorityOver === "trace_attempts_auto_success_add_tag" &&
    effect.visibility === "public" &&
    Object.keys(effect).length === 3
  );
}
/** Called only after the canonical trace initializer, before either payment. */
export function openTraceStartReaction(
  state: GameState,
  action?: LegalAction,
): boolean {
  captureTraceStartBoostSources(state);
  return (
    openTraceStartBoost(state, action) || openRunnerTraceStartReaction(state)
  );
}

export function openRunnerTraceStartReaction(state: GameState): boolean {
  const candidates = traceStartFailureCandidates(state);
  if (!candidates.length) return false;
  const trace = state.trace!;
  trace.status = "start_reaction";
  trace.startReactionRunId = state.run!.runId;
  state.pendingChoice = {
    choiceId: `${trace.traceId}.start_reaction.${state.stateVersion + 1}`,
    side: "runner",
    source: `trace_start_reaction:${trace.traceId}`,
    prompt: "Beim Tracebeginn reagieren",
    presentationKey: "trace_start_reaction",
    kind: "select_option",
    options: [
      { id: "pass", label: "Quelle behalten; Trace regulär fortsetzen" },
      ...candidates.map((c) => ({
        id: `trace_start_failure_${c.cardId}_${c.index}`,
        label: `${c.title}: trashen und Trace endgültig erfolglos beenden`,
        publicLabel: "Trace endgültig erfolglos beenden",
        value: c.cardId,
        metadata: { cardTitle: c.title },
      })),
    ],
    minSelections: 1,
    maxSelections: 1,
    stateVersion: state.stateVersion + 1,
    visibility: "hidden_info_barrier",
  };
  state.activeSide = "runner";
  return true;
}
export function resolveTraceStartReaction(
  state: GameState,
  action: LegalAction,
  player: PlayerAction,
  host: {
    trashSource: (
      id: CardInstanceId,
      action: LegalAction,
    ) => Record<string, unknown>;
    resumeCorpBid: () => void;
    finishUnsuccessfully: (trace: TraceState) => void;
  },
): void {
  const trace = state.trace,
    choice = state.pendingChoice;
  if (
    !trace ||
    trace.status !== "start_reaction" ||
    !state.run ||
    trace.startReactionRunId !== state.run.runId ||
    choice?.side !== "runner" ||
    choice.source !== `trace_start_reaction:${trace.traceId}` ||
    choice.stateVersion !== state.stateVersion ||
    action.side !== "runner"
  )
    throw Error("trace_start_reaction_binding_invalid");
  const selected = selectedChoiceIds(player.selectedChoices)[0];
  if (selected === "pass") {
    trace.status = "corp_bid";
    delete trace.startReactionRunId;
    delete state.pendingChoice;
    host.resumeCorpBid();
    return;
  }
  const candidate = traceStartFailureCandidates(state).find(
    (c) => selected === `trace_start_failure_${c.cardId}_${c.index}`,
  );
  if (
    !candidate ||
    !choice.options.some(
      (o) => o.id === selected && o.value === candidate.cardId,
    )
  )
    throw Error("trace_start_reaction_source_invalid");
  const cost = host.trashSource(candidate.cardId, action);
  // Source leave is a paid cost; the original, exact current trace remains the
  // effect's target. No installed-source condition is applied after its cost.
  if (state.trace !== trace || state.run?.runId !== trace.startReactionRunId)
    throw Error("trace_start_reaction_target_changed_during_cost");
  action.payload = {
    ...(action.payload ?? {}),
    ...cost,
    traceResolvedBeforePayments: true,
    traceFinalFailureSourceCardId: candidate.cardId,
    traceFinalFailureSourceDefinitionId: candidate.definitionId,
  };
  trace.successful = false;
  host.finishUnsuccessfully(trace);
}

/** Current Runner-only capability/choice facts, not a strategic promise. */
export function traceStartFailureQuote(
  state: GameState,
  actions: readonly LegalAction[],
  side: Side,
): VisibleTraceStartFailureQuote | undefined {
  const trace = state.trace,
    choice = state.pendingChoice,
    run = state.run;
  if (
    side !== "runner" ||
    trace?.status !== "start_reaction" ||
    !choice ||
    !run ||
    trace.startReactionRunId !== run.runId
  )
    return;
  if (
    state.pendingMaintenanceEntryCreditRewards?.suspendedChoice?.source ===
    `trace_start_reaction:${trace.traceId}`
  )
    return;
  const action = actions.find(
    (a) =>
      a.side === "runner" &&
      a.type === "resolve_choice" &&
      a.expiresAtStateVersion === state.stateVersion &&
      a.choiceRequirements?.some((r) => r.choiceId === choice.choiceId),
  );
  if (!action) throw Error("trace_start_reaction_action_quote_missing");
  const automatic = traceAutoSuccessSource({
    runnerInstalledCardIds: () => runnerInstalledCardIds(state),
    definitionFor: (id) => definitionFor(state, id),
  });
  const effect = trace.successEffect;
  const successExposure: VisibleTraceStartFailureQuote["successExposure"] =
    effect.type === "net_damage"
      ? { kind: "net_damage", amount: effect.amount }
      : effect.type === "add_tag" || effect.type === "add_tags_and_lose_credits"
        ? {
            kind: "tags",
            amount:
              (effect.type === "add_tag" ? effect.amount : effect.tagAmount) +
              (automatic?.additionalTagAmount ?? 0),
          }
        : { kind: "not_evaluated" };
  return {
    schemaVersion: "trace-start-final-failure-v1",
    stateVersion: state.stateVersion,
    runId: run.runId,
    traceId: trace.traceId,
    traceSourceCardInstanceId: trace.sourceCardInstanceId,
    traceSourceDefinitionId: trace.sourceDefinitionId,
    sourceSubroutineIndex: trace.subroutineIndex ?? null,
    actionId: action.actionId,
    choiceId: choice.choiceId,
    beforeBothPayments: true,
    finalResult: "unsuccessful",
    automaticSuccess: automatic !== undefined,
    successExposure,
    options: traceStartFailureCandidates(state).map((c) => ({
      optionId: `trace_start_failure_${c.cardId}_${c.index}`,
      sourceCardInstanceId: c.cardId,
      sourceDefinitionId: c.definitionId,
      abilityIndex: c.index,
      creditCost: 0,
      trashSource: true,
    })),
  };
}
