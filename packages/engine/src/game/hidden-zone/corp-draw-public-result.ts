import type {
  CorpDrawContinuation,
  CorpDrawCompletionReceipt,
  GameState,
  LegalAction,
  PublicEventPayload,
} from "@netgrid/shared";
import { resolvedDrawCardsEffect } from "../../ability-engine/effect-families/draw-effects";
import { drawCorpCards } from "../state/draw-random";
import { definitionFor } from "../state/card-server-lookup";
type Result = Extract<CorpDrawContinuation, { kind: "public_draw_result" }>;
type Source = Pick<Result, "sourceCardId" | "sourceDefinitionId" | "afterDraw">;
type Report = Omit<Result, "kind" | "transactionId">;

export function appendCorpDrawResult(
  state: GameState,
  action: LegalAction,
  result: Report,
) {
  const definition = definitionFor(state, result.sourceCardId);
  if (definition.id !== result.sourceDefinitionId)
    throw Error("corp_draw_result_source_unbound");
  if (result.afterDraw || action.payload?.strategicPlanningGroupChoiceResolved ||
      (!state.winner && state.corpHandArchiveSequence?.kind === "draw_discard"))
    action.payload = { ...action.payload, corpDrawResultEffectId: action.resolvedEffects?.length ?? 0 };
  action.resolvedEffects = [
    ...(action.resolvedEffects ?? []),
    resolvedDrawCardsEffect({
      effectId: result.effectId,
      side: "corp",
      amount: result.drawnCount,
      reason: "card_resolver",
      sourceDefinitionId: definition.id,
      sourceTitle: definition.title,
    }),
  ];
}

/** Observe actual native movement. A replacement keeps its receipt until disposition. */
export function drawCorpCardsForAction(
  state: GameState,
  action: LegalAction,
  amount: number,
  source: Source,
): number {
  const before = state.corp.hq.length;
  const replacement = drawCorpCards(state, amount);
  if (state.winner && replacement !== undefined)
    action.payload = { ...action.payload, drawReplacementSourceDefinitionId: replacement };
  const result: Report = {
    ...source,
    effectId: `corp_draw.${source.sourceCardId}.${state.stateVersion + 1}`,
    drawnCount: state.pendingCorpDraw
      ? state.pendingCorpDraw.drawnCardIds.length
      : state.corp.hq.length - before,
  };
  if (state.pendingCorpDraw) {
    if (state.pendingCorpDraw.continuation)
      throw Error("corp_draw_result_continuation_occupied");
    state.pendingCorpDraw.continuation = {
      kind: "public_draw_result",
      ...result,
      transactionId: state.pendingCorpDraw.transactionId,
    };
  } else appendCorpDrawResult(state, action, result);
  return result.drawnCount;
}

export function completeCorpDrawPublicResult(
  state: GameState,
  action: LegalAction,
  result: Result,
  receipt: CorpDrawCompletionReceipt,
): void {
  if (
    state.pendingCorpDraw ||
    !Number.isSafeInteger(receipt.transactionId) ||
    receipt.transactionId <= 0 ||
    !Number.isSafeInteger(receipt.drawnCount) ||
    receipt.drawnCount < 0 ||
    receipt.transactionId !== result.transactionId ||
    receipt.drawnCount !== result.drawnCount
  )
    throw Error("corp_draw_result_receipt_unbound");
  appendCorpDrawResult(state, action, result);
}

/** Public progress comes from the actual transaction, without its drawn identities. */
export function pendingCorpDrawPublicResultContext(
  state: GameState,
): Pick<PublicEventPayload, "corpDrawChoiceOpened"> {
  const draw = state.pendingCorpDraw;
  if (!draw) return {};
  const sourceDefinitionId = draw.replacementSourceDefinitionId;
  const count = draw.drawnCardIds.length, base = draw.baseDrawCount;
  if (!sourceDefinitionId || !draw.replacementSourceCardInstanceId ||
      definitionFor(state, draw.replacementSourceCardInstanceId).id !== sourceDefinitionId)
    throw Error("corp_draw_replacement_source_missing");
  const result = draw.continuation;
  const opened = { sourceDefinitionId, base, count };
  if (result?.kind !== "public_draw_result") return { corpDrawChoiceOpened: opened };
  if (result.transactionId !== draw.transactionId || result.drawnCount !== count ||
      definitionFor(state, result.sourceCardId).id !== result.sourceDefinitionId)
    throw Error("corp_draw_pending_result_unbound");
  return { corpDrawChoiceOpened: { ...opened, drawSourceDefinitionId: result.sourceDefinitionId } };
}
