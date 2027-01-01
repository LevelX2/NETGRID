import { readCompletionDrawReceipt } from "./completion-draw-receipt";
import { isCardDefinitionId } from "./identifiers";
import { isRemoteServerId } from "./server-ids";
import {
  isPublicResolvedGameEffectId, sameTurnStartTagRollBinding,
  type PublicEventPayload, type PublicGameEvent, type PublicResolvedGameEffect,
  type PublicStackInspectionFacts, type PublicTurnStartTagRollBinding, type PublicTurnStartTagRollDecision, type PublicTurnStartTagRollReceived,
} from "./events";
import {
  integer,
  record,
  CHRONICLE_START_SLOTS,
  CHRONICLE_DYNAMIC_START_BASE,
  type PublicChroniclePart,
  readPublicChroniclePart,
  readScopeExposureReaction,
  readAgendaPurgePayment,
  readTemporaryProgramInstallShape,
  readCorpArchivesRecoveryShape,
  readRunnerGripReturnShape,
  type RunnerGripReturnMovement,
  type DirectHeapInstallPayment,
  type DirectStackInstallTarget,
  type DirectStackInstallHost,
  type DirectHeapInstallLocalFacts,
  readDirectHeapInstallShape,
  readDirectHeapInstallPayment,
  readDirectStackInstallTarget,
  readDirectStackInstallHost,
} from "./chronicle-sequence";

const rollBindingKeys = ["originStateVersion", "sourceDefinitionId", "turnSerial", "sourceOrdinal", "runAttempts", "dieFaces", "tagOn"];
const positiveInteger = (value: unknown): value is number =>
  typeof value === "number" && Number.isSafeInteger(value) && value > 0;
const nonNegativeInteger = (value: unknown): value is number =>
  typeof value === "number" && Number.isSafeInteger(value) && value >= 0;
const exactKeys = (value: Record<string, unknown>, keys: readonly string[]) =>
  Object.keys(value).length === keys.length && keys.every(key => Object.hasOwn(value, key));

function readRollBinding(event: PublicGameEvent, raw: unknown, extra: readonly string[] = []): PublicTurnStartTagRollBinding | undefined {
  if (!record(raw) || !exactKeys(raw, [...rollBindingKeys, ...extra])) return;
  const { originStateVersion, sourceDefinitionId, turnSerial, sourceOrdinal, runAttempts, dieFaces, tagOn } = raw;
  if (!positiveInteger(originStateVersion) || originStateVersion > event.stateVersionAfter ||
      !isCardDefinitionId(sourceDefinitionId) || !positiveInteger(turnSerial) || turnSerial !== event.turnSerial ||
      !positiveInteger(sourceOrdinal) || !positiveInteger(runAttempts) || !positiveInteger(dieFaces) ||
      !positiveInteger(tagOn) || tagOn > dieFaces) return;
  return { originStateVersion, sourceDefinitionId, turnSerial, sourceOrdinal, runAttempts, dieFaces, tagOn };
}

function actualRolls(value: unknown, binding: PublicTurnStartTagRollBinding): number[] | undefined {
  if (!Array.isArray(value) || value.length !== binding.runAttempts ||
      !value.every(roll => positiveInteger(roll) && roll <= binding.dieFaces)) return;
  return value;
}

function readRollDecision(event: PublicGameEvent, raw: unknown): PublicTurnStartTagRollDecision | undefined {
  if (!record(raw) || (event.publicPayload.actionType ?? event.type) !== "resolve_choice" ||
      event.publicPayload.actor !== "corp") return;
  if (typeof raw.originStateVersion !== "number" || raw.originStateVersion >= event.stateVersionAfter) return;
  if (raw.decision === "decline") {
    const binding = readRollBinding(event, raw, ["decision"]);
    return binding && { ...binding, decision: "decline" };
  }
  if (raw.decision !== "use" || typeof raw.pending !== "boolean") return;
  const binding = readRollBinding(event, raw, raw.pending ? ["decision", "pending", "rolls"] : ["decision", "pending"]);
  if (!binding) return;
  if (!raw.pending) return { ...binding, decision: "use", pending: false };
  const rolls = actualRolls(raw.rolls, binding);
  if (!rolls || !rolls.some(roll => roll === binding.tagOn)) return;
  return { ...binding, decision: "use", pending: true, rolls };
}

function readRollReceived(event: PublicGameEvent, raw: unknown, decision: PublicTurnStartTagRollDecision | undefined): PublicTurnStartTagRollReceived | undefined {
  const p = event.publicPayload;
  if (!record(raw) || (p.actionType ?? event.type) !== "resolve_choice" ||
      (p.actor !== "corp" && p.actor !== "runner")) return;
  const binding = readRollBinding(event, raw, ["rolls", "receivedTags"]);
  if (!binding || binding.originStateVersion >= event.stateVersionAfter ||
      !positiveInteger(raw.receivedTags) || p.tagsAdded !== raw.receivedTags ||
      !nonNegativeInteger(p.runnerTagsAfter) || p.runnerTagsAfter < raw.receivedTags ||
      (p.traceAutoSuccessAdditionalTagsAdded ?? 0) !== 0 || (p.drawTaxTagsAdded ?? 0) !== 0 ||
      (p.citySurveillanceTagsAdded ?? 0) !== 0 || (p.citySurveillanceTags ?? 0) !== 0 ||
      p.turnStartTagRollOpened !== undefined) return;
  const rolls = actualRolls(raw.rolls, binding);
  if (!rolls || raw.receivedTags > rolls.filter(roll => roll === binding.tagOn).length ||
      (p.turnStartTagRollDecision !== undefined &&
        (decision?.decision !== "use" || !decision.pending || !sameTurnStartTagRollBinding(decision, binding) ||
          decision.rolls.some((roll, index) => roll !== rolls[index])))) return;
  const effects = p.resolvedEffects;
  if (!Array.isArray(effects) || effects.some(effect => effect?.turnStartTagRoll?.originStateVersion === binding.originStateVersion) ||
      !effects.some(effect => effect?.visibility === "public" && effect.side === "runner" &&
        (effect.kind === "damage_pending" && effect.reason === "first_runner_tag_damage_pending" ||
          effect.kind === "damage" && (effect.reason === "first_runner_tag_damage" || effect.reason === "first_runner_tag_damage_replaced")))) return;
  return { ...binding, rolls, receivedTags: raw.receivedTags };
}

type RollResult = { binding: PublicTurnStartTagRollBinding; rolls: number[]; tags: number };

export function readTurnStartTagRollResult(event: PublicGameEvent, effect: PublicResolvedGameEffect): RollResult | undefined {
  const binding = readRollBinding(event, effect.turnStartTagRoll);
  if (!binding || binding.originStateVersion >= event.stateVersionAfter || effect.sourceDefinitionId !== binding.sourceDefinitionId || effect.reason !== "start_of_turn" ||
      effect.visibility !== "public" || effect.side !== "runner" ||
      effect.runAttemptsLastTurn !== binding.runAttempts || effect.dieSize !== binding.dieFaces ||
      !nonNegativeInteger(effect.tagsAdded) || effect.amount !== effect.tagsAdded ||
      !nonNegativeInteger(effect.runnerTagsAfter) ||
      effect.kind !== (effect.tagsAdded > 0 ? "add_tags" : "counter_change") ||
      typeof effect.dieRolls !== "string" || !/^\d+(,\d+)*$/.test(effect.dieRolls)) return;
  const rolls = actualRolls(effect.dieRolls.split(",").map(Number), binding);
  if (!rolls || effect.tagsAdded > rolls.filter(roll => roll === binding.tagOn).length) return;
  return { binding, rolls, tags: effect.tagsAdded };
}

const rollKey = (binding: PublicTurnStartTagRollBinding) => binding.originStateVersion;
export function isTurnStartTagRollEffect(effect: PublicResolvedGameEffect) {
  return Object.hasOwn(effect, "turnStartTagRoll");
}

/** Closed family reader shared by direct rendering and accepted history projection.
 * A malformed family may not claim a positive result or settle an unrelated question. */
export function readTurnStartTagRollReceipts(event: PublicGameEvent) {
  const p = event.publicPayload;
  const rawOpen = p.turnStartTagRollOpened;
  const rawDecision = p.turnStartTagRollDecision;
  let opened = readRollBinding(event, rawOpen);
  let decision = readRollDecision(event, rawDecision);
  let invalid = rawOpen !== undefined && !opened || rawDecision !== undefined && !decision;
  if ((p.turnStartTagRollOpenedSourceDefinitionId !== undefined || opened) &&
      (!opened || p.turnStartTagRollOpenedSourceDefinitionId !== opened.sourceDefinitionId || opened.originStateVersion !== event.stateVersionAfter)) {
    invalid = true; opened = undefined;
  }
  const results = new Map<number, RollResult>();
  const resultKeys = new Set<number>();
  const raw = p.resolvedEffects;
  let hasResult = false;
  if (Array.isArray(raw)) {
    for (const effect of raw) {
      if (!effect || !isTurnStartTagRollEffect(effect)) continue;
      hasResult = true;
      const result = readTurnStartTagRollResult(event, effect);
      if (!result || !isPublicResolvedGameEffectId(effect.effectId) ||
          raw.filter(other => other?.effectId === effect.effectId).length !== 1 ||
          resultKeys.has(rollKey(result.binding))) {
        invalid = true;
        if (result) for (const [id, prior] of results) {
          if (rollKey(prior.binding) === rollKey(result.binding)) results.delete(id);
        }
        continue;
      }
      resultKeys.add(rollKey(result.binding));
      results.set(effect.effectId, result);
    }
  }
  if (decision) {
    const direct = [...results.values()].filter(result => sameTurnStartTagRollBinding(result.binding, decision));
    if ((decision.decision === "use" && !decision.pending ? direct.length !== 1 : direct.length !== 0) ||
        (opened && opened.sourceOrdinal <= decision.sourceOrdinal)) {
      invalid = true; decision = undefined;
    }
  }
  const received = readRollReceived(event, p.turnStartTagRollReceived, decision);
  if (p.turnStartTagRollReceived !== undefined && !received) invalid = true;
  return { opened, decision, received, results, hasResult, invalid };
}

/** Facts from the native paid HQ review owner, never the private selected cards. */
export function readDiscardPriceHqReceipt(event: PublicGameEvent, part: PublicChroniclePart) {
  const { receipt, owner, sourceDefinitionId, status, step } = part;
  if (receipt.kind !== "discardPriceHq" || owner !== "runner" ||
      part.startId !== CHRONICLE_START_SLOTS.discardPriceHq || !isCardDefinitionId(sourceDefinitionId) ||
      !integer(event.turnSerial)) return;
  const p = event.publicPayload;
  const { phase } = receipt;
  const paidDefinitionId = p.discardPriceHqPaidDefinitionId;
  const price = p.discardPriceHqValue, count = p.discardPriceHqCount;
  const opening = phase === "choose" || phase === "empty";
  if (p.discardPriceHqSource !== sourceDefinitionId || !isCardDefinitionId(paidDefinitionId) ||
      !integer(price) || !integer(count) || count > price ||
      (phase === "empty" ? count !== 0 : count === 0) ||
      p.discardPriceHqStage !== phase || p.hiddenZoneBarrier !== true ||
      (p.actionType ?? event.type) !== (opening ? "trigger_ability" : "resolve_choice") ||
      p.actor !== (phase === "shown" ? "corp" : "runner") ||
      status !== (phase === "done" || phase === "empty" ? "completed" : "open") ||
      step !== (phase === "shown" ? 1 : phase === "done" ? 2 : 0)) return;
  return { sourceDefinitionId, paidDefinitionId, price, count, phase };
}

/** Public, private-count and Heap results from the same native search owner.
 * Actual draw/install results retain their own existing fields and receipt family. */
export function readRevealedSearchInstallReceipt(event: PublicGameEvent, part: PublicChroniclePart) {
  const { receipt, owner, sourceDefinitionId, status, step } = part;
  if (receipt.kind !== "revealedSearchInstall" || owner !== "runner" ||
      part.startId !== CHRONICLE_START_SLOTS.revealedSearchInstall ||
      !isCardDefinitionId(sourceDefinitionId) || !integer(event.turnSerial)) return;
  const p = event.publicPayload, phase = receipt.phase;
  const type = p.actionType ?? event.type;
  const heap = receipt.searchSourceZone === "heap";
  const searchAction = heap ? "p3_37_search_trash_to_grip" : "p3_37_search_stack_to_grip";
  const searchZone = heap ? "runner_heap" : "runner_stack";
  if (p.revealedSearchInstall !== true || (p.actor !== "corp" && p.actor !== "runner")) return;
  const gripTrashedCount = "gripTrashedCount" in receipt ? receipt.gripTrashedCount : undefined;
  const prerequisite = p.runnerEventAbility === "trash_grip_search_stack_to_grip_equal_count";
  if (gripTrashedCount !== undefined && (!prerequisite || p.trashedCount !== gripTrashedCount ||
      p.movedToGripCount !== 0)) return;
  if (prerequisite && gripTrashedCount === undefined) return;
  if (phase === "opened") {
    if (gripTrashedCount !== undefined && (gripTrashedCount === 0 || !integer(p.searchedCount) || p.searchedCount <= 0 ||
        p.searchedCount > gripTrashedCount || p.stackShuffled !== false)) return;
    const played = type === "play_event";
    const normal = p.normalCreditsSpent, hosted = p.hostedCreditsSpent ?? 0;
    const paid = played
      ? (integer(normal) && integer(hosted) ? normal + hosted : undefined)
      : p.revealedSearchActivationPaidCredits;
    if (step !== 0 || status !== "open" || p.actor !== "runner" ||
        (!played && (heap || type !== "activated_card_ability")) ||
        (played ? p.cardDefinitionId !== sourceDefinitionId : p.cardDefinitionId !== undefined && p.cardDefinitionId !== sourceDefinitionId) ||
        p.sourceDefinitionId !== sourceDefinitionId || p.hiddenZoneBarrier !== true ||
        p.hiddenZoneAction !== searchAction || p.searchedZone !== searchZone ||
        p.shufflePerformed !== false || p.selectedCount !== undefined ||
        p.drawInstallFromSearch === true || p.drawInstallStatus !== undefined ||
        !integer(paid) || (p.sourceTrashed !== undefined && typeof p.sourceTrashed !== "boolean")) return;
    return { phase, sourceDefinitionId, paidCredits: paid, searchOnly: receipt.searchOnly === true,
      played, sourceTrashed: p.sourceTrashed === true, foundDefinitionIds: [] as number[],
      ...(gripTrashedCount === undefined ? {} : { gripTrashedCount }),
      ...(heap ? { searchSourceZone: "heap" as const, shuffled: false as const } :
        receipt.searchVisibility === "private" ? { searchVisibility: "private" as const } : {}) };
  }
  // Private searches may publish the actual count and shuffle only, never
  // identities or a reveal compactly encoded in the public receipt.
  if (receipt.searchVisibility === "private") {
    const { foundCount } = receipt;
    const direct = step === 0 && gripTrashedCount !== undefined;
    const normal = p.normalCreditsSpent, hosted = p.hostedCreditsSpent ?? 0;
    const paid = integer(normal) && integer(hosted) ? normal + hosted : undefined;
    if (direct ? type !== "play_event" || p.cardDefinitionId !== sourceDefinitionId ||
        foundCount !== 0 || p.searchedCount !== 0 || p.stackShuffled !== true ||
        !integer(paid) || p.shuffled !== true :
        step !== 1 || type !== "resolve_choice" || gripTrashedCount !== undefined) return;
    if (phase !== "searched" || status !== "completed" ||
        p.actor !== "runner" || p.hiddenZoneBarrier !== true ||
        p.hiddenZoneAction !== "p3_37_search_stack_to_grip" || p.sourceDefinitionId !== sourceDefinitionId ||
        p.searchedZone !== "runner_stack" || p.searchDestination !== "runner_grip" || p.shufflePerformed !== true ||
        p.selectedCount !== foundCount || p.movedCardCount !== foundCount ||
        p.publicRevealKind !== undefined || p.publicRevealDefinitionId !== undefined ||
        p.publicRevealDefinitionIds !== undefined || (p.revealedCount !== undefined && p.revealedCount !== 0) ||
        p.drawInstallFromSearch === true || p.drawInstallStatus !== undefined ||
        p.drawInstallSourceDefinitionId !== undefined || p.drawInstallTargetDefinitionId !== undefined ||
        p.drawInstallCredits !== undefined || p.drawInstallThenRun === true || p.drawInstallDrawnCount !== undefined) return;
    return { phase, sourceDefinitionId, foundDefinitionIds: [] as number[], foundCount, searchVisibility: "private" as const,
      ...(direct ? { paidCredits: paid!, played: true as const, gripTrashedCount } : {}) };
  }
  const foundDefinitionIds = receipt.foundDefinitionIds;
  const expected = phase === "declined" ? "declined" : phase === "empty" || phase === "unavailable" ||
    phase === "installed" || phase === "searched" ? "completed" : "open";
  if (step === 0 || status !== expected) return;
  if (step === 1) {
    if (p.actor !== "runner" || type !== "resolve_choice" || p.hiddenZoneBarrier !== true ||
        p.hiddenZoneAction !== searchAction || p.sourceDefinitionId !== sourceDefinitionId ||
        p.searchedZone !== searchZone || p.searchDestination !== "runner_grip" || p.shufflePerformed !== !heap ||
        (heap && (phase !== "searched" || foundDefinitionIds.length !== 1)) ||
        p.selectedCount !== foundDefinitionIds.length || p.movedCardCount !== foundDefinitionIds.length ||
        (phase !== "found" && phase !== "offered" && phase !== "unavailable" && phase !== "empty" && phase !== "searched")) return;
    if (foundDefinitionIds.length === 0) {
      if (p.publicRevealKind !== undefined || p.publicRevealDefinitionId !== undefined ||
          p.publicRevealDefinitionIds !== undefined || p.revealedCount !== undefined && p.revealedCount !== 0) return;
    } else if (p.publicRevealKind !== "reveal" || p.publicRevealDefinitionId !== foundDefinitionIds[0] ||
        p.revealedCount !== foundDefinitionIds.length ||
        (foundDefinitionIds.length > 1 ? p.publicRevealDefinitionIds !== foundDefinitionIds.join(",") :
          p.publicRevealDefinitionIds !== undefined && p.publicRevealDefinitionIds !== foundDefinitionIds.join(","))) return;
  } else if (phase === "empty" || p.actor !== "runner" ||
      (type !== "resolve_choice" && !(phase === "installed" && type === "install_card")) ||
      p.hiddenZoneAction === "p3_37_search_stack_to_grip") return;
  if (phase === "searched") {
    if (step !== 1 || p.drawInstallFromSearch === true || p.drawInstallStatus !== undefined ||
        p.drawInstallSourceDefinitionId !== undefined || p.drawInstallTargetDefinitionId !== undefined ||
        p.drawInstallCredits !== undefined || p.drawInstallThenRun === true || p.drawInstallDrawnCount !== undefined) return;
    return { phase, sourceDefinitionId, foundDefinitionIds,
      ...(heap ? { searchSourceZone: "heap" as const, shuffled: false as const } : {}) };
  }
  if (phase === "empty") {
    if (p.drawInstallFromSearch === true || p.drawInstallStatus !== undefined) return;
  } else if (phase === "found" && step === 1 && p.drawInstallStatus === undefined) {
    // Movement has completed, but the optional install owner may still await a genuine response.
  } else if (p.drawInstallFromSearch !== true || p.drawInstallThenRun === true ||
      p.drawInstallSourceDefinitionId !== sourceDefinitionId || p.drawInstallDrawnCount !== 0 ||
      p.drawInstallStatus !== (phase === "found" ? "drawing" : phase)) return;
  if (phase === "installed") {
    if (!isCardDefinitionId(p.drawInstallTargetDefinitionId) || !foundDefinitionIds.includes(p.drawInstallTargetDefinitionId) ||
        !integer(p.drawInstallCredits) ||
        (p.installCostPaid !== undefined && p.installCostPaid !== p.drawInstallCredits)) return;
    return { phase, sourceDefinitionId, foundDefinitionIds, targetDefinitionId: p.drawInstallTargetDefinitionId,
      installCredits: p.drawInstallCredits };
  }
  if (p.drawInstallTargetDefinitionId !== undefined || p.drawInstallCredits !== undefined) return;
  return { phase, sourceDefinitionId, foundDefinitionIds };
}

/** Read only the closed factual result bound to this exact public claim. */
function stackInspectionFacts(payload: PublicEventPayload, part: PublicChroniclePart): PublicStackInspectionFacts | undefined {
  if (!Array.isArray(payload.stackInspectionResults)) return;
  const matches = payload.stackInspectionResults.filter(raw => record(raw) &&
    raw.originStateVersion === part.originStateVersion && raw.startId === part.startId);
  const match = matches[0];
  if (matches.length !== 1 || !record(match) ||
      !exactKeys(match, ["originStateVersion","startId","sourceDefinitionId","facts"]) ||
      !isCardDefinitionId(match.sourceDefinitionId) || match.sourceDefinitionId !== part.sourceDefinitionId ||
      !record(match.facts)) return;
  const f = match.facts, {phase} = f;
  if ((phase === "opened" || phase === "empty") && exactKeys(f,["phase","lookedCount"]) &&
      integer(f.lookedCount) && (phase === "empty" ? f.lookedCount === 0 : f.lookedCount > 0))
    return {phase,lookedCount:f.lookedCount};
  if (phase === "selected" && exactKeys(f,["phase","lookedCount","foundDefinitionIds","paidCredits","remainderCount","remainder"]) &&
      positiveInteger(f.lookedCount) && Array.isArray(f.foundDefinitionIds) && f.foundDefinitionIds.every(isCardDefinitionId) &&
      integer(f.paidCredits) && (f.foundDefinitionIds.length > 0 || f.paidCredits === 0) &&
      integer(f.remainderCount) && f.foundDefinitionIds.length + f.remainderCount === f.lookedCount &&
      (f.remainder === "shuffled" || (f.remainder === "ordering" && f.remainderCount >= 2) ||
        (f.remainder === "bottom" && f.remainderCount < 2)))
    return {phase,lookedCount:f.lookedCount,foundDefinitionIds:[...f.foundDefinitionIds],paidCredits:f.paidCredits,
      remainderCount:f.remainderCount,remainder:f.remainder};
  if (phase === "ordered" && exactKeys(f,["phase","remainderCount"]) &&
      integer(f.remainderCount) && f.remainderCount >= 2) return {phase,remainderCount:f.remainderCount};
}

/** This reader shares the existing projection; the claim contains no copy of facts. */
export function readStackInspectionReceipt(event: PublicGameEvent, part: PublicChroniclePart): PublicStackInspectionFacts | undefined {
  const {receipt,owner,startId,step,originStateVersion,status,sourceDefinitionId} = part;
  if (receipt.kind !== "stackInspection" || owner !== "runner" ||
      startId < CHRONICLE_DYNAMIC_START_BASE || !isCardDefinitionId(sourceDefinitionId) ||
      originStateVersion + step !== event.stateVersionAfter) return;
  const f = stackInspectionFacts(event.publicPayload,part);
  if (!f || f.phase !== receipt.phase) return;
  if (receipt.phase === "opened" || receipt.phase === "empty") {
    if (step !== 0 || status !== (receipt.phase === "opened" ? "open" : "completed") ||
        (f.phase !== "opened" && f.phase !== "empty")) return;
    const effects = event.publicPayload.resolvedEffects;
    if (!Array.isArray(effects)) return;
    const matches = effects.filter(e => e?.effectId === receipt.effectId);
    const effect = matches?.[0];
    if (matches?.length !== 1 || !effect || effect.kind !== "look_top_stack_take_matching" ||
        effect.visibility !== "public" || effect.side !== "runner" ||
        effect.sourceDefinitionId !== sourceDefinitionId || effect.amount !== f.lookedCount) return;
    return f;
  }
  if (event.publicPayload.actor !== "runner" || (event.publicPayload.actionType ?? event.type) !== "resolve_choice") return;
  if (f.phase === "selected" && step === 1 && status === (f.remainder === "ordering" ? "open" : "completed")) return f;
  if (f.phase === "ordered" && step === 2 && status === "completed") return f;
}

/** Read the real existing public facts; the closed phase claim adds no payload copy. */
const revealedStackAction = "p3_38_look_top_stack_show_to_corp_then_install_matching";
function revealedStackShown(payload: PublicEventPayload) {
  const raw = payload.revealedCardDefinitionIds;
  if (typeof raw !== "string" || !/^\d+(,\d+)*$/.test(raw)) return;
  const shown = raw.split(",").map(Number);
  if (!shown.every(isCardDefinitionId) || shown.length !== payload.revealCount || shown.length > 5 ||
      !integer(payload.revealedProgramCount) || payload.revealedProgramCount > shown.length ||
      (payload.shownCardDefinitionIds !== undefined && payload.shownCardDefinitionIds !== raw)) return;
  return shown;
}
function revealedStackProtection(payload: PublicEventPayload) {
  const source = payload.revealedStackInstallPreventionSourceDefinitionId;
  const disposition = payload.revealedStackInstallPreventionDisposition;
  const prevented = payload.revealedStackInstallPreventedCount;
  const paidCredits = payload.revealedStackInstallPreventionPaidCredits;
  const backup = payload.revealedStackInstallBackupSourceDefinitionId;
  const none = source === undefined && disposition === undefined && prevented === undefined && paidCredits === undefined;
  if ((!none && (!isCardDefinitionId(source) || (disposition !== "trashed" && disposition !== "returned" && disposition !== "retained") ||
       !positiveInteger(prevented) || (paidCredits !== undefined && !integer(paidCredits)) ||
       payload.eventModificationDecision !== "apply" || payload.sourceDefinitionId !== source || payload.preventedTrashCount !== prevented ||
       payload.trashPreventionCauseDefinitionId !== payload.revealedStackInstallSourceDefinitionId ||
       typeof payload.preventedPublicCardDefinitionIds !== "string" ||
       !payload.preventedPublicCardDefinitionIds.split(",").includes(String(payload.revealedStackInstallSourceDefinitionId)) ||
       disposition !== (payload.sourceTrashed === true ? "trashed" : payload.returnedSourceToGrip === true ? "returned" : "retained") ||
       (payload.sourceTrashed === true && payload.returnedSourceToGrip === true) || payload.paidCredits !== paidCredits)) ||
       (backup !== undefined && (!isCardDefinitionId(backup) || !none))) return;
  return { ...(none ? {} : { prevention: { sourceDefinitionId: source, disposition, prevented, ...(paidCredits === undefined ? {} : { paidCredits }) } }),
    ...(backup === undefined ? {} : { backupDefinitionId: backup }) };
}
function revealedStackBackupResolved(payload: PublicEventPayload, sourceDefinitionId: unknown) {
  return payload.replacementDecision === "apply" && payload.replacementOutcome === "trash_destination_replaced" &&
    payload.trashPreventionCauseDefinitionId === sourceDefinitionId;
}
export function readRevealedStackInstallReceipt(event: PublicGameEvent, part: PublicChroniclePart) {
  const {receipt,owner,startId,step,originStateVersion,status,sourceDefinitionId} = part;
  if (receipt.kind !== "revealedStackInstall" || owner !== "runner" || startId < CHRONICLE_DYNAMIC_START_BASE ||
      !isCardDefinitionId(sourceDefinitionId) || originStateVersion + step !== event.stateVersionAfter) return;
  const phase = receipt.phase, p = event.publicPayload, type = p.actionType ?? event.type;
  const completed = phase === "empty" || phase === "installed";
  if (status !== (completed ? "completed" : "open") ||
      (phase === "opened" ? step !== 0 || p.actor !== "runner" || type !== "activated_card_ability" :
        step === 0 || type !== "resolve_choice" || p.actor !== (phase === "offered" || phase === "empty" ? "corp" : "runner"))) return;
  if (phase === "opened" || phase === "offered" || phase === "empty") {
    const shown = revealedStackShown(p);
    if (!shown || p.hiddenZoneAction !== revealedStackAction || p.sourceDefinitionId !== sourceDefinitionId ||
        p.revealedStackInstallStatus !== undefined ||
        p.choiceVisibility !== (phase === "opened" ? "corp_review" : "public") ||
        (phase === "offered" && (step !== 1 || p.programFound === false || p.revealedProgramCount === 0)) ||
        (phase === "empty" ? step !== 1 || p.programFound !== false || p.installedProgramCount !== 0 || p.selfTrashed !== false ||
           p.shufflePerformed !== true || p.shuffled !== true : p.shufflePerformed !== false || p.installedProgramCount !== undefined)) return;
    return {phase,sourceDefinitionId,shownDefinitionIds:shown,shuffled:phase === "empty"};
  }
  const selected = p.revealedStackInstallProgramDefinitionId;
  const protection = revealedStackProtection(p);
  if (step < 2 || p.programFound === false || !isCardDefinitionId(selected) || !protection ||
      p.revealedStackInstallSourceDefinitionId !== sourceDefinitionId || p.revealedStackInstallStatus !== phase) return;
  const backupResolved = revealedStackBackupResolved(p, sourceDefinitionId);
  if (protection.backupDefinitionId !== undefined && !backupResolved && (phase !== "installed" || step === 2)) return;
  if (phase === "trash_prevention") {
    const targets = typeof p.trashPreventionTargetDefinitionIds === "string" && /^\d+(,\d+)*$/.test(p.trashPreventionTargetDefinitionIds)
      ? p.trashPreventionTargetDefinitionIds.split(",").map(Number) : [];
    if (p.installed === true || p.shufflePerformed === true || p.installDeferredForMemory === true ||
        p.imminentEventType !== "runner_installed_trash" || p.trashPreventionCauseDefinitionId !== sourceDefinitionId ||
        !targets.every(isCardDefinitionId) || !targets.includes(sourceDefinitionId) || p.trashPreventionTargetCount !== targets.length ||
        (step === 2 && (p.installed !== false || p.eventModificationWindowOpened !== true))) return;
    return {phase,sourceDefinitionId,selectedDefinitionId:selected,...protection};
  }
  if (phase === "memory") {
    if (p.installDeferredForMemory !== true || p.installed === true || p.shufflePerformed === true) return;
    return {phase,sourceDefinitionId,selectedDefinitionId:selected,...protection};
  }
  const shown = revealedStackShown(p);
  if (!shown || !shown.includes(selected) || p.hiddenZoneAction !== revealedStackAction ||
      p.installed !== true || p.installedProgramCount !== 1 || p.installedProgramDefinitionId !== selected || p.installCostPaid !== 0 ||
      p.shufflePerformed !== true || p.shuffled !== true || typeof p.selfTrashed !== "boolean" ||
      (p.selfTrashed && (protection.prevention !== undefined || protection.backupDefinitionId !== undefined)) ||
      (step === 2 && !p.selfTrashed && protection.prevention === undefined && protection.backupDefinitionId === undefined)) return;
  return {phase,sourceDefinitionId,selectedDefinitionId:selected,shownDefinitionIds:shown,installCredits:0,selfTrashed:p.selfTrashed,shuffled:true,...protection};
}

/** Read the applied chosen-list exposure, using only the actual public tuple
 * mirrors. No reconstruction from labels, options or other events. */
/** The score-time agenda's actual native R&D sequence, independent of local action ownership. */
/** These are the native local facts of the direct Stack-to-Rig owner. They
 * are independent of whether the public sequence part is valid or present. */
function directStackLocal(event: PublicGameEvent) {
  const p=event.publicPayload, raw=p.directStackInstallLocal;
  if (!record(raw) || p.actor!=="runner" || (p.actionType!==undefined&&p.actionType!==event.type) ||
      !isCardDefinitionId(raw.sourceDefinitionId) || p.sourceDefinitionId!==raw.sourceDefinitionId ||
      !integer(raw.originStateVersion) || raw.originStateVersion<1 || !integer(raw.step) ||
      raw.originStateVersion+raw.step!==event.stateVersionAfter || !integer(raw.turnSerial) || raw.turnSerial!==event.turnSerial ||
      (raw.installCost!=="normal"&&raw.installCost!=="two_reserved_credits")) return;
  const {phase,installCost,step}=raw;
  const reserved=installCost==="two_reserved_credits", base=reserved?1:0, opening=step===0;
  if (phase==="prepare" ? !reserved||!opening||event.type!=="play_event" :
      phase==="selection" ? step!==base||event.type!==(reserved?"resolve_choice":"activated_card_ability") :
      phase==="memory" ? step!==base+1||event.type!=="resolve_choice" :
      phase==="target" ? step<base+1||step>base+2||event.type!=="resolve_choice" :
      phase==="installed" ? step<base+1||step>base+3||event.type!=="resolve_choice" :
      phase==="unavailable" ? !reserved||step<base+1||step>base+2||event.type!=="resolve_choice" : true) return;
  const completed=phase==="installed"||phase==="unavailable";
  // A continuation emitted by the actual MU owner occupies its one allowed
  // next step. A target resolution is the actual select_option action; a
  // non-target completion cannot pretend to have had an extra target step.
  const resumedMemory=p.abilityId==="runner_program_trash_before_install";
  if(phase==="selection"&&reserved&&p.choiceKind!=="select_cards" ||
     phase==="memory"&&(p.choiceKind!=="select_cards"||!resumedMemory) ||
     phase==="target"&&(p.choiceKind!=="select_cards"||step!==(base+(resumedMemory?2:1))) ||
     completed&&(p.choiceKind==="select_option"?phase!=="installed"||step<base+2||step>base+3:
       p.choiceKind!=="select_cards"||step!==(base+(resumedMemory?2:1))))return;
  if(!exactKeys(raw,["sourceDefinitionId","originStateVersion","turnSerial","step","installCost","phase",...(opening?["paidCredits","paidClicks"]:[]),
    ...(reserved&&phase==="selection"?["uninstalledDefinitionIds","preShuffled"]:[]),
    ...(phase==="installed"?["installCredits"]:[]),...(reserved&&completed?["reserveSpent","reserveReturned"]:[])]))return;
  return raw as Exclude<PublicEventPayload["directStackInstallLocal"],DirectHeapInstallLocalFacts|undefined>;
}

function sameDirectMirror(p:PublicEventPayload,key:keyof PublicEventPayload):boolean {
  return (p.targets?.[key]===undefined||p.targets[key]===p[key]) &&
         (p.amounts?.[key]===undefined||p.amounts[key]===p[key]);
}

/** The existing activated source-trash cost survives a broken sequence part. */
export function readDirectStackInstallSourceTrash(event:PublicGameEvent) {
  const local=directStackLocal(event), p=event.publicPayload;
  return !!local&&local.phase==="selection"&&local.installCost==="normal"&&p.cardDefinitionId===local.sourceDefinitionId&&
    p.sourceTrashed===true&&p.trashedCardDefinitionId===local.sourceDefinitionId&&
    (["sourceDefinitionId","cardDefinitionId","sourceTrashed","trashedCardDefinitionId"] as const).every(k=>sameDirectMirror(p,k));
}

/** Actual public two-program return and shuffle at the preceding native owner. */
export function readDirectStackInstallReturns(event:PublicGameEvent) {
  const local=directStackLocal(event), p=event.publicPayload;
  if(!local||local.phase!=="selection"||local.installCost!=="two_reserved_credits"||
     p.runnerRecombinedSourceDefinitionId!==local.sourceDefinitionId||p.runnerRecombinedUninstalledCount!==2||
     !Array.isArray(local.uninstalledDefinitionIds)||local.uninstalledDefinitionIds.length!==2||
     !local.uninstalledDefinitionIds.every(isCardDefinitionId)||local.preShuffled!==true||
     p.runnerRecombinedUninstalledDefinitionIds!==local.uninstalledDefinitionIds.join(",")||
     !(["sourceDefinitionId","runnerRecombinedSourceDefinitionId","runnerRecombinedUninstalledCount","runnerRecombinedUninstalledDefinitionIds"] as const).every(k=>sameDirectMirror(p,k)))return;
  return {definitionIds:local.uninstalledDefinitionIds,shuffled:true as const};
}

/** Each actually emitted local payment is validated independently: a broken
 * reserve mirror does not falsify a separately proven pool payment and vice versa. */
export function readDirectStackInstallPayment(event:PublicGameEvent) {
  const p=event.publicPayload, local=directStackLocal(event);
  if(!local||!sameDirectMirror(p,"sourceDefinitionId"))return;
  const {phase,installCost,step}=local, reserved=installCost==="two_reserved_credits";
  if(step===0) {
    if(p.cardDefinitionId!==local.sourceDefinitionId || !integer(local.paidCredits)||!integer(local.paidClicks) ||
       p.directStackInstallPaidCredits!==local.paidCredits || p.directStackInstallPaidClicks!==local.paidClicks ||
       (p.actionCostClicks??0)!==local.paidClicks || (p.normalCreditsSpent!==undefined&&p.normalCreditsSpent!==local.paidCredits) ||
       !["cardDefinitionId","directStackInstallPaidCredits","directStackInstallPaidClicks","actionCostClicks","normalCreditsSpent"].every(key=>sameDirectMirror(p,key as keyof PublicEventPayload))) return;
    return {amount:local.paidCredits,clicks:local.paidClicks};
  }
  if(phase!=="installed"&&phase!=="unavailable")return;
  // The actual action's result, not a phase label or balance delta, proves
  // payment/return. Neither a wrong primary step nor a missing part owns it.
  if(p.hiddenZoneAction!=="p3_38_search_stack_install"||p.searchedZone!=="runner_stack"||
     p.installed!==(phase==="installed")||!sameDirectMirror(p,"installed")||
     !sameDirectMirror(p,"hiddenZoneAction")||!sameDirectMirror(p,"searchedZone"))return;
  const reserveBinding=reserved&&p.runnerRecombinedSourceDefinitionId===local.sourceDefinitionId&&
    p.runnerRecombinedInstallResolved===true&&p.runnerRecombinedInstalled===p.installed&&
    (["runnerRecombinedSourceDefinitionId","runnerRecombinedInstallResolved","runnerRecombinedInstalled"] as const).every(key=>sameDirectMirror(p,key));
  const amount=phase==="installed"&&integer(local.installCredits)&&p.installCostPaid===local.installCredits&&sameDirectMirror(p,"installCostPaid")?local.installCredits:undefined;
  const reserve=reserveBinding&&integer(local.reserveSpent)&&integer(local.reserveReturned)&&local.reserveSpent+local.reserveReturned===2&&
    (phase!=="unavailable"||local.reserveSpent===0)&&p.runnerRecombinedReserveSpent===local.reserveSpent&&p.runnerRecombinedReserveReturned===local.reserveReturned&&
    sameDirectMirror(p,"runnerRecombinedReserveSpent")&&sameDirectMirror(p,"runnerRecombinedReserveReturned")?
      {spent:local.reserveSpent,returned:local.reserveReturned}:undefined;
  return {amount,reserve};
}

/** Actual local producer context is independent of the primary Shared sequence.
 * Validate the clock and phase before reading any local result, and validate
 * each independent fact against only its own native mirrors. */
function temporaryLocalCore(event:PublicGameEvent){
  const p=event.publicPayload,local=p.temporaryProgramInstallLocal;
  if(!record(local)||!exactKeys(local,["sourceDefinitionId","originStateVersion","step","turnSerial","receipt"])||!isCardDefinitionId(local.sourceDefinitionId)||!positiveInteger(local.originStateVersion)||!integer(local.step)||local.originStateVersion+local.step!==event.stateVersionAfter||!integer(local.turnSerial)||local.turnSerial!==event.turnSerial||!record(local.receipt)||local.receipt.kind!=="temporaryProgramInstall"||(p.actionType!==undefined&&p.actionType!==event.type))return;
  const {phase}=local.receipt,step=local.step;
  if(phase==="returned"){
    const boundary=local.receipt.boundary;
    if(step!==0||!record(boundary)||!exactKeys(boundary,["endingSide","endingTurnSerial","completionAction","completionActor"])||boundary.endingSide!=="runner"||!integer(boundary.endingTurnSerial)||event.turnSerial-boundary.endingTurnSerial<0||event.turnSerial-boundary.endingTurnSerial>1||boundary.completionAction!==event.type||boundary.completionActor!==p.actor||p.actionType!==event.type||!(event.type==="end_turn"&&p.actor==="runner"||event.type==="resolve_choice"&&(p.actor==="runner"||p.actor==="corp"))||!mirrorsMatch(p,["actor","actionType"]))return;
  }else if(p.actor!=="runner"|| (phase==="source"?event.type!=="play_event"||step!==0: event.type!=="resolve_choice"||p.choiceKind!=="select_cards"|| (phase==="selection"?step!==1:phase==="memory"?step!==2:phase==="installed"?step!==2&&step!==3:true)))return;
  return {...local,receipt:local.receipt};
}
const mirrorsMatch=(p:PublicEventPayload,keys:readonly string[])=>keys.every(key=>sameDirectMirror(p,key));
const ids=(x:unknown):x is import("./identifiers").CardDefinitionId[]=>Array.isArray(x)&&x.every(isCardDefinitionId);

const recoveryFlatOnly=(p:PublicEventPayload,keys:readonly string[])=>keys.every(key=>p.targets?.[key]===undefined&&p.amounts?.[key]===undefined);
const recoveryOwnFlatFields=[
 "actor","actionType","hiddenZoneAction","corpArchivesRecoveryPhase","corpArchivesRecoveryReveal","corpArchivesRecoveryLocal","choiceKind",
 "corpOperationOrigin","corpOperationHostDefinitionId","corpOperationHostPlayCredits","corpOperationHostPlayActions",
 "installedArchivesRecovery","installedArchivesRecoveryCredits","installedArchivesRecoveryActions","movedCount",
 "archivesRevealCount","archivesRevealDefinitionIds","archivesRevealTitles","actionCostClicks","turnActionOrdinalStart","turnActionOrdinalEnd","normalCreditsSpent","creditChanges",
] as const;
function recoveryLocalCore(event:PublicGameEvent){
  const local=event.publicPayload.corpArchivesRecoveryLocal,p=event.publicPayload;
  if(!record(local)||!exactKeys(local,["sourceDefinitionId","originStateVersion","step","turnSerial","receipt"])||!isCardDefinitionId(local.sourceDefinitionId)||!positiveInteger(local.originStateVersion)||!integer(local.step)||local.originStateVersion+local.step!==event.stateVersionAfter||local.turnSerial!==event.turnSerial||p.actor!=="corp"||!record(local.receipt)||local.receipt.kind!=="corpArchivesRecovery")return;
  if(local.receipt.phase==="opened"?(local.step!==0||!(event.type==="play_operation"||event.type==="trigger_ability")):(local.receipt.phase!=="completed"||local.step!==1||event.type!=="resolve_choice"))return;
  return local;
}
function recoveryFamilyClaims(event:PublicGameEvent){
  const supplied=event.publicPayload.chronicleParts;
  if(supplied===undefined)return [];
  if(!Array.isArray(supplied))return;
  return supplied.filter(part=>record(part)&&record(part.receipt)&&part.receipt.kind==="corpArchivesRecovery");
}
function recoverySourceMatches(event:PublicGameEvent,sourceDefinitionId:number){
  const claims=recoveryFamilyClaims(event);
  return !!claims&&claims.every(part=>part.sourceDefinitionId===sourceDefinitionId);
}
/** Only an actual, parseable opening can dispute an independent paid fact;
 * malformed grouping coordinates or a non-opening part are not payment evidence. */
function recoveryPaidFactMatches(event:PublicGameEvent,key:"paidCredits"|"paidClicks",value:number){
  const claims=recoveryFamilyClaims(event);
  return !!claims&&claims.every(part=>{
    const receipt=readCorpArchivesRecoveryShape(part.receipt);
    return receipt?.phase!=="opened"||receipt[key]===value;
  });
}
/** When a family part is supplied it must independently agree about
 * public disclosure. A malformed grouping clock does not grant publicity;
 * an absent part may still retain the native local/flat receipt. */
function recoveryPublicationMatches(event:PublicGameEvent,local:NonNullable<ReturnType<typeof recoveryLocalCore>>){
  const claims=recoveryFamilyClaims(event);
  if(!claims)return false;
  if(!claims.length)return true;
  const own=readCorpArchivesRecoveryShape(local.receipt);
  return own?.phase==="completed"&&claims.every(part=>{
    const receipt=readCorpArchivesRecoveryShape(part.receipt);
    return part.owner==="corp"&&part.startId===CHRONICLE_START_SLOTS.corpArchivesRecovery&&part.sourceDefinitionId===local.sourceDefinitionId&&receipt?.phase==="completed"&&receipt.profile.revealToRunner&&JSON.stringify(receipt.profile)===JSON.stringify(own.profile)&&JSON.stringify(receipt.revealedDefinitionIds)===JSON.stringify(own.revealedDefinitionIds)&&JSON.stringify(receipt.revealedTitles)===JSON.stringify(own.revealedTitles);
  });
}
export function readCorpArchivesRecoveryIndependentFacts(event:PublicGameEvent){
  const local=recoveryLocalCore(event),p=event.publicPayload;
  const facts:{sourceDefinitionId?:import("./identifiers").CardDefinitionId;paidCredits?:number;paidClicks?:number;actionUse?:{clicks:number;start:number;end:number};payment?:{credits:number;clicks:number};movement?:{movedCount:number;revealedDefinitionIds?:import("./identifiers").CardDefinitionId[];revealedTitles?:string[]}}={};
  if(!local)return facts;
  const r=local.receipt;
  if(recoverySourceMatches(event,local.sourceDefinitionId)&&p.sourceDefinitionId===local.sourceDefinitionId&&mirrorsMatch(p,["sourceDefinitionId"])&&p.amounts?.sourceDefinitionId===undefined&&(event.type!=="play_operation"||p.cardDefinitionId===local.sourceDefinitionId&&mirrorsMatch(p,["cardDefinitionId"])))facts.sourceDefinitionId=local.sourceDefinitionId;
  if(r.phase==="opened"){
    if(integer(r.paidCredits)&&p.normalCreditsSpent===r.paidCredits&&recoveryFlatOnly(p,["normalCreditsSpent"])&&recoveryPaidFactMatches(event,"paidCredits",r.paidCredits))facts.paidCredits=r.paidCredits;
    if(positiveInteger(r.paidClicks)&&p.actionCostClicks===r.paidClicks&&recoveryFlatOnly(p,["actionCostClicks"])&&recoveryPaidFactMatches(event,"paidClicks",r.paidClicks)){
      facts.paidClicks=r.paidClicks;
      const start=p.turnActionOrdinalStart,end=p.turnActionOrdinalEnd;
      if(positiveInteger(start)&&positiveInteger(end)&&end-start+1===r.paidClicks&&recoveryFlatOnly(p,["turnActionOrdinalStart","turnActionOrdinalEnd"]))facts.actionUse={clicks:r.paidClicks,start,end};
    }
    if(facts.paidCredits!==undefined&&facts.paidClicks!==undefined)facts.payment={credits:facts.paidCredits,clicks:facts.paidClicks};
  }else if(r.phase==="completed"&&integer(r.movedCount)&&p.movedCount===r.movedCount&&p.hiddenZoneAction==="v1922_corp_archives_to_hq"&&recoveryFlatOnly(p,["movedCount","hiddenZoneAction"])){
    const movement:NonNullable<typeof facts.movement>={movedCount:r.movedCount};
    if(p.corpArchivesRecoveryReveal===true&&recoveryFlatOnly(p,["corpArchivesRecoveryReveal"])&&readCorpArchivesRecoveryShape(r)?.profile.revealToRunner===true&&recoveryPublicationMatches(event,local)&&ids(r.revealedDefinitionIds)&&Array.isArray(r.revealedTitles)&&r.revealedTitles.every(x=>typeof x==="string"&&x.length>0)&&r.revealedDefinitionIds.length===r.movedCount&&r.revealedTitles.length===r.movedCount&&p.archivesRevealCount===r.movedCount&&p.archivesRevealDefinitionIds===r.revealedDefinitionIds.join(",")&&p.archivesRevealTitles===r.revealedTitles.join("|")&&recoveryFlatOnly(p,["archivesRevealCount","archivesRevealDefinitionIds","archivesRevealTitles"])){
      movement.revealedDefinitionIds=r.revealedDefinitionIds;movement.revealedTitles=r.revealedTitles;
    }
    facts.movement=movement;
  }
  return facts;
}
export function readCorpArchivesRecoveryLocal(event:PublicGameEvent){
  const local=recoveryLocalCore(event),p=event.publicPayload;if(!local)return;
  const receipt=readCorpArchivesRecoveryShape(local.receipt),facts=readCorpArchivesRecoveryIndependentFacts(event);
  if(!receipt||facts.sourceDefinitionId!==local.sourceDefinitionId||p.actionType!==event.type||p.hiddenZoneAction!=="v1922_corp_archives_to_hq"||p.corpArchivesRecoveryPhase!==receipt.phase||!recoveryFlatOnly(p,recoveryOwnFlatFields)||p.amounts?.sourceDefinitionId!==undefined||p.amounts?.cardDefinitionId!==undefined||!mirrorsMatch(p,["sourceDefinitionId","cardDefinitionId"]))return;
  if(["publicRevealDefinitionId","publicRevealDefinitionIds","publicRevealTitles","revealedCardInstanceIds","publicRevealKind","revealKind","archivesRevealAgendaDefinitionIds","eligibleCount","corpOperationHostId","targetCardDefinitionId","targetCardDefinitionIds"].some(key=>p[key as keyof PublicEventPayload]!==undefined||!mirrorsMatch(p,[key])))return;
  if(receipt.phase==="opened"){
    if(!facts.payment||!facts.actionUse||p.choiceKind!==undefined||p.corpArchivesRecoveryReveal!==undefined||p.movedCount!==undefined||p.archivesRevealCount!==undefined||p.archivesRevealDefinitionIds!==undefined||p.archivesRevealTitles!==undefined)return;
    const activation=receipt.profile.mode==="activation";
    if(activation?(event.type!=="trigger_ability"||p.installedArchivesRecovery!==true||p.installedArchivesRecoveryCredits!==receipt.paidCredits||p.installedArchivesRecoveryActions!==receipt.paidClicks||p.cardDefinitionId!==undefined):(event.type!=="play_operation"||p.installedArchivesRecovery!==undefined||p.installedArchivesRecoveryCredits!==undefined||p.installedArchivesRecoveryActions!==undefined))return;
    if(receipt.origin.kind==="scored_agenda_hosted"){
      if(p.corpOperationOrigin!=="scored_agenda_hosted"||p.corpOperationHostDefinitionId!==receipt.origin.hostDefinitionId||p.corpOperationHostPlayCredits!==receipt.paidCredits||p.corpOperationHostPlayActions!==receipt.paidClicks)return;
    }else if(p.corpOperationOrigin!==undefined||p.corpOperationHostDefinitionId!==undefined||p.corpOperationHostPlayCredits!==undefined||p.corpOperationHostPlayActions!==undefined)return;
  }else{
    if(!facts.movement||p.normalCreditsSpent!==undefined||p.actionCostClicks!==undefined||p.turnActionOrdinalStart!==undefined||p.turnActionOrdinalEnd!==undefined||p.choiceKind!=="select_cards"||p.cardDefinitionId!==undefined||p.corpOperationOrigin!==undefined||p.corpOperationHostDefinitionId!==undefined||p.corpOperationHostPlayCredits!==undefined||p.corpOperationHostPlayActions!==undefined||p.installedArchivesRecoveryCredits!==undefined||p.installedArchivesRecoveryActions!==undefined||(receipt.profile.mode==="activation"?p.installedArchivesRecovery!==true:p.installedArchivesRecovery!==undefined))return;
    if(receipt.profile.revealToRunner?!facts.movement.revealedDefinitionIds:p.corpArchivesRecoveryReveal!==undefined||p.archivesRevealCount!==undefined||p.archivesRevealDefinitionIds!==undefined||p.archivesRevealTitles!==undefined)return;
  }
  return {...receipt,sourceDefinitionId:local.sourceDefinitionId};
}
export function readCorpArchivesRecoveryReceipt(event:PublicGameEvent,input:PublicChroniclePart){
  const part=readPublicChroniclePart(input),local=recoveryLocalCore(event),valid=readCorpArchivesRecoveryLocal(event);
  if(!part||part.receipt.kind!=="corpArchivesRecovery"||!local||!valid||part.owner!=="corp"||part.startId!==CHRONICLE_START_SLOTS.corpArchivesRecovery||part.sourceDefinitionId!==local.sourceDefinitionId||part.step!==local.step||part.originStateVersion!==local.originStateVersion||part.status!==(valid.phase==="opened"?"open":"completed"))return;
  const {sourceDefinitionId,...receipt}=valid;
  if(JSON.stringify(part.receipt)!==JSON.stringify(receipt))return;
  return valid;
}

/** These are the current family-owned aliases, not an event-wide allowlist. */
const gripReturnPrimaryAliases = [
  "cardImplementationTopTrashTargetId", "targetCardId", "targetDefinitionId", "targetCardDefinitionId",
  "targetCardDefinitionIds", "returnedCardDefinitionIds", "returnedDefinitionId", "returnedDefinitionIds", "returnedProgramDefinitionId", "returnedProgramDefinitionIds",
  "returnedCardInstanceId", "returnedCardInstanceIds", "publicRevealDefinitionId", "publicRevealDefinitionIds",
  "publicRevealTitles", "publicRevealKind", "revealKind", "cardImplementationEffectKind", "choiceKind", "sourceTitle",
] as const;
const gripReturnFlatOnly = [
  "hiddenZoneAction", "hiddenZoneBarrier", "sourceZone", "searchedZone", "destinationZone", "returnedToGrip",
  "hostedProgramCountAfter", "normalCreditsSpent", "actionCostClicks", "turnActionOrdinalStart", "turnActionOrdinalEnd",
  "runnerGripReturnLocal", "actor", "actionType", "label", "title", "cardImplementationAbility", "cardImplementationAbilityTiming",
  "abilityId", "abilityFamily", "effectKind", "cardDefinitionId", "sourceCardInstanceId",
] as const;
export const runnerGripReturnOwnFields = [
  ...gripReturnPrimaryAliases, ...gripReturnFlatOnly.filter(key=>key!=="actor"&&key!=="actionType"),
  "sourceDefinitionId", "returnedCardDefinitionId", "returnedCount", "movedCardCount", "runnerCreditsAfter",
] as const;
/** Remove only this family's own raw primary fields. Valid independent effects and net changes stay. */
export function stripRunnerGripReturnPrimary(payload: PublicEventPayload):PublicEventPayload {
  const clean:PublicEventPayload={...payload, ...(payload.targets && {targets:{...payload.targets}}), ...(payload.amounts && {amounts:{...payload.amounts}})};
  for(const key of runnerGripReturnOwnFields){
    delete clean[key];
    if(clean.targets)delete clean.targets[key];
    if(clean.amounts)delete clean.amounts[key];
  }
  return clean;
}
const gripReturnLocalKeys=["sourceDefinitionId","originStateVersion","step","turnSerial","receipt"] as const;
const gripReturnPartKeys=["sourceDefinitionId","originStateVersion","startId","step","status","owner","receipt"] as const;

/** Common event and own carrier binding. Primary shape validation remains
 * closed; a damaged unrelated field does not itself refute a valid fact. */
function gripReturnEventBound(event:PublicGameEvent){
  const p=event.publicPayload;
  return p.actor==="runner"&&p.actionType===event.type&&event.type==="activated_card_ability"&&
    positiveInteger(event.stateVersionAfter)&&event.stateVersionBefore+1===event.stateVersionAfter&&integer(event.turnSerial);
}
function gripReturnLocalBinding(event:PublicGameEvent){
  const local=event.publicPayload.runnerGripReturnLocal;
  if(!gripReturnEventBound(event)||!record(local)||!isCardDefinitionId(local.sourceDefinitionId)||
     local.step!==0||local.originStateVersion!==event.stateVersionAfter||local.turnSerial!==event.turnSerial||
     !record(local.receipt)||local.receipt.kind!=="runnerGripReturn")return;
  return local;
}
function gripReturnLocalCore(event:PublicGameEvent){
  const local=gripReturnLocalBinding(event);
  return local&&exactKeys(local,gripReturnLocalKeys)?local:undefined;
}

type AtomicReceiptWitness={sourceDefinitionId:import("./identifiers").CardDefinitionId;receipt:Record<string,unknown>;establishes:boolean};
/** Independently bind each carrier to this exact atomary event. An invalid
 * clock/owner/phase has no claim here. A carrier with extra outer fields
 * cannot establish a fact on its own, but a separately well-bound, typed
 * value can still dispute the same fact (even when its other fields fail).
 * The strict primary readers below still require both complete receipts. */
function gripReturnWitnesses(event:PublicGameEvent):AtomicReceiptWitness[]{
  if(!gripReturnEventBound(event))return [];
  const witnesses:AtomicReceiptWitness[]=[];
  const local=gripReturnLocalBinding(event);
  if(local)witnesses.push({sourceDefinitionId:local.sourceDefinitionId,receipt:local.receipt,establishes:exactKeys(local,gripReturnLocalKeys)});
  const parts:unknown=event.publicPayload.chronicleParts;
  if(Array.isArray(parts))for(const raw of parts){
    if(!record(raw)||raw.owner!=="runner"||raw.step!==0||raw.status!=="completed"||
       raw.startId!==CHRONICLE_START_SLOTS.runnerGripReturn||raw.originStateVersion!==event.stateVersionAfter||
       !isCardDefinitionId(raw.sourceDefinitionId)||!record(raw.receipt)||raw.receipt.kind!=="runnerGripReturn")continue;
    witnesses.push({sourceDefinitionId:raw.sourceDefinitionId,receipt:raw.receipt,establishes:exactKeys(raw,gripReturnPartKeys)});
  }
  return witnesses;
}

/** Missing/ill-typed values are not contradictory evidence. At least one
 * bound carrier must establish this specific fact, and every independently
 * valid witness of it must agree. No complete primary is synthesized. */
function agreedAtomicReceiptFact<T>(witnesses:readonly AtomicReceiptWitness[],read:(w:AtomicReceiptWitness)=>T|undefined,equal:(a:T,b:T)=>boolean=(a,b)=>a===b):T|undefined{
  let established:T|undefined;
  const values:{value:T;establishes:boolean}[]=[];
  for(const witness of witnesses){
    const value=read(witness);
    if(value!==undefined)values.push({value,establishes:witness.establishes});
  }
  for(const entry of values)if(entry.establishes){
    established=entry.value;
    break;
  }
  return established!==undefined&&values.every(entry=>equal(entry.value,established!))?established:undefined;
}
const gripReturnZone=(value:unknown)=>value==="heap"||value==="hosted_on_source"?value:undefined;
function gripReturnMovementWitness({receipt:r}:AtomicReceiptWitness):RunnerGripReturnMovement|undefined{
  if(!isCardDefinitionId(r.returnedDefinitionId))return;
  if(r.sourceZone==="heap"&&r.hostedProgramCountAfter===undefined)return {sourceZone:"heap",returnedDefinitionId:r.returnedDefinitionId};
  if(r.sourceZone==="hosted_on_source"&&integer(r.hostedProgramCountAfter))return {sourceZone:"hosted_on_source",returnedDefinitionId:r.returnedDefinitionId,hostedProgramCountAfter:r.hostedProgramCountAfter};
}
function gripReturnMovementFact(witnesses:readonly AtomicReceiptWitness[]):RunnerGripReturnMovement|undefined{
  // Movement must be positively supplied together by one carrier. A present,
  // well-bound typed field can contradict that movement even if the rest
  // of its receipt is damaged; an absent field is not a second result.
  const movement=agreedAtomicReceiptFact(witnesses,gripReturnMovementWitness,(a,b)=>
    a.sourceZone===b.sourceZone&&a.returnedDefinitionId===b.returnedDefinitionId&&a.hostedProgramCountAfter===b.hostedProgramCountAfter);
  if(!movement)return;
  for(const {receipt:r} of witnesses){
    const zone=gripReturnZone(r.sourceZone);
    if(zone!==undefined&&zone!==movement.sourceZone||
       isCardDefinitionId(r.returnedDefinitionId)&&r.returnedDefinitionId!==movement.returnedDefinitionId||
       integer(r.hostedProgramCountAfter)&&movement.sourceZone==="hosted_on_source"&&r.hostedProgramCountAfter!==movement.hostedProgramCountAfter)return;
  }
  return movement;
}
function gripReturnActionMarker(sourceZone:unknown){
  return sourceZone==="heap"?"p3_38_move_top_trash_to_grip":sourceZone==="hosted_on_source"?"move_top_hosted_program_to_grip":undefined;
}
function gripReturnTargetMirror(p:PublicEventPayload,key:"sourceDefinitionId"|"returnedCardDefinitionId"){
  return p.targets?.[key]===p[key]&&p.targets?.[key]!==undefined&&p.amounts?.[key]===undefined;
}
function gripReturnAmountMirror(p:PublicEventPayload,key:"returnedCount"|"movedCardCount"|"runnerCreditsAfter"){
  return p.amounts?.[key]===p[key]&&p.amounts?.[key]!==undefined&&p.targets?.[key]===undefined;
}
export function readRunnerGripReturnIndependentFacts(event:PublicGameEvent){
  const witnesses=gripReturnWitnesses(event),p=event.publicPayload;
  const facts:{sourceDefinitionId?:import("./identifiers").CardDefinitionId;paidCredits?:number;paidClicks?:number;actionUse?:{clicks:number;start:number;end:number};movement?:RunnerGripReturnMovement;payment?:{credits:number;clicks:number}}={};
  const sourceDefinitionId=agreedAtomicReceiptFact(witnesses,w=>w.sourceDefinitionId);
  if(sourceDefinitionId!==undefined&&p.sourceDefinitionId===sourceDefinitionId&&p.cardDefinitionId===sourceDefinitionId&&
     gripReturnTargetMirror(p,"sourceDefinitionId")&&recoveryFlatOnly(p,["cardDefinitionId"]))facts.sourceDefinitionId=sourceDefinitionId;
  const paidCredits=agreedAtomicReceiptFact(witnesses,w=>integer(w.receipt.paidCredits)?w.receipt.paidCredits:undefined);
  if(paidCredits!==undefined&&p.normalCreditsSpent===paidCredits&&recoveryFlatOnly(p,["normalCreditsSpent"]))facts.paidCredits=paidCredits;
  const paidClicks=agreedAtomicReceiptFact(witnesses,w=>positiveInteger(w.receipt.paidClicks)?w.receipt.paidClicks:undefined);
  if(paidClicks!==undefined&&p.actionCostClicks===paidClicks&&recoveryFlatOnly(p,["actionCostClicks"])){
    facts.paidClicks=paidClicks;
    const start=p.turnActionOrdinalStart,end=p.turnActionOrdinalEnd;
    if(positiveInteger(start)&&positiveInteger(end)&&end-start+1===paidClicks&&recoveryFlatOnly(p,["turnActionOrdinalStart","turnActionOrdinalEnd"]))facts.actionUse={clicks:paidClicks,start,end};
  }
  if(facts.paidCredits!==undefined&&facts.paidClicks!==undefined)facts.payment={credits:facts.paidCredits,clicks:facts.paidClicks};
  const movement=gripReturnMovementFact(witnesses);
  if(!movement)return facts;
  const marker=gripReturnActionMarker(movement.sourceZone);
  if(marker&&p.hiddenZoneAction===marker&&p.hiddenZoneBarrier===true&&p.sourceZone===movement.sourceZone&&p.destinationZone==="grip"&&p.returnedToGrip===true&&p.returnedCount===1&&p.movedCardCount===1&&
     p.returnedCardDefinitionId===movement.returnedDefinitionId&&gripReturnTargetMirror(p,"returnedCardDefinitionId")&&
     gripReturnAmountMirror(p,"returnedCount")&&gripReturnAmountMirror(p,"movedCardCount")&&
     recoveryFlatOnly(p,["hiddenZoneAction","hiddenZoneBarrier","sourceZone","destinationZone","returnedToGrip"])&&
     (movement.sourceZone!=="heap"||p.searchedZone==="runner_heap"&&recoveryFlatOnly(p,["searchedZone"]))&&
     (movement.sourceZone==="heap"||p.hostedProgramCountAfter===movement.hostedProgramCountAfter&&recoveryFlatOnly(p,["hostedProgramCountAfter"])))facts.movement=movement;
  return facts;
}
export function readRunnerGripReturnLocal(event:PublicGameEvent){
  const local=gripReturnLocalCore(event),p=event.publicPayload;if(!local)return;
  const receipt=readRunnerGripReturnShape(local.receipt),facts=readRunnerGripReturnIndependentFacts(event);
  if(!receipt||facts.sourceDefinitionId!==local.sourceDefinitionId||!facts.payment||!facts.actionUse||!facts.movement||
     !recoveryFlatOnly(p,gripReturnFlatOnly)||gripReturnPrimaryAliases.some(key=>p[key]!==undefined||!recoveryFlatOnly(p,[key]))||
     event.visibilityClass!=="hidden_info_barrier"||p.redactedKind!=="hidden_zone"||p.targets?.redactedKind!=="hidden_zone"||p.amounts?.redactedKind!==undefined||
     p.visibility?.class!=="hidden_info_barrier"||p.visibility.hiddenZoneBarrier!==true||p.visibility.redactedKind!=="hidden_zone"||
     p.abilityFamily!=="hidden-zone"||p.abilityId!==gripReturnActionMarker(receipt.sourceZone)||p.effectKind!=="hidden_zone"||
     p.cardImplementationAbility!=="activated"||p.cardImplementationAbilityTiming!=="runner_main")return;
  if(receipt.sourceZone==="heap"){
    if(p.hostedProgramCountAfter!==undefined||!integer(p.runnerCreditsAfter)||!gripReturnAmountMirror(p,"runnerCreditsAfter"))return;
  }else if(p.searchedZone!==undefined||p.runnerCreditsAfter!==undefined||!recoveryFlatOnly(p,["runnerCreditsAfter"]))return;
  return {...receipt,sourceDefinitionId:local.sourceDefinitionId};
}
export function readRunnerGripReturnReceipt(event:PublicGameEvent,input:PublicChroniclePart){
  const part=readPublicChroniclePart(input),local=gripReturnLocalCore(event),valid=readRunnerGripReturnLocal(event);
  if(!part||part.receipt.kind!=="runnerGripReturn"||!local||!valid||part.owner!=="runner"||part.startId!==CHRONICLE_START_SLOTS.runnerGripReturn||part.sourceDefinitionId!==local.sourceDefinitionId||part.step!==0||part.originStateVersion!==local.originStateVersion||part.status!=="completed")return;
  const {sourceDefinitionId,...receipt}=valid;
  if(JSON.stringify(part.receipt)!==JSON.stringify(receipt))return;
  return valid;
}

export type TemporaryProgramInstallIndependentFacts={
  payment?:{credits:number;clicks:number};
  installed?:{zone:"stack"|"heap";definitionId:import("./identifiers").CardDefinitionId;creditsPaid:0;shuffled:true};
  muTrashedDefinitionIds?:import("./identifiers").CardDefinitionId[];
  returnedDefinitionIds?:import("./identifiers").CardDefinitionId[];
  hostTrashedDefinitionIds?:import("./identifiers").CardDefinitionId[];
};
export function readTemporaryProgramInstallIndependentFacts(event:PublicGameEvent):TemporaryProgramInstallIndependentFacts{
  const local=temporaryLocalCore(event);if(!local)return {};
  const p=event.publicPayload,r=local.receipt,phase=r.phase,result:TemporaryProgramInstallIndependentFacts={};
  // Source attribution is validated by the complete local receipt; independent actual effects retain their own bindings.
  if(phase==="source"){
    const pool=p.normalCreditsSpent,hosted=p.hostedCreditsSpent??0;
    if(p.cardDefinitionId===local.sourceDefinitionId&&p.hiddenZoneAction==="p3_38_stack_or_trash_program_install_source_choice"&&integer(r.paidCredits)&&integer(r.paidClicks)&&p.actionCostClicks===r.paidClicks&&integer(pool)&&integer(hosted)&&pool+hosted===r.paidCredits&&mirrorsMatch(p,["cardDefinitionId","hiddenZoneAction","actionCostClicks","normalCreditsSpent","hostedCreditsSpent"]))result.payment={credits:r.paidCredits,clicks:r.paidClicks};
  }else if(phase==="installed"){
    const zone=r.zone,id=r.definitionId;
    if((zone==="stack"||zone==="heap")&&isCardDefinitionId(id)&&r.creditsPaid===0&&r.shuffled===true&&p.hiddenZoneAction==="p3_38_stack_or_trash_program_install"&&p.temporaryInstall===true&&p.searchDestination==="install_program"&&p.selectedCount===1&&p.shuffled===true&&p.searchShuffleAfter===true&&p.searchReveal===(zone==="stack"?"public":"hidden")&&p.installedProgramDefinitionId===id&&(zone==="stack"?p.publicRevealKind==="reveal"&&p.revealKind==="reveal"&&p.publicRevealDefinitionId===id&&p.cardDefinitionId===id&&mirrorsMatch(p,["cardDefinitionId"]):p.publicRevealKind===undefined&&p.publicRevealDefinitionId===undefined&&p.revealKind===undefined)&&mirrorsMatch(p,["hiddenZoneAction","temporaryInstall","searchDestination","selectedCount","shuffled","searchShuffleAfter","searchReveal","installedProgramDefinitionId","publicRevealKind","publicRevealDefinitionId","revealKind"]))result.installed={zone,definitionId:id,creditsPaid:0,shuffled:true};
    const trash=r.muTrashedDefinitionIds;
    if(local.step===3&&p.abilityId==="runner_program_trash_before_install"&&ids(trash)&&trash.length>0&&p.trashedCount===trash.length&&p.trashedCardDefinitionIds===trash.join(",")&&mirrorsMatch(p,["abilityId","trashedCount","trashedCardDefinitionIds"]))result.muTrashedDefinitionIds=trash;
    else if(local.step===2&&ids(trash)&&trash.length===0)result.muTrashedDefinitionIds=[];
  }else if(phase==="returned"&&p.hiddenZoneAction==="temporary_program_install_end_turn_return"&&mirrorsMatch(p,["hiddenZoneAction"])&&Array.isArray(r.results)&&r.results.length){
    const rows=r.results;
    const guestLists=rows.every(row=>record(row)&&ids(row.trashedDefinitionIds))?rows.flatMap(row=>row.trashedDefinitionIds):undefined;
    if(guestLists&&(guestLists.length?p.trashedCount===guestLists.length&&p.trashedCardDefinitionIds===guestLists.join(","):p.trashedCount===undefined&&p.trashedCardDefinitionIds===undefined)&&mirrorsMatch(p,["trashedCount","trashedCardDefinitionIds"]))result.hostTrashedDefinitionIds=guestLists;
    if(rows.every(row=>record(row)&&isCardDefinitionId(row.definitionId))&&p.returnedCount===rows.length&&p.returnedCardDefinitionIds===rows.map(row=>row.definitionId).join(",")&&mirrorsMatch(p,["returnedCount","returnedCardDefinitionIds"]))result.returnedDefinitionIds=rows.map(row=>row.definitionId);
  }
  return result;
}

/** Validate every primary fact prior to joining it to the common collector. */
export function readTemporaryProgramInstallLocal(event:PublicGameEvent){
  const local=temporaryLocalCore(event);if(!local)return;
  const p=event.publicPayload,receipt=readTemporaryProgramInstallShape(local.receipt);if(!receipt||p.actionType!==event.type||!mirrorsMatch(p,["actor","actionType"])||p.temporaryProgramInstallPhase!==receipt.phase||!mirrorsMatch(p,["temporaryProgramInstallPhase"])||p.targets?.temporaryProgramInstallLocal!==undefined||p.amounts?.temporaryProgramInstallLocal!==undefined)return;
  const facts=readTemporaryProgramInstallIndependentFacts(event);
  // The actual temporary-program producer never emits these alternative
  // search/install aliases in any of its installation phases. Neither a
  // matching identity nor a nested-only value owns a second alias. The
  // separate return boundary may carry independent native effects.
  if(receipt.phase!=="returned"&&(p.sourceDefinitionId!==local.sourceDefinitionId||!mirrorsMatch(p,["sourceDefinitionId","choiceKind","abilityId"])||
    p.installedCardDefinitionId!==undefined||p.searchedZone!==undefined||p.publicRevealDefinitionIds!==undefined||p.publicRevealTitles!==undefined||p.revealedCardInstanceIds!==undefined||
    !mirrorsMatch(p,["installedCardDefinitionId","searchedZone","publicRevealDefinitionIds","publicRevealTitles","revealedCardInstanceIds"])))return;
  if(receipt.phase==="source"&&!facts.payment)return;
  if(receipt.phase==="selection"&&(p.hiddenZoneAction!=="p3_38_stack_or_trash_program_install_source_selected"||!mirrorsMatch(p,["hiddenZoneAction"])))return;
  if(receipt.phase==="memory"&&(p.abilityId!=="runner_program_trash_before_install"||p.installDeferredForMemory!==true||!mirrorsMatch(p,["installDeferredForMemory"])))return;
  if(receipt.phase==="installed"&&(!facts.installed||!facts.muTrashedDefinitionIds||
    receipt.zone==="heap"&&(p.cardDefinitionId!==undefined||!mirrorsMatch(p,["cardDefinitionId"]))))return;
  if(receipt.phase==="returned"&&(!facts.returnedDefinitionIds||!facts.hostTrashedDefinitionIds||receipt.results[0]!.sourceDefinitionId!==local.sourceDefinitionId||receipt.results.some(r=>r.installationOriginStateVersion>=local.originStateVersion)))return;
  if((receipt.phase==="source"||receipt.phase==="selection"||receipt.phase==="memory")&&((receipt.phase==="source"?p.cardDefinitionId!==local.sourceDefinitionId:p.cardDefinitionId!==undefined)||p.installedProgramDefinitionId!==undefined||p.publicRevealDefinitionId!==undefined||p.publicRevealKind!==undefined||p.revealKind!==undefined||p.searchReveal!==undefined||p.shuffled!==undefined||!mirrorsMatch(p,["cardDefinitionId","installedProgramDefinitionId","publicRevealDefinitionId","publicRevealKind","revealKind","searchReveal","shuffled"])))return;
  return {...receipt,sourceDefinitionId:local.sourceDefinitionId as import("./identifiers").CardDefinitionId};
}
export function readTemporaryProgramInstallReceipt(event:PublicGameEvent,input:PublicChroniclePart){
  const part=readPublicChroniclePart(input);if(!part||part.receipt.kind!=="temporaryProgramInstall")return;
  const local=temporaryLocalCore(event),valid=readTemporaryProgramInstallLocal(event);
  if(!local||!valid||part.owner!=="runner"||part.startId!==CHRONICLE_START_SLOTS.temporaryProgramInstall||part.sourceDefinitionId!==local.sourceDefinitionId||part.step!==local.step||part.originStateVersion!==local.originStateVersion||part.status!==((valid.phase==="installed"||valid.phase==="returned")?"completed":"open"))return;
  const {sourceDefinitionId,...receipt}=valid;
  if(JSON.stringify(part.receipt)!==JSON.stringify(receipt))return;
  return {...part.receipt,sourceDefinitionId};
}

/** Only the atom owns these raw receipt mirrors and aliases. Independent
 * effects, counters, credits, and other families' Local carriers stay intact. */
const heapInstallAliases=[
  "targetCardId","targetDefinitionId","targetCardDefinitionId","targetCardDefinitionIds","targetCardInstanceId","targetIceDefinitionId",
  "installedDefinitionId","installedDefinitionIds","installedProgramDefinitionIds","installedCardDefinitionIds",
  "installedCardInstanceId","installedProgramInstanceId","hostCardId","hostOnCardId","hostCardInstanceId","hostCardDefinitionId",
  "removedDefinitionId","removedCardDefinitionIds","sourceTitle","selectedTargetLabel","selectedTargetServerLabel",
  "selectedCardId","selectedSubtype","runnerInstallPaymentSourceIds","runnerInstallPaymentSourceAmounts","runnerInstallPaymentLabel",
  "choiceKind","hiddenZoneAction","searchedZone","searchDestination","selectedCount","shufflePerformed","shuffled","publicRevealDefinitionId",
  "publicRevealDefinitionIds","publicRevealTitles","publicRevealKind","revealKind","revealedCardInstanceIds","sourceTrashed","trashedCardDefinitionId",
  "directStackInstallTargetPending","installedProgramCount","installed","installDeferredForMemory",
] as const;
const heapInstallTargets=["sourceDefinitionId","installedProgramDefinitionId","hostDefinitionId"] as const;
const heapInstallFlatOnly=[
  "directStackInstallLocal","directStackInstallPhase","directStackInstallPaidCredits","directStackInstallPaidClicks","heapProgramInstalled",
  "cardDefinitionId","sourceCardInstanceId","title","label","cardImplementationAbility","cardImplementationAbilityTiming",
  "sourceRemoved","removedCardDefinitionId","specialZone","specialZoneVisibility","installedCardDefinitionId","installedFromZone","installCostPaid",
  "runnerInstallNormalCreditsPaid","runnerInstallHostedCreditsPaid","runnerInstallRecurringCreditsPaid","runnerInstallTemporaryCreditsPaid","runnerInstallPaymentSourceDefinitionIds",
  "selectedTargetServerId","selectedTargetIcePosition","selectedTargetDefinitionId","installedProgramSubtype","directStackInstallHostZone","directStackInstallHostPosition",
  "actionCostClicks","turnActionOrdinalStart","turnActionOrdinalEnd",
] as const;
export function hasDirectHeapInstallPrimary(p:PublicEventPayload):boolean {
  return p.heapProgramInstalled===true||p.directStackInstallLocal?.installCost==="heap_discount"||
    (Array.isArray(p.chronicleParts)&&p.chronicleParts.some(part=>part?.receipt?.kind==="directStackInstall"&&part.receipt.installCost==="heap_discount"));
}
export function stripDirectStackInstallPrimary(payload:PublicEventPayload):PublicEventPayload {
  const clean:PublicEventPayload={...payload,...(payload.targets&&{targets:{...payload.targets}}),...(payload.amounts&&{amounts:{...payload.amounts}})};
  for(const key of [...heapInstallAliases,...heapInstallTargets,...heapInstallFlatOnly]){
    delete clean[key];
    if(clean.targets)delete clean.targets[key];
    if(clean.amounts)delete clean.amounts[key];
  }
  return clean;
}
const heapInstallLocalKeys=["sourceDefinitionId","originStateVersion","turnSerial","step","installCost","phase","receipt"] as const;
function heapInstallEventBound(event:PublicGameEvent){
  const p=event.publicPayload;
  return event.type==="activated_card_ability"&&p.actionType===event.type&&p.actor==="runner"&&p.heapProgramInstalled===true&&
    positiveInteger(event.stateVersionAfter)&&event.stateVersionBefore+1===event.stateVersionAfter&&integer(event.turnSerial)&&
    event.visibilityClass==="public"&&p.visibility?.class==="public"&&
    p.cardImplementationAbility==="activated"&&p.cardImplementationAbilityTiming==="runner_main"&&
    recoveryFlatOnly(p,["actor","actionType","heapProgramInstalled","cardImplementationAbility","cardImplementationAbilityTiming"]);
}
function heapInstallLocalBinding(event:PublicGameEvent){
  const local=event.publicPayload.directStackInstallLocal;
  if(!heapInstallEventBound(event)||!record(local)||local.installCost!=="heap_discount"||local.phase!=="installed"||
     !isCardDefinitionId(local.sourceDefinitionId)||local.originStateVersion!==event.stateVersionAfter||local.step!==0||local.turnSerial!==event.turnSerial||
     !record(local.receipt)||local.receipt.kind!=="directStackInstall"||local.receipt.installCost!=="heap_discount"||local.receipt.phase!=="installed")return;
  return local;
}
function heapInstallWitnesses(event:PublicGameEvent):AtomicReceiptWitness[]{
  if(!heapInstallEventBound(event))return [];
  const witnesses:AtomicReceiptWitness[]=[];
  const local=heapInstallLocalBinding(event);
  if(local)witnesses.push({sourceDefinitionId:local.sourceDefinitionId,receipt:local.receipt,establishes:exactKeys(local,heapInstallLocalKeys)});
  const parts:unknown=event.publicPayload.chronicleParts;
  if(Array.isArray(parts))for(const raw of parts){
    if(!record(raw)||raw.owner!=="runner"||raw.step!==0||raw.status!=="completed"||raw.startId!==CHRONICLE_START_SLOTS.directStackInstall||
       raw.originStateVersion!==event.stateVersionAfter||!isCardDefinitionId(raw.sourceDefinitionId)||!record(raw.receipt)||
       raw.receipt.kind!=="directStackInstall"||raw.receipt.installCost!=="heap_discount"||raw.receipt.phase!=="installed")continue;
    witnesses.push({sourceDefinitionId:raw.sourceDefinitionId,receipt:raw.receipt,establishes:exactKeys(raw,gripReturnPartKeys)});
  }
  return witnesses;
}
function heapTargetMirror(p:PublicEventPayload,key:typeof heapInstallTargets[number]){
  return p.targets?.[key]===p[key]&&p.targets?.[key]!==undefined&&p.amounts?.[key]===undefined;
}
const heapPaymentKeys=["runnerInstallNormalCreditsPaid","runnerInstallHostedCreditsPaid","runnerInstallRecurringCreditsPaid","runnerInstallTemporaryCreditsPaid","runnerInstallPaymentSourceDefinitionIds"] as const;
const heapTargetKeys=["selectedTargetServerId","selectedTargetIcePosition","selectedTargetDefinitionId","installedProgramSubtype"] as const;
const heapHostKeys=["directStackInstallHostZone","directStackInstallHostPosition"] as const;
function heapTargetMatches(p:PublicEventPayload,target:DirectStackInstallTarget|null|undefined){
  return recoveryFlatOnly(p,heapTargetKeys)&&
    (target?.kind==="ice"?p.selectedTargetServerId===target.serverId&&p.selectedTargetIcePosition===target.position&&p.selectedTargetDefinitionId===target.definitionId&&p.installedProgramSubtype===undefined:
      target?.kind==="subtype"?p.installedProgramSubtype===target.subtype&&p.selectedTargetServerId===undefined&&p.selectedTargetIcePosition===undefined&&p.selectedTargetDefinitionId===undefined:
      heapTargetKeys.every(k=>p[k]===undefined));
}
function heapHostMatches(p:PublicEventPayload,host:DirectStackInstallHost|null|undefined){
  return recoveryFlatOnly(p,heapHostKeys)&&(host?p.hostDefinitionId===host.definitionId&&heapTargetMirror(p,"hostDefinitionId")&&p.directStackInstallHostZone===host.zone&&p.directStackInstallHostPosition===host.position:
    p.hostDefinitionId===undefined&&mirrorsMatch(p,["hostDefinitionId"])&&heapHostKeys.every(k=>p[k]===undefined));
}
function heapPaymentMatches(p:PublicEventPayload,payment:DirectHeapInstallPayment,credits:number){
  return payment.normal+payment.hosted+payment.temporary===credits&&recoveryFlatOnly(p,heapPaymentKeys)&&
    p.runnerInstallNormalCreditsPaid===payment.normal&&p.runnerInstallHostedCreditsPaid===payment.hosted&&p.runnerInstallRecurringCreditsPaid===payment.recurring&&p.runnerInstallTemporaryCreditsPaid===payment.temporary&&
    p.runnerInstallPaymentSourceDefinitionIds===(payment.sourceDefinitionIds.length?payment.sourceDefinitionIds.join(","):undefined);
}
function heapTargetDisputed(witnesses:readonly AtomicReceiptWitness[],target:DirectStackInstallTarget){
  return witnesses.some(({receipt:r})=>{
    if(!record(r.target))return false;
    const t=r.target;
    if((t.kind==="ice"||t.kind==="subtype")&&t.kind!==target.kind)return true;
    if(t.kind==="subtype"&&target.kind==="subtype")return typeof t.subtype==="string"&&t.subtype.length>0&&t.subtype!==target.subtype;
    return t.kind==="ice"&&target.kind==="ice"&&((t.serverId==="hq"||t.serverId==="rd"||t.serverId==="archives"||isRemoteServerId(t.serverId))&&t.serverId!==target.serverId||
      positiveInteger(t.position)&&t.position!==target.position||isCardDefinitionId(t.definitionId)&&t.definitionId!==target.definitionId);
  });
}
function heapHostDisputed(witnesses:readonly AtomicReceiptWitness[],host:DirectStackInstallHost){
  return witnesses.some(({receipt:r})=>record(r.host)&&(isCardDefinitionId(r.host.definitionId)&&r.host.definitionId!==host.definitionId||
    (r.host.zone==="programs"||r.host.zone==="hardware")&&r.host.zone!==host.zone||positiveInteger(r.host.position)&&r.host.position!==host.position));
}
function heapPaymentDisputed(witnesses:readonly AtomicReceiptWitness[],payment:DirectHeapInstallPayment){
  return witnesses.some(({receipt:r})=>{
    const p=r.payment;if(!record(p))return false;
    return (["normal","hosted","recurring","temporary"] as const).some(k=>integer(p[k])&&p[k]!==payment[k])||
      Array.isArray(p.sourceDefinitionIds)&&p.sourceDefinitionIds.every(isCardDefinitionId)&&p.sourceDefinitionIds.join(",")!==payment.sourceDefinitionIds.join(",");
  });
}
export function readDirectStackInstallIndependentFacts(event:PublicGameEvent){
  const p=event.publicPayload,witnesses=heapInstallWitnesses(event);
  const facts:{sourceDefinitionId?:import("./identifiers").CardDefinitionId;sourceRemoved?:true;paidCredits?:number;paidClicks?:number;actionUse?:{clicks:number;start:number;end:number};installCredits?:number;installationPayment?:DirectHeapInstallPayment;movement?:{definitionId:import("./identifiers").CardDefinitionId;target?:DirectStackInstallTarget;host?:DirectStackInstallHost}}={};
  const sourceDefinitionId=agreedAtomicReceiptFact(witnesses,w=>w.sourceDefinitionId);
  if(sourceDefinitionId!==undefined&&p.sourceDefinitionId===sourceDefinitionId&&heapTargetMirror(p,"sourceDefinitionId")&&p.cardDefinitionId===sourceDefinitionId&&recoveryFlatOnly(p,["cardDefinitionId"]))facts.sourceDefinitionId=sourceDefinitionId;
  const removed=agreedAtomicReceiptFact(witnesses,w=>typeof w.receipt.sourceRemoved==="boolean"?w.receipt.sourceRemoved:undefined);
  if(removed===true&&facts.sourceDefinitionId!==undefined&&p.sourceRemoved===true&&p.removedCardDefinitionId===facts.sourceDefinitionId&&p.specialZone==="removed_from_game"&&p.specialZoneVisibility==="public"&&recoveryFlatOnly(p,["sourceRemoved","removedCardDefinitionId","specialZone","specialZoneVisibility"]))facts.sourceRemoved=true;
  const paidCredits=agreedAtomicReceiptFact(witnesses,w=>integer(w.receipt.paidCredits)?w.receipt.paidCredits:undefined);
  if(paidCredits!==undefined&&p.directStackInstallPaidCredits===paidCredits&&recoveryFlatOnly(p,["directStackInstallPaidCredits"]))facts.paidCredits=paidCredits;
  const paidClicks=agreedAtomicReceiptFact(witnesses,w=>integer(w.receipt.paidClicks)?w.receipt.paidClicks:undefined);
  if(paidClicks!==undefined&&paidClicks>0&&p.directStackInstallPaidClicks===paidClicks&&p.actionCostClicks===paidClicks&&recoveryFlatOnly(p,["directStackInstallPaidClicks","actionCostClicks"])){
    facts.paidClicks=paidClicks;
    const start=p.turnActionOrdinalStart,end=p.turnActionOrdinalEnd;
    if(positiveInteger(start)&&positiveInteger(end)&&end-start+1===paidClicks&&recoveryFlatOnly(p,["turnActionOrdinalStart","turnActionOrdinalEnd"]))facts.actionUse={clicks:paidClicks,start,end};
  }
  const installCredits=agreedAtomicReceiptFact(witnesses,w=>integer(w.receipt.creditsPaid)?w.receipt.creditsPaid:undefined);
  if(installCredits!==undefined&&p.installCostPaid===installCredits&&recoveryFlatOnly(p,["installCostPaid"])){
    facts.installCredits=installCredits;
    const payment=agreedAtomicReceiptFact(witnesses,w=>readDirectHeapInstallPayment(w.receipt.payment),(a,b)=>JSON.stringify(a)===JSON.stringify(b));
    if(payment&&!heapPaymentDisputed(witnesses,payment)&&heapPaymentMatches(p,payment,installCredits))facts.installationPayment=payment;
  }
  const definitionId=agreedAtomicReceiptFact(witnesses,w=>isCardDefinitionId(w.receipt.definitionId)?w.receipt.definitionId:undefined);
  if(definitionId!==undefined&&p.installedFromZone==="runner_heap"&&p.installedProgramDefinitionId===definitionId&&heapTargetMirror(p,"installedProgramDefinitionId")&&p.installedCardDefinitionId===definitionId&&recoveryFlatOnly(p,["installedCardDefinitionId","installedFromZone"])){
    const target=agreedAtomicReceiptFact(witnesses,w=>w.receipt.target===null?null:readDirectStackInstallTarget(w.receipt.target),(a,b)=>JSON.stringify(a)===JSON.stringify(b));
    const host=agreedAtomicReceiptFact(witnesses,w=>w.receipt.host===null?null:readDirectStackInstallHost(w.receipt.host),(a,b)=>JSON.stringify(a)===JSON.stringify(b));
    facts.movement={definitionId,...(target&&!heapTargetDisputed(witnesses,target)&&heapTargetMatches(p,target)&&{target}),...(host&&!heapHostDisputed(witnesses,host)&&heapHostMatches(p,host)&&{host})};
  }
  return facts;
}
function readDirectHeapInstallReceipt(event:PublicGameEvent,part:PublicChroniclePart){
  const p=event.publicPayload,local=heapInstallLocalBinding(event),receipt=part.receipt;
  if(receipt.kind!=="directStackInstall"||receipt.installCost!=="heap_discount"||!local||!exactKeys(local,heapInstallLocalKeys)||
     part.owner!=="runner"||part.startId!==CHRONICLE_START_SLOTS.directStackInstall||part.step!==0||part.status!=="completed"||part.originStateVersion!==local.originStateVersion||part.sourceDefinitionId!==local.sourceDefinitionId)return;
  const typed=readDirectHeapInstallShape(local.receipt),facts=readDirectStackInstallIndependentFacts(event);
  if(!typed||JSON.stringify(typed)!==JSON.stringify(receipt)||p.directStackInstallPhase!=="installed"||!recoveryFlatOnly(p,heapInstallFlatOnly)||
     heapInstallAliases.some(key=>p[key]!==undefined||!recoveryFlatOnly(p,[key]))||
     facts.sourceDefinitionId!==part.sourceDefinitionId||!facts.sourceRemoved||facts.paidCredits!==receipt.paidCredits||facts.paidClicks!==receipt.paidClicks||!facts.actionUse||
     facts.installCredits!==receipt.creditsPaid||!facts.installationPayment||facts.movement?.definitionId!==receipt.definitionId||
     JSON.stringify(facts.movement.target??null)!==JSON.stringify(receipt.target)||JSON.stringify(facts.movement.host??null)!==JSON.stringify(receipt.host)||
     !heapTargetMatches(p,receipt.target)||!heapHostMatches(p,receipt.host))return;
  return {...receipt,sourceDefinitionId:local.sourceDefinitionId};
}

/** Validate the direct native search receipt against the independently emitted local facts. */
export function readDirectStackInstallReceipt(event: PublicGameEvent, input: PublicChroniclePart) {
  const part=readPublicChroniclePart(input);
  if (!part || part.receipt.kind!=="directStackInstall") return;
  if(part.receipt.installCost==="heap_discount")return readDirectHeapInstallReceipt(event,part);
  const {receipt,owner,sourceDefinitionId,step,status,startId,originStateVersion}=part;
  const p=event.publicPayload, local=directStackLocal(event), type=event.type;
  if (!local || owner!=="runner" || startId!==CHRONICLE_START_SLOTS.directStackInstall ||
    local.sourceDefinitionId!==sourceDefinitionId || local.installCost!==receipt.installCost || local.phase!==receipt.phase ||
    local.originStateVersion!==originStateVersion || local.step!==step || p.directStackInstallPhase!==receipt.phase ||
    status!==((receipt.phase==="installed" || receipt.phase==="unavailable")?"completed":"open")) return;
  const {phase}=receipt, reserved=receipt.installCost==="two_reserved_credits", opening=step===0;
  const completed=phase==="installed"||phase==="unavailable", payment=readDirectStackInstallPayment(event);
  // Only actual fields owned by this receipt, including fields that must be
  // absent for a given profile or phase, are candidates for an exact claim.
  const mirrors=["sourceDefinitionId","cardDefinitionId","choiceKind","abilityId","directStackInstallPhase","directStackInstallTargetPending",
    "directStackInstallPaidCredits","directStackInstallPaidClicks","hiddenZoneAction","searchedZone","searchDestination","sourceTrashed","trashedCardDefinitionId",
    "installed","installedProgramDefinitionId","installedCardDefinitionId","installedProgramCount","installCostPaid",
    "installedFromZone","runnerRecombinedSourceDefinitionId","runnerRecombinedInstallResolved","runnerRecombinedInstalled",
    "runnerRecombinedReserveSpent","runnerRecombinedReserveReturned","runnerRecombinedUninstalledDefinitionIds","runnerRecombinedUninstalledCount",
    "shufflePerformed","shuffled","selectedCount","publicRevealKind","revealKind","publicRevealDefinitionId","selectedTargetServerId","selectedTargetIcePosition","selectedTargetDefinitionId","selectedTargetLabel","installedProgramSubtype","installDeferredForMemory"] as const;
  if(!mirrors.every(key=>sameDirectMirror(p,key)))return;
  if(phase==="target" ? p.directStackInstallTargetPending!==true : p.directStackInstallTargetPending!==undefined)return;
  if(opening ? !payment||payment.amount!==receipt.paidCredits||payment.clicks!==receipt.paidClicks :
      receipt.paidCredits!==undefined||receipt.paidClicks!==undefined||p.directStackInstallPaidCredits!==undefined||p.directStackInstallPaidClicks!==undefined)return;
  const recombinedSource=reserved&&(phase==="selection"||completed);
  if(recombinedSource?p.runnerRecombinedSourceDefinitionId!==sourceDefinitionId:p.runnerRecombinedSourceDefinitionId!==undefined)return;
  if(reserved&&phase==="selection"){
    const returned=readDirectStackInstallReturns(event);
    if(!returned||receipt.preShuffled!==true||receipt.uninstalledDefinitionIds?.join(",")!==returned.definitionIds.join(","))return;
  }else if(p.runnerRecombinedUninstalledCount!==undefined||p.runnerRecombinedUninstalledDefinitionIds!==undefined)return;
  const ownSourceTrash=phase==="selection"&&!reserved;
  if(!ownSourceTrash&&(p.sourceTrashed!==undefined||p.trashedCardDefinitionId===sourceDefinitionId))return;
  if(phase!=="installed"&&(p.publicRevealKind!==undefined||p.revealKind!==undefined))return;
  if(reserved&&completed){
    if(p.runnerRecombinedInstallResolved!==true||p.runnerRecombinedInstalled!==(phase==="installed")||
       !payment?.reserve||payment.reserve.spent!==receipt.reserveSpent||payment.reserve.returned!==receipt.reserveReturned)return;
  }else if(p.runnerRecombinedInstallResolved!==undefined||p.runnerRecombinedInstalled!==undefined||p.runnerRecombinedReserveSpent!==undefined||p.runnerRecombinedReserveReturned!==undefined)return;
  // Public direct installations do NOT emit the generic count or from-zone mirror.
  if(p.installedProgramCount!==undefined||p.installedFromZone!==undefined)return;
  if(p.selectedTargetLabel!==undefined&&(phase!=="installed"||receipt.target?.kind!=="ice"||receipt.target.definitionId===undefined||typeof p.selectedTargetLabel!=="string"))return;
  if(phase==="prepare"){
    if(type!=="play_event"||p.cardDefinitionId!==sourceDefinitionId)return;
  }else if(phase==="selection"){
    if(p.hiddenZoneAction!=="p3_38_search_stack_install"||p.searchedZone!=="runner_stack"||p.searchDestination!=="install_program"||p.shufflePerformed!==false||p.shuffled!==undefined||p.abilityId!=="p3_38_search_stack_install"||
       (!reserved&&!readDirectStackInstallSourceTrash(event)))return;
  }else if(phase==="memory"){
    if(p.installDeferredForMemory!==true||p.abilityId!=="runner_program_trash_before_install")return;
  }else if(completed){
    if(p.hiddenZoneAction!=="p3_38_search_stack_install"||p.searchedZone!=="runner_stack"||p.selectedCount!==1||p.shufflePerformed!==true||p.shuffled!==true)return;
    if(phase==="installed"){
      const target=receipt.target, definition=receipt.definitionId;
      if(!!target!==(p.choiceKind==="select_option"))return;
      if(target?.kind==="ice" ? p.selectedTargetServerId!==target.serverId||p.selectedTargetIcePosition!==target.position||p.selectedTargetDefinitionId!==target.definitionId||p.installedProgramSubtype!==undefined :
        target?.kind==="subtype" ? p.installedProgramSubtype!==target.subtype||p.selectedTargetServerId!==undefined||p.selectedTargetIcePosition!==undefined||p.selectedTargetDefinitionId!==undefined : p.selectedTargetServerId!==undefined||p.selectedTargetIcePosition!==undefined||p.selectedTargetDefinitionId!==undefined||p.installedProgramSubtype!==undefined)return;
      if(p.installed!==true||p.cardDefinitionId!==definition||p.publicRevealKind!=="reveal"||p.revealKind!=="reveal"||p.publicRevealDefinitionId!==definition||p.installedProgramDefinitionId!==definition||p.installedCardDefinitionId!==definition||!payment||payment.amount!==receipt.creditsPaid||p.searchDestination!=="runner_rig")return;
    }else if(p.installed!==false||p.cardDefinitionId!==undefined||p.installCostPaid!==undefined||p.searchDestination!==undefined)return;
  }
  const revealedSource=phase==="selection"&&opening&&p.sourceTrashed===true&&p.trashedCardDefinitionId===sourceDefinitionId&&p.publicRevealDefinitionId===sourceDefinitionId;
  if (phase!=="installed" && ((!revealedSource&&p.publicRevealDefinitionId!==undefined)||p.publicRevealDefinitionIds!==undefined||p.publicRevealTitles!==undefined||p.revealedCardInstanceIds!==undefined||p.installedProgramDefinitionId!==undefined||p.installedCardDefinitionId!==undefined||p.selectedTargetDefinitionId!==undefined||p.selectedTargetIcePosition!==undefined||p.selectedTargetServerId!==undefined||p.installedProgramSubtype!==undefined))return;
  if(!completed&&(p.installed!==undefined||p.installCostPaid!==undefined||p.selectedCount!==undefined))return;
  if(phase!=="selection"&&!completed&&(p.shufflePerformed!==undefined||p.shuffled!==undefined||p.hiddenZoneAction!==undefined||p.searchedZone!==undefined||p.searchDestination!==undefined))return;
  if (phase!=="memory"&&p.installDeferredForMemory===true)return;
  return {...receipt,sourceDefinitionId};
}

export function readAgendaPurgeReceipt(event: PublicGameEvent, input: PublicChroniclePart) {
  const part=readPublicChroniclePart(input);
  if (!part || part.receipt.kind!=="agendaPurge") return;
  const {receipt,owner,startId,step,originStateVersion,status,sourceDefinitionId}=part;
  const p=event.publicPayload, phase=receipt.phase;
  if (!isCardDefinitionId(sourceDefinitionId) || owner!=="corp" || startId!==CHRONICLE_START_SLOTS.agendaPurge ||
    p.agendaPurgeChronicleSourceDefinitionId!==sourceDefinitionId || p.sourceDefinitionId!==sourceDefinitionId ||
    p.agendaPurgeChroniclePhase!==phase || p.abilityId!=="agenda_purge" || p.publicRevealTitles!==undefined || p.revealedCardInstanceIds!==undefined || p.exposedCardInstanceIds!==undefined ||
    (p.actionType!==undefined && p.actionType!==event.type) || originStateVersion+step!==event.stateVersionAfter ||
    (originStateVersion-receipt.scoreStateVersion!==0 && originStateVersion-receipt.scoreStateVersion!==1) || p.publicRevealKind!=="reveal" || p.revealKind!=="reveal" || p.agendaPurgeInstallContract!=="corp_server_choice_per_ice" || p.revealedCount!==receipt.revealedDefinitionIds.length ||
    p.publicRevealDefinitionIds!==receipt.revealedDefinitionIds.join(",") || status!==(phase==="resolved"?"completed":"open")) return;
  if (step===0 ? (receipt.scoreStateVersion===originStateVersion ? event.type!=="score_agenda" || p.actor!=="corp" || p.cardDefinitionId!==sourceDefinitionId :
      event.type!=="resolve_choice" || p.actor!=="runner") : event.type!=="resolve_choice") return;
  const flatPaymentKeys=["effectDrivenAdditionalInstallCreditsPaid","effectDrivenAdditionalRezCreditsPaid","effectDrivenRezAgendaPointsPaid"] as const;
  if (flatPaymentKeys.some(key=>p.amounts?.[key]!==undefined && p.amounts[key]!==p[key])) return;
  const noResults=p.installedIceDefinitionIds===undefined&&p.installedIceServerLabels===undefined&&p.trashedDefinitionIds===undefined&&p.agendaPurgeInstalledPositions===undefined&&p.agendaPurgePayment===undefined&&p.effectDrivenAdditionalInstallCreditsPaid===undefined&&p.effectDrivenAdditionalRezCreditsPaid===undefined&&p.effectDrivenRezAgendaPointsPaid===undefined;
  if (phase==="reviewOpened") {
    if (step!==0 || p.hiddenZoneAction!=="agenda_purge_runner_review" || p.agendaPurgeRunnerReviewOpened!==true || p.agendaPurgeTargetChoiceOpened!==false || p.agendaPurgeRunnerReviewResolved!==undefined || p.agendaPurgeTargetChoiceResolved!==undefined || p.agendaPurgeTargetChoiceCount!==receipt.revealedIceCount || p.revealedIceCount!==receipt.revealedIceCount || p.pendingTrashCount!==receipt.revealedDefinitionIds.length-receipt.revealedIceCount || !noResults || p.installedIceCount!==0 || p.trashedCount!==0) return;
  } else if (phase==="targetsOpened") {
    if (step!==1 || p.actor!=="runner" || p.hiddenZoneAction!=="agenda_purge_runner_review_completed" || p.agendaPurgeRunnerReviewOpened!==false || p.agendaPurgeRunnerReviewResolved!==true || p.agendaPurgeTargetChoiceOpened!==true || p.agendaPurgeTargetChoiceResolved!==undefined || p.agendaPurgeTargetChoiceCount!==receipt.installableCount || p.revealedIceCount!==receipt.revealedIceCount || p.pendingTrashCount!==receipt.revealedDefinitionIds.length-receipt.installableCount || !noResults || p.installedIceCount!==0 || p.trashedCount!==0) return;
  } else {
    const installed=receipt.results.filter(r=>r.kind==="installed"), trashed=receipt.results.filter(r=>r.kind==="trashed"), attempted=receipt.results.filter(r=>r.kind!=="trashed");
    const payment=readAgendaPurgePayment(p.agendaPurgePayment);
    const places=p.agendaPurgeInstalledPositions;
    if (!Array.isArray(places)||places.length!==attempted.length||places.some((r,i)=>{const a=attempted[i];return !a||!record(r)||!exactKeys(r,a.kind==="installed"?["revealIndex","serverId","position"]:["revealIndex","serverId"])||r.revealIndex!==a.revealIndex||r.serverId!==a.serverId||(a.kind==="installed"&&r.position!==a.position);})) return;
    const label=(id:string)=>id==="rd"?"R&D":id==="hq"?"HQ":id==="archives"?"Archives":`Remote ${id.slice(1)}`;
    if (!payment || payment.installCreditsPaid!==attempted.reduce((n,r)=>n+r.installCreditsPaid,0) || payment.rezAdditionalCreditsPaid!==attempted.reduce((n,r)=>n+r.rezAdditionalCreditsPaid,0) || payment.rezAgendaPointsPaid!==attempted.reduce((n,r)=>n+r.rezAgendaPointsPaid,0) ||
      p.installedIceCount!==installed.length || p.trashedCount!==trashed.length || p.pendingTrashCount!==0 || p.agendaPurgeTargetChoiceOpened!==false || p.agendaPurgeTargetChoiceCount!==undefined ||
      (step===2 ? p.effectDrivenAdditionalInstallCreditsPaid!==payment.installCreditsPaid || p.effectDrivenAdditionalRezCreditsPaid!==payment.rezAdditionalCreditsPaid || p.effectDrivenRezAgendaPointsPaid!==payment.rezAgendaPointsPaid || p.revealedIceCount!==installed.length || p.installedIceDefinitionIds!==installed.map(r=>r.definitionId).join(",") || p.installedIceServerLabels!==installed.map(r=>label(r.serverId)).join(",") : p.effectDrivenAdditionalInstallCreditsPaid!==undefined||p.effectDrivenAdditionalRezCreditsPaid!==undefined||p.effectDrivenRezAgendaPointsPaid!==undefined||p.revealedIceCount!==receipt.revealedIceCount||p.installedIceDefinitionIds!==undefined||p.installedIceServerLabels!==undefined) || p.trashedDefinitionIds!==trashed.map(r=>r.definitionId).join(",") ||
      (step===0 ? receipt.results.length!==0 || p.hiddenZoneAction!=="agenda_purge_rd_top3" || p.agendaPurgeRunnerReviewOpened!==undefined || p.agendaPurgeRunnerReviewResolved!==undefined || p.agendaPurgeTargetChoiceResolved!==undefined : p.agendaPurgeRunnerReviewOpened!==false||p.agendaPurgeRunnerReviewResolved!==true||p.agendaPurgeTargetChoiceResolved!==true || (step===1 ? p.actor!=="runner" || p.hiddenZoneAction!=="agenda_purge_runner_review_completed" || attempted.length!==0 : step!==2 || p.actor!=="corp" || p.hiddenZoneAction!=="agenda_purge_install_targets" || !attempted.length))) return;
  }
  return {...receipt,sourceDefinitionId};
}

export function readChosenExposureReceipt(event: PublicGameEvent, input: PublicChroniclePart) {
  const part = readPublicChroniclePart(input);
  if (!part || part.receipt.kind !== "exposure") return;
  const { receipt, owner, startId, step, originStateVersion, status, sourceDefinitionId } = part;
  const phase = receipt.phase;
  const p = event.publicPayload;
  const type = p.actionType ?? event.type;
  if ("scope" in receipt) {
    const opening = step === 0;
    const resolved = phase === "scopeResolved" || phase === "scopeReview";
    const reaction = receipt.reaction;
    const mirrored = readScopeExposureReaction(p.exposureScopeReaction);
    const paid = receipt.paidCredits;
    const noTargets = p.publicRevealDefinitionIds===undefined && p.publicRevealTitles===undefined &&
      p.exposedServerIds===undefined && p.exposedPositionKeys===undefined && p.exposedServerLabels===undefined &&
      p.exposedCardInstanceIds===undefined;
    const selectionMarker=receipt.scope==="all_ice_single_fort"?"scoped_exposure_choose_fort":"scoped_exposure_choose_distinct_forts";
    if ((p.actionType!==undefined && p.actionType!==event.type) || owner!=="runner" ||
        startId!==CHRONICLE_START_SLOTS.expose || !isCardDefinitionId(sourceDefinitionId) ||
        p.exposureChronicleSourceDefinitionId!==sourceDefinitionId || p.sourceDefinitionId!==sourceDefinitionId ||
        p.exposureChroniclePhase!==phase || p.exposureScopeProfile!==receipt.scope || p.exposureBreachRunId!==undefined ||
        p.exposureBreachTargetPositions!==undefined || p.breachId!==undefined || p.publicRevealTitles!==undefined ||
        p.exposedServerLabels!==undefined || p.exposedCardInstanceIds!==undefined || p.exposurePreventionRez!==undefined ||
        originStateVersion+step!==event.stateVersionAfter ||
        status!==(phase==="scopeSelection" || phase==="scopePrevention" || phase==="scopeReview"?"open":"completed") ||
        (opening ? (phase!=="scopeSelection" && (phase!=="scopeResolved" || receipt.scope!=="one_card_each_of_distinct_forts")) || type!=="play_event" || p.actor!=="runner" ||
          p.cardDefinitionId!==sourceDefinitionId || !integer(paid) || p.exposurePlayPaidCredits!==paid :
          type!=="resolve_choice" || paid!==undefined || p.exposurePlayPaidCredits!==undefined || phase==="scopeSelection" ||
          (phase==="scopeClosed" ? step<2 : reaction ? step<2 : step!==1)) ||
        (reaction ? p.actor!=="corp" || !mirrored || JSON.stringify(mirrored)!==JSON.stringify(reaction) || p.exposePreventionDecision!==reaction.decision ||
          (reaction.decision==="use" && p.paidCredits!==reaction.paidCredits) :
          p.actor!=="runner" || p.exposureScopeReaction!==undefined || p.exposePreventionDecision!==undefined) ||
        p.hiddenZoneAction!==(opening?selectionMarker:phase==="scopePrevention"?"expose_prevention_choice":phase==="scopeClosed"?"schematics_search_engine_expose_installed_cards_finish":"scoped_fort_exposure")) return;
    if (resolved) {
      const targets=receipt.targets ?? [];
      if (p.scopedFortExposureResolved!==true || p.scopedFortExposureSourceDefinitionId!==sourceDefinitionId ||
          p.scopedFortExposureCount!==targets.length || p.revealedCount!==targets.length ||
          (opening ? p.publicRevealKind!==undefined || p.revealKind!==undefined : p.publicRevealKind!=="expose" || p.revealKind!=="expose") ||
          (targets.length ? p.publicRevealDefinitionIds!==targets.map(t=>t.definitionId).join(",") ||
            p.exposedServerIds!==targets.map(t=>t.serverId).join(",") || p.exposedPositionKeys!==targets.map(t=>`${t.area}:${t.index}`).join(",") : !noTargets)) return;
    } else if (p.scopedFortExposureResolved!==undefined || p.scopedFortExposureSourceDefinitionId!==undefined ||
        p.scopedFortExposureCount!==undefined || p.revealedCount!==undefined || p.publicRevealKind!==undefined || p.revealKind!==undefined || !noTargets) return;
    return receipt;
  }
  if (phase==="breachReview" || phase==="breachObserved" || phase==="breachClosed") {
    const closed=phase==="breachClosed";
    if ((p.actionType!==undefined && p.actionType!==event.type) ||
        owner!=="runner" || (p.actor!=="runner" && p.actor!=="corp") ||
        p.effectSide!=="runner" || startId!==CHRONICLE_START_SLOTS.expose ||
        !isCardDefinitionId(sourceDefinitionId) || p.exposureChronicleSourceDefinitionId!==sourceDefinitionId ||
        p.sourceDefinitionId!==sourceDefinitionId || p.exposureChroniclePhase!==phase ||
        p.exposurePlayPaidCredits!==undefined || p.exposureBreachRunId!==receipt.runId ||
        p.breachId!==receipt.breachId || step!==(closed?1:0) ||
        originStateVersion+step!==event.stateVersionAfter ||
        status!==(phase==="breachReview"?"open":"completed") ||
        ((p.serverId!=="hq" && p.serverId!=="rd") || (p.accessServerId??p.serverId)!=="hq") ||
        p.hiddenZoneAction!==(closed?"schematics_search_engine_expose_installed_cards_finish":
          phase==="breachReview"?"schematics_search_engine_expose_installed_cards_review":"schematics_search_engine_expose_installed_cards")) return;
    if (closed) {
      if (p.actor!=="runner" || type!=="resolve_choice" ||
          p.exposureBreachTargetPositions!==undefined || p.revealedCount!==undefined ||
          p.publicRevealKind!==undefined || p.publicRevealDefinitionIds!==undefined || p.publicRevealTitles!==undefined ||
          p.exposedServerIds!==undefined || p.exposedPositionKeys!==undefined || p.exposedServerLabels!==undefined ||
          p.exposedCardInstanceIds!==undefined) return;
      return {phase,runId:receipt.runId,breachId:receipt.breachId};
    }
    const {targets,observations}=receipt;
    if (p.publicRevealKind!=="expose" || p.revealedCount!==observations.length ||
        p.publicRevealDefinitionIds!==observations.map(t=>t.definitionId).join(",") ||
        p.exposedServerIds!==observations.map(t=>t.serverId).join(",") ||
        p.exposedPositionKeys!==observations.map(t=>`${t.area}:${t.index}`).join(",") ||
        p.exposureBreachTargetPositions!==targets.map(t=>`${t.serverId}:${t.area}:${t.index}`).join(",")) return;
    return {phase,runId:receipt.runId,breachId:receipt.breachId,targets,observations};
  }
  if ((p.actionType !== undefined && p.actionType !== event.type) ||
      owner !== "runner" || p.actor !== "runner" || startId !== CHRONICLE_START_SLOTS.expose ||
      !isCardDefinitionId(sourceDefinitionId) || p.exposureChronicleSourceDefinitionId !== sourceDefinitionId ||
      p.sourceDefinitionId !== sourceDefinitionId || p.exposureChroniclePhase !== phase ||
      originStateVersion + step !== event.stateVersionAfter) return;
  const noTargets = p.publicRevealDefinitionIds === undefined && p.publicRevealTitles === undefined &&
    p.exposedServerIds === undefined && p.exposedPositionKeys === undefined && p.exposedServerLabels === undefined &&
    p.exposedCardInstanceIds === undefined;
  const fort = p.serverId;
  const validFort = fort === "hq" || fort === "rd" || fort === "archives" || isRemoteServerId(fort);
  if (phase === "selection" || phase === "fortSelection") {
    if (step !== 0 || status !== "open" || type !== "play_event" ||
        p.cardDefinitionId !== sourceDefinitionId ||
        p.hiddenZoneAction !== (phase === "selection" ? "multi_expose_installed_corp_cards_choice" : "expose_installed_cards_fort_select") ||
        p.choiceVisibility !== "runner_private" ||
        !integer(p.exposurePlayPaidCredits) || p.exposurePlayPaidCredits !== receipt.paidCredits ||
        p.revealedCount !== undefined || p.publicRevealKind !== undefined || !noTargets ||
        (phase === "fortSelection" && fort !== undefined)) return;
    return { phase, paidCredits: receipt.paidCredits };
  }
  if (p.exposurePlayPaidCredits !== undefined || type !== "resolve_choice") return;
  if (phase === "fortSelected") {
    if (step !== 1 || status !== "open" || p.hiddenZoneAction !== "expose_installed_cards_single_fort_choice" ||
        p.choiceVisibility !== "runner_private" || !validFort ||
        p.revealedCount !== undefined || p.publicRevealKind !== undefined || !noTargets) return;
    return { phase, serverId: fort };
  }
  if (phase === "fortDeclined") {
    if (step !== 1 || status !== "completed" || p.hiddenZoneAction !== "expose_installed_cards_single_fort" ||
        p.publicRevealKind !== "expose" || p.revealedCount !== 0 || fort !== undefined || !noTargets) return;
    return { phase, targets: [] as import("./chronicle-sequence").ExposureTarget[] };
  }
  if (phase !== "selected" && phase !== "fortTargetsSelected") return;
  if (step !== (phase === "selected" ? 1 : 2) || status !== "completed" ||
      p.hiddenZoneAction !== (phase === "selected" ? "multi_expose_installed_corp_cards" : "expose_installed_cards_single_fort") || p.publicRevealKind !== "expose" ||
      p.revealedCount !== receipt.targets.length ||
      p.publicRevealDefinitionIds !== receipt.targets.map(target => target.definitionId).join(",") ||
      p.exposedServerIds !== receipt.targets.map(target => target.serverId).join(",") ||
      p.exposedPositionKeys !== receipt.targets.map(target => `${target.area}:${target.index}`).join(",") ||
      (phase === "fortTargetsSelected" && (!validFort || receipt.targets.some(target => target.serverId !== fort)))) return;
  return phase === "selected" ? { phase, targets: receipt.targets } : { phase, serverId: fort, targets: receipt.targets };
}

/** A malformed claim still blocks a second assignment to its slot. */
export function chronicleReceiptSlot(
  value: unknown,
  payload: PublicEventPayload,
): string | undefined {
  if (!record(value) || !record(value.receipt)) return;
  const { kind, effectId } = value.receipt;
  if (kind === "stackInspection" && integer(value.originStateVersion) && integer(value.startId))
    return `stackInspection:${value.originStateVersion}:${value.startId}`;
  if (kind === "runnerGripReturn" || kind === "corpArchivesRecovery" || kind === "temporaryProgramInstall" || kind === "directStackInstall" || kind === "agendaPurge" || kind === "exposure" || kind === "freeMaintenance" || kind === "discardPriceHq" || kind === "revealedSearchInstall" || kind === "revealedStackInstall") return kind;
  if (kind === "turnStartTagRoll") return typeof value.receipt.phase === "string" ? `turnStartTagRoll:${value.receipt.phase}` : kind;
  if (kind === "completionDraw") {
    const { profile, phase } = value.receipt;
    return typeof profile === "string" && typeof phase === "string" ? `${kind}:${profile}:${phase}` : kind;
  }
  if (kind === "effect" && integer(effectId)) return `effect:${effectId}`;
  if (kind === "drawReplacementResolved" && payload.crashEverettDisposition === "trash") {
    const id = payload.drawReplacementTrashEffectId;
    return integer(id) ? `effect:${id}` : kind;
  }
  if (kind === "withdrawalResolved") {
    const id = payload.hostedCreditWithdrawal?.resolved?.effectId;
    return integer(id) ? `effect:${id}` : kind;
  }
  if (
    kind === "creditGainOpened" ||
    kind === "creditGainResolved" ||
    kind === "withdrawalOpened" ||
    kind === "drawReplacementOpened" ||
    kind === "drawReplacementResolved" ||
    kind === "drawInstall"
  )
    return kind;
  return;
}

/** All slots claimed by a single receipt, including its exact existing effects.
 * Malformed claims still quarantine the corresponding independently valid slot. */
export function chronicleReceiptSlots(value: unknown, payload: PublicEventPayload): string[] {
  const head = chronicleReceiptSlot(value, payload);
  if (!head) return [];
  if (record(value) && record(value.receipt) && value.receipt.kind === "stackInspection" &&
      integer(value.receipt.effectId)) return [head,`effect:${value.receipt.effectId}`];
  if (record(value) && record(value.receipt) && value.receipt.kind === "turnStartTagRoll" &&
      value.receipt.phase === "result" && integer(value.receipt.effectId))
    return [head, `effect:${value.receipt.effectId}`];
  if (record(value) && record(value.receipt) && value.receipt.kind === "exposure" && integer(value.receipt.measurementIndex))
    return [head, `measurement:${value.receipt.measurementIndex}`];
  if (record(value) && record(value.receipt) && value.receipt.kind === "freeMaintenance" &&
      Array.isArray(value.receipt.effectIds))
    return [head, ...new Set(value.receipt.effectIds.filter(integer).map(id => `effect:${id}`))];
  return [head];
}

/** A slot is local to this event. The binding is compared across steps,
 * never exposed in diagnostics or used as the sequence's identity. */
export function chronicleReceiptBinding(
  payload: PublicEventPayload,
  part: PublicChroniclePart,
  event?: PublicGameEvent,
): string | undefined {
  const { receipt, sourceDefinitionId, owner, status, step } = part;
  if(receipt.kind==="runnerGripReturn")return event&&readRunnerGripReturnReceipt(event,part)?JSON.stringify([receipt.kind,sourceDefinitionId,receipt.sourceZone,event.turnSerial]):undefined;
  if(receipt.kind==="corpArchivesRecovery"){
    if(!event||!readCorpArchivesRecoveryReceipt(event,part))return;
    return JSON.stringify([receipt.kind,sourceDefinitionId,receipt.profile,event.turnSerial]);
  }
  if(receipt.kind==="temporaryProgramInstall") {
    if(!event||!readTemporaryProgramInstallReceipt(event,part))return;
    return JSON.stringify([receipt.kind,sourceDefinitionId,event.turnSerial]);
  }
  if (receipt.kind === "directStackInstall") {
    if (!event || !readDirectStackInstallReceipt(event,part)) return;
    return JSON.stringify([receipt.kind,sourceDefinitionId,receipt.installCost,event.turnSerial]);
  }
  if (receipt.kind === "agendaPurge") {
    if (!event || !readAgendaPurgeReceipt(event,part)) return;
    return JSON.stringify([receipt.kind,sourceDefinitionId,receipt.scoreStateVersion,receipt.revealedDefinitionIds,receipt.revealedIceCount,event.turnSerial]);
  }
  if (receipt.kind === "revealedStackInstall") {
    if (!event || !readRevealedStackInstallReceipt(event,part)) return;
    return JSON.stringify(["revealedStackInstall",sourceDefinitionId,event.turnSerial]);
  }
  if (receipt.kind === "stackInspection") {
    if (!event || !readStackInspectionReceipt(event,part)) return;
    return JSON.stringify(["stackInspection",sourceDefinitionId,event.turnSerial]);
  }
  if (receipt.kind === "revealedSearchInstall") {
    if (!event || !readRevealedSearchInstallReceipt(event, part)) return;
    return JSON.stringify(["revealedSearchInstall", sourceDefinitionId, event.turnSerial,
      ...(receipt.searchSourceZone === "heap" ? ["heap", false] : [])]);
  }
  if (receipt.kind === "discardPriceHq") {
    if (!event) return;
    const facts = readDiscardPriceHqReceipt(event, part);
    if (!facts) return;
    return JSON.stringify(["discardPriceHq", facts.sourceDefinitionId, facts.paidDefinitionId,
      facts.price, facts.count, event.turnSerial]);
  }
  if (receipt.kind === "turnStartTagRoll") {
    if (!event || owner !== "corp" || part.startId !== CHRONICLE_START_SLOTS.turnStartTagRoll) return;
    const { opened, decision, results } = readTurnStartTagRollReceipts(event);
    let binding: PublicTurnStartTagRollBinding | undefined;
    if (receipt.phase === "opened") {
      if (step !== 0 || status !== "open") return;
      binding = opened;
    } else if (receipt.phase === "pending") {
      if (step !== 1 || status !== "open" || decision?.decision !== "use" || !decision.pending) return;
      binding = decision;
    } else if (receipt.phase === "declined") {
      if (step !== 1 || status !== "declined" || decision?.decision !== "decline") return;
      binding = decision;
    } else {
      if (receipt.phase !== "result" || status !== "completed" || (step !== 1 && step !== 2)) return;
      binding = results.get(receipt.effectId)?.binding;
      if (step === 1 ? decision?.decision !== "use" || decision.pending ||
          !sameTurnStartTagRollBinding(decision, binding)
          : decision && sameTurnStartTagRollBinding(decision, binding)) return;
    }
    if (!binding || binding.sourceDefinitionId !== sourceDefinitionId ||
        binding.originStateVersion !== part.originStateVersion) return;
    return JSON.stringify(["turnStartTagRoll", binding.originStateVersion, binding.sourceDefinitionId,
      binding.turnSerial, binding.sourceOrdinal, binding.runAttempts, binding.dieFaces, binding.tagOn]);
  }
  if (receipt.kind === "effect") {
    if (!Array.isArray(payload.resolvedEffects)) return;
    const matches = payload.resolvedEffects.filter(
      (effect) => effect?.effectId === receipt.effectId,
    );
    const effect = matches[0];
    if (
      !effect ||
      matches.length !== 1 ||
      effect.visibility !== "public" ||
      typeof effect.kind !== "string" ||
      !effect.kind.trim() ||
      (sourceDefinitionId !== undefined &&
        effect.sourceDefinitionId !== sourceDefinitionId)
    )
      return;
    return "effect";
  }
  if (receipt.kind === "exposure") {
    const { phase } = receipt;
    if ("scope" in receipt) return event && readChosenExposureReceipt(event,part)
      ? JSON.stringify(["scopedExposure",sourceDefinitionId,receipt.scope,event.turnSerial]) : undefined;
    if (phase==="breachReview" || phase==="breachObserved" || phase==="breachClosed")
      return event && readChosenExposureReceipt(event,part)
        ? JSON.stringify(["hqBreachExposure",sourceDefinitionId,receipt.runId,receipt.breachId,payload.serverId,payload.accessServerId,event.turnSerial]) : undefined;
    if (phase === "selection" || phase === "selected" || phase === "fortSelection" || phase === "fortSelected" || phase === "fortDeclined" || phase === "fortTargetsSelected")
      return event && readChosenExposureReceipt(event, part)
        ? JSON.stringify(["chosenExposure", sourceDefinitionId, event.turnSerial, phase.startsWith("fort") ? "single_data_fort" : "any_installed"]) : undefined;
    const expected = phase === "closed" ? "completed" : phase === "prevented" ? "declined" : "open";
    const measurement = receipt.measurementIndex === undefined ? undefined :
      Array.isArray(payload.iceMeasurementChanges) ? payload.iceMeasurementChanges[receipt.measurementIndex] : undefined;
    if (receipt.measurementIndex !== undefined &&
        (step !== 0 || !measurement || measurement.sourceDefinitionId !== sourceDefinitionId ||
          (measurement.status !== "prepared" && measurement.status !== "replaced") ||
          typeof measurement.serverId !== "string" || !integer(measurement.iceIndex) ||
          !Number.isSafeInteger(measurement.amount) || measurement.amount === 0 ||
          (measurement.targetDefinitionId !== undefined && !isCardDefinitionId(measurement.targetDefinitionId)) ||
          (phase === "revealed" && (payload.exposedServerId !== measurement.serverId ||
             payload.exposedArea !== "ice" || payload.exposedIndex !== measurement.iceIndex ||
             (measurement.targetDefinitionId !== undefined && payload.publicRevealDefinitionId !== measurement.targetDefinitionId)))))
      return;
    if (owner !== "runner" || sourceDefinitionId !== payload.exposureChronicleSourceDefinitionId ||
        !isCardDefinitionId(sourceDefinitionId) || phase !== payload.exposureChroniclePhase || status !== expected ||
        (payload.exposureActivationPaidCredits !== undefined && (step !== 0 || !integer(payload.exposureActivationPaidCredits))) ||
        (payload.exposePreventionDecision === "rez" ? !payload.exposurePreventionRez ||
          !isCardDefinitionId(payload.exposurePreventionRez.sourceDefinitionId) || !integer(payload.exposurePreventionRez.paidCredits)
          : payload.exposurePreventionRez !== undefined) ||
        (payload.exposePreventionDecision === "use" &&
          (phase !== "prevented" || !isCardDefinitionId(payload.sourceDefinitionId) || !integer(payload.paidCredits))) ||
        (phase === "closed" && (step === 0 || payload.hiddenZoneAction !== "expose_installed_card_finish")) ||
        (phase === "prevented" && (step === 0 || payload.exposePreventionDecision !== "use" || payload.publicRevealDefinitionId !== undefined)) ||
        (phase === "prevention" && payload.hiddenZoneAction !== "expose_prevention_choice") ||
        (phase === "revealed" && payload.hiddenZoneAction !== "expose_installed_card_review") ||
        ((phase === "revealed" || phase === "closed") &&
          (!isCardDefinitionId(payload.publicRevealDefinitionId) || typeof payload.exposedServerId !== "string" ||
           (payload.exposedArea !== "ice" && payload.exposedArea !== "root") || !integer(payload.exposedIndex))))
      return;
    return JSON.stringify(["exposure", sourceDefinitionId]);
  }
  if (receipt.kind === "freeMaintenance") {
    const { phase, effectIds } = receipt;
    const expected = phase === "repaired" || phase === "unavailable" ? "completed" : phase === "declined" ? "declined" : "open";
    if (owner !== "runner" || !isCardDefinitionId(sourceDefinitionId) ||
        sourceDefinitionId !== payload.freeMaintenanceSourceDefinitionId ||
        phase !== payload.freeMaintenanceChroniclePhase || status !== expected ||
        (payload.freeMaintenancePlayPaidCredits !== undefined && (step !== 0 || !integer(payload.freeMaintenancePlayPaidCredits))) ||
        (phase === "offered" ? payload.freeMaintenanceOpened !== true || payload.freeMaintenanceResolved !== undefined ||
             payload.freeMaintenanceTargetDefinitionId !== undefined
         : phase === "repaired" ? payload.freeMaintenanceResolved !== true || payload.freeMaintenanceOpened !== undefined || step === 0 ||
            (payload.freeMaintenanceTargetDefinitionId !== undefined && !isCardDefinitionId(payload.freeMaintenanceTargetDefinitionId))
         : phase === "declined" ? payload.freeMaintenanceResolved !== false || payload.freeMaintenanceOpened !== undefined || step === 0 || payload.freeMaintenanceTargetDefinitionId !== undefined
         : payload.freeMaintenanceOpened !== undefined || payload.freeMaintenanceResolved !== undefined || payload.freeMaintenanceTargetDefinitionId !== undefined) ||
        effectIds.some(id => {
          const effects = Array.isArray(payload.resolvedEffects) ? payload.resolvedEffects.filter(effect => effect?.effectId === id) : undefined;
          const effect = effects?.[0];
          return effects?.length !== 1 || !effect || effect.visibility !== "public" || effect.side !== "runner" ||
            effect.sourceDefinitionId !== sourceDefinitionId || !integer(effect.amount) ||
            (effect.kind !== "gain_credits" && effect.kind !== "draw_cards");
        })) return;
    return JSON.stringify(["freeMaintenance", sourceDefinitionId]);
  }
  if (receipt.kind === "completionDraw") {
    const facts = readCompletionDrawReceipt(payload, receipt.profile, receipt.phase);
    const expected = facts?.status === "completed" ? "completed" : facts?.status === "declined" ? "declined" : "open";
    if (!facts || owner !== "runner" || sourceDefinitionId !== facts.sourceDefinitionId || status !== expected ||
        (receipt.phase === "opened" ? step !== 0 : step === 0)) return;
    return JSON.stringify([receipt.profile, facts.targetDefinitionId]);
  }
  if (receipt.kind === "drawInstall") {
    const phase = payload.drawInstallStatus;
    const expected = phase === "installed" ? "completed" : phase === "declined" ? "declined" : "open";
    if (owner !== "runner" || sourceDefinitionId !== payload.drawInstallSourceDefinitionId ||
        status !== expected || !isValidDrawInstallReceipt(payload)) return;
    return JSON.stringify(["drawInstall", sourceDefinitionId]);
  }
  if (receipt.kind === "drawReplacementOpened" || receipt.kind === "drawReplacementResolved") {
    const opening = receipt.kind === "drawReplacementOpened";
    if (
      owner !== "runner" ||
      sourceDefinitionId !== payload.drawReplacementSourceDefinitionId ||
      !isValidDrawReplacementReceipt(payload, receipt.kind) ||
      (opening ? step !== 0 || status !== "open" : step !== 1 || status !== "completed")
    ) return;
    return JSON.stringify(["drawReplacement", sourceDefinitionId]);
  }
  if (
    receipt.kind === "withdrawalOpened" ||
    receipt.kind === "withdrawalResolved"
  ) {
    const opening = receipt.kind === "withdrawalOpened";
    const withdrawal = payload.hostedCreditWithdrawal;
    const facts = opening ? withdrawal?.opened : withdrawal?.resolved;
    const amount = opening ? 0 : withdrawal?.resolved?.amount;
    if (
      !facts ||
      !integer(amount) ||
      !isValidWithdrawalReceipt(payload, receipt.kind) ||
      owner !== "corp" ||
      sourceDefinitionId !== facts.sourceDefinitionId ||
      (opening
        ? step !== 0 || status !== "open"
        : step !== 1 || status !== (amount === 0 ? "declined" : "completed"))
    )
      return;
    return JSON.stringify([
      "withdrawal",
      facts.maximum,
      facts.storedCredits + amount,
    ]);
  }
  const gain = payload.creditGainReplacement;
  const opening = receipt.kind === "creditGainOpened";
  const facts = opening ? gain?.opened : gain?.resolved;
  if (
    !facts ||
    owner !== "corp" ||
    !isValidCreditGainReceipt(gain, receipt.kind) ||
    ((opening || sourceDefinitionId !== undefined) &&
      sourceDefinitionId !== facts.sourceDefinitionId) ||
    (opening
      ? step !== 0 || status !== "open"
      : step !== 1 || status !== "completed")
  )
    return;
  return JSON.stringify([facts.choiceId, facts.requestedCredits]);
}

/** Only the true draw/install profile has these cumulative public receipts. */
export function isValidDrawInstallReceipt(payload: PublicEventPayload): boolean {
  const phase = payload.drawInstallStatus;
  return isCardDefinitionId(payload.drawInstallSourceDefinitionId) &&
    integer(payload.drawInstallDrawnCount) &&
    ["drawing", "offered", "installing", "installed", "declined"].includes(String(phase)) &&
    payload.drawInstallFromSearch !== true && payload.drawInstallThenRun !== true &&
    (phase === "installed"
      ? isCardDefinitionId(payload.drawInstallTargetDefinitionId) && integer(payload.drawInstallCredits)
      : payload.drawInstallTargetDefinitionId === undefined && payload.drawInstallCredits === undefined);
}

/** Draw choice identities and candidate counts remain private. */
export function isValidDrawReplacementReceipt(
  payload: PublicEventPayload,
  kind: "drawReplacementOpened" | "drawReplacementResolved",
): boolean {
  return isCardDefinitionId(payload.drawReplacementSourceDefinitionId) &&
    (kind === "drawReplacementOpened"
      ? payload.crashEverettChoiceOpened === true
      : payload.crashEverettDisposition === "trash"
        ? drawReplacementTrashEffect(payload) !== undefined
        : payload.crashEverettDisposition === "top" && payload.drawReplacementTrashEffectId === undefined);
}

/** Select the original generic trash result, never an equal-looking later consequence. */
export function drawReplacementTrashEffect(payload: PublicEventPayload) {
  const id = payload.drawReplacementTrashEffectId;
  if (payload.crashEverettDisposition !== "trash" || !integer(id) ||
      !isCardDefinitionId(payload.drawReplacementSourceDefinitionId) ||
      !Array.isArray(payload.resolvedEffects)) return;
  const matches = payload.resolvedEffects.filter(effect => effect?.effectId === id);
  const effect = matches[0];
  if (matches.length === 1 && effect?.kind === "trash_card" &&
      effect.side === "runner" && effect.visibility === "public" &&
      effect.reason === "runner_draw_replacement" &&
      effect.sourceDefinitionId === payload.drawReplacementSourceDefinitionId &&
      isCardDefinitionId(effect.cardDefinitionId)) return effect;
}

/** A broken sequence must never turn a valid, independent receipt into an
 * inferred payment or allow an invalid amount to reach the renderer. */
export function isValidCreditGainReceipt(
  gain: PublicEventPayload["creditGainReplacement"],
  kind: "creditGainOpened" | "creditGainResolved",
): boolean {
  const opening = kind === "creditGainOpened";
  const facts = opening ? gain?.opened : gain?.resolved;
  if (
    !facts ||
    typeof facts.choiceId !== "string" ||
    !facts.choiceId.trim() ||
    !integer(facts.requestedCredits) ||
    facts.requestedCredits === 0 ||
    (facts.sourceDefinitionId !== undefined &&
      !isCardDefinitionId(facts.sourceDefinitionId)) ||
    (facts.serverLabel !== undefined &&
      typeof facts.serverLabel !== "string") ||
    (facts.serverId !== undefined && typeof facts.serverId !== "string")
  )
    return false;
  if (!opening) {
    const result = gain?.resolved;
    if (
      !result ||
      !integer(result.poolCredits) ||
      !integer(result.interceptedCredits) ||
      !integer(result.redirectedCredits) ||
      !integer(result.hostedCredits) ||
      (result.redirectedCredits > 0
        ? !isCardDefinitionId(result.targetDefinitionId) ||
          typeof result.targetCardInstanceId !== "string" ||
          !result.targetCardInstanceId.trim() ||
          // Investment Firm receipts always contain a 2:1 allocation.
          // Never infer or repair either reported amount.
          result.hostedCredits !== result.redirectedCredits * 2
        : result.targetDefinitionId !== undefined ||
          result.targetCardInstanceId !== undefined ||
          result.hostedCredits !== 0) ||
      result.poolCredits +
        result.interceptedCredits +
        result.redirectedCredits !==
        result.requestedCredits
    )
      return false;
  }
  return true;
}

export function isValidWithdrawalReceipt(
  payload: PublicEventPayload,
  kind: "withdrawalOpened" | "withdrawalResolved",
): boolean {
  const w = payload.hostedCreditWithdrawal;
  if (kind === "withdrawalOpened") {
    const o = w?.opened;
    return (
      !!o &&
      isCardDefinitionId(o.sourceDefinitionId) &&
      integer(o.maximum) &&
      o.maximum > 0 &&
      integer(o.storedCredits) &&
      o.storedCredits >= o.maximum
    );
  }
  const r = w?.resolved;
  if (
    !r ||
    !isCardDefinitionId(r.sourceDefinitionId) ||
    !integer(r.effectId) ||
    !integer(r.maximum) ||
    !r.maximum ||
    !integer(r.amount) ||
    r.amount > r.maximum ||
    !integer(r.poolCredits) ||
    !integer(r.storedCredits) ||
    !integer(r.storedCredits + r.amount) ||
    r.storedCredits + r.amount < r.maximum ||
    !Array.isArray(payload.resolvedEffects)
  )
    return false;
  const matches = payload.resolvedEffects.filter(
    (e) => e?.effectId === r.effectId,
  );
  const effect = matches[0];
  return (
    matches.length === 1 &&
    !!effect &&
    effect.kind === "take_hosted_credits" &&
    effect.visibility === "public" &&
    effect.reason === "start_of_turn" &&
    effect.side === "corp" &&
    effect.sourceDefinitionId === r.sourceDefinitionId &&
    effect.counterType === "bit" &&
    effect.removedCounterAmount === r.amount &&
    effect.amount === r.amount &&
    effect.remainingCounters === r.storedCredits
  );
}


/** Questions settle on an answer; cumulative progress settles on completion. */
export function chronicleReceiptPresentationRole(receipt: PublicChroniclePart["receipt"]) {
  if(receipt.kind==="runnerGripReturn")return "outcome";
  if(receipt.kind==="corpArchivesRecovery")return receipt.phase==="opened"?"question":"outcome";
  if(receipt.kind==="temporaryProgramInstall")return receipt.phase==="installed"||receipt.phase==="returned"?"outcome":"cumulative";
  if (receipt.kind === "directStackInstall") return receipt.phase === "installed" || receipt.phase === "unavailable" ? "outcome" : "cumulative";
  if (receipt.kind === "agendaPurge") return receipt.phase === "resolved" ? "outcome" : "question";
  if (receipt.kind === "revealedStackInstall") return receipt.phase === "installed" || receipt.phase === "empty" ? "outcome" : "cumulative";
  if (receipt.kind === "stackInspection") return receipt.phase === "opened" ? "cumulative" : "outcome";
  if (receipt.kind === "revealedSearchInstall")
    return receipt.phase === "opened" || receipt.phase === "offered" || receipt.phase === "found" || receipt.phase === "installing" ? "cumulative" : "outcome";
  if (receipt.kind === "discardPriceHq")
    return receipt.phase === "choose" || receipt.phase === "shown" ? "cumulative" : "outcome";
  if (receipt.kind === "turnStartTagRoll")
    return receipt.phase === "opened" ? "question" : receipt.phase === "pending" ? "cumulative" : "outcome";
  if (receipt.kind === "exposure")
    return receipt.phase === "scopeSelection" || receipt.phase === "scopePrevention" || receipt.phase === "scopeReview" || receipt.phase === "breachReview" || receipt.phase === "prevention" || receipt.phase === "selection" || receipt.phase === "fortSelection" || receipt.phase === "fortSelected" ? "question" : "outcome";
  if (receipt.kind === "freeMaintenance")
    return receipt.phase === "offered" ? "question" : "outcome";
  if (receipt.kind === "completionDraw") return receipt.phase === "opened" ? "question" : "cumulative";
  const roles = {
    effect: "effect", drawInstall: "cumulative",
    creditGainOpened: "question", creditGainResolved: "outcome",
    withdrawalOpened: "question", withdrawalResolved: "outcome",
    drawReplacementOpened: "question", drawReplacementResolved: "outcome",
  } as const;
  return roles[receipt.kind];
}


/** Contiguous lifecycle phases have a contract beyond their common source.
 * A fragment has no adjacent authority to infer a missing step. */
export function chronicleReceiptTransitionValid(
  prior: PublicChroniclePart, part: PublicChroniclePart,
  before: PublicEventPayload, after: PublicEventPayload,
): boolean {
  const a = prior.receipt, b = part.receipt;
  if(a.kind==="runnerGripReturn"||b.kind==="runnerGripReturn")return false;
  if(a.kind==="corpArchivesRecovery"||b.kind==="corpArchivesRecovery")return a.kind==="corpArchivesRecovery"&&b.kind==="corpArchivesRecovery"&&a.phase==="opened"&&b.phase==="completed"&&JSON.stringify(a.profile)===JSON.stringify(b.profile);
  if(a.kind==="temporaryProgramInstall"||b.kind==="temporaryProgramInstall"){
    if(a.kind!=="temporaryProgramInstall"||b.kind!=="temporaryProgramInstall")return false;
    return a.phase==="source"?b.phase==="selection":a.phase==="selection"?b.phase==="memory"||b.phase==="installed":a.phase==="memory"&&b.phase==="installed";
  }
  if (a.kind === "directStackInstall" || b.kind === "directStackInstall") {
    if (a.kind!=="directStackInstall" || b.kind!=="directStackInstall"||a.installCost!==b.installCost) return false;
    return a.phase==="prepare" ? b.phase==="selection" :
      a.phase==="selection" ? b.phase==="memory" || b.phase==="target" || b.phase==="installed" || b.phase==="unavailable" :
      a.phase==="memory" ? b.phase==="target" || b.phase==="installed" : a.phase==="target" && b.phase==="installed";
  }
  if (a.kind === "agendaPurge" || b.kind === "agendaPurge") {
    if (a.kind!=="agendaPurge" || b.kind!=="agendaPurge" || a.scoreStateVersion!==b.scoreStateVersion || a.revealedIceCount!==b.revealedIceCount || JSON.stringify(a.revealedDefinitionIds)!==JSON.stringify(b.revealedDefinitionIds)) return false;
    return a.phase==="reviewOpened" ? b.phase==="targetsOpened" || b.phase==="resolved" : a.phase==="targetsOpened" && b.phase==="resolved" && b.results.filter(r=>r.kind!=="trashed").length===a.installableCount;
  }
  if (a.kind === "revealedStackInstall" || b.kind === "revealedStackInstall") {
    if (a.kind !== "revealedStackInstall" || b.kind !== "revealedStackInstall") return false;
    if (a.phase === "opened") return (b.phase === "offered" || b.phase === "empty") &&
      before.revealedCardDefinitionIds === after.revealedCardDefinitionIds && before.revealedProgramCount === after.revealedProgramCount &&
      (before.programFound !== false || b.phase === "empty");
    if (a.phase === "offered") return b.phase === "trash_prevention" || b.phase === "memory" || b.phase === "installed";
    if (before.revealedStackInstallProgramDefinitionId !== after.revealedStackInstallProgramDefinitionId) return false;
    if (b.phase === "installed") {
      const final = revealedStackProtection(after);
      const priorMemory = a.phase === "memory" ? revealedStackProtection(before) : undefined;
      const finalProof = final?.prevention !== undefined || final?.backupDefinitionId !== undefined;
      const priorProof = priorMemory?.prevention !== undefined || priorMemory?.backupDefinitionId !== undefined;
      const backupResolved = revealedStackBackupResolved(after, part.sourceDefinitionId);
      if (a.phase === "memory") {
        // The native MU owner already recorded the source disposition. A backup
        // host ID is carried; a second protection/replacement is not.
        if (final?.prevention !== undefined || backupResolved ||
            priorMemory?.backupDefinitionId !== final?.backupDefinitionId) return false;
      } else if (final?.backupDefinitionId !== undefined && !backupResolved) return false;
      if (after.selfTrashed === true ? finalProof || priorProof : !finalProof && !priorProof) return false;
    }
    return a.phase === "trash_prevention" ? b.phase === "trash_prevention" || b.phase === "memory" || b.phase === "installed" :
      a.phase === "memory" && b.phase === "installed";
  }
  if (a.kind === "stackInspection" || b.kind === "stackInspection") {
    if (a.kind !== "stackInspection" || b.kind !== "stackInspection") return false;
    const first = stackInspectionFacts(before,prior), next = stackInspectionFacts(after,part);
    return first?.phase === "opened" && next?.phase === "selected" && first.lookedCount === next.lookedCount ||
      first?.phase === "selected" && first.remainder === "ordering" && next?.phase === "ordered" && first.remainderCount === next.remainderCount;
  }
  if (a.kind === "revealedSearchInstall" || b.kind === "revealedSearchInstall") {
    if (a.kind !== "revealedSearchInstall" || b.kind !== "revealedSearchInstall" || b.phase === "opened") return false;
    if (a.phase === "opened") return a.searchOnly === true
      ? b.phase === "searched" && a.searchVisibility === b.searchVisibility &&
        a.searchSourceZone === b.searchSourceZone && a.shuffled === b.shuffled &&
        (!("gripTrashedCount" in a) || a.gripTrashedCount === undefined ||
          b.searchVisibility === "private" && b.foundCount === before.searchedCount)
      : b.phase === "found" || b.phase === "offered" || b.phase === "unavailable" || b.phase === "empty";
    if (a.phase === "searched" || b.phase === "searched") return false;
    if (a.foundDefinitionIds.length !== b.foundDefinitionIds.length ||
        a.foundDefinitionIds.some((id, i) => id !== b.foundDefinitionIds[i])) return false;
    return a.phase === "found" ? b.phase === "found" || b.phase === "offered" || b.phase === "unavailable" :
      a.phase === "offered" ? b.phase === "installing" || b.phase === "installed" || b.phase === "declined" :
      a.phase === "installing" && (b.phase === "installing" || b.phase === "installed" || b.phase === "declined");
  }
  if (a.kind === "discardPriceHq" || b.kind === "discardPriceHq")
    return a.kind === "discardPriceHq" && b.kind === "discardPriceHq" &&
      (a.phase === "choose" && b.phase === "shown" || a.phase === "shown" && b.phase === "done");
  if (a.kind === "turnStartTagRoll" || b.kind === "turnStartTagRoll") {
    if (a.kind !== "turnStartTagRoll" || b.kind !== "turnStartTagRoll") return false;
    if (a.phase === "opened") return b.phase === "pending" || b.phase === "declined" || b.phase === "result";
    if (a.phase !== "pending" || b.phase !== "result") return false;
    const decision = before.turnStartTagRollDecision;
    const effect = after.resolvedEffects?.find(effect => effect?.effectId === b.effectId);
    return decision?.decision === "use" && decision.pending &&
      effect?.dieRolls === decision.rolls.join(",");
  }
  if (a.kind === "exposure" && b.kind === "exposure") {
    if ("scope" in a || "scope" in b) {
      if (!("scope" in a) || !("scope" in b) || a.scope!==b.scope) return false;
      if (a.phase==="scopeSelection") return !b.reaction && (b.phase==="scopePrevention" || b.phase==="scopeReview" || b.phase==="scopeResolved");
      if (a.phase==="scopePrevention") return !!b.reaction && (b.phase==="scopePrevention" || b.phase==="scopeReview" || b.phase==="scopeResolved");
      return a.phase==="scopeReview" && b.phase==="scopeClosed";
    }
    if (a.phase.startsWith("breach") || b.phase.startsWith("breach"))
      return a.phase==="breachReview" && b.phase==="breachClosed" &&
        a.runId===b.runId && a.breachId===b.breachId && before.serverId===after.serverId && before.accessServerId===after.accessServerId;
    if (a.phase.startsWith("fort") || b.phase.startsWith("fort"))
      return a.phase === "fortSelection" && (b.phase === "fortSelected" || b.phase === "fortDeclined") ||
        a.phase === "fortSelected" && b.phase === "fortTargetsSelected" && before.serverId === after.serverId;
    if (a.phase === "selection" || a.phase === "selected" || b.phase === "selection" || b.phase === "selected")
      return a.phase === "selection" && b.phase === "selected";
    if (a.phase === "prevention") return b.phase === "prevention" || b.phase === "revealed" || b.phase === "prevented";
    return a.phase === "revealed" && b.phase === "closed" &&
      before.publicRevealDefinitionId === after.publicRevealDefinitionId &&
      before.exposedServerId === after.exposedServerId && before.exposedArea === after.exposedArea &&
      before.exposedIndex === after.exposedIndex;
  }
  if (a.kind === "freeMaintenance" && b.kind === "freeMaintenance")
    return a.phase === "pending" ? b.phase === "pending" || b.phase === "offered" || b.phase === "unavailable"
      : a.phase === "offered" && (b.phase === "repaired" || b.phase === "declined");
  return true;
}

/** A continuous exposure can inherit its opening measurement's public ice
 * location through any intervening prevention windows. No inference at a cut. */
export function chronicleOpeningReceiptCompatible(
  first: PublicChroniclePart, part: PublicChroniclePart,
  opening: PublicEventPayload, current: PublicEventPayload,
): boolean {
  const a = first.receipt, b = part.receipt;
  if (a.kind === "revealedStackInstall" && b.kind === "revealedStackInstall") {
    const shown = revealedStackShown(opening);
    if (!shown) return false;
    const selected = current.revealedStackInstallProgramDefinitionId;
    if (selected !== undefined && (!isCardDefinitionId(selected) || !shown.includes(selected))) return false;
    if (current.revealedCardDefinitionIds !== undefined && (current.revealedCardDefinitionIds !== opening.revealedCardDefinitionIds ||
        current.revealedProgramCount !== opening.revealedProgramCount)) return false;
    return true;
  }
  if (a.kind !== "exposure" || a.measurementIndex === undefined || b.kind !== "exposure" ||
      b.phase !== "revealed") return true;
  const measurement = opening.iceMeasurementChanges?.[a.measurementIndex];
  return !!measurement && current.exposedServerId === measurement.serverId &&
    current.exposedArea === "ice" && current.exposedIndex === measurement.iceIndex;
}
