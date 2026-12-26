import type {
  PublicEventPayload,
  PublicResolvedGameEffect,
} from "@netgrid/shared";

/** The optional action uses end_turn but returns to the Runner action phase. */
export function endTurnSourceTrash(p: PublicEventPayload) {
  if (
    p.actionType !== "end_turn" ||
    p.nextTurnSide ||
    p.sourceTrashed !== true ||
    p.sourceDefinitionId === undefined
  )
    return;
  return p.resolvedEffects?.find(
    (effect) =>
      effect.kind === "trash_source" &&
      effect.reason === "end_of_turn" &&
      effect.visibility === "public" &&
      effect.side === p.actor &&
      effect.sourceDefinitionId === p.sourceDefinitionId,
  );
}

export function leavePlayPayment(effect: PublicResolvedGameEffect) {
  const { amount, paidCredits, gameLost, winner, side } = effect;
  if (
    effect.reason !== "source_left_play" ||
    !side ||
    !effect.sourceDefinitionId ||
    amount === undefined ||
    !Number.isSafeInteger(amount) ||
    amount <= 0 ||
    typeof gameLost !== "boolean" ||
    (gameLost
      ? paidCredits !== 0 || winner !== (side === "runner" ? "corp" : "runner")
      : paidCredits !== amount || winner !== undefined)
  )
    throw Error("chronicle_leave_play_payment_invalid");
  return { amount, paid: gameLost ? 0 : amount, lost: gameLost };
}
