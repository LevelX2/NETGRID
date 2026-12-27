import { markerOrderBound, validMarkerOrder } from "../run/marker-order";
import { scoredTagDamageReactions } from "./tag-receipt";
import {
  FIRST_DAMAGE_DRAW_SOURCE,
  firstDamageChoiceBound,
} from "./first-damage-rewards";
import { markerDamageId } from "./marker-result";
import { awaitingRunnerPass } from "./prevention-stages";
import { traceCounterEffectDefinitionFor } from "../trace/runner-counter-effects";
import {
  damageResolutionId,
  corpScoredMeatDamageBonus,
  scoredPdcaAgendaIds,
} from "./damage-event-resolution";
import { isChoiceSourceOf, readChoiceBindings } from "@netgrid/shared";
import { accessSourceActive } from "../access/access-source-activation";
import { CARD_DEFINITIONS_BY_ID } from "../../card-definitions";
import { cardImplementationForDefinitionId } from "../../card-implementations/registry";
import type { ExecutionFrame, GameState } from "@netgrid/shared";

/** A paid damage step can own one suspended first-damage draw. A second
 * return for that same result would repeat an already paid effect. */
function validDamageReturnOrder(stack: ExecutionFrame[]): boolean {
  if (!Array.isArray(stack)) return false;
  const [caller, draw] = stack;
  if (caller?.kind === "first_damage_draw")
    return stack.length === 1 && !("step" in caller);
  if (caller?.kind === "trash_damage_source" && "step" in caller) return false;
  if (
    caller?.kind !== "on_play_damage" &&
    caller?.kind !== "access_damage" &&
    caller?.kind !== "run_start_damage" &&
    caller?.kind !== "trash_damage_source"
  )
    return false;
  if (caller.kind !== "trash_damage_source" && caller.step === "finish_damage")
    return stack.length === 1;
  return (
    (caller.kind === "trash_damage_source" ||
      caller.step === "continue_effects") &&
    (stack.length === 1 ||
      (stack.length === 2 &&
        draw?.kind === "first_damage_draw" &&
        draw.damageId === caller.damageId))
  );
}

function markerWindowMatches(state: GameState) {
  const {
    eventModificationWindow: modification,
    replacementWindow: replacement,
    imminentEvent: event,
    pendingChoice: choice,
  } = state;
  if (event && choice && isChoiceSourceOf(choice.source, "damage_replacement")) {
    const binding = readChoiceBindings(choice.source, "damage_replacement");
    const id = binding?.sourceCardId;
    const amount = event.payload.amount;
    return (
      !modification && !replacement && !!id &&
      binding.eventId === event.eventId &&
      scoredPdcaAgendaIds(state)[0] === id &&
      state.activeSide === "corp" && choice.side === "corp" &&
      event.payload.pdcaReturnPhase === state.phase &&
      event.payload.pdcaReturnTimingPoint === state.timingPoint &&
      event.payload.pdcaReturnActiveSide === "runner" &&
      event.modificationWindowId === state.stateVersion &&
      choice.stateVersion === state.stateVersion &&
      choice.choiceId === `damage_replacement_${state.stateVersion}_${id}` &&
      choice.presentationKey === "pdca_damage_replacement" &&
      choice.minSelections === 1 && choice.maxSelections === 1 &&
      typeof amount === "number" &&
      Array.isArray(choice.options) && choice.options.length === amount + 1 &&
      choice.options.every((option, i) =>
        option?.id === `replace_${id}_${i}` && option.value === String(i) &&
        option.metadata?.amount === i)
    );
  }
  const window = modification ?? replacement;
  if (
    !event ||
    !choice ||
    !window ||
    (modification && replacement) ||
    window.eventType !== "damage" ||
    window.windowId !== event.modificationWindowId ||
    window.createdAtStateVersion !== window.windowId ||
    window.windowId !== state.stateVersion ||
    choice.stateVersion !== state.stateVersion
  )
    return false;
  if (modification) {
    const active = awaitingRunnerPass(modification)
      ? undefined
      : modification.candidates[0];
    return (
      modification.eventId === event.eventId &&
      modification.side === (active ? active.controller : "runner") &&
      modification.kind === (active ? active.kind : "prevent") &&
      choice.side === modification.side &&
      choice.source === `v120.event_modification.${modification.kind}` &&
      choice.choiceId === `v120_choice_${modification.windowId}`
    );
  }
  return (
    replacement &&
    replacement.originalEventId === event.eventId &&
    choice.side ===
      (replacement.candidates.length
        ? replacement.candidates[0]!.controller
        : "runner") &&
    choice.source === "v121.replacement.damage" &&
    choice.choiceId === `v121_choice_${replacement.windowId}`
  );
}

function sameOrder(left: readonly string[], right: readonly string[]) {
  return (
    Array.isArray(left) &&
    Array.isArray(right) &&
    left.length === right.length &&
    left.every((id, i) => id === right[i])
  );
}

function tagRewardError(
  state: GameState,
  rewards: GameState["pendingFirstDamageRewards"],
) {
  const parent = rewards?.tagReturn;
  const active = state.pendingTagDamageReactions;
  const event = state.imminentEvent;
  if (!active && event?.eventType === "damage" &&
      typeof event.payload?.damageId === "string" &&
      event.payload.damageId.endsWith(".first_runner_tag"))
    return "tag_damage_return_unbound";
  if (!parent && !active) return;
  // A parked tag reaction resumes its own draw/continuation. It never
  // authorizes a second return through a turn boundary.
  if (parent && rewards.resumeTurn !== undefined)
    return "tag_damage_turn_return_invalid";
  // PDCA borrows priority, leaving the caller's phase and timing intact.
  // A tag hit can interrupt a marker without being the marker hit itself.
  if (active && isChoiceSourceOf(state.pendingChoice?.source, "damage_replacement") &&
      (event?.payload.pdcaReturnPhase !== state.phase ||
       event.payload.pdcaReturnTimingPoint !== state.timingPoint))
    return "tag_damage_pdca_return_invalid";
  const resolving = active?.resolving;
  const sourceCardId = parent?.sourceCardId ?? resolving?.sourceCardId;
  const remaining = parent ? parent.remaining : active?.remaining;
  const draw = parent ? parent.draw : state.runnerDrawSequence;
  const tax = parent ? parent.continuation : state.pendingAddTagContinuation;
  if (
    !state.pendingChoice ||
    !sourceCardId ||
    (parent &&
      (active ||
        parent.callerKind !== (tax?.kind ?? "none") ||
        (!rewards?.drawing &&
          state.pendingChoice.source !== FIRST_DAMAGE_DRAW_SOURCE) ||
        !rewards?.damageId.endsWith(`.${sourceCardId}.first_runner_tag`))) ||
    (active &&
      (!resolving ||
        event?.eventType !== "damage" ||
        event.controller !== "corp" || event.affectedSide !== "runner" ||
        event.source?.kind !== "card" ||
        event.source.instanceId !== resolving.sourceCardId ||
        event.source.definitionId !== resolving.sourceDefinitionId ||
        event.payload?.source !== `scored_agenda:${sourceCardId}` ||
        event.payload.damageType !== resolving.damageType ||
        event.payload.amount !== resolving.amount ||
        !Array.isArray(event.payload.randomSource) ||
        event.payload.randomSource.length !== 2 ||
        event.payload.randomSource[0] !== "c" ||
        event.payload.randomSource[1] !== resolving.sourceDefinitionId ||
        event.payload.damageId !== resolving.damageId ||
        typeof resolving.damageId !== "string" ||
        !resolving.damageId.endsWith(`.${sourceCardId}.first_runner_tag`))) ||
    state.runnerTagReceiptTurnSerial !== state.turnSerial ||
    !Array.isArray(remaining)
  )
    return "tag_damage_return_unbound";
  const scored = scoredTagDamageReactions(state);
  const position = scored.findIndex((r) => r.sourceCardId === sourceCardId);
  if (
    position < 0 ||
    (resolving &&
      (resolving.sourceDefinitionId !== scored[position]!.sourceDefinitionId ||
        resolving.damageType !== scored[position]!.damageType ||
        !Number.isSafeInteger(resolving.amount) ||
        resolving.amount <= 0 ||
        resolving.amount > scored[position]!.amount)) ||
    remaining.length !== scored.length - position - 1 ||
    remaining.some((r, i) => {
      const expected = scored[position + i + 1]!;
      return (
        !r ||
        r.sourceCardId !== expected.sourceCardId ||
        r.sourceDefinitionId !== expected.sourceDefinitionId ||
        r.amount !== expected.amount ||
        r.damageType !== expected.damageType
      );
    })
  )
    return "tag_damage_return_source_mismatch";
  if (tax?.kind === "runner_draw_tax" || draw) {
    if (
      !draw ||
      tax?.kind !== "runner_draw_tax" ||
      !tax.receiptPublished ||
      tax.receiptPublished.remainingDrawCount !== draw.remainingDrawCount ||
      tax.receiptPublished.tagsAdded !== draw.drawTaxTagsAdded ||
      !sameOrder(draw.drawnCardIds, tax.receiptPublished.drawnCardIds) ||
      !sameOrder(
        draw.currentDrawTaxSourceIds,
        tax.receiptPublished.taxSources,
      ) ||
      !draw.originActionId ||
      draw.sequenceId !== tax.sequenceId ||
      !Number.isSafeInteger(draw.sequenceId) ||
      draw.sequenceId <= 0 ||
      (parent && draw.sequenceId === state.runnerDrawSequence?.sequenceId) ||
      !Number.isSafeInteger(tax.sourceIndex) ||
      tax.sourceIndex < 0 ||
      draw.currentDrawTaxSourceIndex !== tax.sourceIndex + 1 ||
      draw.currentDrawTaxSourceIds?.[tax.sourceIndex] !== tax.sourceCardId ||
      !state.cardInstances[tax.sourceCardId]?.rezzed ||
      !Array.isArray(draw.drawnCardIds) ||
      !draw.drawnCardIds.length ||
      !Number.isSafeInteger(draw.remainingDrawCount) ||
      draw.remainingDrawCount < 0 ||
      !Number.isSafeInteger(draw.drawTaxTagsAdded) ||
      draw.drawTaxTagsAdded < 1
    )
      return "tag_damage_tax_return_invalid";
  }
}

/** Check the specific answered window before it is consumed, or at import. */
export function damageExecutionBindingError(
  state: GameState,
): string | undefined {
  const stack = state.executionStack;
  const rewards = state.pendingFirstDamageRewards;
  for (const owner of [
    state.pendingRunEndCreditRewards,
    state.pendingMaintenanceEntryCreditRewards,
  ]) {
    const saved = owner?.suspendedChoice;
    if (
      saved?.source === FIRST_DAMAGE_DRAW_SOURCE &&
      (owner?.returnActiveSide !== "runner" ||
        saved.stateVersion > state.stateVersion ||
        !firstDamageChoiceBound(state, saved, saved.stateVersion))
    )
      return "first_damage_suspended_choice_invalid";
  }
  const issue = tagRewardError(state, rewards);
  if (issue) return issue;
  const marker = stack?.[0];
  const waiting = state.run?.startDamage;
  if (isChoiceSourceOf(state.pendingChoice?.source, "corp_run_start.marker_order"))
    return markerOrderBound(state) ? undefined : "run_start_marker_order_invalid";
  if (marker?.kind === "run_start_damage") {
    const run = state.run;
    const rule = traceCounterEffectDefinitionFor(marker.counterType);
    if (
      !waiting ||
      !run ||
      !rule?.runStart ||
      run.runId !== marker.runId ||
      state.turnSerial !== marker.turnSerial ||
      state.phase !== "run" ||
      run.phase !== "approach_ice" ||
      run.successful ||
      run.approachedIceId ||
      run.endAfterPrevention?.sourceDefinitionId !== marker.endSource ||
      run.accessedCardId ||
      (run.endAfterPrevention &&
        (marker.endSource === undefined ||
          run.endAfterPrevention.runId !== marker.runId)) ||
      marker.sourceDefinitionId !== rule.sourceDefinitionId ||
      waiting.damageId !== marker.damageId ||
      !validMarkerOrder(waiting.order) ||
      !Number.isSafeInteger(marker.ordinal) ||
      marker.ordinal < 1 ||
      !waiting.order.some(
        (x) =>
          x.counterType === marker.counterType && x.count >= marker.ordinal &&
          (x.completed ?? 0) + 1 === marker.ordinal,
      ) ||
      marker.damageId !==
        markerDamageId(
          marker.runId,
          marker.counterType,
          marker.ordinal,
          waiting.order,
        ) ||
      "sourceCardId" in marker ||
      "result" in marker ||
      !state.pendingChoice
    )
      return "run_start_damage_binding_invalid";
    if (
      marker.step === "continue_effects" &&
      (waiting.windowAmount !== undefined ||
        rewards?.resumeTurn !== undefined ||
        (!rewards?.drawing &&
          state.pendingChoice.source !== FIRST_DAMAGE_DRAW_SOURCE))
    )
      return "run_start_damage_reaction_invalid";
    if (marker.step === "finish_damage") {
      const event = state.imminentEvent;
      if (
        rewards ||
        event?.eventType !== "damage" ||
        event.source?.kind !== "game_rule" ||
        event.source.instanceId !== undefined ||
        event.source.definitionId !== marker.sourceDefinitionId ||
        event.payload?.source !== `counter:${marker.sourceDefinitionId}` ||
        event.payload.damageType !==
          (rule.runStart.damageType === "brain" ? "core" : "net") ||
        event.payload.damageId !== marker.damageId ||
        event.controller !== "corp" ||
        event.affectedSide !== "runner" ||
        event.payload.markerOrdinal !== marker.ordinal ||
        event.payload.amount !== waiting.windowAmount ||
        !Number.isSafeInteger(waiting.windowAmount) ||
        waiting.windowAmount! <= 0 ||
        !Array.isArray(event.payload.randomSource) ||
        event.payload.randomSource.length !== 2 ||
        event.payload.randomSource[0] !== "c" ||
        event.payload.randomSource[1] !== marker.sourceDefinitionId ||
        !markerWindowMatches(state) ||
        (state.replacementWindow &&
          event.payload.amount !== rule.runStart.amountPerCounter)
      )
        return "run_start_damage_event_invalid";
    }
  } else if (
    waiting ||
    (state.imminentEvent?.eventType === "damage" &&
      String(state.imminentEvent.payload?.source).startsWith("counter:"))
  )
    return "run_start_damage_caller_missing";
  // A turn boundary is a real caller. Neither the current phase nor a
  // standalone draw proves that the interrupted work includes a turn change.
  const last = state.eventLog.at(-1);
  const turn = last?.firstDamageTurnReturn;
  if (
    rewards?.resumeTurn !== turn?.resumeTurn ||
    (turn && (!rewards ||
      last?.stateVersionAfter !== state.stateVersion ||
      turn.damageId !== rewards.damageId ||
      turn.turnSerial !== rewards.turnSerial ||
      rewards.returnTo !== "standalone"))
  )
    return "first_damage_turn_return_invalid";
  if (rewards) {
    if (
      !Array.isArray(rewards.remaining) ||
      !Array.isArray(rewards.sourceOrder) ||
      !Number.isSafeInteger(rewards.answered) ||
      rewards.answered < 0 ||
      rewards.remaining.length + rewards.answered !==
        rewards.sourceOrder.length ||
      (rewards.drawing &&
        rewards.sourceOrder[rewards.answered - 1] !==
          rewards.drawing.sourceCardId) ||
      (stack !== undefined && !Array.isArray(stack))
    )
      return "first_damage_reward_order_invalid";
    const child = stack?.at(-1);
    const drawing = rewards.drawing;
    if (
      (child?.kind === "first_damage_draw") !== !!drawing ||
      (drawing &&
        (child?.kind !== "first_damage_draw" ||
          child.sourceCardId !== drawing.sourceCardId ||
          child.drawnCount !== drawing.drawnCount ||
          child.drawSequenceId !== drawing.drawSequenceId ||
          state.cardInstances[child.sourceCardId]?.definitionId !==
            child.sourceDefinitionId ||
          cardImplementationForDefinitionId(child.sourceDefinitionId)
            ?.firstDamageReward?.effect.amount !== child.amount))
    )
      return "first_damage_draw_child_invalid";
    const choice = state.pendingChoice;
    if (
      choice?.source === FIRST_DAMAGE_DRAW_SOURCE &&
      !firstDamageChoiceBound(state, choice, state.stateVersion)
    )
      return "first_damage_reward_source_invalid";
    if (
      rewards.turnSerial !== state.turnSerial ||
      state.firstRunnerDamageThisTurn?.turnSerial !== state.turnSerial ||
      rewards.damageId !== state.firstRunnerDamageThisTurn?.damageId ||
      rewards.remaining.some(
        (reward, i, list) =>
          !reward ||
          rewards.sourceOrder[rewards.answered + i] !== reward.sourceCardId ||
          (i > 0 && list[i - 1]!.sourceCardId >= reward.sourceCardId) ||
          (drawing && drawing.sourceCardId >= reward.sourceCardId) ||
          state.cardInstances[reward.sourceCardId]?.definitionId !==
            reward.sourceDefinitionId ||
          cardImplementationForDefinitionId(reward.sourceDefinitionId)
            ?.firstDamageReward?.effect.amount !== reward.amount,
      )
    )
      return "first_damage_reward_order_invalid";

    const first = stack?.[0];
    const caller =
      first && first.kind !== "first_damage_draw"
        ? first.kind
        : rewards.tagReturn
          ? rewards.tagReturn.continuation?.kind === "runner_draw_tax"
            ? "draw_tax_damage"
            : "tag_damage"
          : "standalone";
    if (rewards.returnTo !== caller) return "execution_return_order_invalid";
  }
  if (stack === undefined) return;
  if (!validDamageReturnOrder(stack)) return "execution_return_order_invalid";
  const caller = stack[0]!;
  if (caller.kind === "run_start_damage" && caller.step === "finish_damage")
    return;
  if (caller.kind === "trash_damage_source") {
    const source = state.cardInstances[caller.sourceCardId];
    const rule = cardImplementationForDefinitionId(
      caller.sourceDefinitionId,
    )?.uniqueDirectLongtail;
    if (
      !source ||
      source.definitionId !== caller.sourceDefinitionId ||
      rule?.kind !== "tag_threshold_meat_damage_asset" ||
      !rule.trashSourceOnSuccess ||
      caller.origin?.source !== caller.sourceCardId ||
      !Number.isSafeInteger(caller.origin.expiresAtStateVersion) ||
      caller.origin.expiresAtStateVersion < 0 ||
      caller.origin.expiresAtStateVersion >= state.stateVersion ||
      caller.damageId !==
        damageResolutionId(
          { stateVersion: caller.origin.expiresAtStateVersion },
          caller.sourceDefinitionId,
        ) ||
      (!state.pendingFirstDamageRewards && stack.length !== 1) ||
      !state.pendingChoice
    )
      return "damage_trash_source_unbound";
    if (!state.pendingFirstDamageRewards && state.imminentEvent) {
      const { damageType, amount } = state.imminentEvent.payload;
      // Only the original replacement precedes modifications. A prevention
      // answer or PDCA can refer to an already reduced packet.
      if (
        damageType !== rule.damageType ||
        (state.replacementWindow &&
          amount !== rule.damageAmount + corpScoredMeatDamageBonus(state))
      )
        return "damage_trash_packet_mismatch";
    }
    if (!state.pendingFirstDamageRewards && !state.imminentEvent) {
      if (
        !isChoiceSourceOf(
          state.pendingChoice.source,
          "hidden_resource.post_meat_damage",
        )
      )
        return "damage_trash_window_missing";
      return;
    }
  }
  if (caller.kind === "access_damage") {
    const run = state.run;
    const source = state.cardInstances[caller.sourceCardId];
    if (
      !run ||
      run.phase !== "access" ||
      run.runId !== caller.runId ||
      run.accessedCardId !== caller.sourceCardId ||
      !source ||
      source.definitionId !== caller.sourceDefinitionId ||
      source.zone.side !== "corp" ||
      (source.zone.zone === "serverRoot" ? "installed" : source.zone.zone) !==
        caller.accessZone ||
      !Number.isSafeInteger(caller.effectIndex) ||
      caller.effectIndex < 0 ||
      !Number.isSafeInteger(caller.damageStepIndex) ||
      caller.damageStepIndex < 0 ||
      caller.nextStepIndex !== caller.damageStepIndex + 1 ||
      !Number.isSafeInteger(caller.paidCredits) ||
      caller.paidCredits < 0
    )
      return "access_damage_binding_invalid";
    const effect = cardImplementationForDefinitionId(caller.sourceDefinitionId)
      ?.accessEffects?.[caller.effectIndex];
    const step = effect?.effects[caller.damageStepIndex];
    const cost = effect?.cost;
    const definition = CARD_DEFINITIONS_BY_ID[caller.sourceDefinitionId];
    if (
      !effect ||
      !definition ||
      !accessSourceActive(source, definition, effect, caller.accessZone) ||
      !effect.sourceZones.includes(caller.accessZone) ||
      effect.ignoreIfAccessedFrom?.includes(caller.accessZone) ||
      (step?.kind !== "damage" &&
        step?.kind !== "damage_with_runner_prevention_surcharge" &&
        step?.kind !== "damage_from_source_advancement_counters") ||
      (caller.step === "finish_damage" &&
        state.imminentEvent?.payload.damageType !== step.damageType) ||
      (caller.step === "continue_effects" &&
        caller.nextStepIndex >= effect.effects.length)
    )
      return "access_damage_step_invalid";
    if (
      cost?.kind === "corp_may_pay_credits" &&
      cost.repeat === "per_damage_increment"
    ) {
      const units = caller.paidCredits / cost.amount;
      if (
        !Number.isSafeInteger(units) ||
        units < 1 ||
        step.kind !== "damage" ||
        typeof step.amount !== "number" ||
        state.imminentEvent?.payload.ambushPaidDamage !== units * step.amount
      )
        return "access_damage_package_mismatch";
    } else if (
      caller.paidCredits !==
      (cost?.kind === "corp_may_pay_credits" ? cost.amount : 0)
    )
      return "access_damage_payment_mismatch";
  }
  if (
    caller.kind === "trash_damage_source"
      ? !state.pendingFirstDamageRewards
      : caller.kind !== "run_start_damage" &&
        caller.kind !== "first_damage_draw" &&
        caller.step === "finish_damage"
  ) {
    const event = state.imminentEvent;
    if (
      event?.eventType !== "damage" ||
      event.payload.damageId !== caller.damageId ||
      event.source.definitionId !== caller.sourceDefinitionId ||
      !("sourceCardId" in caller) ||
      event.source.instanceId !== caller.sourceCardId
    )
      return "execution_damage_window_mismatch";
    return;
  }
  if (
    !caller.damageId ||
    caller.damageId !== state.pendingFirstDamageRewards?.damageId ||
    caller.damageId !== state.firstRunnerDamageThisTurn?.damageId
  )
    return "execution_damage_reward_mismatch";
  const frame = stack.at(-1)!;
  if (frame.kind !== "first_damage_draw") return;
  // A child draw can park the original draw until tag avoidance ends.
  const sequence =
    state.tagAvoidanceDrawFrames?.find((f) => f.parentDrawSequence)
      ?.parentDrawSequence ?? state.runnerDrawSequence;
  if (
    sequence?.sequenceId !== frame.drawSequenceId ||
    (sequence && frame.drawnCount !== sequence.drawnCardIds.length)
  )
    return "first_damage_draw_sequence_mismatch";
}
