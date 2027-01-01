import { turnStartTagRollReceipts, turnStartTagRollRejectedClaims, turnStartTagRollConflictAt, turnStartTagRollReceivedPresentation } from "../features/chronicle/model/chronicle-turn-start-order";
import { turnEndTagResults } from "../features/chronicle/model/chronicle-tag-shield";
import { isFortVirusCounterEffect } from "../features/chronicle/model/event-details/counters";
import { readRunRewind } from "../features/chronicle/model/chronicle-run-rewind";
import { publicAccessConsequence } from "../features/chronicle/model/effect-outcomes";
import { runStartDecision } from "../features/chronicle/model/run-start-movement";
import { isEventFollowup, eventFollowups, INSTALLED_ICE_VIRUS_FOLLOWUP, TURN_END_TAG_FOLLOWUP, TURN_START_TAG_ROLL_FOLLOWUP } from "../features/chronicle/model/event-followups";
import { deflectionItem } from "../features/chronicle/model/deflection";
import { breakerPause, breakCostReceiptProblem } from "../features/chronicle/model/breaker-payment";
import {
  payloadBooleanValue,
  resolvedEffectsFromPayload,
} from "../features/chronicle/model/payload";
import {
  isPublicDamagePacket,
  publicEventIdentity,
  samePublicEvent,
  projectChronicleSequences,
  type PublicEventIdentity,
} from "@netgrid/shared";
export { actionCueWindow } from "../features/actions/action-cue-window";
import { actionCueGap, type ActionClip } from "../lib/audio-manifest";
import { requirePublicCardTitle } from "../features/cards/public-card-presentation";
import { cardDefinitionIdValue } from "../features/cards/card-definition-id";
import type {
  CardDefinitionId,
  MatchEventId,
  PublicCreditChange,
  PublicGameEvent,
  PublicEventPayload,
  PublicResolvedGameEffect,
  Side,
  VisibleCard,
} from "@netgrid/shared";
import {
  visibleServerCards,
  type PlayerView,
} from "../lib/presented-player-view";
import {
  chronicleActionUseByEventId,
  formatChronicleEffectItems,
  formatChronicleEvent,
  isSocialEngineeringHiddenAmountSelectionEvent,
  shouldSuppressChronicleEventItem,
  tagGainAmountFromPublicPayload,
  type ChronicleActionUse,
  type ChronicleContext,
  type ChronicleImportance,
  type ChronicleTranslate,
  type ChronicleVisibility,
} from "../features/chronicle/chronicle";
import { serverDisplayLabel } from "./action-board-ui";
import {
  coalesceAccessActionCues,
  publicAccessOwnsOutcomeEvent,
} from "./access-presentation";
import { coalesceAiPumpPresentationEvents } from "../features/chronicle/model/ai-pump-presentation";
import {
  isExposeOutermostIceEachDataFortPayload,
  payloadHasAbility,
} from "../features/actions/action-payload";

export type OpponentActionCue = {
  cueId: string;
  eventId: MatchEventId;
  viewerSide: Side;
  actor?: Side;
  actorLabel: string;
  actionUse?: ChronicleActionUse;
  creditChanges?: PublicCreditChange[];
  opponent: boolean;
  source: "human" | "ai" | "system";
  actionType: string;
  title: string;
  description?: string;
  cardDefinitionId?: CardDefinitionId;
  cardTitle?: string;
  visibility: ChronicleVisibility;
  importance: ChronicleImportance;
  highlight?: BoardHighlight;
  relatedCard?: VisibleCard;
  relatedCardPositionBadge?: string;
  sound?: ActionSoundKind;
  soundCount?: number;
  aiExplanation?: string;
  iconBadge?: string;
  presentationKind?: "trace_bid" | "trace_result" | "tag_gain";
  presentationLabel?: string;
  traceTagOutcome?: TraceTagOutcome;
};

type TraceTagOutcome =
  | { pending: true }
  | {
      pending: false;
      tagsAdded: number;
      preventedTags: number;
      preventionCardIds: CardDefinitionId[];
    };

export type ActionCuePresentation = {
  current: OpponentActionCue | null;
  queue: OpponentActionCue[];
};

export function cueOwnsAction(cue: OpponentActionCue): boolean {
  return !isEventFollowup(cue.actionType);
}

export function filterActionCues(
  presentation: ActionCuePresentation,
  keep: (cue: OpponentActionCue) => boolean,
): ActionCuePresentation {
  const current =
    presentation.current && keep(presentation.current)
      ? presentation.current
      : null;
  const queue = presentation.queue.filter(keep);
  return current === presentation.current &&
    queue.length === presentation.queue.length
    ? presentation
    : { current, queue };
}

export type DamageImpactCue = PublicEventIdentity & {
  cueId: string;
  viewerSide: Side;
  lostCards?: CardDefinitionId[];
  damageType: "net" | "meat" | "core";
  amount: number;
  cardsTrashed?: number;
  runnerGripBefore?: number;
  runnerGripAfter?: number;
  flatline: boolean;
  coreDamageAfter?: number;
  runnerMaxHandSizeAfter?: number;
  sourceLabel: string;
  sourceDefinitionId?: CardDefinitionId;
};

export type DamageImpactAudioCue = {
  sound: "damage_net" | "damage_meat" | "damage_core" | "flatline";
  soundCount: number;
};

export type BoardHighlight =
  | {
      kind: "server";
      serverId?: string;
      serverLabel?: string;
      lane?: "ice" | "root" | "central";
    }
  | {
      kind: "card";
      cardInstanceId?: string;
      cardDefinitionId?: CardDefinitionId;
      title?: string;
    }
  | {
      kind: "zone";
      side: Side;
      zone:
        | "hq"
        | "rd"
        | "archives"
        | "grip"
        | "stack"
        | "heap"
        | "rig"
        | "scoreArea";
    }
  | { kind: "run"; serverId?: string; serverLabel?: string; phase?: string }
  | { kind: "economy"; side: Side }
  | { kind: "decision"; side: Side };

export type ActionSoundKind =
  | ActionClip
  | "turn"
  | "runner_turn"
  | "corp_turn"
  | "rez"
  | "ice_rez"
  | "run"
  | "run_start"
  | "access"
  | "agenda"
  | "agenda_runner"
  | "agenda_corp"
  | "gain_tag"
  | "damage"
  | "damage_net"
  | "damage_meat"
  | "damage_core"
  | "flatline"
  | "tag_or_damage"
  | "choice"
  | "game_end";

function cueKey(side: Side, event: PublicGameEvent, itemId?: string) {
  const { historyRevision, eventId } = publicEventIdentity(event);
  return `${side}:${historyRevision}:${itemId ?? eventId}`;
}

export type CueDerivationInput = {
  viewerSide: Side;
  playerView: PlayerView;
  events: PublicGameEvent[];
  lastPresentedEventId?: MatchEventId | null;
  includeOwnActions?: boolean;
  includeOwnCreditChanges?: boolean;
  locallySoundedEventIds?: ReadonlySet<MatchEventId>;
  includeAutomaticEffectCues?: boolean;
  translate?: ChronicleTranslate;
  contextByEventId?: Record<MatchEventId, Omit<ChronicleContext, "side">>;
};

function cueAction(input: CueDerivationInput, event: PublicGameEvent, item = formatChronicleEvent(
  event, input.viewerSide, {
    ...input.contextByEventId?.[event.eventId],
    ...(input.translate ? { translate: input.translate } : {}),
  },
)) {
  if (item.diagnostic) return { item, emptyChoice: false, sound: undefined, soundCount: 0 };
  const p = event.publicPayload;
  const type = stringValue(p.actionType) ?? event.type;
  const rewind = readRunRewind(event);
  const sound = rewind === undefined
    ? actionSoundForActionType(type, item.visibility, p, event.stateVersionAfter)
    : rewind !== "invalid" && rewind.stage === "resolved" && rewind.outcome === "jack_out"
      ? "jack_out"
      : undefined;
  const emptyChoice = item.hasProjectedOutcome === false &&
    shouldSuppressChronicleEventItem(event, undefined, item.hasProjectedOutcome);
  const soundCount = sound === "draw" ? basicDrawSoundCount(p) : 1;
  const audible = sound && soundCount > 0 &&
    !(sound === "choice" && (emptyChoice || turnStartAudioCue(p))) &&
    !(input.locallySoundedEventIds?.has(event.eventId) && sound === actionSoundForActionType(type, item.visibility));
  return { item, emptyChoice, sound: audible ? sound : undefined, soundCount };
}

export function deriveOpponentActionCues(input: CueDerivationInput): OpponentActionCue[] {
  return collectActionCues(input);
}

function publicEffectItems(
  input: CueDerivationInput,
  event: PublicGameEvent & { boundRollReceived?: boolean },
  action: ReturnType<typeof cueAction>,
) {
  return formatChronicleEffectItems(
    event,
    input.viewerSide,
    input.contextByEventId?.[event.eventId]?.cardPresentationsById,
    input.translate,
    {
      ...input.contextByEventId?.[event.eventId],
      eventItemSuppressed: shouldSuppressChronicleEventItem(
        event,
        undefined,
        action.item.hasProjectedOutcome,
      ),
    },
  );
}

function turnTagGainCount(
  items: ReturnType<typeof publicEffectItems>,
  receipts: ReturnType<typeof turnEndTagResults>,
) {
  return items.filter(
    (item) =>
      item.visibility === "public" &&
      item.impact?.kind === "tag_gain" &&
      receipts.get(item.id)?.gained,
  ).length;
}

/** A contradictory roll group is evaluated on the same accepted visible
 * history, not on the newest event in isolation. Other effects are independent. */
function turnStartRollProjection(events: readonly PublicGameEvent[]) {
  const projection = events.some(event => Array.isArray(event.publicPayload.chronicleParts) &&
    event.publicPayload.chronicleParts.some(part => part?.receipt?.kind === "turnStartTagRoll"))
    ? projectChronicleSequences(events) : undefined;
  return { conflicts: turnStartTagRollRejectedClaims(projection?.rejectedGroups ?? []), projection };
}

function collectActionCues(
  input: CueDerivationInput,
  prepared?: Map<PublicGameEvent, ReturnType<typeof cueAction>>,
  preparedTagCounts?: Map<PublicGameEvent, number>,
  rollProjection = turnStartRollProjection(input.events),
): OpponentActionCue[] {
  const actionUsesByEventId = chronicleActionUseByEventId(
    input.events,
    input.translate,
  );
  const { events: relevantEvents, outcomes, owners } = traceTagPresentationEvents(
    input.events,
    input.lastPresentedEventId,
  );
  const presentationEvents = coalesceAiPumpPresentationEvents(relevantEvents);
  const localAttention = hasLocalAttention(input.playerView, input.viewerSide);
  const visibleCards = visibleCardsByDefinition(input.playerView);

  const iceReceiptScopes = (event: PublicGameEvent) => new Map((event.publicPayload.resolvedEffects ?? [])
    .filter(effect => effect && isFortVirusCounterEffect(effect) && effect.fortVirusCounter?.targetScope)
    .map(effect => [`${event.eventId}:effect:${effect.effectId}` as string, effect.fortVirusCounter!.targetScope!] as const));

  const actionCues = (event: PublicGameEvent): OpponentActionCue[] => {
    if (breakCostReceiptProblem(event)) return [];
    const payload = event.publicPayload ?? {};
    const actionType = stringValue(payload.actionType) ?? event.type;
    if (
      payload.publicRevealKind === "expose" &&
      isExposeOutermostIceEachDataFortPayload(payload)
    )
      return [];
    const iceReceipts = iceReceiptScopes(event);
    const accessPrimaryOwned = (actionType === "access_card" &&
      Boolean(cardDefinitionIdValue(payload.cardDefinitionId)) &&
      Boolean(stringValue(payload.title))) || publicAccessOwnsOutcomeEvent(input.events, event);
    if (accessPrimaryOwned && iceReceipts.size === 0) return [];
    const actor = sideValue(payload.actor);
    const opponent = Boolean(actor && actor !== input.viewerSide);
    const tracePresentation = traceCuePresentation(payload, input.translate);
    const traceTagOutcome = outcomes.get(event.eventId);
    const deflection = payload.classicDeflector === true
      ? payload.resolvedEffects?.find((effect) =>
          effect.kind === "resolve_subroutine" && effect.subroutineType === "deflect_run" &&
          effect.visibility === "public",
        )
      : undefined;
    const automaticDeflection = deflection !== undefined && actionType === "continue_run";
    const forcedPublicEffectCue = isForcedPublicEffectCue(event, actionType, payload) || automaticDeflection;
    const action = cueAction(input, event, deflection
      ? deflectionItem(event, deflection, input.viewerSide, input.contextByEventId?.[event.eventId]?.cardPresentationsById, input.translate)
      : undefined);
    prepared?.set(event, action);
    if (action.item.diagnostic) return [];
    const tagReceipts = turnEndTagResults(event);
    const roll = turnStartTagRollReceipts(event, input.contextByEventId?.[event.eventId]?.cardPresentationsById);
    const conflictingRollIds = turnStartTagRollConflictAt(event, rollProjection.conflicts).effectIds;
    const rollIds = new Set([...roll.results].filter(([id, result]) => result.tags > 0 && !conflictingRollIds.has(id))
      .map(([id]) => `${event.eventId}:effect:${id}`));
    const rejectedRollItems = new Set([...conflictingRollIds].map(id => `${event.eventId}:effect:${id}`));
    const ownsReceived = roll.received && turnStartTagRollReceivedPresentation(event, roll.received, rollProjection.projection,
      input.events, input.contextByEventId?.[event.eventId]?.cardPresentationsById).bound;
    const effectItems = publicEffectItems(input, ownsReceived ? { ...event, boundRollReceived: true } : event, action);
    if (tagReceipts.size)
      preparedTagCounts?.set(event, turnTagGainCount(effectItems, tagReceipts));
    const forcedEffectCueItems = effectItems.filter((item) => {
      if (rejectedRollItems.has(item.id)) return false;
      const tag = tagReceipts.get(item.id);
      return (
        item.visibility === "public" &&
        (item.impact !== undefined ||
          item.encounterTaxStatus !== undefined ||
          iceReceipts.has(item.id) ||
          (tag !== undefined &&
            (!tag.automatic || input.includeAutomaticEffectCues)))
      );
    });
    // The access notice replaces the primary cue, never independent run-end effects.
    const accessNotice = payload.accessRigTrash !== undefined;
    if (accessNotice && !forcedEffectCueItems.length) return [];
    // A public tag result belongs either to its own effect or to the action.
    const actionTags = roll.hasResult || ownsReceived || forcedEffectCueItems.some(item => item.impact?.kind === "tag_gain")
      ? 0
      : tagGainAmountFromPublicPayload(payload);
    const systemCue =
      !actor &&
      actionType !== "game_created" &&
      (input.includeAutomaticEffectCues || actionType === "game_end");
    if (
      actionType === "resolve_choice" &&
      stringValue(payload.hiddenZoneAction) === "p3_33_private_look"
    )
      return [];
    if (isSocialEngineeringHiddenAmountSelectionEvent(event)) return [];
    const creditChanges = payload.creditChanges;
    const ownCreditCue =
      input.includeOwnCreditChanges &&
      actor === input.viewerSide &&
      creditChanges?.length;
    const effectsOnly =
      !input.includeOwnActions &&
      !ownCreditCue &&
      !actionTags &&
      !opponent &&
      !systemCue &&
      !forcedPublicEffectCue &&
      tracePresentation?.kind !== "trace_result";
    if (effectsOnly && forcedEffectCueItems.length === 0) return [];
    const entryOnly = effectsOnly &&
      forcedEffectCueItems.every((item) => item.encounterTaxStatus !== undefined);
    const pureHandoff = action.item.category === "turn" && effectItems.length === 0 &&
      !creditChanges?.length && !actionUsesByEventId[event.eventId];
    const suppressHandoff = actionType === "end_turn" && !input.playerView.pendingChoice &&
      ((tagReceipts.size > 0 && !ownCreditCue) || pureHandoff || (opponent && localAttention));

    const { item, emptyChoice, soundCount } = action;
    // The trigger can be an AI Runner. It does not identify who will
    // answer the Corp's choice, or who controls that side.
    const cueActor = deflection ? item.actor : actor;
    const aiExplanation = automaticDeflection ? undefined : stringValue(payload.aiExplanation);
    const source = automaticDeflection
      ? "system"
      : aiExplanation || stringValue(payload.aiReasonCode)
        ? "ai"
        : forcedPublicEffectCue || !actor
          ? "system"
          : "human";
    const visibility = item.visibility;
    // A redirect or another run-start decision can also enter a new ICE.
    // Highlight the public fort, never a current copy of either card.
    const rewind = readRunRewind(event);
    const decision = rewind && rewind !== "invalid" ? rewind : payload.traceHardware ?? runStartDecision(payload);
    const runServer = decision ? decision.serverId :
      payload.deflectedRun === true ? payload.selectedServerId : payload.serverId;
    const highlight = deflection || decision
      ? { kind: "run" as const,
          ...(typeof runServer === "string" ? { serverId: runServer } : {}),
          ...(typeof payload.runPhase === "string" ? { phase: payload.runPhase } : {}) }
      : deriveHighlight(actionType, payload, actor, visibility, visibleCards);
    const relatedCard = deflection || decision ? undefined : deriveRelatedCard(payload, visibility, visibleCards);
    const relatedCardPositionBadge = relatedCard
      ? relatedIcePositionBadge(input.playerView, relatedCard)
      : undefined;
    const hasDedicatedImpactEffect = forcedEffectCueItems.some(item => item.impact);
    const sound = (hasDedicatedImpactEffect && !actionTags) || traceTagOutcome?.pending === false ||
      ((roll.hasResult || ownsReceived) && action.sound === "gain_tag")
      ? undefined : action.sound;

    const cue: OpponentActionCue = {
      cueId: cueKey(input.viewerSide, event),
      eventId: event.eventId,
      viewerSide: input.viewerSide,
      ...(cueActor ? { actor: cueActor } : {}),
      actorLabel: automaticDeflection && cueActor === "corp"
        ? input.translate?.("actor.corp") ?? "Korp"
        : actorLabel(cueActor, source, input.translate, input.viewerSide),
      ...(creditChanges?.length ? { creditChanges } : {}),
      ...(actionUsesByEventId[event.eventId]
        ? { actionUse: actionUsesByEventId[event.eventId] }
        : {}),
      opponent: Boolean(cueActor && cueActor !== input.viewerSide),
      source,
      actionType,
      title: item.title,
      ...(item.description ? { description: item.description } : {}),
      ...(item.cardDefinitionId
        ? { cardDefinitionId: item.cardDefinitionId }
        : {}),
      ...(item.cardTitle ? { cardTitle: item.cardTitle } : {}),
      ...(item.publicTitleSource ? {
        cardDefinitionId: item.publicTitleSource.cardDefinitionId,
        cardTitle: item.publicTitleSource.title,
      } : {}),
      visibility,
      importance: item.importance,
      ...(highlight ? { highlight } : {}),
      ...(relatedCard ? { relatedCard } : {}),
      ...(relatedCardPositionBadge ? { relatedCardPositionBadge } : {}),
      ...(sound ? { sound } : {}),
      ...(sound && soundCount > 1 ? { soundCount } : {}),
      ...(aiExplanation ? { aiExplanation } : {}),
      ...(actionTags && visibility === "public" && !tracePresentation
        ? tagPresentation(actionTags) : {}),
      ...(tracePresentation
        ? {
            presentationKind: tracePresentation.kind,
            presentationLabel: tracePresentation.label,
          }
        : {}),
      ...(tracePresentation?.badge
        ? { iconBadge: tracePresentation.badge }
        : {}),
      ...(traceTagOutcome ? { traceTagOutcome } : {}),
    };
    // An effect can be the sole public result. Its cue and audio are independent.
    const omitActionCue =
      (emptyChoice && !actionTags && !tracePresentation && !creditChanges?.length && !cue.actionUse) ||
      accessPrimaryOwned || accessNotice || entryOnly || suppressHandoff || (effectsOnly && tagReceipts.size > 0) || item.coveredByEncounterTax || technicalRezPassEvent(actionType, payload);
    const effectCues = forcedEffectCueItems.map(
      (effectItem): OpponentActionCue => {
        const iceScope = iceReceipts.get(effectItem.id);
        const tagReceipt=tagReceipts.get(effectItem.id);
        const rollReceipt = rollIds.has(effectItem.id);
        const effectActor=tagReceipt?.actor ?? effectItem.actor ?? actor;
        const tags = effectItem.impact?.kind === "tag_gain" ? effectItem.impact.amount : 0;
        // A run-wide surcharge identifies the causing definition only.
        // The current board cannot identify the original physical ICE.
        const relatedCard = effectItem.cardDefinitionId && !effectItem.encounterTaxStatus && !iceScope && !tagReceipt && !rollReceipt
          ? visibleCards.get(effectItem.cardDefinitionId)
          : undefined;
        const relatedCardPositionBadge = relatedCard
          ? relatedIcePositionBadge(input.playerView, relatedCard)
          : undefined;
        const effectSound = effectItem.encounterTaxStatus
          ? effectItem.encounterTaxStatus === "unpaid" &&
            (sound !== "run_stopped" || omitActionCue)
            ? "run_stopped"
            : undefined
          : tags ? "gain_tag" : undefined;
        return {
          cueId: `${cueKey(input.viewerSide, event)}:effect:${effectItem.id}`,
          eventId: event.eventId,
          viewerSide: input.viewerSide,
          ...(effectActor ? { actor: effectActor } : {}),
          actorLabel: actorLabel(effectActor, "system", input.translate),
          opponent: Boolean(effectActor && effectActor !== input.viewerSide),
          source: "system",
          actionType: iceScope
            ? INSTALLED_ICE_VIRUS_FOLLOWUP
            : rollReceipt
              ? TURN_START_TAG_ROLL_FOLLOWUP
              : tagReceipt
              ? TURN_END_TAG_FOLLOWUP
              : actionType,
          // The entry can replace a bare continuation, but never repeats
          // the account changes already shown with a simultaneous rez.
          ...(effectItem.encounterTaxStatus && omitActionCue && creditChanges?.length
            ? { creditChanges }
            : {}),
          ...(iceScope ? { highlight: { kind: "run" as const, serverId: iceScope.serverId } } : {}),
          ...(effectItem.encounterTaxStatus && payload.encounterTaxServerId
            ? { highlight: {
                kind: "run" as const,
                serverId: payload.encounterTaxServerId,
                ...(typeof payload.runPhase === "string" ? { phase: payload.runPhase } : {}),
              } }
            : {}),
          title: effectItem.title,
          ...(effectItem.description
            ? { description: effectItem.description }
            : {}),
          ...(effectItem.cardDefinitionId
            ? { cardDefinitionId: effectItem.cardDefinitionId }
            : {}),
          ...(effectItem.cardTitle ? { cardTitle: effectItem.cardTitle } : {}),
          visibility: effectItem.visibility,
          importance: effectItem.importance,
          ...(relatedCard ? { relatedCard } : {}),
          ...(relatedCardPositionBadge ? { relatedCardPositionBadge } : {}),
          ...(tags ? tagPresentation(tags) : {}),
          ...(effectSound ? { sound: effectSound } : {}),
        };
      },
    );
    if (accessPrimaryOwned)
      return effectCues.filter(effectCue => effectCue.actionType === INSTALLED_ICE_VIRUS_FOLLOWUP);
    return omitActionCue ? effectCues : [cue, ...effectCues];
  };

  return presentationEvents.flatMap((event, index) => {
    if (breakCostReceiptProblem(event, { cardPresentationsById: input.contextByEventId?.[event.eventId]?.cardPresentationsById })) return [];
    // A trace absorbs the tag decision, but any follow-up still belongs to
    // the event that actually resolved it. Do not replay older follow-ups.
    const cues = owners.has(event.eventId)
      ? iceReceiptScopes(event).size > 0
        ? actionCues(event).filter(cue => cue.actionType === INSTALLED_ICE_VIRUS_FOLLOWUP)
        : []
      : actionCues(event);
    if (input.lastPresentedEventId != null && event.eventId <= input.lastPresentedEventId)
      return cues;
    const cards = input.contextByEventId?.[event.eventId]?.cardPresentationsById;
    for (const { item, actionType, primary } of eventFollowups(
      event, cards, input.translate, undefined, presentationEvents[index + 1], "live",
    )) {
      const notice: OpponentActionCue = {
        cueId: cueKey(input.viewerSide, event, item.id),
        eventId: event.eventId, viewerSide: input.viewerSide, source: "system",
        actorLabel: actorLabel(undefined, "system", input.translate), opponent: false,
        actionType, visibility: item.visibility, importance: item.importance,
        title: item.title,
        ...(item.cardDefinitionId !== undefined ? { cardDefinitionId: item.cardDefinitionId } : {}),
        ...(item.cardTitle !== undefined ? { cardTitle: item.cardTitle } : {}),
      };
      if (primary) cues.unshift(notice);
      else cues.push(notice);
    }
    return cues;
  });
}

export function coalesceActionCues(
  current: OpponentActionCue | null,
  queued: OpponentActionCue[],
  incoming: OpponentActionCue[],
): ActionCuePresentation {
  const updates = new Map(
    incoming
      .filter((cue) => cue.traceTagOutcome)
      .map((cue) => [cue.cueId, cue]),
  );
  const update = (cue: OpponentActionCue) => {
    const result = updates.get(cue.cueId);
    if (!result) return cue;
    updates.delete(cue.cueId);
    return result;
  };
  return coalesceAccessActionCues(
    current ? update(current) : null,
    queued.map(update),
    incoming.filter((cue) => !cue.traceTagOutcome || updates.has(cue.cueId)),
  );
}

function isTraceResult(payload: Record<string, unknown>): boolean {
  return (
    (payload.traceStep === "runner_bid" ||
      payload.traceStep === "post_bid_link") &&
    typeof payload.traceSuccessful === "boolean"
  );
}

function traceTagPresentationEvents(
  events: PublicGameEvent[],
  lastPresentedEventId?: MatchEventId | null,
) {
  const openings = new Map<string, PublicGameEvent>();
  const owners = new Map<MatchEventId, PublicGameEvent>();
  const prevention = new Map<
    string,
    { amount: number; cardIds: Set<CardDefinitionId> }
  >();
  const outcomes = new Map<MatchEventId, TraceTagOutcome>();
  for (const event of events) {
    const payload = event.publicPayload;
    const tagEventId = stringValue(payload.imminentEventId);
    if (payload.imminentEventType !== "add_tag" || !tagEventId) continue;
    if (
      payload.eventModificationWindowOpened === true &&
      isTraceResult(payload)
    ) {
      openings.set(tagEventId, event);
      outcomes.set(event.eventId, { pending: true });
      continue;
    }
    const opening = openings.get(tagEventId);
    if (!opening || typeof payload.eventModificationDecision !== "string")
      continue;
    owners.set(event.eventId, opening);
    const prevented = positiveIntegerValue(payload.preventedTags);
    if (
      payload.eventModificationDecision === "apply" &&
      prevented !== undefined
    ) {
      const source =
        cardDefinitionIdValue(payload.trashedCardDefinitionId) ??
        cardDefinitionIdValue(payload.sourceDefinitionId);
      const summary = prevention.get(tagEventId) ?? {
        amount: 0,
        cardIds: new Set<CardDefinitionId>(),
      };
      summary.amount += prevented;
      if (source && payload.sourceVisibility !== "redacted")
        summary.cardIds.add(source);
      prevention.set(tagEventId, summary);
    }
    const tagsAdded = nonNegativeIntegerValue(payload.tagsAdded);
    if (
      tagsAdded === undefined ||
      payload.eventModificationOutcome === "next_window_opened"
    )
      continue;
    const summary = prevention.get(tagEventId);
    outcomes.set(opening.eventId, {
      pending: false,
      tagsAdded,
      preventedTags: summary?.amount ?? 0,
      preventionCardIds: summary ? [...summary.cardIds] : [],
    });
  }

  const relevant = new Set<PublicGameEvent>();
  for (const event of eventsAfter(events, lastPresentedEventId)) {
    const opening = owners.get(event.eventId);
    if (opening && outcomes.get(opening.eventId)?.pending === false)
      relevant.add(opening);
    relevant.add(event);
  }
  return { events: [...relevant], outcomes, owners };
}

function traceCuePresentation(
  payload: Record<string, unknown>,
  translate?: ChronicleTranslate,
):
  | {
      kind: "trace_bid" | "trace_result";
      label: string;
      badge?: string;
    }
  | undefined {
  const traceStep = stringValue(payload.traceStep);
  if (isTraceResult(payload)) {
    const traceValue = nonNegativeIntegerValue(payload.traceValue);
    const runnerStrength = nonNegativeIntegerValue(payload.runnerStrength);
    return {
      kind: "trace_result",
      label: translate?.("trace.resultWindowLabel") ?? "Trace-Ergebnis",
      ...(traceValue !== undefined && runnerStrength !== undefined
        ? { badge: `${traceValue}:${runnerStrength}` }
        : {}),
    };
  }
  if (traceStep !== "corp_bid") return undefined;
  return {
    kind: "trace_bid",
    label: translate?.("trace.bidWindowLabel") ?? "Trace-Gebot",
  };
}

function technicalRezPassEvent(
  actionType: string,
  payload: Record<string, unknown>,
): boolean {
  return (
    actionType === "decline_rez" &&
    (payload.runRootRezPass === true ||
      payload.runFortPassPass === true ||
      payload.runApproachRootRezPass === true)
  );
}

type DamageHit = Pick<DamageImpactCue,
  "amount" | "damageType" | "flatline" | "runnerGripBefore" | "runnerGripAfter" |
  "cardsTrashed" | "coreDamageAfter" | "runnerMaxHandSizeAfter" | "sourceDefinitionId"
> & { key: string };

/** Both presentation channels follow actual hit order. An event-level total
 * cannot describe simultaneous markers, tag reactions and repayments. */
function damageHits(payload: PublicEventPayload): DamageHit[] {
  const endHits: DamageHit[] = [];
  const core = payload.runEndCoreDamage;
  if (core) {
    const { sourceDefinitionId, amount, cardsTrashed, flatline, runnerGripBefore,
      runnerGripAfter, coreDamageAfter, runnerMaxHandSizeAfter } = core;
    endHits.push({
      key: "run-end-core", damageType: "core", sourceDefinitionId, amount, cardsTrashed, flatline,
      ...(runnerGripBefore !== undefined ? { runnerGripBefore } : {}),
      ...(runnerGripAfter !== undefined ? { runnerGripAfter } : {}),
      ...(coreDamageAfter !== undefined ? { coreDamageAfter } : {}),
      ...(runnerMaxHandSizeAfter !== undefined ? { runnerMaxHandSizeAfter } : {}),
    });
  }
  for (const { incident, sourceDefinitionId, meatDamage } of payload.runCreditRepayment?.entries ?? []) {
    if (!meatDamage) continue;
    endHits.push({ key: `repayment:${incident}`, damageType: "meat", sourceDefinitionId, ...meatDamage });
  }
  if (payload.runEndDamagePosition === "only" || payload.damageResolved !== true) return endHits;
  const packets = resolvedEffectsFromPayload(payload.resolvedEffects).filter(isPublicDamagePacket);
  const hits: DamageHit[] = [];
  if (packets.length > 1) {
    for (const packet of packets) {
      const { amount, sourceDefinitionId, damageType, cardsTrashed, flatline, effectId } = packet;
      if (amount === undefined || !sourceDefinitionId || !damageType || cardsTrashed === undefined)
        throw Error("public_damage_packet_incomplete");
      if (amount === 0 && !flatline && packet.markerOutcome !== "prevented") continue;
      hits.push({
        key: `damage-packet:${effectId}`, sourceDefinitionId, damageType, amount, cardsTrashed,
        flatline: flatline === true,
        ...(packet.coreDamageAfter !== undefined ? { coreDamageAfter: packet.coreDamageAfter } : {}),
        ...(packet.runnerMaxHandSizeAfter !== undefined ? { runnerMaxHandSizeAfter: packet.runnerMaxHandSizeAfter } : {}),
        ...(packet.runnerGripBefore !== undefined ? { runnerGripBefore: packet.runnerGripBefore } : {}),
        ...(packet.runnerGripAfter !== undefined ? { runnerGripAfter: packet.runnerGripAfter } : {}),
      });
    }
  } else {
    const damageType = damageTypeValue(payload.damageType);
    const amount = nonNegativeIntegerValue(payload.damageAmount) ?? positiveIntegerValue(payload.cardsTrashed) ?? 0;
    if (damageType && (amount > 0 || payload.flatline === true || positiveIntegerValue(payload.preventedAmount))) {
      const hit: DamageHit = { key: "damage-impact", damageType, amount, flatline: payload.flatline === true };
      const trace = payload.traceHardware;
      if (trace && "damagePending" in trace && !trace.damagePending) {
        hit.sourceDefinitionId = trace.sourceDefinitionId;
      } else if (packets.length) {
        const source = packets[0]!.sourceDefinitionId;
        if (!source) throw Error("public_damage_packet_source_missing");
        hit.sourceDefinitionId = source;
      }
      for (const field of ["cardsTrashed", "runnerGripBefore", "runnerGripAfter", "coreDamageAfter", "runnerMaxHandSizeAfter"] as const) {
        const value = nonNegativeIntegerValue(payload[field]);
        if (value !== undefined) hit[field] = value;
      }
      hits.push(hit);
    }
  }
  return payload.runEndDamagePosition === "beforeActionDamage" ? [...endHits, ...hits] : [...hits, ...endHits];
}

export function deriveDamageImpactCues(
  input: Pick<
    CueDerivationInput,
    "viewerSide" | "playerView" | "events" | "lastPresentedEventId" | "contextByEventId" | "translate"
  >,
): DamageImpactCue[] {
  const visibleCards = visibleCardsByDefinition(input.playerView);
  return eventsAfter(input.events, input.lastPresentedEventId).flatMap(event => {
    if (breakCostReceiptProblem(event, { cardPresentationsById: input.contextByEventId?.[event.eventId]?.cardPresentationsById })) return [];
    const hits = damageHits(event.publicPayload);
    const losses = input.viewerSide === "runner" ? event.publicPayload.runnerDamageLosses : undefined;
    // The native selection records one card per point of surviving damage.
    // Keep the same order as the windows, including run-end hits and packets.
    let offset = 0;
    return hits.map(({ key, ...hit }): DamageImpactCue => {
      const lostCards = losses && !hit.flatline && hit.amount > 0
        ? losses.slice(offset, offset + hit.amount) : undefined;
      if (lostCards) {
        if (lostCards.length !== hit.amount) throw Error("runner_damage_loss_count_mismatch");
        offset += hit.amount;
      }
      const payload = event.publicPayload;
      const cause = hit.sourceDefinitionId ?? (payload.imminentEventType === "damage"
        ? cardDefinitionIdValue(payload.eventModificationCauseDefinitionId) : undefined);
      const source = cause !== undefined
        ? {
            sourceDefinitionId: cause,
            sourceLabel: requirePublicCardTitle(
              cause, input.contextByEventId?.[event.eventId]?.cardPresentationsById,
            ),
          }
        : actionDamageSource(event);
      const runnerMaxHandSizeAfter = hit.runnerMaxHandSizeAfter ??
        (hit.sourceDefinitionId === undefined
          ? currentRunnerMaxHandSize(input.playerView, input.viewerSide) : undefined);
      return {
        cueId: `${cueKey(input.viewerSide, event)}:${key}`,
        ...publicEventIdentity(event),
        viewerSide: input.viewerSide,
        ...hit,
        ...(lostCards ? { lostCards } : {}),
        ...(runnerMaxHandSizeAfter !== undefined ? { runnerMaxHandSizeAfter } : {}),
        ...source,
      };
    });
  });

  function actionDamageSource(event: PublicGameEvent) {
    const payload = event.publicPayload;
    const unnamedSource = () => input.translate?.("effect.corpEffect") ?? "Korp-Effekt";
    // In a prevention window the acting card is the shield, not the cause.
    if (payload.imminentEventType === "damage") return { sourceLabel: unnamedSource() };
    const resolvedDamageEffect = resolvedEffectsFromPayload(payload.resolvedEffects).find(
      effect => effect.kind === "damage" &&
        (effect.visibility === "public" || publicAccessConsequence(event, effect)),
    );
    const sourceDefinitionId =
      cardDefinitionIdValue(payload.sourceDefinitionId) ??
      cardDefinitionIdValue(payload.cardDefinitionId) ??
      cardDefinitionIdValue(payload.publicRevealDefinitionId) ??
      cardDefinitionIdValue(resolvedDamageEffect?.sourceDefinitionId);
    const visibleSource = sourceDefinitionId
      ? visibleCards.get(sourceDefinitionId)
      : undefined;
    const publicTitle = stringValue(payload.title);
    const resolvedSourceTitle = stringValue(
      resolvedDamageEffect?.sourceTitle,
    );
    const sourceLabel =
      visibleSource?.title ??
      publicTitle ??
      resolvedSourceTitle ??
      unnamedSource();
    // An ID alone does not make a damage source public. Keep the identity
    // bound to the same visible/public branch that supplied its name.
    const displaySourceDefinitionId = visibleSource
      ? sourceDefinitionId
      : publicTitle
        ? (cardDefinitionIdValue(payload.cardDefinitionId) ??
          cardDefinitionIdValue(payload.publicRevealDefinitionId) ??
          cardDefinitionIdValue(payload.sourceDefinitionId))
        : resolvedSourceTitle
          ? cardDefinitionIdValue(resolvedDamageEffect?.sourceDefinitionId)
          : undefined;
    return {
      sourceLabel,
      ...(displaySourceDefinitionId
        ? { sourceDefinitionId: displaySourceDefinitionId }
        : {}),
    };
  }
}

/** Consecutive hits of the same kind share the existing three-sound limit. */
export function damageAudioCuesForEvent(payload: PublicEventPayload): DamageImpactAudioCue[] {
  if (!payload.runEndDamagePosition && !payload.resolvedEffects?.some(isPublicDamagePacket)) {
    const action = damageAudioCueFromPublicPayload(payload);
    return action ? [action] : [];
  }
  const sounds: DamageImpactAudioCue[] = [];
  for (const { amount, damageType, flatline } of damageHits(payload)) {
    if (flatline) return [{ sound: "flatline", soundCount: 1 }];
    if (!amount) continue;
    const sound = `damage_${damageType}` as const;
    const previous = sounds.at(-1);
    if (previous?.sound === sound) previous.soundCount = Math.min(3, previous.soundCount + amount);
    else sounds.push({ sound, soundCount: Math.min(3, amount) });
  }
  return sounds;
}

export function damageAudioCueFromPublicPayload(
  payload: Record<string, unknown>,
): DamageImpactAudioCue | null {
  if (payload.flatline === true)
    return {
      sound: "flatline",
      soundCount: 1,
    };
  if (
    payload.damageResolved !== true &&
    payload.imminentEventType === "damage" &&
    payload.eventModificationWindowOpened === true
  ) return null;
  const rootDamageType = damageTypeValue(payload.damageType);
  const resolvedAmount =
    payload.damageResolved === true
      ? (nonNegativeIntegerValue(payload.damageAmount) ?? 0)
      : undefined;
  const damageEffects = resolvedEffectsFromPayload(
    payload.resolvedEffects,
  ).filter(
    (effect) =>
      effect.kind === "damage" &&
      (effect.visibility === "public" ||
        effect.visibility === "hidden_info_barrier"),
  );
  const effectTypes = new Set(
    damageEffects
      .map((effect) => damageTypeValue(effect.damageType))
      .filter(Boolean),
  );
  const damageType =
    rootDamageType ??
    (effectTypes.size === 1 ? [...effectTypes][0] : undefined);
  if (!damageType) return null;
  const effectAmount = damageEffects.reduce(
    (total, effect) => total + (nonNegativeIntegerValue(effect.amount) ?? 0),
    0,
  );
  const amount = resolvedAmount ?? effectAmount;
  if (amount <= 0) return null;
  return {
    sound: `damage_${damageType}`,
    soundCount: Math.min(3, amount),
  };
}

export function cueHasHiddenLeak(cue: OpponentActionCue): boolean {
  const serialized = JSON.stringify(cue);
  if (cue.visibility !== "redacted")
    return /cardInstances|sessionToken|joinToken|privatePayload/i.test(
      serialized,
    );
  return /cardInstances|sessionToken|joinToken|privatePayload|imageUrl|Simple Agenda|simple_agenda/i.test(
    serialized,
  );
}

export function eventsAfter(
  events: PublicGameEvent[],
  lastPresentedEventId?: MatchEventId | null,
): PublicGameEvent[] {
  if (lastPresentedEventId == null) return events;
  const index = events.findIndex(
    (event) => event.eventId === lastPresentedEventId,
  );
  return index >= 0 ? events.slice(index + 1) : [];
}

function deriveHighlight(
  actionType: string,
  payload: Record<string, unknown>,
  actor: Side | undefined,
  visibility: ChronicleVisibility,
  visibleCards: Map<CardDefinitionId, VisibleCard>,
): BoardHighlight | undefined {
  if (actionType === "game_created") return undefined;
  if (
    actionType === "start_run" ||
    actionType === "continue_run" ||
    actionType === "rez_ice" ||
    actionType === "decline_rez" ||
    actionType === "break_subroutine" ||
    actionType === "pump_breaker"
  ) {
    return {
      kind: "run",
      ...(stringValue(payload.serverId)
        ? { serverId: stringValue(payload.serverId)! }
        : {}),
      ...(stringValue(payload.serverLabel)
        ? { serverLabel: serverDisplayLabel(stringValue(payload.serverLabel)!) }
        : {}),
      ...(stringValue(payload.runPhase)
        ? { phase: stringValue(payload.runPhase)! }
        : {}),
    };
  }
  if (actionType === "mandatory_draw" || actionType === "draw_card") {
    return {
      kind: "zone",
      side: actor ?? "corp",
      zone: actor === "runner" ? "grip" : "hq",
    };
  }
  if (actionType === "gain_credit")
    return { kind: "economy", side: actor ?? "corp" };
  if (actionType === "score_agenda")
    return { kind: "zone", side: "corp", zone: "scoreArea" };
  if (actionType === "steal_agenda")
    return { kind: "zone", side: "runner", zone: "scoreArea" };
  if (actionType === "access_card") {
    return {
      kind: "server",
      ...(stringValue(payload.serverId)
        ? { serverId: stringValue(payload.serverId)! }
        : {}),
      ...(stringValue(payload.serverLabel)
        ? { serverLabel: serverDisplayLabel(stringValue(payload.serverLabel)!) }
        : {}),
      lane: "central",
    };
  }
  if (actionType === "trash_accessed_card")
    return {
      kind: "zone",
      side: actor === "runner" ? "corp" : "runner",
      zone: actor === "runner" ? "archives" : "heap",
    };
  if (actionType === "trash_resource" || actionType === "remove_tag")
    return { kind: "zone", side: "runner", zone: "rig" };
  if (visibility === "redacted") return serverHighlight(payload);

  const cardDefinitionId =
    cardDefinitionIdValue(payload.cardDefinitionId) ??
    cardDefinitionIdValue(payload.sourceDefinitionId);
  const visibleCard = cardDefinitionId
    ? visibleCards.get(cardDefinitionId)
    : undefined;
  if (visibleCard?.instanceId) {
    return {
      kind: "card",
      cardInstanceId: visibleCard.instanceId,
      ...(visibleCard.definitionId
        ? { cardDefinitionId: visibleCard.definitionId }
        : {}),
      ...(visibleCard.title ? { title: visibleCard.title } : {}),
    };
  }

  if (actionType === "install_card") {
    if (actor === "runner")
      return { kind: "zone", side: "runner", zone: "rig" };
    return serverHighlight(payload);
  }
  if (actionType === "play_event")
    return { kind: "zone", side: "runner", zone: "heap" };
  if (actionType === "play_operation")
    return { kind: "zone", side: "corp", zone: "archives" };
  if (actionType === "advance_card") return serverHighlight(payload);
  return undefined;
}

function deriveRelatedCard(
  payload: Record<string, unknown>,
  visibility: ChronicleVisibility,
  visibleCards: Map<CardDefinitionId, VisibleCard>,
): VisibleCard | undefined {
  if (visibility === "redacted") return undefined;
  const cardDefinitionId =
    cardDefinitionIdValue(payload.cardDefinitionId) ??
    cardDefinitionIdValue(payload.sourceDefinitionId);
  const visibleCard = cardDefinitionId
    ? visibleCards.get(cardDefinitionId)
    : undefined;
  return visibleCard?.known ? visibleCard : undefined;
}

function relatedIcePositionBadge(
  view: PlayerView,
  card: VisibleCard,
): string | undefined {
  if (card.instanceId) {
    for (const server of view.servers) {
      const index = server.ice.findIndex(
        (ice) => ice.instanceId === card.instanceId,
      );
      if (index >= 0) return String(index + 1);
    }
  }
  if (!card.definitionId) return undefined;

  let uniqueIndex: number | undefined;
  let matches = 0;
  for (const server of view.servers) {
    server.ice.forEach((ice, index) => {
      if (ice.known && ice.definitionId === card.definitionId) {
        matches += 1;
        uniqueIndex = index;
      }
    });
  }
  return matches === 1 && uniqueIndex !== undefined
    ? String(uniqueIndex + 1)
    : undefined;
}

function serverHighlight(payload: Record<string, unknown>): BoardHighlight {
  const zoneLabel = stringValue(payload.zoneLabel);
  return {
    kind: "server",
    ...(stringValue(payload.serverId)
      ? { serverId: stringValue(payload.serverId)! }
      : {}),
    ...(stringValue(payload.serverLabel)
      ? { serverLabel: serverDisplayLabel(stringValue(payload.serverLabel)!) }
      : {}),
    lane:
      zoneLabel === "ICE" ? "ice" : zoneLabel === "Root" ? "root" : "central",
  };
}

// The same confirmed effect that earns a resource sound also replaces the
// generic ability or choice sound. Costs and balances are not payouts.
export function publicResourceSound(effect: PublicResolvedGameEffect) {
  const { amount } = effect;
  if (
    effect.visibility !== "public" || effect.awaitingCorpDrawChoice ||
    typeof amount !== "number" || !Number.isSafeInteger(amount) || amount <= 0
  ) return;
  switch (effect.kind) {
    case "gain_credits":
    case "take_hosted_credits":
      return { sound: "credit", soundCount: 1 } as const;
    case "lose_credits":
      return { sound: "credit_loss", soundCount: 1 } as const;
    case "draw_cards":
      return { sound: "draw", soundCount: Math.min(5, amount) } as const;
  }
}

// A prevention window only offers a choice. The receipt for each actual
// intervention can precede the final amount by several decisions.
function confirmedProtection(
  payload: Record<string, unknown>,
  effects: readonly PublicResolvedGameEffect[],
): boolean {
  if (positiveIntegerValue(payload.tagShieldAvoided) || positiveIntegerValue(payload.preventedTags))
    return true;
  if (stringValue(payload.automaticDamagePrevention)) return true;
  if (effects.some(effect => isPublicDamagePacket(effect) && effect.markerOutcome === "prevented"))
    return true;
  if (payload.eventModificationDecision === "apply" && positiveIntegerValue(payload.preventedTrashCount))
    return true;
  if (!positiveIntegerValue(payload.preventedAmount)) return false;
  return payload.eventModificationDecision === "apply" ||
    (payload.damageResolved === true && payload.damageAmount === 0) ||
    (payload.replacementDecision === "apply" && payload.replacementEventType === "prevent_damage");
}

export function actionSoundForActionType(
  actionType: string,
  visibility: ChronicleVisibility,
  payload?: Record<string, unknown> &
    Pick<PublicEventPayload, "resumedBreaker" | "creditGainReplacement" | "hostedCreditWithdrawal">,
  stateVersionAfter?: number,
): ActionSoundKind | undefined {
  if (payload) {
    if (
      payload.deflectorChoiceOpened === true ||
      payload.runnerCostPenaltySupportWindowOpened === true ||
      breakerPause(actionType, payload)
    )
      return undefined;
    if (actionType === "resolve_choice" && payload.canceledBreaker)
      return "rez_card";
    if (actionType === "resolve_choice" && payload.resumedBreaker) {
      switch (payload.resumedBreaker.kind) {
        case "strength":
          return "pump";
        case "broken":
          return "break_subroutine";
        case "reaction":
          return undefined;
      }
    }
    const effects = resolvedEffectsFromPayload(payload.resolvedEffects).filter(
      (effect) => effect.visibility === "public" &&
        (effect.kind !== "start_run" || effect.runId === stateVersionAfter),
    );
    if (
      tagGainAmountFromPublicPayload(payload) > 0 ||
      effects.some(effect => effect.kind === "add_tags" && positiveIntegerValue(effect.amount))
    ) return "gain_tag";
    if (confirmedProtection(payload, effects)) return "shield";
    if (damageAudioCueFromPublicPayload(payload)) return undefined;
    if (actionType === "jack_out") return "jack_out";
    if (actionType === "start_run" && payload.result === "ended")
      return payload.runBecameSuccessful === true ? "run_success" : "run_stopped";
    if (
      payload.runBecameSuccessful === true &&
      effects.some((e) => e.kind === "start_run" && e.endedRun === true)
    )
      return "run_success";
    if (
      payload.runSuccessful === true ||
      payload.successfulRunFinalizedAfterIntervention === true ||
      (payload.runSuccessful !== false &&
        payload.runPhase === "access" &&
        (actionType === "continue_run" || actionType === "decline_rez"))
    )
      return "run_success";
    if (
      payload.runEnded === true ||
      payload.endedRun === true ||
      payload.rioRunEnded === true ||
      payload.runnerRunEnded === true ||
      payload.fangRunEnded === true ||
      effects.some((effect) => effect.endedRun === true)
    )
      return "run_stopped";
    if (isTraceResult(payload))
      return payload.traceSuccessful ? "trace_lock" : "trace_escape";
    if (payload.traceStep === "corp_bid") return "trace";
    if (payload.traceStep === "runner_bid" || payload.traceStep === "post_bid_link")
      return undefined;

    const installed = payloadBooleanValue(payload, "installed");
    if (
      payloadBooleanValue(payload, "installDeferredForMemory") ||
      payloadBooleanValue(payload, "installCancelled") ||
      installed === false ||
      payload.drawInstallStatus === "installing" ||
      payload.revealedStackInstallStatus === "memory" ||
      payload.revealedStackInstallStatus === "trash_prevention" ||
      payload.installBlockedReason ||
      payload.programSwapStatus === "installation_pending"
    )
      return undefined;
    const iceInstalled =
      Array.isArray(payload.iceReserveChanges) &&
      payload.iceReserveChanges.some(
        (change) =>
          change?.status === "installed" || change?.status === "turn_installed",
      );
    const programInstalled =
      Array.isArray(payload.programReserveChanges) &&
      payload.programReserveChanges.some(
        (change) => change?.status === "installed",
      );
    if (
      actionType === "install_card" ||
      installed ||
      iceInstalled ||
      programInstalled ||
      payload.revealedStackInstallStatus === "installed" ||
      payload.drawInstallStatus === "installed" ||
      payload.archivesRootInstalled === true ||
      payload.installedAsRunnerProgram === true ||
      payload.programSwapStatus === "installed" ||
      payload.programSwapStatus === "exchanged"
    ) {
      return iceInstalled ||
        visibility === "redacted" ||
        payload.hiddenRunnerResourceInstall === true ||
        payload.redactedKind === "installed_card"
        ? "install_hidden"
        : "install_known";
    }
    if (effects.some((effect) => effect.kind === "start_run"))
      return "run_start";
    if (
      positiveIntegerValue(payload.removedTags) ||
      effects.some(effect => effect.kind === "remove_tags" && positiveIntegerValue(effect.amount))
    ) return "remove_tag";
    if (actionType === "gain_credit") {
      // The public amount may still be awaiting allocation. Some actions
      // also use this type to spend credits or move cards without a gain.
      if (payload.creditGainReplacement?.opened) return undefined;
      if (effects.some(effect => publicResourceSound(effect)?.sound === "credit"))
        return "credit";
      if (payload.hiddenZoneAction === "v1917_rescheduler_hq_shuffle_draw") return "draw";
      if (payload.hiddenZoneAction === "corp_installed_card_to_hq") return "ability";
      if (!positiveIntegerValue(payload.gainedCredits ?? payload.amount)) return undefined;
    }
    if (
      actionType === "resolve_choice" ||
      actionType === "activated_card_ability" ||
      actionType === "trigger_ability"
    ) {
      if (effects.some((effect) => effect.kind === "rez_card"))
        return "rez_card";
      if (effects.some((effect) => effect.kind === "trash_card"))
        return "trash";
      if (
        payload.creditGainReplacement ||
        payload.hostedCreditWithdrawal ||
        payload.strategicPlanningGroupChoiceResolved === true ||
        effects.some(effect => effect.awaitingCorpDrawChoice || publicResourceSound(effect))
      )
        return undefined;
    }
  }
  switch (actionType) {
    case "mandatory_draw":
    case "draw_card":
      return "draw";
    case "gain_credit":
      return "credit";
    case "install_card":
      return visibility === "redacted" ? "install_hidden" : "install_known";
    case "advance_card":
      return "advance";
    case "play_event":
    case "play_operation":
      return "play";
    case "rez_ice":
      return "ice_rez";
    case "start_run":
      return "run_start";
    case "rez_card":
      return "rez_card";
    case "jack_out":
      return "jack_out";
    case "pump_breaker":
      return "pump";
    case "break_subroutine":
      return "break_subroutine";
    case "repair_card":
      return "repair";
    case "activated_card_ability":
    case "trigger_ability":
      return "ability";
    case "access_card":
      return "access";
    case "score_agenda":
      return "agenda_corp";
    case "steal_agenda":
      return "agenda_runner";
    case "trash_accessed_card":
    case "trash_resource":
      return "trash";
    case "purge_virus_counters":
    case "purge_runner_virus_counters":
      return "purge";
    case "remove_tag":
      return "remove_tag";
    case "resolve_choice":
      return "choice";
    case "game_end":
      return "game_end";
    default:
      return undefined;
  }
}

// A delivery can span both turns. The public receipt marks the actual
// handover, including a final discard or the end of the opening choices.
export function turnStartAudioCue(payload: PublicEventPayload) {
  if (payload.setupStep === "mulligan" && payload.setupStatus === "complete")
    return "corp_turn";
  if (payload.nextTurnSide === "corp") return "corp_turn";
  if (payload.nextTurnSide === "runner") return "runner_turn";
}

function basicDrawSoundCount(p: PublicEventPayload): number {
  if (p.corpDrawChoiceOpened || p.corpRdDrawOrderUnresolved) return 0;
  const count = p.actor === "runner" || p.hiddenZoneAction === "v1917_rescheduler_hq_shuffle_draw"
    ? p.drawnCount : p.corpRdDrawnToHqCount;
  return typeof count === "number" && Number.isSafeInteger(count) && count > 0 ? Math.min(5, count) : 0;
}

function isForcedPublicEffectCue(
  event: PublicGameEvent,
  actionType: string,
  payload: Record<string, unknown>,
): boolean {
  const rewind = readRunRewind(event);
  return rewind !== undefined && rewind !== "invalid" ||
    actionType === "continue_run" && payloadHasAbility(payload, "rio_de_janeiro_passed_ice");
}

function tagPresentation(amount: number) {
  return { presentationKind: "tag_gain" as const, iconBadge: `+${amount}` };
}

function visibleCardsByDefinition(
  view: PlayerView,
): Map<CardDefinitionId, VisibleCard> {
  const cards = [
    ...view.own.gripOrHq,
    ...view.own.heapOrArchives,
    ...view.own.scoreArea,
    ...(view.own.rig ?? []),
    ...(view.opponent.discardCards ?? []),
    ...view.opponent.scoreArea,
    ...(view.opponent.rig ?? []),
    ...view.servers.flatMap(visibleServerCards),
    ...(view.run?.encounteredIce ? [view.run.encounteredIce] : []),
    ...(view.run?.accessedCard ? [view.run.accessedCard] : []),
  ];
  return new Map(
    cards
      .filter((card) => card.known && card.definitionId)
      .map((card) => [card.definitionId!, card]),
  );
}

function hasLocalAttention(view: PlayerView, viewerSide: Side): boolean {
  return Boolean(
    view.pendingChoice ||
    (view.activeSide === viewerSide && view.legalActions.length > 0),
  );
}

function actorLabel(
  actor: Side | undefined,
  source: OpponentActionCue["source"],
  translate?: ChronicleTranslate,
  viewerSide?: Side,
): string {
  if (source === "system" || !actor)
    return translate?.("actor.game") ?? "Spiel";
  if (actor === viewerSide) return translate?.("actor.you") ?? "Du";
  if (actor === "corp")
    return (
      translate?.(source === "ai" ? "actor.corpAi" : "actor.corp") ??
      (source === "ai" ? "Korp-Bot" : "Korp")
    );
  return (
    translate?.(source === "ai" ? "actor.runnerAi" : "actor.runner") ??
    (source === "ai" ? "Runner-Bot" : "Runner")
  );
}

function stringValue(value: unknown): string | undefined {
  return typeof value === "string" && value.trim() ? value : undefined;
}

function sideValue(value: unknown): Side | undefined {
  return value === "corp" || value === "runner" ? value : undefined;
}

function positiveIntegerValue(value: unknown): number | undefined {
  return typeof value === "number" && Number.isInteger(value) && value > 0
    ? value
    : undefined;
}

function nonNegativeIntegerValue(value: unknown): number | undefined {
  return typeof value === "number" && Number.isInteger(value) && value >= 0
    ? value
    : undefined;
}

function damageTypeValue(
  value: unknown,
): DamageImpactCue["damageType"] | undefined {
  return value === "net" || value === "meat" || value === "core"
    ? value
    : undefined;
}

function currentRunnerMaxHandSize(
  playerView: PlayerView,
  viewerSide: Side,
): number | undefined {
  const value =
    viewerSide === "runner"
      ? playerView.own.maxHandSize
      : playerView.opponent.maxHandSize;
  return nonNegativeIntegerValue(value);
}

export function dismissDamageImpact(
  queue: DamageImpactCue[],
  identity: PublicEventIdentity | null | undefined,
) {
  return queue[0] && identity && samePublicEvent(queue[0], identity) &&
    (!("cueId" in identity) || identity.cueId === queue[0].cueId)
    ? queue.slice(1)
    : queue;
}

export function deriveEventPresentation(
  input: CueDerivationInput,
  options: { matchEnded: boolean; actionCuesEnabled: boolean },
) {
  // A suppressed cue can still own a confirmed sound. Reuse its exact event,
  // never a projection from an earlier delivery or a coalesced action.
  const prepared = new Map<PublicGameEvent, ReturnType<typeof cueAction>>();
  const tagCounts = new Map<PublicGameEvent, number>();
  const rollProjection = turnStartRollProjection(input.events);
  const visual = !options.matchEnded && options.actionCuesEnabled
    ? collectActionCues(input, prepared, tagCounts, rollProjection) : [];
  // Finishing a tag decision rewrites the earlier trace overlay. It cannot
  // suppress the original trace sound when both events arrive together.
  const overlays = new Set(visual
    .filter(cue => cueOwnsAction(cue) && cue.traceTagOutcome?.pending !== false)
    .map(cue => cue.eventId));
  // Keep the sound with its event even if the overlay appears late,
  // coalesces several notices or is replaced.
  const ordered = new Map<MatchEventId, { sound: ActionSoundKind; soundCount: number }>();
  const cues = visual.map<OpponentActionCue>((cue) => {
    if (!cue.sound || actionCueGap(cue.sound) === undefined) return cue;
    const { sound, soundCount = 1, ...silent } = cue;
    // Independent turn-end receipts share an event id. Their count comes
    // from the public effects, before any presentation filters.
    if (cue.actionType !== TURN_END_TAG_FOLLOWUP && cue.actionType !== TURN_START_TAG_ROLL_FOLLOWUP)
      ordered.set(cue.eventId, { sound, soundCount });
    return silent;
  });
  const acceptsEvent = (event: PublicGameEvent) =>
    !breakCostReceiptProblem(event, {
      cardPresentationsById:
        input.contextByEventId?.[event.eventId]?.cardPresentationsById,
    });
  return {
    cues,
    damageImpacts: deriveDamageImpactCues(input),
    acceptsEvent,
    actionSound(event: PublicGameEvent) {
      if (!acceptsEvent(event)) return;
      const action = prepared.get(event) ?? cueAction(input, event);
      if (action.item.diagnostic) return;
      const receipts = turnEndTagResults(event);
      const roll = turnStartTagRollReceipts(event, input.contextByEventId?.[event.eventId]?.cardPresentationsById);
      const ownsReceived = roll.received && turnStartTagRollReceivedPresentation(event, roll.received, rollProjection.projection,
        input.events, input.contextByEventId?.[event.eventId]?.cardPresentationsById).bound;
      if (roll.hasResult) {
        const rejected = turnStartTagRollConflictAt(event, rollProjection.conflicts).effectIds;
        const count = [...roll.results].filter(([id, result]) => result.tags > 0 && !rejected.has(id)).length;
        if (count > 0) return { sound: "gain_tag" as const, soundCount: count };
      }
      if (receipts.size) {
        const count =
          tagCounts.get(event) ??
          turnTagGainCount(publicEffectItems(input, event, action), receipts);
        if (count > 0) return { sound: "gain_tag" as const, soundCount: count };
        if ([...receipts.values()].some(receipt => receipt.automatic))
          return { sound: "shield" as const, soundCount: 1 };
        if (action.sound === "gain_tag") return;
      }
      const confirmed = ordered.get(event.eventId);
      if (confirmed) return confirmed;
      if ((roll.hasResult || ownsReceived) && action.sound === "gain_tag") return;
      if (overlays.has(event.eventId)) return;
      const { sound, soundCount } = action;
      if (sound) return { sound, soundCount };
    },
  };
}

export function damagePresentation(
  cue: DamageImpactCue | null,
  access: PublicEventIdentity | undefined,
) {
  const inAccess = cue && access && samePublicEvent(cue, access);
  return {
    accessDamageImpact: inAccess ? cue : null,
    standaloneDamageImpact: inAccess ? null : cue,
  };
}
