import {
  captureTraceStartBoostSources,
  openTraceStartBoost,
} from "./trace-start-boost";
import { payMaintenanceEntryCost } from "../../mechanics/maintenance-state";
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
  VisibleTraceStartReactionQuote,
} from "@netgrid/shared";
import {
  definitionFor,
  runnerInstalledCardIds,
} from "../state/card-server-lookup";
import { selectedChoiceIds } from "../choices/choice-validation";

function traceStartCandidates(state: GameState) {
  const trace = state.trace,
    run = state.run;
  if (
    !trace ||
    (trace.status !== "corp_bid" && trace.status !== "start_reaction") ||
    trace.corpBid !== undefined ||
    trace.runnerBid !== undefined ||
    trace.corpBidPaymentCommitment ||
    trace.runnerBidPaymentCommitment ||
    trace.corpBidPaymentSelection ||
    trace.runnerBidPaymentSelection ||
    trace.bidsRevealed ||
    (trace.sourceRunId !== undefined && trace.sourceRunId !== run?.runId) ||
    (trace.status === "start_reaction" &&
      trace.startReactionRunId !== run?.runId)
  )
    return [];
  return installedTraceStartSources(state).filter(
    (candidate) => candidate.kind === "link_bonus" || run !== undefined,
  );
}

/** Eligibility shared by the real trace window and public pre-resolution quotes. */
export function installedTraceStartFailureSources(state: GameState) {
  return installedTraceStartSources(state).filter(
    (c) => c.kind === "final_failure",
  );
}
function installedTraceStartSources(state: GameState) {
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
          (!exactTraceStartFailureAbility(ability) &&
            !exactTraceStartLinkAbility(ability)) ||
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
            kind: exactTraceStartFailureAbility(ability)
              ? ("final_failure" as const)
              : ("link_bonus" as const),
            amount:
              ability.effects[0]?.kind === "increase_trace_link"
                ? ability.effects[0].amount
                : 0,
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
function exactTraceStartLinkAbility(
  a: ActivatedCardAbilityImplementation,
): boolean {
  const cost = a.costs[0],
    effect = a.effects[0];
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
    a.costs.length === 1 &&
    cost?.kind === "enter_maintenance" &&
    cost.amount === 1 &&
    Object.keys(cost).length === 2 &&
    a.effects.length === 1 &&
    effect?.kind === "increase_trace_link" &&
    Number.isSafeInteger(effect.amount) &&
    effect.amount > 0 &&
    effect.visibility === "public" &&
    Object.keys(effect).length === 3
  );
}
export function traceStartLinkBonus(trace: TraceState | undefined): number {
  return (trace?.startLinkBonuses ?? []).reduce(
    (sum, contribution) => sum + contribution.amount,
    0,
  );
}
function optionId(
  c: ReturnType<typeof installedTraceStartSources>[number],
): string {
  return `trace_start_${c.kind === "final_failure" ? "failure" : "link"}_${c.cardId}_${c.index}`;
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
  const candidates = traceStartCandidates(state);
  if (!candidates.length) return false;
  const trace = state.trace!;
  trace.status = "start_reaction";
  if (state.run) trace.startReactionRunId = state.run.runId;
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
        id: optionId(c),
        label:
          c.kind === "final_failure"
            ? `${c.title}: trashen und Trace endgültig erfolglos beenden`
            : `${c.title}: überlasten für +${c.amount} Link für diesen Trace`,
        publicLabel:
          c.kind === "final_failure"
            ? "Trace endgültig erfolglos beenden"
            : "Link für diesen Trace erhöhen",
        value: c.cardId,
        metadata: {
          cardTitle: c.title,
          sourceCardInstanceId: c.cardId,
          sourceDefinitionId: c.definitionId,
          optionKind: c.kind,
          amount: c.amount,
        },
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
    trace.startReactionRunId !== state.run?.runId ||
    choice?.side !== "runner" ||
    choice.source !== `trace_start_reaction:${trace.traceId}` ||
    choice.stateVersion !== state.stateVersion ||
    action.side !== "runner"
  )
    throw Error("trace_start_reaction_binding_invalid");
  const selected = selectedChoiceIds(player.selectedChoices)[0];
  if (selected === "pass") {
    action.payload = {
      ...(action.payload ?? {}),
      traceStep: "start_reaction",
      traceStartReactionPassed: true,
      traceId: trace.traceId,
      traceReactionTargetDefinitionId: trace.sourceDefinitionId,
    };
    trace.status = "corp_bid";
    delete trace.startReactionRunId;
    delete state.pendingChoice;
    host.resumeCorpBid();
    return;
  }
  const candidate = traceStartCandidates(state).find(
    (c) => selected === optionId(c),
  );
  if (
    !candidate ||
    !choice.options.some(
      (o) => o.id === selected && o.value === candidate.cardId,
    )
  )
    throw Error("trace_start_reaction_source_invalid");
  if (candidate.kind === "link_bonus") {
    payMaintenanceEntryCost(state, candidate.cardId);
    (trace.startLinkBonuses ??= []).push({
      sourceCardInstanceId: candidate.cardId,
      sourceDefinitionId: candidate.definitionId,
      abilityIndex: candidate.index,
      amount: candidate.amount,
    });
    action.payload = {
      ...(action.payload ?? {}),
      traceStep: "start_reaction",
      traceId: trace.traceId,
      traceStartLinkSourceCardId: candidate.cardId,
      traceStartLinkSourceDefinitionId: candidate.definitionId,
      traceReactionTargetDefinitionId: trace.sourceDefinitionId,
      traceStartLinkAmount: candidate.amount,
      traceStartLinkTotal: traceStartLinkBonus(trace),
      sourceEnteredMaintenance: true,
    };
    delete state.pendingChoice;
    if (!openRunnerTraceStartReaction(state)) {
      trace.status = "corp_bid";
      delete trace.startReactionRunId;
      host.resumeCorpBid();
    }
    return;
  }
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
    traceReactionTargetDefinitionId: trace.sourceDefinitionId,
  };
  trace.successful = false;
  host.finishUnsuccessfully(trace);
}

/** Current Runner-only capability/choice facts, not a strategic promise. */
export function traceStartReactionQuote(
  state: GameState,
  actions: readonly LegalAction[],
  side: Side,
): VisibleTraceStartReactionQuote | undefined {
  const trace = state.trace,
    choice = state.pendingChoice,
    run = state.run;
  if (
    side !== "runner" ||
    trace?.status !== "start_reaction" ||
    !choice ||
    trace.startReactionRunId !== run?.runId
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
  const successExposure: VisibleTraceStartReactionQuote["successExposure"] =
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
    schemaVersion: "trace-start-reaction-v1",
    stateVersion: state.stateVersion,
    runId: run?.runId ?? null,
    traceId: trace.traceId,
    traceSourceCardInstanceId: trace.sourceCardInstanceId,
    traceSourceDefinitionId: trace.sourceDefinitionId,
    sourceSubroutineIndex: trace.subroutineIndex ?? null,
    actionId: action.actionId,
    choiceId: choice.choiceId,
    beforeBothPayments: true,
    paidLinkBonus: traceStartLinkBonus(trace),
    automaticSuccess: automatic !== undefined,
    successExposure,
    options: traceStartCandidates(state).map((c) => ({
      optionId: optionId(c),
      sourceCardInstanceId: c.cardId,
      sourceDefinitionId: c.definitionId,
      abilityIndex: c.index,
      creditCost: 0,
      ...(c.kind === "final_failure"
        ? { kind: "final_failure" as const, trashSource: true as const }
        : {
            kind: "link_bonus" as const,
            enterMaintenance: true as const,
            amount: c.amount,
          }),
    })),
  };
}
