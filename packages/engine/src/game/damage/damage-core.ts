import { bindRunnerTagAvoidanceStock, consumeRunnerTagAvoidance } from "./runner-tag-avoidance";
import { accessRigProtection } from "../access/rig-trash-receipt";
import { CARD_DEFINITIONS_BY_ID } from "../../card-definitions";
import { openRemainingDamageWindows } from "./after-replacement";
import { runnerHardwareTrashReplacement } from "../install/runner-hardware-trash-replacement";
import { runnerCorpTrashProhibition } from "../install/runner-corp-trash-prohibition";
import { bindCardEffectEventSource } from "./card-effect-event-source";
import { captureDamageForQuote } from "../action-quote-projection";
import type {
  CardDefinitionId,
  CardInstanceId,
  DamageType,
  GameState,
  ImminentEvent,
  LegalAction,
  TraceHardwareOrigin,
} from "@netgrid/shared";
import {
  recordPendingTagReceipt,
  addTagPublicContextFromPayload,
  createAddTagImminentEvent,
  createDamageImminentEvent,
  createRunnerInstalledTrashImminentEvent,
  damageResolutionId,
  resolveAddTagImminentEvent,
  resolveDamageImminentEvent,
  resolveRunnerInstalledTrashImminentEvent,
  setDamagePayload,
} from "./damage-event-resolution";
import { openEventModificationWindow } from "./prevention-window";
import { automaticTagAvoidanceCandidate } from "./automatic-tag-avoidance";
import { simultaneousInstalledProgramTrashIds } from "../state/microtech-backup";
import { openReplacementWindow } from "./damage-replacement";
import { runnerInstalledCardIds } from "./damage-runtime-context";
import { resumeRunTagReceiptRemoval } from "./run-tag-receipt-removal";
import { resolveTagDamageReactions } from "./tag-damage-reactions";

export function resumeTagDamageReactions(
  state: GameState,
  action: LegalAction,
): boolean {
  if (resolveTagDamageReactions(state, action, openDamageResolutionWindow))
    return true;
  return resumeRunTagReceiptRemoval(state);
}

export function openDamageResolutionWindow(
  state: GameState,
  event: ImminentEvent,
  legalAction: LegalAction,
): boolean {
  if (typeof event.payload.ignoredRunDamage === "number") return false;
  // Reihenfolge ist regelrelevant: vollständige Replacements gehen vor
  // Prevention/Boosts; PDCA ist der letzte kartenspezifische Ersatzpfad.
  if (openReplacementWindow(state, event, legalAction)) return true;
  return openRemainingDamageWindows(state, event, legalAction);
}

export function resolveDamageOperation(
  state: GameState,
  legalAction: LegalAction,
  damageType: DamageType,
  amount: number,
  source: CardDefinitionId,
  preventionSurcharge?: number,
): boolean {
  const request: Parameters<typeof createDamageImminentEvent>[1] = {
    damageId: damageResolutionId(state, source),
    damageType,
    amount,
    source: `operation:${source}`,
    randomSource: ["c", source],
  };
  const event = createDamageImminentEvent(state, request);
  if (preventionSurcharge !== undefined) {
    if (
      !Number.isSafeInteger(preventionSurcharge) ||
      preventionSurcharge <= 0 ||
      damageType !== "core" ||
      amount !== 1 ||
      !state.run?.accessedCardId
    )
      throw Error("prevention_surcharge_packet_invalid");
    event.payload.damagePreventionSurcharge = preventionSurcharge;
    legalAction.payload = {
      ...legalAction.payload,
      damagePreventionSurcharge: preventionSurcharge,
      publicRevealDefinitionId: source,
    };
  }
  // This path is also used for Runner cards such as Rifle.
  event.controller = CARD_DEFINITIONS_BY_ID[source]!.side;
  event.source = { kind: "game_rule", definitionId: source };
  bindCardEffectEventSource(state, legalAction, source, event);
  if (captureDamageForQuote(state, event)) return true;
  if (openDamageResolutionWindow(state, event, legalAction)) return true;
  const summary = resolveDamageImminentEvent(state, event);
  setDamagePayload(legalAction, summary);
  const payload = (legalAction.payload ??= {});
  if (typeof event.payload.baseDamageAmount === "number")
    payload.baseDamageAmount = event.payload.baseDamageAmount;
  if (typeof event.payload.damageAmountModifier === "number")
    payload.damageAmountModifier = event.payload.damageAmountModifier;
  return !!state.pendingChoice;
}

export function addRunnerTagsWithPrevention(
  state: GameState,
  legalAction: LegalAction,
  amount: number,
  source: string | CardDefinitionId,
  issuer: "corp" | "runner" = "corp",
): boolean {
  if (amount <= 0) return false;
  const tagAvoidance = bindRunnerTagAvoidanceStock(state); // Validate before opening a paid or automatic prevention window.
  const event = createAddTagImminentEvent(
    state,
    amount,
    String(source),
    addTagPublicContextFromPayload(legalAction.payload),
  );
  event.controller = issuer;
  // A played card's actual public source is known now, before a response can
  // replace the action with resolve_choice. Never bind a numeric label alone.
  const played = state.cardInstances[legalAction.source];
  if (
    typeof source === "number" &&
    (legalAction.type === "play_operation" || legalAction.type === "play_event") &&
    legalAction.payload?.cardId === legalAction.source &&
    played?.definitionId === source && played.faceup
  ) {
    bindCardEffectEventSource(state, legalAction, source, event);
    if (event.source.kind === "card" && event.source.instanceId === played.instanceId)
      event.payload.eventModificationCauseDefinitionId = source;
  }
  if (automaticTagAvoidanceCandidate(state, event)) {
    if (openEventModificationWindow(state, event, legalAction)) return true;
    resolveAddTagImminentEvent(state, event, legalAction);
    return resumeTagDamageReactions(state, legalAction);
  }
  const prevented = consumeRunnerTagAvoidance(tagAvoidance, legalAction, event);
  if (prevented > 0) {
    const remainingTags = amount - prevented;
    legalAction.payload = {
      ...(legalAction.payload ?? {}),
      tagsAdded: 0,
      preventedTags: prevented,
      runnerTagsAfter: state.runner.tags,
    };
    if (remainingTags <= 0) {
      recordPendingTagReceipt(state, String(source), 0);
      return false;
    }
    const remainingEvent = createAddTagImminentEvent(
      state,
      remainingTags,
      String(source),
      addTagPublicContextFromPayload(legalAction.payload),
    );
    remainingEvent.controller = issuer;
    remainingEvent.source = event.source;
    if (event.payload.eventModificationCauseDefinitionId !== undefined)
      remainingEvent.payload.eventModificationCauseDefinitionId = event.payload.eventModificationCauseDefinitionId;
    if (openEventModificationWindow(state, remainingEvent, legalAction))
      return true;
    resolveAddTagImminentEvent(state, remainingEvent, legalAction);
    return resumeTagDamageReactions(state, legalAction);
  }
  if (openEventModificationWindow(state, event, legalAction)) return true;
  resolveAddTagImminentEvent(state, event, legalAction);
  return resumeTagDamageReactions(state, legalAction);
}

export function openRunnerInstalledTrashPreventionWindow(
  state: GameState,
  legalAction: LegalAction,
  targetCardIds: CardInstanceId[],
  source: string | CardDefinitionId | TraceHardwareOrigin,
  resolutionMode: "sequential" | "ordered_batch" = "sequential",
): boolean {
  const installedTargets = targetCardIds.filter((cardId) =>
    runnerInstalledCardIds(state).includes(cardId),
  );
  if (installedTargets.length === 0) return false;
  const simultaneousProgramTargets = simultaneousInstalledProgramTrashIds(
    state,
    installedTargets,
  );
  const event = createRunnerInstalledTrashImminentEvent(
    state,
    [...new Set([...installedTargets, ...simultaneousProgramTargets])],
    typeof source === "object" ? `trace_success:${source.sourceDefinitionId}` : String(source),
    resolutionMode,
    typeof legalAction.payload?.cardId === "string"
      ? (legalAction.payload.cardId as CardInstanceId)
      : undefined,
    typeof legalAction.payload?.sourceDefinitionId === "number"
      ? (legalAction.payload.sourceDefinitionId as CardDefinitionId)
      : undefined,
  );
  if (typeof source === "object") event.traceHardwareOrigin = source;
  if (typeof source === "number") {
    const origin = accessRigProtection(state, source);
    if (origin) {
      event.accessRigTrashOrigin = origin;
      const hidden = [...installedTargets, ...simultaneousProgramTargets]
        .filter(id => !state.cardInstances[id]!.faceup);
      if (hidden.length) event.concealedRigTrashTargets = [...new Set(hidden)];
    }
  }
  if (typeof legalAction.payload?.accessTrashUsesAdvancement === "boolean")
    event.payload.accessTrashUsesAdvancement =
      legalAction.payload.accessTrashUsesAdvancement;
  if (legalAction.payload?.accessTrashRequiresRipCounter === true)
    event.payload.accessTrashRequiresRipCounter = true;
  if (openEventModificationWindow(state, event, legalAction)) return true;
  if (
    installedTargets.some(
      (id) =>
        runnerCorpTrashProhibition(state, id, event.controller) ||
        runnerHardwareTrashReplacement(state, id),
    )
  ) {
    // The existing immediate path assumes every selected card was trashed.
    // Use the canonical event result instead when a restriction changes it.
    resolveRunnerInstalledTrashImminentEvent(state, event, legalAction, []);
    return true;
  }
  return false;
}

export {
  aggregateDamageSummaries,
  createAddTagImminentEvent,
  createDamageImminentEvent,
  createRunnerInstalledTrashImminentEvent,
  damageResolutionId,
  doDamage,
  openPdcaDamageReplacementChoice,
  resolveDamageImminentEvent,
  resolvePdcaDamageReplacementChoice,
  resolveRunnerInstalledTrashImminentEvent,
  setDamagePayload,
} from "./damage-event-resolution";
export {
  configureDamageCoreHost,
  hiddenRunnerResourceRevealPayload,
  resetDamageCoreHostForTests,
  type DamageCoreHost,
  type DamageSummary,
} from "./damage-runtime-context";
export {
  damagePreventionSourcesForDefinition,
  isRunnerHardwareDeckDefinition,
} from "./prevention-sources";
export {
  openEventModificationWindow,
  resolveEventModificationChoice,
} from "./prevention-window";
export {
  openReplacementWindow,
  resolveReplacementChoice,
} from "./damage-replacement";
