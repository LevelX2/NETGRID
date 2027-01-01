import { moveCard } from "../state/move-card";
import { isPublicTrashTarget } from "../state/hosted-programs";
import { captureRigTrash } from "../access/rig-trash-receipt";
import { CARD_DEFINITIONS_BY_ID } from "../../card-definitions";
import { publicCounterMutation } from "../../mechanics/public-counter-mutations";
import { recordMarkerResult } from "./marker-result";
import { discardRunAtGameEnd } from "../../mechanics/discard-run-at-game-end";
import {
  deferResidualRunnerDamage,
  recordDeferredDamageRepayment,
  type DeferredDamageDebt,
} from "./turn-end-deferred-damage";
import { recordRunnerTakenDamagePoint } from "./known-damage-point-order";
import {
  recordRunnerCorpTrashProhibition,
  runnerCorpTrashProhibition,
} from "../install/runner-corp-trash-prohibition";
import {
  finishRunnerStackRecall,
  RUNNER_STACK_RECALL_TRASH,
} from "../state/runner-stack-recall";
import { recordDamageLosses } from "./damage-losses";
import { recordRunnerOwnDepartureDamageReceipt } from "./runner-own-departure-damage-receipts";
import { runIgnoresNetCoreDamage } from "../run/trode-set";
import {
  CORP_HARDWARE_THEN_DAMAGE,
  completeHardwareTrashForDamage,
} from "../play/corp-hardware-trash-damage";
import {
  finishRunnerPublicZoneDisruption,
  RUNNER_PUBLIC_ZONE_RESOURCE_TRASH,
} from "../state/runner-public-zone-operation";
import type {
  CardDefinitionId,
  CardInstanceId,
  DamageType,
  DamageRandomSource,
  GameState,
  ImminentEvent,
  LegalAction,
  PlayerAction,
  Phase,
  Side,
  TimingPointId,
} from "@netgrid/shared";
import {
  isCardDefinitionId,
  isDamageRandomSource,
  RandomPurposeCode,
  bindChoiceSource,
  isChoiceSourceOf,
  readChoiceBindings,
} from "@netgrid/shared";
import { selectedChoiceIds } from "../choices/choice-validation";
import { recordRunnerReceivedTags } from "./tag-receipt";
import {
  recordFirstRunnerDamage,
  openFirstDamageReward,
} from "./first-damage-rewards";
import { maxHandSize } from "../../ability-engine/effective-values";
import { cardImplementationForDefinitionId } from "../../card-implementations/registry";
import {
  credits,
  assertPositiveIntegerAmount,
  damageTypePayload,
  definitionFor,
  mustArrayValue,
  mustInstance,
  nextRandom,
  numberPayload,
  recordRunnerDamageDuringCurrentAction,
  requireDamageCoreHost,
  scoredAgendaKindForDefinition,
  scoredCorpAgendaIds,
  stringPayload,
  trashRunnerInstalledCardToHeap,
  trashRunnerInstalledCardsToHeapBatch,
  runnerInstalledCardIds,
  type DamageSummary,
} from "./damage-runtime-context";

export function doDamage(
  state: GameState,
  request: {
    damageId: string;
    damageType: DamageType;
    amount: number;
    source: string | CardDefinitionId;
    randomSource: DamageRandomSource;
    runnerActionOrdinal?: number;
  },
): DamageSummary {
  if (!isDamageRandomSource(request.randomSource))
    throw new Error("runtime_damage_random_source_missing");
  // Dieser Finalresolver zieht sofort Zufall. Fenster müssen vor dem Aufruf
  // vollständig abgearbeitet sein, damit Replay und RandomCounter stabil bleiben.
  assertPositiveIntegerAmount(request.amount);
  if (runIgnoresNetCoreDamage(state, request.damageType))
    return {
      damageType: request.damageType,
      amount: 0,
      cardsTrashed: 0,
      flatline: false,
      ignoredRunDamage: request.amount,
    };
  recordRunnerTakenDamagePoint(state, request.damageType);
  const runnerGripBefore = state.runner.grip.length;
  const cardsToTrash = Math.min(request.amount, runnerGripBefore);
  const available = state.runner.grip.slice();
  const selected: CardInstanceId[] = [];
  for (let index = 0; index < cardsToTrash; index += 1) {
    const value = nextRandom(state, [
      RandomPurposeCode.DamageSelection,
      request.damageType === "net" ? 0 : request.damageType === "meat" ? 1 : 2,
      request.randomSource,
      request.amount,
      index,
    ]);
    const selectedIndex = Math.floor(value * available.length);
    const cardId = mustArrayValue(
      available,
      selectedIndex,
      "Damage-Auswahl fehlt.",
    );
    available.splice(selectedIndex, 1);
    selected.push(cardId);
  }

  for (const cardId of selected) {
    moveCard(state, cardId, { side: "runner", zone: "heap" }, { faceup: true, rezzed: true });
  }

  const summary: DamageSummary = {
    damageType: request.damageType,
    amount: request.amount,
    cardsTrashed: selected.length,
    flatline: request.amount > runnerGripBefore,
    runnerGripBefore,
    runnerGripAfter: state.runner.grip.length,
  };
  if (summary.flatline) {
    state.winner = "corp";
    state.gameEndReason = "flatline";
    state.phase = "game_over";
    state.timingPoint = "game.checkpoint";
    state.activeSide = "corp";
    discardRunAtGameEnd(state);
    recordFirstRunnerDamage(state, request.damageId);
    return summary;
  }

  recordDamageLosses(state, selected.map(id => mustInstance(state.cardInstances, id).definitionId));
  if (request.damageType === "core") {
    state.runner.coreDamage += request.amount;
    summary.coreDamageAfter = state.runner.coreDamage;
    summary.runnerMaxHandSizeAfter = maxHandSize(state, "runner");
  }
  recordRunnerDamageDuringCurrentAction(state, request.runnerActionOrdinal);
  recordFirstRunnerDamage(state, request.damageId);
  if (request.damageType === "meat" && selected.length > 0 && !state.winner)
    requireDamageCoreHost().reactions?.openPostMeatDamageReactionWindow(
      state,
      summary,
    );
  openFirstDamageReward(state);
  return summary;
}

export function damageResolutionId(
  state: Pick<GameState, "stateVersion">,
  source: string | CardDefinitionId,
  variant?: string,
): string {
  return `damage.${state.stateVersion}.${source}${variant ? `.${variant}` : ""}`;
}

function isCorpDamageSource(event: ImminentEvent): boolean {
  const source = stringPayload(event, "source");
  if (source.startsWith("operation:")) {
    const id = event.source.definitionId;
    return event.controller === "corp" && id !== undefined &&
      source === `operation:${id}` && CARD_DEFINITIONS_BY_ID[id]?.side === "corp";
  }
  if (source.startsWith("counter:")) {
    const id = event.source.definitionId;
    return (
      event.controller === "corp" &&
      event.source.kind === "game_rule" &&
      id !== undefined &&
      source === `counter:${id}` &&
      CARD_DEFINITIONS_BY_ID[id]?.side === "corp" &&
      !!cardImplementationForDefinitionId(id)?.runnerCounterEffects?.some(
        effect => effect.runStart,
      )
    );
  }
  return (
    source.includes("corp") ||
    source.startsWith("scored_agenda:") ||
    source.startsWith("trace:") ||
    source.startsWith("subroutine:") ||
    source.startsWith("ice:") ||
    source.startsWith("asset:")
  );
}

export function scoredPdcaAgendaIds(state: GameState): CardInstanceId[] {
  return state.corp.scoreArea
    .slice()
    .sort()
    .filter((cardId) => {
      const definition = definitionFor(state, cardId);
      return (
        scoredAgendaKindForDefinition(definition) ===
        "corp_damage_replacement_pdca_action_counter"
      );
    });
}

export function pdcaEventWithReturnContext(
  state: GameState,
  event: ImminentEvent,
): ImminentEvent {
  return {
    ...event,
    modificationWindowId: state.stateVersion + 1,
    payload: {
      ...event.payload,
      pdcaReturnPhase: state.phase,
      pdcaReturnTimingPoint: state.timingPoint,
      pdcaReturnActiveSide: state.activeSide,
    },
  };
}

export function restorePdcaReturnContext(
  state: GameState,
  event: ImminentEvent,
): void {
  if (state.winner || state.phase === "game_over") return;
  const phase = event.payload.pdcaReturnPhase;
  const timingPoint = event.payload.pdcaReturnTimingPoint;
  const activeSide = event.payload.pdcaReturnActiveSide;
  if (!isPhase(phase) || !isTimingPointId(timingPoint) || !isSide(activeSide))
    return;
  state.phase = phase;
  state.timingPoint = timingPoint;
  if (state.pendingFirstDamageRewards) {
    state.pendingFirstDamageRewards.returnActiveSide = activeSide;
    state.activeSide = state.pendingChoice?.side ?? activeSide;
  } else {
    state.activeSide = activeSide;
  }
}

export function isPhase(value: unknown): value is Phase {
  return (
    value === "setup" ||
    value === "corp_draw_phase" ||
    value === "corp_action_phase" ||
    value === "corp_discard_phase" ||
    value === "runner_action_phase" ||
    value === "runner_discard_phase" ||
    value === "run" ||
    value === "game_over"
  );
}

export function isTimingPointId(value: unknown): value is TimingPointId {
  return (
    value === "setup.mulligan.runner" ||
    value === "setup.mulligan.corp" ||
    value === "corp_draw.mandatory_draw" ||
    value === "corp_action.main" ||
    value === "corp_discard.select_cards" ||
    value === "corp_discard.complete" ||
    value === "runner_action.main" ||
    value === "runner_discard.flatline_check" ||
    value === "runner_discard.select_cards" ||
    value === "runner_discard.complete" ||
    value === "run.approach_ice" ||
    value === "run.encounter_ice" ||
    value === "run.jack_out_window" ||
    value === "run.movement_rez_window" ||
    value === "access.resolve_card" ||
    value === "game.checkpoint"
  );
}

export function isSide(value: unknown): value is Side {
  return value === "corp" || value === "runner";
}

/** The waiting caller owns the residual amount across protection and PDCA. */
export function bindDamageWindowAmount(state: GameState, event: ImminentEvent) {
  if (event.eventType !== "damage") return;
  const marker = state.run?.startDamage;
  if (marker && marker.damageId === event.payload.damageId)
    marker.windowAmount = numberPayload(event, "amount");
  const tag = state.pendingTagDamageReactions?.resolving;
  if (tag && tag.damageId === event.payload.damageId)
    tag.amount = numberPayload(event, "amount");
}

export function openPdcaDamageReplacementChoice(
  state: GameState,
  event: ImminentEvent,
  legalAction: LegalAction,
): boolean {
  if (
    event.eventType !== "damage" ||
    event.affectedSide !== "runner" ||
    state.pendingChoice ||
    state.winner
  )
    return false;
  const amount = numberPayload(event, "amount");
  if (amount <= 0 || !isCorpDamageSource(event)) return false;
  const sourceCardId = scoredPdcaAgendaIds(state)[0];
  if (!sourceCardId) return false;
  const definition = definitionFor(state, sourceCardId);
  if (event.payload.markerOrdinal !== undefined && event.source.definitionId) {
    (legalAction.resolvedEffects ??= []).push({
      effectId: `pdca_pending:${event.eventId}`,
      kind: "damage_pending",
      reason: "pdca_marker_choice",
      visibility: "public",
      sourceDefinitionId: definition.id,
      markerSourceDefinitionId: event.source.definitionId,
      damageType: damageTypePayload(event),
      amount,
      side: "corp",
    });
  }
  state.imminentEvent = pdcaEventWithReturnContext(state, event);
  bindDamageWindowAmount(state, event);
  state.pendingChoice = {
    choiceId: `damage_replacement_${state.stateVersion + 1}_${sourceCardId}`,
    side: "corp",
    source: bindChoiceSource("damage_replacement", {
      sourceCardId,
      eventId: event.eventId,
    }),
    prompt: "Please Don't Choke Anyone nutzen",
    presentationKey: "pdca_damage_replacement",
    kind: "select_option",
    options: Array.from({ length: amount + 1 }, (_, preventedAmount) => ({
      id: `replace_${sourceCardId}_${preventedAmount}`,
      label:
        preventedAmount === 0
          ? "Keinen Damage durch PDCA-Counter ersetzen"
          : `${preventedAmount} Damage durch PDCA-Counter ersetzen`,
      publicLabel: "PDCA-Entscheidung",
      value: String(preventedAmount),
      metadata: { amount: preventedAmount },
    })),
    minSelections: 1,
    maxSelections: 1,
    stateVersion: state.stateVersion + 1,
    visibility: "public",
  };
  state.activeSide = "corp";
  legalAction.payload = {
    ...(legalAction.payload ?? {}),
    pdcaDamageReplacementWindowOpened: true,
    pdcaSourceCardInstanceId: sourceCardId,
    sourceDefinitionId: definition.id,
    originalDamageAmount: amount,
    damageType: damageTypePayload(event),
    imminentEventId: event.eventId,
    replacementModel: "per_damage_unit",
  };
  return true;
}

export function aggregateDamageSummaries(
  summaries: DamageSummary[],
): DamageSummary {
  const first = mustArrayValue(summaries, 0, "Damage-Zusammenfassung fehlt.");
  const lastCoreSummary = summaries
    .slice()
    .reverse()
    .find(
      (summary) =>
        summary.coreDamageAfter !== undefined ||
        summary.runnerMaxHandSizeAfter !== undefined,
    );
  return {
    damageType: first.damageType,
    amount: summaries.reduce((total, summary) => total + summary.amount, 0),
    cardsTrashed: summaries.reduce(
      (total, summary) => total + summary.cardsTrashed,
      0,
    ),
    flatline: summaries.some((summary) => summary.flatline),
    ...(first.runnerGripBefore !== undefined
      ? { runnerGripBefore: first.runnerGripBefore }
      : {}),
    ...(summaries.at(-1)?.runnerGripAfter !== undefined
      ? { runnerGripAfter: summaries.at(-1)!.runnerGripAfter }
      : {}),
    ...(lastCoreSummary?.coreDamageAfter !== undefined
      ? { coreDamageAfter: lastCoreSummary.coreDamageAfter }
      : {}),
    ...(lastCoreSummary?.runnerMaxHandSizeAfter !== undefined
      ? { runnerMaxHandSizeAfter: lastCoreSummary.runnerMaxHandSizeAfter }
      : {}),
  };
}

export function setDamagePayload(
  legalAction: LegalAction,
  summary: DamageSummary,
): void {
  legalAction.payload = {
    ...(legalAction.payload ?? {}),
    damageResolved: true,
    damageType: summary.damageType,
    damageAmount: summary.amount,
    cardsTrashed: summary.cardsTrashed,
    flatline: summary.flatline,
    ...(summary.handSizeReduction !== undefined
      ? {
          handSizeReduction: summary.handSizeReduction,
          handSizeReductionSourceDefinitionId: summary.handSizeReductionSourceDefinitionId,
        }
      : {}),
    ...(summary.runnerGripBefore !== undefined
      ? { runnerGripBefore: summary.runnerGripBefore }
      : {}),
    ...(summary.runnerGripAfter !== undefined
      ? { runnerGripAfter: summary.runnerGripAfter }
      : {}),
    ...(summary.ignoredRunDamage !== undefined
      ? { ignoredRunDamage: summary.ignoredRunDamage }
      : {}),
    ...(summary.coreDamageAfter !== undefined
      ? { coreDamageAfter: summary.coreDamageAfter }
      : {}),
    ...(summary.runnerMaxHandSizeAfter !== undefined
      ? { runnerMaxHandSizeAfter: summary.runnerMaxHandSizeAfter }
      : {}),
  };
}

export function createDamageImminentEvent(
  state: GameState,
  request: {
    damageId: string;
    damageType: DamageType;
    amount: number;
    source: string;
    randomSource: DamageRandomSource;
  },
): ImminentEvent {
  if (!isDamageRandomSource(request.randomSource))
    throw new Error("runtime_damage_random_source_missing");
  const damageAmountModifier =
    request.damageType === "meat" ? corpScoredMeatDamageBonus(state) : 0;
  const ignoredRunDamage =
    runIgnoresNetCoreDamage(state, request.damageType) && request.amount > 0
      ? request.amount
      : undefined;
  const amount =
    ignoredRunDamage === undefined ? request.amount + damageAmountModifier : 0;
  return {
    // At most one packet can be waiting at the end of this transition.
    // Its public reference survives later windows. The private damageId
    // can include an ICE instance and stays in the internal payload.
    eventId: `imminent_damage_${state.stateVersion + 1}`,
    eventType: "damage",
    source: { kind: "game_rule" },
    controller: "corp",
    affectedSide: "runner",
    payload: {
      damageId: request.damageId,
      damageType: request.damageType,
      amount,
      ...(ignoredRunDamage !== undefined ? { ignoredRunDamage } : {}),
      ...(damageAmountModifier > 0
        ? {
            baseDamageAmount: request.amount,
            damageAmountModifier: damageAmountModifier,
          }
        : {}),
      source: request.source,
      randomSource: request.randomSource,
      ...((state.run?.runnerActionOrdinal ??
        state.runnerTurnFlags?.currentRunnerActionOrdinal) !== undefined
        ? {
            runnerActionOrdinal:
              state.run?.runnerActionOrdinal ??
              state.runnerTurnFlags?.currentRunnerActionOrdinal,
          }
        : {}),
    },
    visibility: "hidden_info_barrier",
    createdAtStateVersion: state.stateVersion + 1,
  };
}

export function corpHasScoredMeatDamageBonusAgenda(state: GameState): boolean {
  return corpScoredMeatDamageBonus(state) > 0;
}

export function corpScoredMeatDamageBonus(state: GameState): number {
  return scoredCorpAgendaIds(state).reduce((total, cardId) => {
    const definition = definitionFor(state, cardId);
    if (scoredAgendaKindForDefinition(definition) !== "meat_damage_bonus")
      return total;
    const scoredAgenda = cardImplementationForDefinitionId(
      definition.id,
    )?.scoredAgenda;
    return scoredAgenda?.kind === "meat_damage_bonus"
      ? total + Math.max(0, Math.floor(scoredAgenda.amount))
      : total;
  }, 0);
}

export function createAddTagImminentEvent(
  state: GameState,
  amount: number,
  source: string,
  publicContext: Record<string, unknown> = {},
): ImminentEvent {
  return {
    eventId: `imminent_tag_${state.stateVersion + 1}`,
    eventType: "add_tag",
    source: { kind: "game_rule" },
    controller: "corp",
    affectedSide: "runner",
    payload: {
      amount,
      source,
      ...publicContext,
    },
    visibility: "public",
    createdAtStateVersion: state.stateVersion + 1,
  };
}

export function addTagPublicContextFromPayload(
  payload: Record<string, unknown> | undefined,
): Record<string, unknown> {
  const context: Record<string, unknown> = {};
  if (!payload) return context;
  if (payload.hiddenZoneBarrier === true) context.hiddenZoneBarrier = true;
  for (const key of [
    "hiddenZoneAction",
    "ambushDefinitionId",
    "accessEffectSourceDefinitionId",
    "accessedFromZone",
  ] as const) {
    const value = payload[key];
    if (typeof value === "string" || typeof value === "number")
      context[key] = value;
  }
  return context;
}

/** These continuations are issued by a specific, already rezzed installation. */
export function tagContinuationCause(state: GameState, event: ImminentEvent) {
  const pending = state.pendingAddTagContinuation;
  if (event.eventType !== "add_tag" || !pending ||
      (pending.kind !== "runner_draw_tax" && pending.kind !== "end_turn_tag")) return;
  const id = pending.kind === "runner_draw_tax"
    ? pending.sourceCardId
    : pending.sourceCardIds[pending.nextSourceIndex - 1];
  const source = id && state.cardInstances[id];
  if (!source || !source.rezzed || String(source.definitionId) !== event.payload.source)
    throw Error("tag_continuation_cause_unbound");
  return source.definitionId;
}

export function resolveAddTagImminentEvent(
  state: GameState,
  event: ImminentEvent,
  legalAction: LegalAction,
  preventedTags = 0,
): void {
  if (event.eventType !== "add_tag")
    throw new Error("Nur Add-Tag-ImminentEvents koennen Tags geben.");
  const amount = numberPayload(event, "amount");
  const tagsAdded = Math.max(0, amount - preventedTags);
  const pending = state.pendingAddTagContinuation;
  const endTurnSource = pending?.kind === "end_turn_tag" ? tagContinuationCause(state, event) : undefined;
  state.runner.tags += tagsAdded;
  if (tagsAdded && endTurnSource && pending?.kind === "end_turn_tag") {
    (legalAction.resolvedEffects ??= []).push({
      effectId: `end_turn.tag.${state.stateVersion}.${pending.nextSourceIndex}`,
      kind: "add_tags", side: "runner", visibility: "public", reason: "end_of_turn",
      sourceDefinitionId: endTurnSource, amount: tagsAdded, runnerTagsAfter: state.runner.tags,
    });
  }
  recordPendingTagReceipt(state, String(event.payload.source), tagsAdded);
  recordRunnerReceivedTags(state, tagsAdded);
  // A scored reaction may suspend this draw through another taxed draw.
  // Book the actual receipt now, never from a later difference in tag totals.
  if (tagsAdded && state.pendingTagDamageReactions && pending?.kind === "runner_draw_tax") {
    const tax = pending;
    const draw = state.runnerDrawSequence;
    if (!draw || draw.sequenceId !== tax.sequenceId || tax.receiptPublished ||
        String(state.cardInstances[tax.sourceCardId]?.definitionId) !== event.payload.source)
      throw Error("draw_tax_receipt_unbound");
    draw.drawTaxTagsAdded += tagsAdded;
    tax.receiptPublished = {
      remainingDrawCount: draw.remainingDrawCount,
      drawnCardIds: [...draw.drawnCardIds],
      taxSources: [...draw.currentDrawTaxSourceIds],
      tagsAdded: draw.drawTaxTagsAdded,
    };
    legalAction.payload = {
      ...legalAction.payload,
      sourceDefinitionId: definitionFor(state, tax.sourceCardId).id,
      drawTaxDecision: "tag",
      drawTaxSourceCount: draw.currentDrawTaxSourceIds.length,
      drawTaxCreditsPaid: 0,
      drawTaxTagsAdded: tagsAdded,
      drawTaxTags: tagsAdded,
    };
  }
  legalAction.payload = {
    ...(legalAction.payload ?? {}),
    tagsAdded: endTurnSource && typeof legalAction.payload?.tagsAdded === "number"
      ? legalAction.payload.tagsAdded + tagsAdded : tagsAdded,
    ...(preventedTags > 0 ? { preventedTags } : {}),
    runnerTagsAfter: state.runner.tags,
  };
}

/** Source-bound mutation result survives prevention and later tag removal. */
export function recordPendingTagReceipt(
  state: GameState,
  source: string,
  amount: number,
): void {
  const pending = state.pendingAddTagContinuation;
  if (
    !pending ||
    !(
      ("runnerTagsBefore" in pending && pending.kind !== "runner_draw_tax" &&
        pending.kind !== "successful_run_tag_toll") ||
      (pending.kind === "successful_run_tag_credit" && pending.tagSource === source) ||
      ((pending.kind === "successful_run_tag_toll" || pending.kind === "access_effect") &&
        String(pending.sourceDefinitionId) === source)
    )
  )
    return;
  if (pending.receivedTags !== undefined)
    throw Error("tag_receipt_already_resolved");
  pending.receivedTags = amount;
}

/** A scored source's success effect belongs to the final packet, after
 * replacement and prevention. No second activation or click is required. */
function applyScoredDamageOutcome(
  state: GameState,
  event: ImminentEvent,
  summary: DamageSummary,
): void {
  const { kind, instanceId, definitionId } = event.source;
  if (kind !== "card" || definitionId === undefined || event.controller !== "corp")
    return;
  const rule = cardImplementationForDefinitionId(definitionId)?.scoredAgenda;
  if (rule?.kind !== "tagged_runner_meat_damage_reduce_hand_size_on_success")
    return;
  if (!instanceId || state.cardInstances[instanceId]?.definitionId !== definitionId)
    throw Error("scored_damage_source_unbound");
  const reduction = !summary.flatline && summary.cardsTrashed > 0
    ? Math.min(state.runner.maxHandSize, rule.handSizeReduction)
    : 0;
  state.runner.maxHandSize -= reduction;
  summary.handSizeReduction = reduction;
  summary.handSizeReductionSourceDefinitionId = definitionId;
  summary.runnerMaxHandSizeAfter = maxHandSize(state, "runner");
}

export function resolveDamageImminentEvent(
  state: GameState,
  event: ImminentEvent,
): DamageSummary {
  if (event.eventType !== "damage")
    throw new Error("Nur Damage-ImminentEvents sind in V1.2.0 auflösbar.");
  const amount = numberPayload(event, "amount");
  const damageType = damageTypePayload(event);
  const randomSource = event.payload.randomSource;
  if (!isDamageRandomSource(randomSource))
    throw new Error("runtime_damage_random_source_missing");
  const deferred = deferResidualRunnerDamage(state, event, true);
  let summary: DamageSummary;
  if (amount <= 0 || deferred) {
    summary = {
      damageType,
      amount: 0,
      cardsTrashed: 0,
      flatline: false,
      ...(numberPayload(event, "ignoredRunDamage") > 0
        ? { ignoredRunDamage: numberPayload(event, "ignoredRunDamage") }
        : {}),
    };
    if (deferred) summary.deferred = true;
  } else {
    summary = doDamage(state, {
      damageId: stringPayload(event, "damageId"),
      damageType,
      amount,
      source: stringPayload(event, "source"),
      randomSource,
      ...(numberPayload(event, "runnerActionOrdinal") > 0
        ? {
            runnerActionOrdinal: numberPayload(event, "runnerActionOrdinal"),
          }
        : {}),
    });
  }
  applyScoredDamageOutcome(state, event, summary);
  recordMarkerResult(state, event, summary);
  recordDeferredDamageRepayment(state, event, summary);
  recordRunnerOwnDepartureDamageReceipt(state, event, summary);
  return summary;
}

export function deferredDamageRepaymentEvent(
  state: GameState,
  debt: DeferredDamageDebt,
): ImminentEvent {
  const event = createDamageImminentEvent(state, {
    damageId: damageResolutionId(
      state,
      debt.sourceCardId,
      "turn_end_repayment",
    ),
    damageType: debt.damageType,
    amount: debt.amount,
    source: `runner_turn_end:${debt.sourceDefinitionId}:${debt.sourceCardId}`,
    randomSource: ["c", debt.sourceDefinitionId, debt.sourceCardId],
  });
  return {
    ...event,
    source: {
      kind: "card",
      instanceId: debt.sourceCardId,
      definitionId: debt.sourceDefinitionId,
    },
    controller: "runner",
    deferredDamageRepayment: true,
  };
}

export function resolvePdcaDamageReplacementChoice(
  state: GameState,
  legalAction: LegalAction,
  playerAction: PlayerAction,
): void {
  const choice = state.pendingChoice;
  const event = state.imminentEvent;
  if (
    !choice ||
    !isChoiceSourceOf(choice.source, "damage_replacement") ||
    !event
  )
    throw new Error("Es ist kein PDCA-Damage-Replacement-Fenster offen.");
  if (choice.side !== "corp" || legalAction.side !== "corp")
    throw new Error("Nur die Korp darf PDCA-Damage ersetzen.");
  if (event.eventType !== "damage" || event.affectedSide !== "runner")
    throw new Error("PDCA passt nicht zu diesem Event.");
  const amount = numberPayload(event, "amount");
  if (amount <= 0 || !isCorpDamageSource(event))
    throw new Error("PDCA passt nicht zu diesem Damage-Event.");
  const selected = selectedChoiceIds(playerAction.selectedChoices)[0] ?? "";
  const binding = readChoiceBindings(choice.source, "damage_replacement");
  if (binding?.eventId !== event.eventId)
    throw Error("pdca_event_unbound");
  const sourceId = binding.sourceCardId;
  if (!sourceId || !scoredPdcaAgendaIds(state).includes(sourceId))
    throw new Error("Die PDCA-Quelle ist nicht mehr gescored.");
  const source = mustInstance(state.cardInstances, sourceId);
  const basePayload = {
    ...(legalAction.payload ?? {}),
    pdcaDamageReplacementChoiceResolved: true,
    pdcaSourceCardInstanceId: sourceId,
    sourceDefinitionId: source.definitionId,
    originalDamageAmount: amount,
    damageType: damageTypePayload(event),
    imminentEventId: event.eventId,
    replacementModel: "per_damage_unit",
  };
  const replacementPrefix = `replace_${sourceId}_`;
  if (!selected.startsWith(replacementPrefix))
    throw new Error("Die PDCA-Auswahl ist nicht legal.");
  const preventedAmount = Number(selected.slice(replacementPrefix.length));
  if (
    !Number.isInteger(preventedAmount) ||
    preventedAmount < 0 ||
    preventedAmount > amount
  )
    throw new Error("Die PDCA-Auswahl ist nicht legal.");
  if (preventedAmount === 0) {
    delete state.pendingChoice;
    delete state.imminentEvent;
    const summary = resolveDamageImminentEvent(state, event);
    legalAction.payload = {
      ...basePayload,
      pdcaDecision: "replace_0",
      replacementOutcome: "original_resolved",
      preventedAmount: 0,
      addedCounterAmount: 0,
    };
    setDamagePayload(legalAction, summary);
    restorePdcaReturnContext(state, event);
    return;
  }
  source.counters = {
    ...(source.counters ?? {}),
    pdca: Math.max(0, Math.floor(source.counters?.pdca ?? 0)) + preventedAmount,
  };
  const remainingCounters = Math.max(0, Math.floor(source.counters.pdca ?? 0));
  (legalAction.resolvedEffects ??= []).push({
    effectId: `pdca:${event.eventId}`,
    kind: "counter_change",
    reason: "pdca_damage_replacement",
    visibility: "public",
    side: "corp",
    sourceDefinitionId: source.definitionId,
    cardDefinitionId: source.definitionId,
    counterType: "pdca",
    amount: preventedAmount,
    remainingCounters,
    counterMutation: publicCounterMutation({
      operation: "add",
      counterType: "pdca",
      scope: { kind: "public_card", side: "corp", cardInstanceId: sourceId },
      before: remainingCounters - preventedAmount,
      after: remainingCounters,
    }),
  });
  delete state.pendingChoice;
  delete state.imminentEvent;
  const summary = resolveDamageImminentEvent(state, {
    ...event,
    payload: {
      ...event.payload,
      amount: amount - preventedAmount,
    },
  });
  legalAction.payload = {
    ...basePayload,
    pdcaDecision: "replace_partial",
    replacementOutcome:
      preventedAmount === amount ? "replaced" : "partially_replaced",
    preventedAmount,
  };
  setDamagePayload(legalAction, summary);
  restorePdcaReturnContext(state, event);
}

export function trashTargetIdsFromEvent(
  event: ImminentEvent,
): CardInstanceId[] {
  const raw = stringPayload(event, "targetCardIds");
  if (!raw) return [];
  return raw.split(",").filter((cardId) => cardId.length > 0);
}

/** A previously concealed target stays anonymous in every protection stage. */
export function publicTrashTargetDefinitionIds(
  state: GameState, event: ImminentEvent, ids: readonly CardInstanceId[],
) {
  return ids
    .filter(id => isPublicTrashTarget(state, id, event.concealedRigTrashTargets))
    .map(id => definitionFor(state, id).id)
    .join(",");
}

export function createRunnerInstalledTrashImminentEvent(
  state: GameState,
  targetCardIds: CardInstanceId[],
  source: string,
  resolutionMode: "sequential" | "ordered_batch" = "sequential",
  sourceCardId?: CardInstanceId,
  sourceDefinitionId?: CardDefinitionId,
): ImminentEvent {
  return {
    eventId: `imminent_runner_trash_${state.stateVersion + 1}`,
    eventType: "runner_installed_trash",
    source:
      sourceCardId && sourceDefinitionId
        ? {
            kind: "card",
            instanceId: sourceCardId,
            definitionId: sourceDefinitionId,
          }
        : { kind: "game_rule" },
    controller: "corp",
    affectedSide: "runner",
    payload: {
      targetCardIds: targetCardIds.join(","),
      targetDefinitionIds: targetCardIds
        .map((cardId) => definitionFor(state, cardId).id)
        .join(","),
      amount: targetCardIds.length,
      source,
      resolutionMode,
    },
    visibility: "hidden_info_barrier",
    createdAtStateVersion: state.stateVersion + 1,
  };
}

export function resolveRunnerInstalledTrashImminentEvent(
  state: GameState,
  event: ImminentEvent,
  legalAction: LegalAction,
  preventedTargetIds: CardInstanceId[],
): {
  originalCount: number;
  preventedCount: number;
  trashedCount: number;
  returnedCount: number;
} {
  if (event.eventType !== "runner_installed_trash")
    throw new Error("Nur Runner-Trash-ImminentEvents koennen Trash aufloesen.");
  const sale = event.payload.source === "runner_installation_sale";
  if (sale && (event.controller !== "runner" ||
    event.payload.resolutionMode !== "ordered_batch" ||
    typeof event.payload.hiddenZoneAction !== "string" ||
    !Number.isSafeInteger(event.payload.gainPerTrashed) ||
    numberPayload(event, "gainPerTrashed") <= 0))
    throw Error("runner_installation_sale_unbound");
  const targetIds = trashTargetIdsFromEvent(event);
  const prevented = new Set(preventedTargetIds);
  for (const id of targetIds) {
    const shield = runnerCorpTrashProhibition(state, id, event.controller);
    if (shield) {
      prevented.add(id);
      recordRunnerCorpTrashProhibition(state, legalAction, shield, id);
    }
  }
  const trashedDefinitionIds: CardDefinitionId[] = [];
  const resolvedTargetIds = targetIds.filter(
    (targetId) =>
      !prevented.has(targetId) &&
      runnerInstalledCardIds(state).includes(targetId),
  );
  const recordLosses = event.accessRigTrashOrigin
    ? captureRigTrash(state, event.accessRigTrashOrigin, resolvedTargetIds, event.concealedRigTrashTargets)
    : undefined;
  if (stringPayload(event, "resolutionMode") === "ordered_batch")
    trashRunnerInstalledCardsToHeapBatch(
      state,
      resolvedTargetIds,
      legalAction,
      event.controller,
    );
  else
    for (const targetId of resolvedTargetIds)
      trashRunnerInstalledCardToHeap(
        state,
        targetId,
        legalAction,
        event.controller,
      );
  recordLosses?.();
  // Resolve the complete selection before paying. A protected or replaced
  // card earns nothing. Proceeds cannot fund a leave-play obligation.
  if (sale) {
    const trashedCardIds = resolvedTargetIds.filter((id) => state.runner.heap.includes(id));
    const trashedCount = trashedCardIds.length;
    const returnedCount = resolvedTargetIds.filter((id) =>
      state.runner.grip.includes(id),
    ).length;
    const proceeds = state.winner
      ? 0
      : trashedCount * numberPayload(event, "gainPerTrashed");
    const defer = proceeds > 0 && !!state.pendingRunnerOwnDepartureDamage?.length;
    if (defer) state.pendingRunnerSale = {
      sourceCardId: stringPayload(event, "saleSourceCardId"),
      trashedCardIds,
    };
    const gainedCredits = defer ? 0 : proceeds;
    if (gainedCredits) credits(state, "runner", gainedCredits);
    legalAction.payload = {
      ...legalAction.payload,
      hiddenZoneBarrier: true,
      hiddenZoneAction: stringPayload(event, "hiddenZoneAction"),
      trashedCount,
      ...(defer ? {} : { gainedCredits }),
      runnerCreditsAfter: state.runner.credits,
    };
    return { originalCount: targetIds.length, preventedCount: prevented.size, trashedCount, returnedCount };
  }
  const returnedTargets = new Set(
    resolvedTargetIds.filter((id) => state.runner.grip.includes(id)),
  );
  const trashedTargets = resolvedTargetIds.filter(
    (id) => !returnedTargets.has(id),
  );
  const returnedCount = returnedTargets.size;
  trashedDefinitionIds.push(
    ...trashedTargets.map((targetId) => definitionFor(state, targetId).id),
  );
  const trashedCount = trashedTargets.length;
  const effectKind = stringPayload(event, "source");
  if (
    effectKind === "runner_license_breaker_trash" &&
    event.source.definitionId
  ) {
    legalAction.payload = {
      ...legalAction.payload,
      corpTrashedLicenseSourceDefinitionId: event.source.definitionId,
      licenseBreakerTrashAppliedCount: trashedCount,
      licenseBreakerTrashedDefinitionIds: trashedDefinitionIds.join(","),
    };
  }
  if (effectKind === CORP_HARDWARE_THEN_DAMAGE)
    completeHardwareTrashForDamage(
      state,
      targetIds,
      trashedDefinitionIds,
      event.source.instanceId,
    );
  if (effectKind === RUNNER_PUBLIC_ZONE_RESOURCE_TRASH) {
    const target = targetIds[0];
    if (!event.source.instanceId || targetIds.length !== 1 || !target)
      throw Error("operation_runner_resource_trash_unbound");
    finishRunnerPublicZoneDisruption(
      state,
      legalAction,
      event.source.instanceId,
      definitionFor(state, target).id,
      trashedCount ? "trashed" : "prevented",
    );
  }
  if (effectKind === RUNNER_STACK_RECALL_TRASH) {
    const chosen = event.payload.stackRecallTargetDefinitionId;
    if (!isCardDefinitionId(chosen) || !event.source.instanceId)
      throw Error("stack_recall_trash_event_unbound");
    finishRunnerStackRecall(
      state,
      legalAction,
      event.source.instanceId,
      chosen,
      targetIds,
    );
  }
  if (
    (effectKind === "runner_hardware_departure" && event.source.definitionId) ||
    effectKind === "runner_resource_departure"
  ) {
    for (const id of trashedTargets) {
      const target = definitionFor(state, id);
      const cause =
        event.source.instanceId && state.cardInstances[event.source.instanceId];
      legalAction.resolvedEffects = [
        ...(legalAction.resolvedEffects ?? []),
        {
          effectId: `runner-departure:${event.eventId}:${id}`,
          kind: "trash_card",
          visibility: "public",
          side: "runner",
          reason:
            effectKind === "runner_resource_departure"
              ? "another_runner_resource_left_play"
              : "another_runner_installation_left_play",
          cardDefinitionId: target.id,
          cardTitle: target.title,
          ...(event.source.definitionId !== undefined
            ? { sourceDefinitionId: event.source.definitionId }
            : {}),
          ...(cause
            ? { sourceTitle: definitionFor(state, cause.instanceId).title }
            : {}),
          ...(event.source.instanceId
            ? { sourceCardInstanceId: event.source.instanceId }
            : {}),
          targetCardInstanceId: id,
          targetCardDefinitionId: target.id,
        },
      ];
    }
  }
  legalAction.payload = {
    ...(legalAction.payload ?? {}),
    preventedTrashCount: prevented.size,
    preventedPublicCardDefinitionIds: publicTrashTargetDefinitionIds(state, event, [...prevented]),
    trashedCount,
    // Mixed access losses use the public identities captured before the
    // move. A card being face up in the heap cannot disclose its former ID.
    ...(event.accessRigTrashOrigin ? {} : {
      trashedCardDefinitionId: trashedDefinitionIds[0] ?? "",
      trashedCardDefinitionIds: trashedDefinitionIds.join(","),
    }),
    ...(effectKind === "runner_hardware_trash_collateral" &&
    event.source.definitionId
      ? {
          runnerHardwareCollateralSourceDefinitionId: event.source.definitionId,
          runnerHardwareCollateralTrashedDefinitionIds:
            trashedDefinitionIds.join(","),
        }
      : {}),
    ...(stringPayload(event, "resolutionMode") === "ordered_batch"
      ? {
          runnerInstalledMultiTrashTargetCount: targetIds.length,
          runnerInstalledMultiTrashOrdering: effectKind === "trash_runner_resources" ? "unordered" : "ordered",
        }
      : {}),
    ...(effectKind === "installed_hardware_trash_by_counter" ||
    effectKind === CORP_HARDWARE_THEN_DAMAGE
      ? {
          trashedHardwareCount: trashedCount,
          trashedHardwareDefinitionIds: trashedDefinitionIds.join(","),
        }
      : effectKind === "trash_runner_resources_if_tagged" ||
          effectKind === "trash_runner_resources"
        ? {
            trashedResourceCount: trashedCount,
            trashedResourceDefinitionIds: trashedDefinitionIds.join(","),
          }
        : effectKind === "access_hardware_trash_by_advancement" ||
            effectKind === "access_program_trash_by_advancement"
          ? {
              hiddenZoneBarrier: true,
              hiddenZoneAction: "v1919_access_ambush_trash_installed",
              ambushDefinitionId: event.source.definitionId ?? "",
              ...(event.payload.accessTrashRequiresRipCounter === true
                ? { accessTrashRequiresRipCounter: true }
                : {}),
              ...(event.payload.accessTrashUsesAdvancement === false
                ? {}
                : { advancementCounterCount: targetIds.length }),
              targetTrashCount: targetIds.length,
              ...(effectKind === "access_hardware_trash_by_advancement"
                ? { trashedHardwareCount: trashedCount }
                : { trashedProgramCount: trashedCount }),
              trashedCardType:
                effectKind === "access_hardware_trash_by_advancement"
                  ? "hardware"
                  : "program",
            }
          : {}),
  };
  return {
    originalCount: targetIds.length,
    preventedCount: prevented.size,
    trashedCount,
    returnedCount,
  };
}
