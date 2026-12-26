import type { GameState, ImminentEvent, LegalAction } from "@netgrid/shared";
import {
  createDamageImminentEvent,
  damageResolutionId,
  resolveDamageImminentEvent,
} from "./damage-event-resolution";
import {
  FIRST_DAMAGE_DRAW_SOURCE,
  openFirstDamageReward,
} from "./first-damage-rewards";
import { definitionFor, numberPayload, type DamageSummary } from "./damage-runtime-context";

type Reaction = NonNullable<
  GameState["pendingTagDamageReactions"]
>["remaining"][number];

const deferredQuotes = new WeakSet<GameState>();
/** Synchronous, clone-local projection boundary. No runtime/replay flag exists. */
export function withDeferredTagDamageQuote<T>(
  state: GameState,
  run: () => T,
): T {
  if (deferredQuotes.has(state))
    throw Error("tag_damage_quote_scope_reentered");
  deferredQuotes.add(state);
  try {
    return run();
  } finally {
    deferredQuotes.delete(state);
  }
}

export function tagDamageReactionEvent(
  state: GameState,
  reaction: Reaction,
): ImminentEvent {
  const event = createDamageImminentEvent(state, {
    damageId: damageResolutionId(
      state,
      reaction.sourceCardId,
      "first_runner_tag",
    ),
    damageType: reaction.damageType,
    amount: reaction.amount,
    source: `scored_agenda:${reaction.sourceCardId}`,
    randomSource: ["c", reaction.sourceDefinitionId],
  });
  event.source = {
    kind: "card",
    instanceId: reaction.sourceCardId,
    definitionId: reaction.sourceDefinitionId,
  };
  return event;
}

function publish(
  state: GameState,
  action: LegalAction,
  reaction: Reaction,
  summary?: DamageSummary,
  replaced = false,
): void {
  action.resolvedEffects = [
    ...(action.resolvedEffects ?? []),
    {
      effectId: `tag_damage:${state.stateVersion}:${reaction.sourceCardId}:${summary ? "resolved" : "pending"}`,
      kind: summary ? "damage" : "damage_pending",
      visibility: "public",
      side: "runner",
      sourceCardInstanceId: reaction.sourceCardId,
      sourceDefinitionId: reaction.sourceDefinitionId,
      sourceTitle: definitionFor(state, reaction.sourceCardId).title,
      damageType: reaction.damageType,
      amount: summary?.amount ?? reaction.amount,
      reason: replaced
        ? "first_runner_tag_damage_replaced"
        : summary
          ? "first_runner_tag_damage"
          : "first_runner_tag_damage_pending",
      ...(summary
        ? { cardsTrashed: summary.cardsTrashed, flatline: summary.flatline }
        : {}),
    },
  ];
}

/** Park only the caller that earned this reward, never a draw already
 * resolving a different first hit (notably a run-start marker). */
function awaitReward(state: GameState, reaction: Reaction, damageId: unknown) {
  const reward = state.pendingFirstDamageRewards;
  if (!reward || reward.damageId !== damageId) return false;
  const {
    pendingAddTagContinuation: continuation,
    runnerDrawSequence: draw,
    pendingRunTagReceiptRemoval: removal,
  } = state;
  reward.returnTo =
    continuation?.kind === "runner_draw_tax" ? "draw_tax_damage" : "tag_damage";
  reward.tagReturn = {
    callerKind: continuation?.kind ?? "none",
    sourceCardId: reaction.sourceCardId,
    remaining: state.pendingTagDamageReactions!.remaining,
    ...(continuation ? { continuation } : {}),
    ...(draw ? { draw } : {}),
    ...(removal ? { removal } : {}),
  };
  delete state.pendingTagDamageReactions;
  delete state.pendingAddTagContinuation;
  delete state.runnerDrawSequence;
  delete state.pendingRunTagReceiptRemoval;
  openFirstDamageReward(state);
  return true;
}

/** Runs between actual tag receipt and its paid continuation. Each copy owns a
 * separate ordinary damage window; only its completion advances the queue. */
export function resolveTagDamageReactions(
  state: GameState,
  action: LegalAction,
  openWindow: (
    state: GameState,
    event: ImminentEvent,
    action: LegalAction,
  ) => boolean,
): boolean {
  const pending = state.pendingTagDamageReactions;
  if (!pending) return false;
  if (deferredQuotes.has(state)) return true;
  if (
    (state.pendingChoice &&
      state.pendingChoice.source !== FIRST_DAMAGE_DRAW_SOURCE) ||
    state.imminentEvent ||
    state.eventModificationWindow ||
    state.replacementWindow
  )
    return true;
  if (pending.resolving) {
    const payload = action.payload ?? {};
    if (
      payload.damageResolved !== true &&
      payload.replacementOutcome !== "replaced"
    )
      throw Error("tag_damage_resolution_outcome_missing");
    const amount = payload.damageResolved === true ? payload.damageAmount : 0;
    const cardsTrashed =
      payload.damageResolved === true ? payload.cardsTrashed : 0;
    if (
      typeof amount !== "number" ||
      !Number.isSafeInteger(amount) ||
      amount < 0 ||
      typeof cardsTrashed !== "number" ||
      !Number.isSafeInteger(cardsTrashed) ||
      cardsTrashed < 0
    )
      throw Error("tag_damage_resolution_summary_invalid");
    publish(
      state,
      action,
      pending.resolving,
      {
        damageType: pending.resolving.damageType,
        amount,
        cardsTrashed,
        flatline: payload.flatline === true,
      },
      payload.replacementOutcome === "replaced",
    );
    const resolved = pending.resolving;
    delete pending.resolving;
    if (awaitReward(state, resolved, resolved.damageId)) return true;
  }
  while (pending.remaining.length && !state.winner) {
    const reaction = pending.remaining.shift()!;
    const event = tagDamageReactionEvent(state, reaction);
    if (openWindow(state, event, action)) {
      const damageId = event.payload.damageId;
      if (typeof damageId !== "string") throw Error("tag_damage_id_missing");
      pending.resolving = { ...reaction, damageId, amount: numberPayload(event, "amount") };
      publish(state, action, reaction);
      return true;
    }
    publish(state, action, reaction, resolveDamageImminentEvent(state, event));
    if (awaitReward(state, reaction, event.payload.damageId)) return true;
  }
  delete state.pendingTagDamageReactions;
  if (state.winner) {
    // The receipt's suspended work cannot resume after a terminal packet.
    delete state.pendingAddTagContinuation;
    delete state.tagAvoidanceDrawFrames;
    delete state.runnerDrawSequence;
  }
  return false;
}
