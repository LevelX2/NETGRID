import type {
  CorpDrawContinuation,
  CorpDrawCompletionReceipt,
  GameState,
  LegalAction,
} from "@netgrid/shared";
import { resolvedDrawCardsEffect } from "../../ability-engine/effect-families/draw-effects";
import { drawCorpCards } from "../state/draw-random";
import { definitionFor } from "../state/card-server-lookup";
type Result = Extract<CorpDrawContinuation, { kind: "public_draw_result" }>;
type Source = Pick<Result, "sourceCardId" | "sourceDefinitionId">;
type Report = Omit<Result, "kind" | "transactionId">;

export function appendCorpDrawResult(
  state: GameState,
  action: LegalAction,
  result: Report,
) {
  const definition = definitionFor(state, result.sourceCardId);
  if (definition.id !== result.sourceDefinitionId)
    throw Error("corp_draw_result_source_unbound");
  if (action.payload?.strategicPlanningGroupChoiceResolved || state.corpHandArchiveSequence?.kind === "draw_discard")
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
): void {
  const before = state.corp.hq.length;
  drawCorpCards(state, amount);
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
): Record<string, string | number> {
  const transaction = state.pendingCorpDraw,
    result = transaction?.continuation;
  if (!transaction || result?.kind !== "public_draw_result") return {};
  if (
    result.transactionId !== transaction.transactionId ||
    result.drawnCount !== transaction.drawnCardIds.length ||
    definitionFor(state, result.sourceCardId).id !== result.sourceDefinitionId
  )
    throw Error("corp_draw_pending_result_unbound");
  return {
    corpDrawResultStatus: "awaiting_choice",
    corpDrawResultSourceDefinitionId: result.sourceDefinitionId,
    corpDrawResultCount: transaction.drawnCardIds.length,
  };
}
