import type { CardEffectFamilyInput } from "./family-runtime";
import { projectedDrawAmount } from "../corp-installed-draw-condition";
import type { ResolvedGameEffect, Side } from "@netgrid/shared";

/** Ordinary effects and draw continuations publish the same observed count record. */
export function resolvedDrawCardsEffect(input: {
  effectId: string;
  side: Side;
  amount: number;
  reason: string;
  sourceDefinitionId?: number;
  sourceTitle?: string;
}): ResolvedGameEffect {
  if (!Number.isSafeInteger(input.amount) || input.amount < 0)
    throw Error("draw_result_count_invalid");
  return {
    effectId: input.effectId,
    kind: "draw_cards",
    visibility: "public",
    side: input.side,
    amount: input.amount,
    reason: input.reason,
    ...(input.sourceDefinitionId !== undefined
      ? { sourceDefinitionId: input.sourceDefinitionId }
      : {}),
    ...(input.sourceTitle !== undefined
      ? { sourceTitle: input.sourceTitle }
      : {}),
  };
}

export function executeDrawEffect(input: CardEffectFamilyInput): boolean {
  const {
    state,
    context,
    effect,
    index,
    publicPayload,
    resolvedEffects,
    runtime,
  } = input;

  if (effect.kind === "runner_discard_then_corp_match") {
    runtime.assertPositiveIntegerAmount(effect.kind, effect.maximum);
    runtime.assertHiddenInfoBarrierVisibility(effect.kind, effect.visibility);
    if (!context.startMatchedHandDiscard)
      throw Error("matched_hand_discard_context_missing");
    context.startMatchedHandDiscard(effect.maximum);
    return true;
  }
  if (effect.kind === "discard_from_grip") {
    runtime.assertPositiveIntegerAmount("discard_from_grip", effect.amount);
    runtime.assertHiddenInfoBarrierVisibility(
      "discard_from_grip",
      effect.visibility,
    );
    if (!context.discardFromGrip)
      throw Error("discard_from_grip_execution_context_missing");
    runtime.mergePublicPayload(
      publicPayload,
      context.discardFromGrip(effect.amount).publicPayload,
    );
    return true;
  }
  if (effect.kind !== "draw_cards") return false;

  runtime.assertPositiveIntegerAmount("draw_cards", effect.amount);
  runtime.assertPublicVisibility("draw_cards", effect.visibility);
  if (!context.drawCards)
    throw new Error(
      "draw_cards effect requires a drawCards execution context.",
    );
  const side = runtime.recipientSide(context, effect.recipient);
  if (
    effect.deckEnd !== undefined &&
    (effect.deckEnd !== "bottom" || side !== "corp")
  )
    throw Error("unsupported_draw_deck_end");
  const amount = projectedDrawAmount(state, context.controller, effect);
  if (amount === 0) return true;
  const drawResult = context.drawCards(side, amount, effect.deckEnd);
  runtime.mergePublicPayload(publicPayload, drawResult.publicPayload);
  if (side === "runner" && state.runnerDrawSequence) {
    if (context.sourceDefinitionId === undefined) throw Error("runner_draw_public_source_missing");
    state.runnerDrawSequence.publicDrawSource = context.sourceDefinitionId;
    if (drawResult.drawnCount === 0) return true;
  }
  if (effect.deckEnd === "bottom" && drawResult.drawnCount > 0)
    publicPayload.corpDrawFromBottom = true;
  const receipt = resolvedDrawCardsEffect({
    effectId: runtime.publicEffectId(context, index, "draw_cards"),
    side,
    amount: drawResult.drawnCount,
    reason: runtime.effectReason(context),
    ...(context.sourceDefinitionId ? { sourceDefinitionId: context.sourceDefinitionId } : {}),
    ...(context.sourceTitle ? { sourceTitle: context.sourceTitle } : {}),
  });
  if (side === "corp" && state.pendingCorpDraw) receipt.awaitingCorpDrawChoice = true;
  resolvedEffects.push(receipt);
  return true;
}
