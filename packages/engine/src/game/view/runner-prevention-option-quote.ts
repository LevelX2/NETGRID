import { remainingEncounterIceQuote } from "./runner-run-continuation-board";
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
  payDamagePreventionCandidate,
  applyRuntimeTagPreventionCost,
  cardImplementationTagPreventionSourceForCandidate,
} from "../damage/prevention-sources";
import { eventModificationStageCandidates } from "../damage/prevention-window";
import {
  damageTypePayload,
  definitionFor,
} from "../damage/damage-runtime-context";
import { visibleCorpCard, visibleRunnerRigCardForViewer } from "./card-view";
import { visibleRunnerRig } from "./visible-runner-rig";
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
    baseDrawCount = 0,
    endsRunOnUse = false;
  if (candidate) {
    const paid =
      event.eventType === "damage"
        ? candidate.damagePreventionSurcharge === undefined
          ? applyRuntimeDamagePreventionCost(
              projected,
              candidate,
              preventedAmount,
            )
          : payDamagePreventionCandidate(projected, candidate, preventedAmount)
        : applyRuntimeTagPreventionCost(projected, candidate, preventedAmount);
    creditCost = Number(paid.paidCredits ?? 0);
    if (event.eventType === "add_tag" && id) {
      const onAvoid = cardImplementationTagPreventionSourceForCandidate(
        definitionFor(state, id),
        candidate,
      )?.onAvoid;
      if (onAvoid?.kind === "draw_cards") baseDrawCount = onAvoid.amount;
      if (onAvoid?.kind === "end_run") {
        if (!state.run) throw Error("runner_prevention_quote_run_end_unbound");
        endsRunOnUse = true;
      }
    }
  }
  const poolCreditCost = state.runner.credits - projected.runner.credits;
  if (
    projected.pendingCorpCreditGainReplacement ||
    projected.runnerCostPenaltySupportWindow ||
    (candidate?.damagePreventionSurcharge === undefined
      ? poolCreditCost !== creditCost
      : !Number.isSafeInteger(poolCreditCost) ||
        poolCreditCost < 0 ||
        poolCreditCost > creditCost)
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
  const current = currentId
    ? remainingEncounterIceQuote(state, iceView(currentId))
    : undefined;
  return {
    ...binding,
    complete: true,
    creditCost,
    poolCreditCost,
    creditsAfterSourcePayment: projected.runner.credits,
    handCountAfterSourcePayment: projected.runner.grip.length,
    maximumHandSizeAfterSourcePayment: maxHandSize(projected, "runner"),
    ...(endsRunOnUse ? { endsRunOnUse: true as const } : {}),
    baseDrawCount,
    grossDrawCount: draw.projectedGrossDrawCount,
    netDrawHandDelta: draw.projectedNetHandDelta,
    visibleDrawTaxSourceCount: draw.visibleDrawTaxSourceCount,
    runnerRig: visibleRunnerRig(projected, "runner"),
    runnerTraceSupportQuote: visibleRunnerTraceSupportQuote(projected),
    servers: projected.corp.servers.map((server) => {
      const current = view.servers.find((s) => s.id === server.id);
      if (!current) throw Error("runner_prevention_quote_server_unbound");
      const installedRoot = server.root.map((id) =>
        visibleCorpCard(projected, id, "runner", "root"),
      );
      return {
        id: server.id,
        label: current.label,
        root: server.id === "archives" ? [] : installedRoot,
        ...(server.id === "archives"
          ? { archivesInstalledRoot: installedRoot }
          : {}),
        ice: server.ice.map(iceView),
      };
    }),
    ...(current ? { currentEncounterIce: current } : {}),
  };
}
