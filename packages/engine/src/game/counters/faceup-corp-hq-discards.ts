import type {
  CardInstance,
  GameState,
  PublicEventPayload,
  PurgeableRunnerVirusCounterType,
} from "@netgrid/shared";
import { CARD_IMPLEMENTATIONS } from "../../card-implementations/registry";

type Receipt = NonNullable<PublicEventPayload["faceupCorpHqDiscards"]>[number];

// Only the authoritative discard mutation records this result. The action's
// temporary state object carries the observation to event construction, never
// a hidden selection, card instance ID, use of a general Archives move, or a
// second piece of persisted game state. Replay independently repeats the move.
const receipts = new WeakMap<GameState, Receipt[]>();
const revealRules = CARD_IMPLEMENTATIONS.flatMap((card) => {
  const virus = card.virusCounter;
  return virus?.continuousEffect?.kind ===
    "reveal_corp_hq_discards_at_threshold" &&
    virus.addOnSuccessfulRun?.counterScope.kind === "shared_corp_pool"
    ? [
        {
          sourceDefinitionId: card.cardDefinitionId,
          counterType: virus.counterKind as PurgeableRunnerVirusCounterType,
          threshold: virus.continuousEffect.threshold,
        },
      ]
    : [];
});

export function corpHqDiscardReveal(state: GameState) {
  const pool = state.purgeableRunnerVirusCounters?.corp;
  return (
    pool &&
    revealRules.find(
      ({ counterType, threshold }) => (pool[counterType] ?? 0) >= threshold,
    )
  );
}

export function recordPublicCorpHqDiscard(
  state: GameState,
  card: CardInstance,
  { sourceDefinitionId }: Pick<Receipt, "sourceDefinitionId">,
): void {
  if (
    !card.faceup ||
    card.zone.side !== "corp" ||
    card.zone.zone !== "archives"
  )
    throw Error("faceup_corp_hq_discard_not_in_archives");
  const prior = receipts.get(state);
  const receipt = {
    sourceDefinitionId,
    discardedDefinitionId: card.definitionId,
  };
  if (prior) prior.push(receipt);
  else receipts.set(state, [receipt]);
}

export function publicCorpHqDiscardReceipts(
  state: GameState,
): Pick<PublicEventPayload, "faceupCorpHqDiscards"> {
  const actual = receipts.get(state);
  return actual?.length ? { faceupCorpHqDiscards: actual.slice() } : {};
}

/** A fully validated staged payment may now publish the actual HQ discard. */
export function carryPublicCorpHqDiscardReceipts(staged:GameState, state:GameState):void {
  const added=receipts.get(staged);
  if (!added?.length) return;
  receipts.delete(staged);
  const existing=receipts.get(state);
  if(existing) existing.push(...added);
  else receipts.set(state,added);
}
