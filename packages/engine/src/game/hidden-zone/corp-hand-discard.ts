import type { ChoiceOption, GameState } from "@netgrid/shared";
import { gainCreditsForCardImplementation } from "../card-implementation/card-effect-credit-gain";
import { definitionFor } from "../state/card-server-lookup";
import { discardHandCard } from "../state/zone-mutation";

export function assertIceDiscardCreditBonus(amount: number | undefined): void {
  if (amount !== undefined && (!Number.isSafeInteger(amount) || amount < 0))
    throw Error("corp_discard_credit_bonus_invalid");
}

/** Shared actual hand movement and once-per-batch reward; no installed trash. */
export function discardCorpHandBatch(
  state: GameState,
  sourceId: string,
  ids: readonly string[],
  iceDiscardCreditBonus: number | undefined,
) {
  assertIceDiscardCreditBonus(iceDiscardCreditBonus);
  let discardedIce = false;
  for (const id of ids) {
    const isIce = definitionFor(state, id).type === "ice";
    discardHandCard(state, "corp", id);
    discardedIce ||= isIce;
  }
  if (
    !discardedIce ||
    iceDiscardCreditBonus === undefined ||
    iceDiscardCreditBonus === 0
  )
    return { creditedAmount: 0, publicPayload: {} };
  return gainCreditsForCardImplementation(state, {
    side: "corp",
    amount: iceDiscardCreditBonus,
    sourceCardId: sourceId,
    sourceDefinitionId: definitionFor(state, sourceId).id,
    gainOrdinal: 1,
    kind: "standard",
    reason: "corp_hand_discard",
  });
}

/** Hand discard has no leave triggers. Each option certifies the same single
 * batch reward; selecting two qualifying options never adds their rewards.
 * Credit modifiers/replacements use execution, with unknown at a new choice. */
export function corpDiscardRewardMetadata(
  state: GameState,
  sourceId: string,
  cardId: string,
  amount: number,
): NonNullable<ChoiceOption["metadata"]> {
  const projected = structuredClone(state);
  delete projected.pendingChoice;
  delete projected.corpHandArchiveSequence;
  const gain = discardCorpHandBatch(projected, sourceId, [cardId], amount);
  return projected.pendingChoice
    ? { discardCreditGainUnknown: true }
    : { discardCreditGain: gain.creditedAmount };
}
