import type {
  ChoiceOption,
  ChoiceRequest,
  GameState,
  PlayerView,
  RunnerPreventionOptionQuote,
} from "@netgrid/shared";
import { cloneGameStateForAction } from "../apply-action-state";
import {
  applyRuntimeDamagePreventionCost,
  applyRuntimeTagPreventionCost,
  cardImplementationTagPreventionSourceForCandidate,
} from "../damage/prevention-sources";
import { eventModificationStageCandidates } from "../damage/prevention-window";
import {
  damageTypePayload,
  definitionFor,
} from "../damage/damage-runtime-context";
import { visibleCorpCard, visibleRunnerRigCardForViewer } from "./card-view";
import { visibleEffectiveIceRunQuote } from "./visible-run-quote";
import { runnerDirectDrawProjectionPayload } from "../../ability-engine/runner-draw-projection";
import { maxHandSize } from "../../ability-engine/effective-values";
import { visibleRunnerTraceSupportQuote } from "./visible-runner-trace-support-quote";

export function runnerPreventionOptionQuote(
  state: GameState,
  choice: ChoiceRequest,
  option: ChoiceOption,
  view: PlayerView,
): RunnerPreventionOptionQuote | undefined {
  const event = state.imminentEvent,
    window = state.eventModificationWindow;
  if (
    (!state.run && event?.eventType !== "damage") ||
    view.side !== "runner" ||
    choice.side !== "runner" ||
    ![
      "v120.event_modification.prevent",
      "v120.event_modification.avoid",
    ].includes(choice.source) ||
    !event ||
    !window ||
    window.side !== "runner" ||
    !["damage", "add_tag"].includes(event.eventType) ||
    option.selectable === false
  )
    return;
  if (
    state.pendingChoice !== choice ||
    choice.stateVersion !== state.stateVersion
  )
    throw Error("runner_prevention_quote_choice_unbound");
  const pass = option.id === "pass";
  const candidate = pass
    ? undefined
    : eventModificationStageCandidates(window).find(
        (c) =>
          option.id === c.candidateId ||
          (c.selectablePreventAmount === true &&
            option.id ===
              `${c.candidateId}__prevent_amount_${option.metadata?.amount}`),
      );
  const packetAmount = Number(event.payload.amount);
  const preventedAmount = pass ? 0 : Number(option.metadata?.amount);
  if (
    !Number.isSafeInteger(packetAmount) ||
    packetAmount < 1 ||
    !Number.isSafeInteger(preventedAmount) ||
    preventedAmount < 0 ||
    preventedAmount > packetAmount ||
    (!pass &&
      (!candidate ||
        candidate.kind !==
          (event.eventType === "damage" ? "prevent" : "avoid")))
  )
    throw Error("runner_prevention_quote_option_unbound");
  const id = candidate?.sourceRef.instanceId;
  const source = id ? state.cardInstances[id] : undefined;
  const binding = {
    schemaVersion: 1 as const,
    context: "after_source_payment_before_packet_or_responses" as const,
    assumption: "current_board_sources_only" as const,
    choiceId: choice.choiceId,
    choiceSource: choice.source,
    optionId: option.id,
    stateVersion: state.stateVersion,
    eventType: event.eventType as "damage" | "add_tag",
    ...(event.eventType === "damage"
      ? { damageType: damageTypePayload(event) }
      : {}),
    packetAmount,
    preventedAmount,
    sourceCardInstanceId: id ?? null,
    sourceDefinitionId: source?.definitionId ?? null,
    sourceBeforePayment: id
      ? visibleRunnerRigCardForViewer(state, id, "runner")
      : null,
    sourceIndex:
      candidate?.preventionSourceIndex ??
      candidate?.tagPreventionSourceIndex ??
      null,
  };
  const projected = cloneGameStateForAction(state);
  let creditCost = 0,
    baseDrawCount = 0;
  if (candidate) {
    const paid =
      event.eventType === "damage"
        ? applyRuntimeDamagePreventionCost(
            projected,
            candidate,
            preventedAmount,
          )
        : applyRuntimeTagPreventionCost(projected, candidate, preventedAmount);
    creditCost = Number(paid.paidCredits ?? 0);
    if (event.eventType === "add_tag" && id)
      baseDrawCount =
        cardImplementationTagPreventionSourceForCandidate(
          definitionFor(state, id),
          candidate,
        )?.onAvoid?.amount ?? 0;
  }
  if (
    projected.pendingCorpCreditGainReplacement ||
    projected.runnerCostPenaltySupportWindow ||
    projected.runner.credits !== state.runner.credits - creditCost
  )
    return {
      ...binding,
      complete: false,
      reason: "source_payment_response_required",
    };
  const draw = runnerDirectDrawProjectionPayload(projected, [baseDrawCount]);
  const iceView = (cardId: string) => {
    const card = visibleCorpCard(projected, cardId, "runner", "ice");
    const quote = visibleEffectiveIceRunQuote(projected, cardId, card);
    return { ...card, ...(quote ? { effectiveRunQuote: quote } : {}) };
  };
  const currentId =
    view.run?.phase === "encounter_ice"
      ? view.run.encounteredIce?.instanceId
      : undefined;
  const current = currentId ? iceView(currentId) : undefined;
  if (current?.effectiveRunQuote) {
    if (!state.run) throw Error("runner_prevention_quote_encounter_unbound");
    const resolved = new Set([
      ...state.run.resolvedSubroutineIndexes,
      ...state.run.brokenSubroutineIndexes,
      ...(state.run.ignoredSubroutineIndexes ?? []),
    ]);
    current.effectiveRunQuote = {
      ...current.effectiveRunQuote,
      subroutines: current.effectiveRunQuote.subroutines.filter(
        (_, index) => !resolved.has(index),
      ),
    };
  }
  return {
    ...binding,
    complete: true,
    creditCost,
    poolCreditCost: creditCost,
    creditsAfterSourcePayment: projected.runner.credits,
    handCountAfterSourcePayment: projected.runner.grip.length,
    maximumHandSizeAfterSourcePayment: maxHandSize(projected, "runner"),
    baseDrawCount,
    grossDrawCount: draw.projectedGrossDrawCount,
    netDrawHandDelta: draw.projectedNetHandDelta,
    visibleDrawTaxSourceCount: draw.visibleDrawTaxSourceCount,
    runnerRig: [
      ...projected.runner.rig.programs,
      ...projected.runner.rig.hardware,
      ...projected.runner.rig.resources,
    ].map((id) => visibleRunnerRigCardForViewer(projected, id, "runner")),
    runnerTraceSupportQuote: visibleRunnerTraceSupportQuote(projected),
    servers: projected.corp.servers.map((server) => {
      const current = view.servers.find((s) => s.id === server.id);
      if (!current) throw Error("runner_prevention_quote_server_unbound");
      return {
        id: server.id,
        label: current.label,
        root: server.root.map((id) =>
          visibleCorpCard(projected, id, "runner", "root"),
        ),
        ice: server.ice.map(iceView),
      };
    }),
    ...(current ? { currentEncounterIce: current } : {}),
  };
}
