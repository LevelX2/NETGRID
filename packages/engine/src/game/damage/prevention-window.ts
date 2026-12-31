import { assertTurnStartTagRollPreventionBinding } from "../events/public-choice-context";
import { bindRunnerTagAvoidanceStock, consumeRunnerTagAvoidance } from "./runner-tag-avoidance";
import { runnerCorpTrashProhibition } from "../install/runner-corp-trash-prohibition";
import { recordAccessRigTrash } from "../access/rig-trash-receipt";
import { queueRunEndAfterPrevention } from "../run/run-end-after-prevention";
import { beginTraceHardwareTrash, recordTraceHardwarePrevention } from "../trace/hardware-trace";
import { awaitingRunnerPass, modificationWindow, type ModificationStage } from "./prevention-stages";
import { RUNNER_STACK_RECALL_TRASH } from "../state/runner-stack-recall";
import type {
  CardInstanceId,
  ChoiceRequest,
  EventModificationCandidate,
  EventModificationWindow,
  GameState,
  ImminentEvent,
  LegalAction,
  PlayerAction,
} from "@netgrid/shared";
import {
  AUTOMATIC_TAG_AVOIDANCE_CHOICE,
  isCardDefinitionId,
  isChoiceSourceOf,
  bindChoiceSource,
  readChoiceBindings,
} from "@netgrid/shared";
import { cardImplementationForDefinitionId } from "../../card-implementations/registry";
import { selectedChoiceIds } from "../choices/choice-validation";
import {
  clearEventModificationState,
  compareEventModificationCandidate,
  damageTypePayload,
  definitionFor,
  hasEventModificationConflict,
  runnerInstalledCardIds,
  numberPayload,
  spendCorpAgendaPointCost,
} from "./damage-runtime-context";
import { corpGeneralCreditAvailability } from "../payment/corp-general-credit-availability";
import { spendCorpGeneralCredits } from "../payment/corp-run-credit-payment";
import {
  addTagPublicContextFromPayload,
  tagContinuationCause,
  bindDamageWindowAmount,
  openPdcaDamageReplacementChoice,
  resolveAddTagImminentEvent,
  resolveDamageImminentEvent,
  publicTrashTargetDefinitionIds,
  trashTargetIdsFromEvent,
  resolveRunnerInstalledTrashImminentEvent,
  setDamagePayload,
} from "./damage-event-resolution";
import {
  payDamagePreventionCandidate,
  applyRuntimeTagPreventionCost,
  applyRuntimeTrashPreventionCost,
  applyAutomaticDamagePrevention,
  collectEventModificationCandidates,
  collectDamagePreventionCandidates,
  damagePreventionSourceForEventCandidate,
  damagePreventionConnectionChoiceMetadata,
  revalidateDamagePreventionCandidateSource,
  revalidateTagPreventionCandidateSource,
  revalidateTrashPreventionCandidateSource,
  tagAvoidanceSpendsMeatProtectionWhileTagged,
  cardImplementationTagPreventionSourceForCandidate,
  cardImplementationTrashPreventionSourceForCandidate,
  currentMaintenancePreventionMetadata,
} from "./prevention-sources";
import {
  startTagAvoidanceDraw,
  takeCompletedTagAvoidanceDraw,
} from "./tag-avoidance-followup";
import {
  isMicrotechBackupDrive,
  placeProgramsOnMicrotechBackupDrive,
} from "../state/microtech-backup";

import { cloneGameStateForAction } from "../apply-action-state";

import {
  automaticTagAvoidanceChoice,
  automaticTagAvoidanceReceipt,
  resolveAutomaticTagAvoidanceChoice,
} from "./automatic-tag-avoidance";

const DAMAGE_PREVENTION_BYPASS_CHOICE_PREFIX = "damage_prevention_bypass_pay_";
const SELECTABLE_PREVENT_AMOUNT_CHOICE_SEPARATOR = "__prevent_amount_";
const SELECTABLE_TRASH_TARGET_CHOICE_PREFIX =
  "v120.event_modification.trash_targets";

function eventModificationPublicContext(
  state: GameState,
  event: ImminentEvent,
): Record<string, string | number | boolean> {
  const tagCause = tagContinuationCause(state, event);
  if (tagCause !== undefined) return { eventModificationCauseDefinitionId: tagCause };
  const source = event.source.instanceId
    ? state.cardInstances[event.source.instanceId]
    : undefined;
  if (event.eventType === "damage" && event.source.kind === "game_rule" &&
      event.source.definitionId && event.payload.source === `counter:${event.source.definitionId}`)
    return {
      eventModificationCauseDefinitionId: event.source.definitionId,
      damagePreventionCauseDefinitionId: event.source.definitionId,
      damagePreventionType: damageTypePayload(event),
      damagePreventionAmount: numberPayload(event, "amount"),
    };
  const disclosedCause = event.payload.eventModificationCauseDefinitionId;
  if (disclosedCause !== undefined) {
    if (
      !isCardDefinitionId(disclosedCause) ||
      event.source.kind !== "card" ||
      event.source.definitionId !== disclosedCause ||
      source?.definitionId !== disclosedCause
    )
      throw Error("event_modification_public_cause_unbound");
    return { eventModificationCauseDefinitionId: disclosedCause };
  }
  if (event.eventType !== "runner_installed_trash")
    return source?.faceup === true &&
      event.source.definitionId === source.definitionId
      ? {
          eventModificationCauseDefinitionId: source.definitionId,
          ...(event.eventType === "damage"
            ? {
                damagePreventionCauseDefinitionId: source.definitionId,
                damagePreventionType: damageTypePayload(event),
                damagePreventionAmount: numberPayload(event, "amount"),
              }
            : {}),
        }
      : {};
  const targets = trashTargetIdsFromEvent(event);
  // A spent prevention source may itself have been targeted. The pending
  // public decision covers neither it nor automatically protected hardware.
  const installed = event.accessRigTrashOrigin && new Set(runnerInstalledCardIds(state));
  const ids = installed ? targets.filter(id =>
    installed.has(id) && !runnerCorpTrashProhibition(state, id, event.controller)) : targets;
  const cause = event.traceHardwareOrigin?.sourceDefinitionId ?? event.accessRigTrashOrigin?.sourceDefinitionId ??
    (source?.faceup === true && event.source.definitionId === source.definitionId
      ? source.definitionId : undefined);
  return {
    ...(cause !== undefined ? { trashPreventionCauseDefinitionId: cause } : {}),
    trashPreventionTargetCount: ids.length,
    trashPreventionTargetDefinitionIds: publicTrashTargetDefinitionIds(state, event, ids),
  };
}

function damagePreventionPublicContext(
  state: GameState,
  event: ImminentEvent,
  window: EventModificationWindow,
  phase: "opening" | "answer",
): Record<string, unknown> {
  if (event.eventType !== "damage" || window.kind !== "prevent") return {};
  const sources = phase === "answer" ? eventModificationStageCandidates(window) : window.candidates;
  return {
    damageType: damageTypePayload(event),
    originalAmount: numberPayload(event, "amount"),
    damagePreventionSourceDefinitionIds: [
      ...new Set(
        sources
          .filter(
            (c) =>
              c.sourceRef.kind === "card" &&
              c.sourceRef.instanceId &&
              state.cardInstances[c.sourceRef.instanceId]?.faceup === true,
          )
          .map((c) => c.sourceRef.definitionId)
          .filter((id) => id !== undefined),
      ),
    ].join(","),
  };
}

// Angebote und automatische Vermeidung am Zugende gehören an ihre Stelle
// zwischen den übrigen Effekten. Die Antwort bleibt am auslösenden Ereignis.
function recordEndTurnTagPrevention(
  state: GameState,
  event: ImminentEvent,
  action: LegalAction,
  shield: EventModificationCandidate | undefined,
  automatic = false,
): boolean {
  const pending = state.pendingAddTagContinuation;
  if (pending?.kind !== "end_turn_tag" || event.eventType !== "add_tag" ||
      event.payload.automaticTagAvoidanceResolved === true) return false;
  const sourceDefinitionId = tagContinuationCause(state, event);
  const shieldDefinitionId = shield?.sourceRef.definitionId;
  const price = shield?.tagAvoidanceBypassCostPerTag;
  if (!sourceDefinitionId || (shield && (!shieldDefinitionId || !price)))
    throw Error("end_turn_tag_prevention_unbound");
  (action.resolvedEffects ??= []).push({
    effectId: `end_turn.tag_prevention.${state.stateVersion}.${pending.nextSourceIndex}`,
    kind: "tag_prevention", visibility: "public", reason: "end_of_turn",
    sourceDefinitionId, amount: numberPayload(event, "amount"),
    tagPrevention: !shieldDefinitionId ? { kind: "runner_choice" }
      : automatic ? { kind: "automatic", shieldDefinitionId }
      : { kind: "corp_choice", shieldDefinitionId, price: price! },
  });
  return true;
}

export function openEventModificationWindow(
  state: GameState,
  event: ImminentEvent,
  legalAction: LegalAction,
): boolean {
  if (
    event.eventType === "damage" &&
    typeof event.payload.ignoredRunDamage === "number"
  )
    return false;
  let candidates = collectEventModificationCandidates(state, event);
  if (
    event.eventType === "damage" &&
    !candidates.some((c) => c.kind === "increase")
  ) {
    const original = numberPayload(event, "amount");
    applyAutomaticDamagePrevention(state, event, legalAction);
    if (numberPayload(event, "amount") !== original)
      candidates = collectEventModificationCandidates(state, event);
  }
  const tagShield = candidates.find(
    ({ tagAvoidanceBypassCostPerTag }) =>
      tagAvoidanceBypassCostPerTag !== undefined,
  );
  if (
    tagShield &&
    (event.controller !== "corp" ||
      corpGeneralCreditAvailability(state) < tagShield.tagAvoidanceBypassCostPerTag!)
  ) {
    if (!recordEndTurnTagPrevention(state, event, legalAction, tagShield, true)) {
      legalAction.payload = {
        ...legalAction.payload,
        ...eventModificationPublicContext(state, event),
        ...automaticTagAvoidanceReceipt(event, tagShield, 0),
      };
    }
    event.payload = {
      ...event.payload,
      amount: 0,
      automaticTagAvoidanceResolved: true,
    };
    return false;
  }
  // Die sortierte Kandidatenfolge ist zugleich die persistierte Fensterfolge;
  // spätere Choices dürfen sie nicht aus Registry-Iteration neu ableiten.
  const sorted = candidates.slice().sort(compareEventModificationCandidate);
  if (hasEventModificationConflict(sorted))
    throw new Error("Event-Modification-Konflikt blockiert.");
  const window = modificationWindow(state, event, sorted, "opening");
  if (!window) return false;
  bindDamageWindowAmount(state, event);
  state.imminentEvent = { ...event, modificationWindowId: window.windowId };
  state.eventModificationWindow = window;
  state.pendingChoice = eventModificationChoice(
    state,
    window,
    state.imminentEvent,
    state.stateVersion + 1,
  );
  const orderedTag = recordEndTurnTagPrevention(state, event, legalAction, tagShield);
  // Eine fortgesetzte Effektfolge darf die gerade aufgelöste Modification
  // oder Damage-Auflösung nicht mit ihrem nächsten Fenster vermischen. Das
  // neue Fenster ist im Zustand/PlayerView gebunden; der Payload zur Auflösung.
  if (
    legalAction.payload?.eventModificationDecision !== undefined ||
    (orderedTag && legalAction.payload?.tagShieldDefinitionId !== undefined) ||
    legalAction.payload?.damageResolved === true
  )
    return true;
  legalAction.payload = {
    ...(legalAction.payload ?? {}),
    ...eventModificationPublicContext(state, event),
    ...damagePreventionPublicContext(state, event, window, "opening"),
    ...(tagShield
      ? {
          tagShieldWindowDefinitionId: tagShield.sourceRef.definitionId!,
          tagShieldIncoming: numberPayload(event, "amount"),
          tagShieldCostPerTag: tagShield.tagAvoidanceBypassCostPerTag!,
        }
      : {}),
    eventModificationWindowOpened: true,
    eventModificationKind: window.kind,
    eventModificationWindowId: window.windowId,
    imminentEventId: event.eventId,
    imminentEventType: event.eventType,
    affectedSide: event.affectedSide ?? "",
    ...(event.eventType === "damage"
      ? {
          imminentDamageAmount: numberPayload(event, "amount"),
          imminentDamageType: damageTypePayload(event),
        }
      : {}),
    ...(event.eventType === "add_tag"
      ? { imminentTagAmount: numberPayload(event, "amount") }
      : {}),
    // Later stages can use hidden Runner resources. Only count the cards
    // already visible at the Corp's own decision (e.g. Full Body Conversion).
    ...(window.side === "corp"
      ? {
          candidateCount: eventModificationStageCandidates(window).filter(
            ({ sourceRef }) =>
              sourceRef.kind === "card" &&
              sourceRef.instanceId &&
              state.cardInstances[sourceRef.instanceId]?.faceup === true,
          ).length,
        }
      : {}),
    redactedKind: "event_modification",
  };
  return true;
}

function preventionSurchargeChoiceMetadata(
  state: GameState,
  candidate: EventModificationCandidate,
  amount: number,
): NonNullable<ChoiceRequest["options"][number]["metadata"]> {
  if (candidate.damagePreventionSurcharge === undefined) return {};
  const receipt = payDamagePreventionCandidate(
    cloneGameStateForAction(state),
    candidate,
    amount,
  );
  return {
    creditCost: Number(receipt.paidCredits),
    damagePreventionSurcharge: candidate.damagePreventionSurcharge,
  };
}

export function eventModificationChoice(
  state: GameState,
  window: EventModificationWindow,
  event: ImminentEvent,
  stateVersion: number,
): ChoiceRequest {
  const stageCandidates = eventModificationStageCandidates(window);
  const candidate = stageCandidates[0];
  if (!candidate) {
    return {
      choiceId: `v120_choice_${window.windowId}`,
      side: window.side,
      source: `v120.event_modification.${window.kind}`,
      presentationKey: "damage_prevention",
      prompt: "Reaktion abschließen",
      kind: "select_option",
      options: [
        {
          id: "pass",
          label: "Passen",
          publicLabel: "Event Modification",
          value: "pass",
        },
      ],
      minSelections: 1,
      maxSelections: 1,
      stateVersion,
      visibility: "hidden_info_barrier",
    };
  }
  if (candidate.tagAvoidanceBypassCostPerTag !== undefined)
    return automaticTagAvoidanceChoice(
      state,
      event,
      candidate,
      window.windowId,
      stateVersion,
    );
  const amount = numberPayload(event, "amount");
  const corpDamagePreventionCancel = isCorpDamagePreventionCancelCandidate(
    state,
    candidate,
  );
  if (isCorpDamagePreventionBypassCandidate(state, candidate)) {
    const bypassCandidates = corpDamagePreventionBypassCandidatesForStage(
      state,
      window,
    );
    const costPerDamage = totalBypassCostPerDamage(bypassCandidates);
    const maxBypass = Math.min(
      amount,
      costPerDamage > 0
        ? Math.floor(corpGeneralCreditAvailability(state) / costPerDamage)
        : 0,
    );
    const options: ChoiceRequest["options"] = [];
    for (
      let damageAllowed = 0;
      damageAllowed <= maxBypass;
      damageAllowed += 1
    ) {
      const creditCost = damageAllowed * costPerDamage;
      options.push({
        id: `${DAMAGE_PREVENTION_BYPASS_CHOICE_PREFIX}${damageAllowed}`,
        label:
          damageAllowed === 0
            ? "0 Credits zahlen: 0 Meat Damage durchlassen"
            : `${creditCost} Credits zahlen: ${damageAllowed} Meat Damage durchlassen`,
        publicLabel: "Event Modification",
        value: damageAllowed,
        metadata: {
          optionKind: "allow_meat_damage",
          creditCost,
          amount: damageAllowed,
        },
      });
    }
    return {
      choiceId: `v120_choice_${window.windowId}`,
      side: window.side,
      source: `v120.event_modification.${window.kind}`,
      prompt: "Damage Prevention",
      presentationKey: "damage_prevention",
      kind: "select_option",
      options,
      minSelections: 1,
      maxSelections: 1,
      stateVersion,
      visibility: candidate.visibility,
    };
  }
  const options: ChoiceRequest["options"] = [
    {
      id: "pass",
      label: corpDamagePreventionCancel
        ? "1 Agenda-Punkt zahlen und Prevention canceln"
        : event.eventType === "add_tag"
          ? "Tag nicht vermeiden"
          : event.eventType === "runner_installed_trash"
            ? "Trash nicht verhindern"
            : window.kind === "increase"
              ? "Nicht erhöhen"
              : "Nicht verhindern",
      publicLabel: "Event Modification",
      metadata: {
        optionKind: corpDamagePreventionCancel
          ? "cancel_prevention"
          : event.eventType === "add_tag"
            ? "receive_tag"
            : event.eventType === "runner_installed_trash"
              ? "allow_trash"
              : window.kind === "increase"
                ? "do_not_increase"
                : "do_not_prevent",
      },
    },
    ...stageCandidates.flatMap<ChoiceRequest["options"][number]>(
      (stageCandidate) => {
        if (
          event.eventType === "runner_installed_trash" &&
          stageCandidate.kind === "interrupt" &&
          stageCandidate.sourceRef.instanceId &&
          stageCandidate.microtechBackupTargetIds?.length
        ) {
          return [
            {
              id: stageCandidate.candidateId,
              label: `${stageCandidate.sourceRef.label}: Programme sichern`,
              publicLabel: "Event Modification",
              metadata: {
                optionKind: "backup_trashed_programs",
                sourceCardInstanceId: stageCandidate.sourceRef.instanceId,
                amount: stageCandidate.microtechBackupTargetIds.length,
              },
            },
          ];
        }
        if (
          event.eventType === "damage" &&
          stageCandidate.kind === "prevent" &&
          stageCandidate.selectablePreventAmount === true
        ) {
          const maximum = Math.min(
            amount,
            Math.max(0, Math.floor(stageCandidate.preventAmount ?? 0)),
          );
          if (maximum <= 0)
            throw new Error(
              "Die wählbare Damage-Prevention hat kein positives Maximum.",
            );
          return Array.from({ length: maximum }, (_, index) => {
            const preventedAmount = index + 1;
            return {
              id: `${stageCandidate.candidateId}${SELECTABLE_PREVENT_AMOUNT_CHOICE_SEPARATOR}${preventedAmount}`,
              label: `${stageCandidate.sourceRef.label}: ${preventedAmount} Schaden verhindern`,
              publicLabel: "Event Modification",
              value: preventedAmount,
              metadata: {
                optionKind: "prevent_damage",
                ...damagePreventionConnectionChoiceMetadata(
                  state,
                  stageCandidate,
                ),
                ...currentMaintenancePreventionMetadata(state, stageCandidate),
                ...preventionSurchargeChoiceMetadata(
                  state,
                  stageCandidate,
                  preventedAmount,
                ),
                ...(stageCandidate.sourceRef.kind === "card"
                  ? {
                      cardTitle: stageCandidate.sourceRef.label,
                      sourceCardInstanceId: stageCandidate.sourceRef.instanceId,
                    }
                  : {}),
                amount: preventedAmount,
              },
            };
          });
        }
        return [
          {
            id: stageCandidate.candidateId,
            label: corpDamagePreventionCancel
              ? "Prevention wirken lassen"
              : event.eventType === "add_tag"
                ? `${stageCandidate.sourceRef.label}: ${stageCandidate.preventedTags ?? 1} Tag vermeiden`
                : event.eventType === "runner_installed_trash"
                  ? stageCandidate.selectablePreventTrashTargets === true
                    ? `${stageCandidate.sourceRef.label}: geschützte Karten auswählen`
                    : `${stageCandidate.sourceRef.label}: ${stageCandidate.preventedTrashTargetIds?.length ?? 1} Trash verhindern`
                  : window.kind === "increase"
                    ? `${stageCandidate.sourceRef.label}: Schaden um ${stageCandidate.increaseAmount ?? 1} erhöhen`
                    : stageCandidate.sourceRef.kind === "card"
                      ? `${stageCandidate.sourceRef.label}: ${stageCandidate.preventAmount ?? amount} Schaden verhindern`
                      : `${stageCandidate.preventAmount ?? amount} Schaden verhindern`,
            publicLabel: "Event Modification",
            metadata: {
              ...currentMaintenancePreventionMetadata(state, stageCandidate),
              ...(event.payload.source === RUNNER_STACK_RECALL_TRASH &&
              event.eventType === "runner_installed_trash" &&
              stageCandidate.kind === "prevent" &&
              stageCandidate.preventedTrashTargetIds?.length
                ? {
                    runnerRecallProtectTargetIds:
                      stageCandidate.preventedTrashTargetIds,
                  }
                : {}),
              ...preventionSurchargeChoiceMetadata(
                state,
                stageCandidate,
                Math.min(amount, stageCandidate.preventAmount ?? 0),
              ),
              optionKind: corpDamagePreventionCancel
                ? "allow_prevention"
                : event.eventType === "add_tag"
                  ? "prevent_tag"
                  : event.eventType === "runner_installed_trash"
                    ? stageCandidate.selectablePreventTrashTargets === true
                      ? "select_protected_cards"
                      : "prevent_trash"
                    : window.kind === "increase"
                      ? "increase_damage"
                      : "prevent_damage",
              ...(stageCandidate.sourceRef.kind === "card"
                ? {
                    cardTitle: stageCandidate.sourceRef.label,
                    sourceCardInstanceId: stageCandidate.sourceRef.instanceId,
                  }
                : {}),
              ...(event.eventType === "add_tag" &&
              tagAvoidanceSpendsMeatProtectionWhileTagged(
                state,
                window,
                stageCandidate,
                amount,
              )
                ? { tagAvoidanceSpendsMeatProtectionWhileTagged: true as const }
                : {}),
              amount:
                event.eventType === "add_tag"
                  ? (stageCandidate.preventedTags ?? 1)
                  : event.eventType === "runner_installed_trash"
                    ? (stageCandidate.preventedTrashTargetIds?.length ?? 1)
                    : window.kind === "increase"
                      ? (stageCandidate.increaseAmount ?? 1)
                      : (stageCandidate.preventAmount ?? amount),
            },
          },
        ];
      },
    ),
  ];
  return {
    choiceId: `v120_choice_${window.windowId}`,
    side: window.side,
    source: `v120.event_modification.${window.kind}`,
    prompt:
      event.eventType === "add_tag"
        ? "Tag vermeiden"
        : event.eventType === "runner_installed_trash"
          ? "Trash verhindern"
          : "Damage Prevention",
    presentationKey: "damage_prevention",
    kind: "select_option",
    options,
    minSelections: 1,
    maxSelections: 1,
    stateVersion,
    visibility: candidate.visibility,
  };
}

export function resolveEventModificationChoice(
  state: GameState,
  legalAction: LegalAction,
  playerAction: PlayerAction,
): void {
  const window = state.eventModificationWindow;
  const event = state.imminentEvent;
  if (!window || !event)
    throw new Error("Es ist kein Event-Modification-Fenster offen.");
  assertTurnStartTagRollPreventionBinding(state, event, window);
  if (state.pendingChoice?.source === AUTOMATIC_TAG_AVOIDANCE_CHOICE) {
    const tagAvoidance = bindRunnerTagAvoidanceStock(state); // Fail closed before the native Corp payment.
    const publicCause = eventModificationPublicContext(state, event);
    const remaining = resolveAutomaticTagAvoidanceChoice(
      state,
      event,
      legalAction,
      playerAction,
    );
    legalAction.payload = { ...legalAction.payload, ...publicCause };
    clearEventModificationState(state);
    const prevented = consumeRunnerTagAvoidance(tagAvoidance, legalAction, remaining);
    if (prevented > 0)
      remaining.payload.amount = numberPayload(remaining, "amount") - prevented;
    if (
      numberPayload(remaining, "amount") > 0 &&
      openEventModificationWindow(state, remaining, legalAction)
    )
      return;
    resolveAddTagImminentEvent(state, remaining, legalAction);
    return;
  }
  // A target choice with minimum zero, such as storing none of the trashed
  // programs, is a complete decision without any selected option.
  const selected = selectedChoiceIds(playerAction.selectedChoices)[0] ?? "";
  if (!selected && state.pendingChoice?.minSelections !== 0)
    throw new Error("Es wurde keine Event-Modification-Option gewählt.");
  if (event.eventType === "runner_installed_trash" && event.traceHardwareOrigin)
    beginTraceHardwareTrash(state);
  if (event.eventType === "runner_installed_trash" && event.accessRigTrashOrigin)
    recordAccessRigTrash(state, { ...event.accessRigTrashOrigin, step: "protection" });
  const basePayload = {
    ...(legalAction.payload ?? {}),
    ...addTagPublicContextFromPayload(event.payload),
    ...eventModificationPublicContext(state, event),
    ...damagePreventionPublicContext(state, event, window, "answer"),
    eventModificationWindowId: window.windowId,
    eventModificationKind: window.kind,
    imminentEventId: event.eventId,
    imminentEventType: event.eventType,
    affectedSide: event.affectedSide ?? "",
    redactedKind: "event_modification",
  };
  const trashTargetChoice = isChoiceSourceOf(
    state.pendingChoice?.source,
    SELECTABLE_TRASH_TARGET_CHOICE_PREFIX,
  )
    ? state.pendingChoice
    : undefined;
  const trashTargetCandidateId = readChoiceBindings(
    trashTargetChoice?.source,
    SELECTABLE_TRASH_TARGET_CHOICE_PREFIX,
  )?.candidateId;
  const selectedTrashTargetIds = trashTargetChoice
    ? selectedChoiceIds(playerAction.selectedChoices)
    : undefined;
  if (selected === "pass") {
    const remainingCandidates = remainingEventModificationCandidatesAfterStage(
      window,
      event,
    );
    if (event.eventType === "add_tag") {
      if (
        continueEventModificationWindow(
          state,
          event,
          remainingCandidates,
          legalAction,
          {
            ...basePayload,
            eventModificationDecision: "pass",
            eventModificationOutcome: "next_window_opened",
            originalAmount: numberPayload(event, "amount"),
          },
          window,
        )
      )
        return;
      resolveAddTagImminentEvent(state, event, legalAction);
      legalAction.payload = {
        ...basePayload,
        ...(legalAction.payload ?? {}),
        eventModificationDecision: "pass",
        eventModificationOutcome: "original_resolved",
        originalAmount: numberPayload(event, "amount"),
      };
      clearEventModificationState(state);
      return;
    }
    if (event.eventType === "runner_installed_trash") {
      if (
        continueEventModificationWindow(
          state,
          event,
          remainingCandidates,
          legalAction,
          {
            ...basePayload,
            eventModificationDecision: "pass",
            eventModificationOutcome: "next_window_opened",
            originalAmount: numberPayload(event, "amount"),
          },
          window,
        )
      )
        return;
      const summary = resolveRunnerInstalledTrashImminentEvent(
        state,
        event,
        legalAction,
        [],
      );
      legalAction.payload = {
        ...basePayload,
        ...(legalAction.payload ?? {}),
        eventModificationDecision: "pass",
        eventModificationOutcome: "original_resolved",
        originalAmount: summary.originalCount,
      };
      clearEventModificationState(state);
      return;
    }
    const cancelCandidate = window.candidates[0];
    const corpDamagePreventionCancel =
      !!cancelCandidate &&
      window.side === "corp" &&
      isCorpDamagePreventionCancelCandidate(state, cancelCandidate);
    let agendaPointCost = 0;
    let agendaPointCostPaid = 0;
    let corpBonusAgendaPointsSpent = 0;
    let spentAgendaDefinitionIds = "";
    if (corpDamagePreventionCancel) {
      agendaPointCost =
        damagePreventionSourceForEventCandidate(state, cancelCandidate)
          ?.corpMayCancelUntilEndOfTurn?.agendaPointCost ?? 1;
      const costResult = spendCorpAgendaPointCost(state, agendaPointCost);
      agendaPointCostPaid = costResult.paidPoints;
      if (agendaPointCostPaid < agendaPointCost)
        throw new Error("Damage Prevention kann nicht gecancelt werden.");
      corpBonusAgendaPointsSpent = costResult.bonusPointsSpent;
      spentAgendaDefinitionIds = costResult.spentAgendaDefinitionIds.join(",");
      const sourceInstanceId = cancelCandidate.sourceRef.instanceId;
      if (sourceInstanceId) {
        state.cancelledDamagePreventionSourceIdsUntilEndOfTurn = [
          ...new Set([
            ...(state.cancelledDamagePreventionSourceIdsUntilEndOfTurn ?? []),
            sourceInstanceId,
          ]),
        ];
      }
    }
    if (
      continueEventModificationWindow(
        state,
        event,
        remainingCandidates,
        legalAction,
        {
          ...basePayload,
          eventModificationDecision: corpDamagePreventionCancel
            ? "cancel"
            : "pass",
          eventModificationOutcome: "next_window_opened",
          originalAmount: numberPayload(event, "amount"),
          ...(corpDamagePreventionCancel
            ? {
                sourceDefinitionId: cancelCandidate.sourceRef.definitionId,
                agendaPointCost,
                agendaPointCostPaid,
                ...(corpBonusAgendaPointsSpent > 0
                  ? { corpBonusAgendaPointsSpent }
                  : {}),
                ...(spentAgendaDefinitionIds
                  ? { spentAgendaDefinitionIds }
                  : {}),
              }
            : {}),
        },
        window,
      )
    )
      return;
    legalAction.payload = {
      ...basePayload,
      eventModificationDecision: corpDamagePreventionCancel ? "cancel" : "pass",
      eventModificationOutcome: "original_resolved",
      originalAmount: numberPayload(event, "amount"),
      ...(corpDamagePreventionCancel
        ? {
            sourceDefinitionId: cancelCandidate.sourceRef.definitionId,
            agendaPointCost,
            agendaPointCostPaid,
            ...(corpBonusAgendaPointsSpent > 0
              ? { corpBonusAgendaPointsSpent }
              : {}),
            ...(spentAgendaDefinitionIds ? { spentAgendaDefinitionIds } : {}),
          }
        : {}),
    };
    clearEventModificationState(state);
    if (
      window.kind === "increase" &&
      finishBoostWithAutomaticPrevention(state, event, legalAction)
    )
      return;
    if (openPdcaDamageReplacementChoice(state, event, legalAction)) return;
    const summary = resolveDamageImminentEvent(state, event);
    setDamagePayload(legalAction, summary);
    return;
  }
  if (selected.startsWith(DAMAGE_PREVENTION_BYPASS_CHOICE_PREFIX)) {
    const candidate = window.candidates[0];
    if (
      !candidate ||
      !isCorpDamagePreventionBypassCandidate(state, candidate) ||
      window.side !== "corp" ||
      event.eventType !== "damage" ||
      event.affectedSide !== "runner" ||
      damageTypePayload(event) !== "meat"
    ) {
      throw new Error("Damage-Prevention-Bypass passt nicht zum Fenster.");
    }
    const bypassDamageAllowed = Number(
      selected.replace(DAMAGE_PREVENTION_BYPASS_CHOICE_PREFIX, ""),
    );
    const bypassCandidates = corpDamagePreventionBypassCandidatesForStage(
      state,
      window,
    );
    const bypassCostPerDamage = totalBypassCostPerDamage(bypassCandidates);
    const bypassPaid = bypassDamageAllowed * bypassCostPerDamage;
    const originalAmount = numberPayload(event, "amount");
    if (
      !Number.isInteger(bypassDamageAllowed) ||
      bypassDamageAllowed < 0 ||
      bypassDamageAllowed > originalAmount ||
      bypassCostPerDamage <= 0 ||
      bypassPaid > corpGeneralCreditAvailability(state)
    ) {
      throw new Error("Damage-Prevention-Bypass ist nicht bezahlbar.");
    }
    for (const bypassCandidate of bypassCandidates)
      revalidateDamagePreventionCandidateSource(state, bypassCandidate);
    spendCorpGeneralCredits(state, bypassPaid);
    const preventedAmount = Math.max(0, originalAmount - bypassDamageAllowed);
    const finalAmount = bypassDamageAllowed;
    const finalEvent = {
      ...event,
      payload: { ...event.payload, amount: finalAmount },
    };
    legalAction.payload = {
      ...basePayload,
      eventModificationDecision: "apply",
      eventModificationOutcome:
        finalAmount === 0
          ? "prevented"
          : finalAmount === originalAmount
            ? "original_resolved"
            : "partially_prevented",
      candidateId: candidate.candidateId,
      originalAmount,
      preventedAmount,
      finalAmount,
      sourceKind: candidate.sourceRef.kind,
      ...(candidate.sourceRef.definitionId
        ? { sourceDefinitionId: candidate.sourceRef.definitionId }
        : {}),
      damagePreventionBypassPaid: bypassPaid,
      damagePreventionBypassCostPerDamage: bypassCostPerDamage,
    };
    if (
      finalAmount > 0 &&
      continueEventModificationWindow(
        state,
        finalEvent,
        remainingEventModificationCandidatesAfterStage(window, finalEvent),
        legalAction,
        legalAction.payload,
        window,
      )
    )
      return;
    clearEventModificationState(state);
    if (openPdcaDamageReplacementChoice(state, finalEvent, legalAction)) return;
    const summary = resolveDamageImminentEvent(state, finalEvent);
    setDamagePayload(legalAction, summary);
    return;
  }
  const selectablePreventSelection = selectedPreventAmountSelection(
    window,
    selected,
    event,
  );
  const candidate = trashTargetCandidateId
    ? window.candidates.find(
        (item) => item.candidateId === trashTargetCandidateId,
      )
    : selectablePreventSelection
      ? selectablePreventSelection.candidate
      : window.candidates.find((item) => item.candidateId === selected);
  if (!candidate)
    throw new Error("Dieser Event-Modification-Kandidat ist nicht legal.");
  if (
    !eventModificationStageCandidates(window).some(
      (item) => item.candidateId === candidate.candidateId,
    )
  )
    throw new Error("Dieser Event-Modification-Kandidat ist noch nicht legal.");
  if (
    event.eventType === "runner_installed_trash" &&
    candidate.kind === "interrupt" &&
    candidate.microtechBackupTargetIds
  ) {
    const sourceCardId = candidate.sourceRef.instanceId;
    if (!sourceCardId || !isMicrotechBackupDrive(state, sourceCardId))
      throw new Error("Microtech Backup Drive ist nicht mehr installiert.");
    if (!trashTargetChoice) {
      state.pendingChoice = {
        choiceId: `v120_microtech_backup_targets_${window.windowId}_${candidate.candidateId}`,
        side: "runner",
        source: bindChoiceSource(SELECTABLE_TRASH_TARGET_CHOICE_PREFIX, {
          windowId: window.windowId,
          candidateId: candidate.candidateId,
        }),
        sourceCardInstanceId: sourceCardId,
        prompt:
          "Programme für Backup Drive auswählen (Auswahlreihenfolge: unten nach oben)",
        kind: "select_cards",
        options: candidate.microtechBackupTargetIds.map((cardId) => ({
          id: cardId,
          cardId,
          label: definitionFor(state, cardId).title,
          metadata: {
            optionKind: "backup_program_target",
            targetCardInstanceId: cardId,
          },
        })),
        minSelections: 0,
        maxSelections: candidate.microtechBackupTargetIds.length,
        selectionOrdering: "ordered",
        stateVersion: state.stateVersion + 1,
        visibility: candidate.visibility,
      };
      legalAction.payload = {
        ...basePayload,
        replacementDecision: "select_targets",
        replacementOutcome: "target_order_choice_opened",
        candidateId: candidate.candidateId,
        selectableBackupTargetCount: candidate.microtechBackupTargetIds.length,
      };
      return;
    }
    const selectedBackupTargetIds = (selectedTrashTargetIds ?? []).map(
      (cardId) => cardId as CardInstanceId,
    );
    if (
      new Set(selectedBackupTargetIds).size !==
        selectedBackupTargetIds.length ||
      selectedBackupTargetIds.some(
        (cardId) => !candidate.microtechBackupTargetIds?.includes(cardId),
      )
    )
      throw new Error("Die Microtech-Backup-Auswahl ist nicht legal.");
    placeProgramsOnMicrotechBackupDrive(
      state,
      sourceCardId,
      selectedBackupTargetIds,
    );
    const summary = resolveRunnerInstalledTrashImminentEvent(
      state,
      event,
      legalAction,
      [],
    );
    legalAction.payload = {
      ...basePayload,
      ...(legalAction.payload ?? {}),
      replacementDecision: "apply",
      replacementOutcome:
        selectedBackupTargetIds.length > 0
          ? "trash_destination_replaced"
          : "original_resolved",
      candidateId: candidate.candidateId,
      ...(candidate.sourceRef.definitionId
        ? { sourceDefinitionId: candidate.sourceRef.definitionId }
        : {}),
      backedUpProgramCount: selectedBackupTargetIds.length,
      backedUpProgramDefinitionIds: selectedBackupTargetIds
        .map((cardId) => definitionFor(state, cardId).id)
        .join(","),
      originalAmount: summary.originalCount,
      trashedCount: summary.trashedCount,
    };
    clearEventModificationState(state);
    return;
  }
  if (
    candidate.eventId !== event.eventId ||
    !(
      candidate.kind === "prevent" ||
      candidate.kind === "increase" ||
      (event.eventType === "add_tag" && candidate.kind === "avoid")
    )
  )
    throw new Error(
      "Dieser Event-Modification-Kandidat passt nicht zum Fenster.",
    );
  if (
    event.eventType === "runner_installed_trash" &&
    candidate.selectablePreventTrashTargets === true &&
    !trashTargetChoice
  ) {
    revalidateTrashPreventionCandidateSource(state, candidate, event);
    const targetIds = candidate.preventedTrashTargetIds ?? [];
    if (targetIds.length === 0)
      throw new Error("Die Trash-Prevention hat keine legalen Ziele.");
    state.pendingChoice = {
      choiceId: `v120_trash_targets_${window.windowId}_${candidate.candidateId}`,
      side: candidate.controller,
      source: bindChoiceSource(SELECTABLE_TRASH_TARGET_CHOICE_PREFIX, {
        windowId: window.windowId,
        candidateId: candidate.candidateId,
      }),
      prompt: "Installierte Karten vor dem Trashen schützen",
      presentationKey: "trash_prevention_targets",
      sourceCardInstanceId: candidate.sourceRef.instanceId!,
      sourceCardDefinitionId: candidate.sourceRef.definitionId!,
      kind: "select_cards",
      options: targetIds.map((cardId) => ({
        id: cardId,
        cardId,
        label: definitionFor(state, cardId).title,
        metadata: {
          ...currentMaintenancePreventionMetadata(state, candidate),
          optionKind: "protect_installed_card",
          ...(event.payload.source === RUNNER_STACK_RECALL_TRASH
            ? { runnerRecallProtectTargetIds: [cardId] }
            : {}),
          targetCardInstanceId: cardId,
          amount: 1,
        },
      })),
      minSelections: 1,
      maxSelections: Math.min(
        targetIds.length,
        candidate.maxPreventedTrashTargets ?? targetIds.length,
      ),
      stateVersion: state.stateVersion + 1,
      visibility: candidate.visibility,
    };
    legalAction.payload = {
      ...basePayload,
      eventModificationDecision: "select_targets",
      eventModificationOutcome: "target_choice_opened",
      candidateId: candidate.candidateId,
      selectableTrashTargetCount: targetIds.length,
      ...(candidate.sourceRef.instanceId &&
      state.cardInstances[candidate.sourceRef.instanceId]?.faceup === true
        ? { sourceDefinitionId: candidate.sourceRef.definitionId }
        : {}),
    };
    return;
  }
  if (event.eventType === "add_tag") {
    revalidateTagPreventionCandidateSource(state, candidate);
    const onAvoid = candidate.sourceRef.instanceId
      ? cardImplementationTagPreventionSourceForCandidate(
          definitionFor(state, candidate.sourceRef.instanceId),
          candidate,
        )?.onAvoid
      : undefined;
    const originalAmount = numberPayload(event, "amount");
    const preventedTags = Math.min(
      candidate.preventedTags ?? 0,
      originalAmount,
    );
    const preventionCostPayload = applyRuntimeTagPreventionCost(
      state,
      candidate,
      preventedTags,
    );
    const remainingTags = Math.max(0, originalAmount - preventedTags);
    const decisionPayload = {
      ...basePayload,
      ...(legalAction.payload ?? {}),
      eventModificationDecision: "apply",
      eventModificationOutcome:
        remainingTags === 0 ? "avoided" : "partially_avoided",
      candidateId: candidate.candidateId,
      originalAmount,
      preventedTags,
      finalAmount: remainingTags,
      sourceKind: candidate.sourceRef.kind,
      ...(candidate.sourceRef.definitionId
        ? { sourceDefinitionId: candidate.sourceRef.definitionId }
        : {}),
      ...preventionCostPayload,
    };
    if (onAvoid?.kind === "end_run") {
      const sourceDefinitionId = candidate.sourceRef.definitionId;
      if (!state.run || !sourceDefinitionId || preventedTags !== 1)
        throw Error("tag_avoidance_run_end_binding_invalid");
      queueRunEndAfterPrevention(state, sourceDefinitionId);
    } else if (onAvoid?.kind === "draw_cards") {
      if (onAvoid.recipient !== "runner")
        throw Error("tag_avoidance_followup_invalid");
      startTagAvoidanceDraw(
        state,
        legalAction,
        event,
        preventedTags,
        decisionPayload,
        onAvoid.amount,
      );
      resumeTagAvoidanceDraws(state, legalAction);
      return;
    }
    if (remainingTags > 0) {
      const remainingEvent = {
        ...event,
        payload: { ...event.payload, amount: remainingTags },
      };
      const remainingCandidates = collectEventModificationCandidates(
        state,
        remainingEvent,
      );
      if (
        continueEventModificationWindow(
          state,
          remainingEvent,
          remainingCandidates,
          legalAction,
          {
            ...decisionPayload,
            eventModificationOutcome: "next_window_opened",
          },
        )
      )
        return;
    }
    resolveAddTagImminentEvent(state, event, legalAction, preventedTags);
    legalAction.payload = {
      ...decisionPayload,
      ...(legalAction.payload ?? {}),
    };
    clearEventModificationState(state);
    return;
  }
  if (event.eventType === "runner_installed_trash") {
    revalidateTrashPreventionCandidateSource(state, candidate, event);
    const allowedTrashTargetIds = candidate.preventedTrashTargetIds ?? [];
    const preventedTrashTargetIds = selectedTrashTargetIds
      ? selectedTrashTargetIds.map((cardId) => cardId as CardInstanceId)
      : allowedTrashTargetIds;
    if (
      preventedTrashTargetIds.length === 0 ||
      preventedTrashTargetIds.some(
        (cardId) => !allowedTrashTargetIds.includes(cardId),
      )
    )
      throw new Error("Ein Trash-Prevention-Ziel ist nicht mehr legal.");
    const selectedProtection = {
      preventedTrashCount: preventedTrashTargetIds.length,
      preventedPublicCardDefinitionIds: publicTrashTargetDefinitionIds(state, event, preventedTrashTargetIds),
    };
    const preventionCostPayload = applyRuntimeTrashPreventionCost(
      state,
      candidate,
      preventedTrashTargetIds.length,
      legalAction,
    );
    if (!preventionCostPayload) {
      const payment = state.runnerCostPenaltySupportWindow;
      if (!payment) throw new Error("trash_prevention_payment_window_missing");
      legalAction.payload = {
        ...basePayload,
        ...(legalAction.payload ?? {}),
        eventModificationDecision: "payment_pending",
        sourceDefinitionId: candidate.sourceRef.definitionId!,
        trashPreventionPaymentCredits: payment.amountDue,
        trashPreventionTargetCount: preventedTrashTargetIds.length,
        trashPreventionTargetDefinitionIds: publicTrashTargetDefinitionIds(state, event, preventedTrashTargetIds),
      };
      return;
    }
    const preventionSourceId = candidate.sourceRef.instanceId;
    if (!preventionSourceId) throw Error("trash_prevention_source_missing");
    const preventionDefinition = definitionFor(state, preventionSourceId);
    if (event.traceHardwareOrigin)
      recordTraceHardwarePrevention(state, preventedTrashTargetIds, preventionDefinition.id,
        preventionCostPayload.sourceTrashed ? preventionSourceId : undefined);
    if (
      cardImplementationTrashPreventionSourceForCandidate(
        preventionDefinition,
        candidate,
      )?.endRunOnPrevent
    )
      queueRunEndAfterPrevention(state, preventionDefinition.id);
    const remainingTargets = String(event.payload.targetCardIds)
      .split(",")
      .filter((id) => !preventedTrashTargetIds.includes(id));
    const remainingEvent: ImminentEvent = {
      ...event,
      payload: {
        ...event.payload,
        targetCardIds: remainingTargets.join(","),
        targetDefinitionIds: remainingTargets
          .map((id) => definitionFor(state, id).id)
          .join(","),
        amount: remainingTargets.length,
      },
    };
    const remainingCandidates = collectEventModificationCandidates(
      state,
      remainingEvent,
    );
    if (
      remainingCandidates.length &&
      continueEventModificationWindow(
        state,
        remainingEvent,
        remainingCandidates,
        legalAction,
        {
          ...basePayload,
          // The next window threatens only the still pending physical targets.
          ...eventModificationPublicContext(state, remainingEvent),
          eventModificationDecision: "apply",
          eventModificationOutcome: "next_window_opened",
          sourceDefinitionId: candidate.sourceRef.definitionId!,
          ...selectedProtection,
          trashedCount: 0,
          ...preventionCostPayload,
        },
      )
    )
      return;
    const summary = resolveRunnerInstalledTrashImminentEvent(
      state,
      event,
      legalAction,
      preventedTrashTargetIds,
    );
    legalAction.payload = {
      ...basePayload,
      ...(legalAction.payload ?? {}),
      eventModificationDecision: "apply",
      eventModificationOutcome:
        summary.trashedCount === 0 ? "prevented" : "partially_prevented",
      candidateId: candidate.candidateId,
      originalAmount: summary.originalCount,
      // The resolution total also includes automatic prohibitions. Their
      // own public effects name the source, independently of this decision.
      ...(event.accessRigTrashOrigin ? selectedProtection : { preventedTrashCount: summary.preventedCount }),
      trashedCount: summary.trashedCount,
      sourceKind: candidate.sourceRef.kind,
      ...(candidate.sourceRef.definitionId
        ? { sourceDefinitionId: candidate.sourceRef.definitionId }
        : {}),
      ...preventionCostPayload,
    };
    clearEventModificationState(state);
    return;
  }
  if (candidate.kind === "increase") {
    const sourceId = candidate.sourceRef.instanceId;
    const source = sourceId ? state.cardInstances[sourceId] : undefined;
    const implementation = source
      ? cardImplementationForDefinitionId(source.definitionId)
      : undefined;
    if (
      event.eventType !== "damage" ||
      event.affectedSide !== "runner" ||
      damageTypePayload(event) !== "meat" ||
      implementation?.corpUtility?.kind !== "meat_damage_boost"
    )
      throw new Error("Dieser Damage-Boost passt nicht zum Fenster.");
    if (
      !sourceId ||
      !source?.rezzed ||
      source.controller !== "corp" ||
      Math.floor(source.advancementCounters ?? 0) <= 0
    )
      throw new Error("Cybertech Think Tank ist nicht mehr legal.");
    source.advancementCounters = Math.max(
      0,
      Math.floor(source.advancementCounters ?? 0) - 1,
    );
    const originalAmount = numberPayload(event, "amount");
    const increaseAmount = Math.max(
      1,
      Math.floor(candidate.increaseAmount ?? 1),
    );
    const finalAmount = originalAmount + increaseAmount;
    const finalEvent = {
      ...event,
      payload: {
        ...event.payload,
        amount: finalAmount,
        baseDamageAmount: originalAmount,
        cybertechThinkTankModifier: increaseAmount,
        cybertechThinkTankSourceCardId: sourceId,
        cybertechThinkTankSourceDefinitionId: source.definitionId,
      },
    };
    legalAction.payload = {
      ...basePayload,
      eventModificationDecision: "apply",
      eventModificationOutcome: "increased",
      candidateId: candidate.candidateId,
      originalAmount,
      increaseAmount,
      finalAmount,
      sourceKind: candidate.sourceRef.kind,
      sourceDefinitionId: source.definitionId,
      sourceCardId: sourceId,
      remainingCounters: source.advancementCounters,
    };
    clearEventModificationState(state);
    if (finishBoostWithAutomaticPrevention(state, finalEvent, legalAction))
      return;
    if (openPdcaDamageReplacementChoice(state, finalEvent, legalAction)) return;
    const summary = resolveDamageImminentEvent(state, finalEvent);
    setDamagePayload(legalAction, summary);
    return;
  }
  revalidateDamagePreventionCandidateSource(state, candidate);
  const originalAmount = numberPayload(event, "amount");
  const preventedAmount = Math.min(
    selectablePreventSelection?.amount ?? candidate.preventAmount ?? 0,
    originalAmount,
  );
  if (
    selectablePreventSelection &&
    (preventedAmount <= 0 || preventedAmount > (candidate.preventAmount ?? 0))
  )
    throw new Error("Die gewählte Damage-Prevention-Menge ist nicht legal.");
  const finalAmount = Math.max(0, originalAmount - preventedAmount);
  if (
    candidate.damagePreventionSurcharge !==
    event.payload.damagePreventionSurcharge
  )
    throw Error("damage_prevention_surcharge_offer_stale");
  const preventionCostPayload = payDamagePreventionCandidate(
    state,
    candidate,
    preventedAmount,
  );
  const finalEvent = {
    ...event,
    payload: { ...event.payload, amount: finalAmount },
  };
  legalAction.payload = {
    ...basePayload,
    eventModificationDecision: "apply",
    eventModificationOutcome:
      finalAmount === 0 ? "prevented" : "partially_prevented",
    candidateId: candidate.candidateId,
    originalAmount,
    preventedAmount,
    finalAmount,
    sourceKind: candidate.sourceRef.kind,
    ...(candidate.sourceRef.definitionId
      ? { sourceDefinitionId: candidate.sourceRef.definitionId }
      : {}),
    ...preventionCostPayload,
    ...(candidate.sourceRef.definitionId ? { damageProtectionDefinitionId: candidate.sourceRef.definitionId } : {}),
  };
  if (candidate.damagePreventionSurcharge !== undefined) {
    const causeId =
      event.source.definitionId ?? legalAction.payload.publicRevealDefinitionId;
    if (!isCardDefinitionId(causeId))
      throw Error("damage_prevention_surcharge_source_unbound");
    legalAction.resolvedEffects = [
      ...(legalAction.resolvedEffects ?? []),
      {
        effectId: `damage.prevention_surcharge.${state.stateVersion}.${causeId}`,
        kind: "lose_credits",
        visibility: "public",
        side: "runner",
        amount: candidate.damagePreventionSurcharge,
        paidCredits: Number(preventionCostPayload.paidCredits),
        sourceDefinitionId: causeId,
        reason: "damage_prevention_surcharge_paid",
      },
    ];
  }
  if (
    finalAmount > 0 &&
    continueEventModificationWindow(
      state,
      finalEvent,
      collectDamagePreventionCandidates(state, finalEvent),
      legalAction,
      legalAction.payload,
      { repeatFrom: candidate },
    )
  )
    return;
  clearEventModificationState(state);
  if (openPdcaDamageReplacementChoice(state, finalEvent, legalAction)) return;
  const summary = resolveDamageImminentEvent(state, finalEvent);
  setDamagePayload(legalAction, summary);
}

function finishBoostWithAutomaticPrevention(
  state: GameState,
  event: ImminentEvent,
  action: LegalAction,
): boolean {
  applyAutomaticDamagePrevention(state, event, action);
  return (
    numberPayload(event, "amount") > 0 &&
    event.payload.cannotBePrevented !== true &&
    continueEventModificationWindow(
      state,
      event,
      collectDamagePreventionCandidates(state, event),
      action,
      action.payload ?? {},
      "opening",
    )
  );
}

function selectedPreventAmountSelection(
  window: EventModificationWindow,
  selected: string,
  event: ImminentEvent,
): { candidate: EventModificationCandidate; amount: number } | undefined {
  if (event.eventType !== "damage") return undefined;
  const separatorIndex = selected.lastIndexOf(
    SELECTABLE_PREVENT_AMOUNT_CHOICE_SEPARATOR,
  );
  if (separatorIndex <= 0) return undefined;
  const candidateId = selected.slice(0, separatorIndex);
  const amount = Number(
    selected.slice(
      separatorIndex + SELECTABLE_PREVENT_AMOUNT_CHOICE_SEPARATOR.length,
    ),
  );
  const candidate = window.candidates.find(
    (entry) =>
      entry.candidateId === candidateId &&
      entry.kind === "prevent" &&
      entry.selectablePreventAmount === true,
  );
  if (!candidate || !Number.isInteger(amount))
    throw new Error("Die gewählte Damage-Prevention-Menge ist nicht legal.");
  return { candidate, amount };
}

export function isCorpDamagePreventionCancelCandidate(
  state: GameState,
  candidate: EventModificationCandidate,
): boolean {
  return (
    candidate.controller === "corp" &&
    damagePreventionSourceForEventCandidate(state, candidate)
      ?.corpMayCancelUntilEndOfTurn !== undefined
  );
}

export function eventModificationStageCandidates(
  window: EventModificationWindow,
): EventModificationCandidate[] {
  const first = window.candidates[0];
  if (!first || awaitingRunnerPass(window)) return [];
  return window.candidates.filter(
    (candidate) =>
      candidate.kind === first.kind &&
      candidate.controller === first.controller &&
      candidate.priority === first.priority,
  );
}

export function corpDamagePreventionBypassCandidatesForStage(
  state: GameState,
  window: EventModificationWindow,
): EventModificationCandidate[] {
  return eventModificationStageCandidates(window).filter((candidate) =>
    isCorpDamagePreventionBypassCandidate(state, candidate),
  );
}

function remainingEventModificationCandidatesAfterStage(
  window: EventModificationWindow,
  event: ImminentEvent,
): EventModificationCandidate[] {
  const stageIds = new Set(
    eventModificationStageCandidates(window).map(
      (candidate) => candidate.candidateId,
    ),
  );
  return clampEventModificationCandidatesToEventAmount(
    window.candidates.filter(
      (candidate) => !stageIds.has(candidate.candidateId),
    ),
    numberPayload(event, "amount"),
  );
}

export function clampEventModificationCandidatesToEventAmount(
  candidates: EventModificationCandidate[],
  amount: number,
): EventModificationCandidate[] {
  return candidates.map((candidate) => ({
    ...candidate,
    ...(typeof candidate.preventAmount === "number"
      ? { preventAmount: Math.min(candidate.preventAmount, amount) }
      : {}),
  }));
}

export function continueEventModificationWindow(
  state: GameState,
  event: ImminentEvent,
  candidates: EventModificationCandidate[],
  legalAction: LegalAction,
  payload: LegalAction["payload"],
  stage: ModificationStage = "recalculated",
): boolean {
  const sorted = candidates
    .filter((candidate) => candidate.eventId === event.eventId)
    .filter(
      (candidate) =>
        candidate.preventAmount === undefined || candidate.preventAmount > 0,
    )
    .sort(compareEventModificationCandidate);
  if (hasEventModificationConflict(sorted))
    throw new Error("Event-Modification-Konflikt blockiert.");
  const window = modificationWindow(state, event, sorted, stage);
  if (!window) return false;
  bindDamageWindowAmount(state, event);
  state.imminentEvent = { ...event, modificationWindowId: window.windowId };
  state.eventModificationWindow = window;
  state.pendingChoice = eventModificationChoice(
    state,
    window,
    state.imminentEvent,
    state.stateVersion + 1,
  );
  legalAction.payload = {
    ...(payload ?? {}),
    nextEventModificationWindowOpened: true,
    nextEventModificationWindowId: window.windowId,
    nextEventModificationKind: window.kind,
  };
  return true;
}

export function resumeTagAvoidanceDraws(
  state: GameState,
  legalAction: LegalAction,
): void {
  const frame = takeCompletedTagAvoidanceDraw(state);
  if (!frame) return;
  const sourceDefinitionId = frame.decisionPayload.sourceDefinitionId;
  if (!isCardDefinitionId(sourceDefinitionId))
    throw Error("tag_avoidance_draw_result_source_missing");
  legalAction.resolvedEffects = [
    ...(legalAction.resolvedEffects ?? []),
    {
      effectId: `tag_avoidance_draw:${frame.event.eventId}:${legalAction.resolvedEffects?.length ?? 0}`,
      kind: "draw_cards",
      visibility: "public",
      side: "runner",
      amount: frame.drawing.drawnCount,
      reason: "card_resolver",
      sourceDefinitionId,
    },
  ];
  const originalAmount = numberPayload(frame.event, "amount"),
    remainingTags = originalAmount - frame.preventedTags;
  if (remainingTags > 0) {
    const remainingEvent = {
      ...frame.event,
      payload: { ...frame.event.payload, amount: remainingTags },
    };
    if (
      continueEventModificationWindow(
        state,
        remainingEvent,
        collectEventModificationCandidates(state, remainingEvent),
        legalAction,
        {
          ...frame.decisionPayload,
          eventModificationOutcome: "next_window_opened",
        },
      )
    )
      return;
  }
  resolveAddTagImminentEvent(
    state,
    frame.event,
    legalAction,
    frame.preventedTags,
  );
  legalAction.payload = {
    ...frame.decisionPayload,
    ...(legalAction.payload ?? {}),
  };
  clearEventModificationState(state);
}

export function totalBypassCostPerDamage(
  candidates: EventModificationCandidate[],
): number {
  return candidates.reduce(
    (sum, candidate) => sum + Math.max(0, candidate.bypassCostPerDamage ?? 0),
    0,
  );
}

export function isCorpDamagePreventionBypassCandidate(
  state: GameState,
  candidate: EventModificationCandidate,
): boolean {
  const source = damagePreventionSourceForEventCandidate(state, candidate);
  return (
    source?.corpMayPayToBypass !== undefined &&
    candidate.bypassPaymentSide === "corp" &&
    candidate.bypassCostPerDamage === source.corpMayPayToBypass.costPerDamage
  );
}
