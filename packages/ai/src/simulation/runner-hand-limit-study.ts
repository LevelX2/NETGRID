import { classicFormatProfile, type DeckSnapshot } from "@netgrid/decks";
import {
  prepareFirstBloodSnapshot,
  type FirstBloodRules,
} from "../first-blood-facts";
import { handLimitAccess } from "../first-blood-hand-limit";
import type { HandLimitProbe } from "../runner/hand-development/hand-limit-access";
import type { AiDecisionInputWithDeckCapabilities } from "../runtime/ai-decision-input-types";

// Private, opt-in. Keep one preparation in the caller's match scope, outside
// both the transferable input job and the mutable planner checkpoint.
export function prepareRunnerHandLimitStudy(
  matchId: string,
  deck: DeckSnapshot,
  rules: { [K in keyof FirstBloodRules]: NonNullable<FirstBloodRules[K]> },
) {
  const { format, pool, agendaPointsToWin, traceRules } = rules;
  if (
    !matchId ||
    deck.side !== "runner" ||
    !deck.sourceDeckId ||
    deck.cardPoolVersion !== pool ||
    !classicFormatProfile(format).rulesBaselineIds.includes(
      deck.rulesBaselineId,
    )
  )
    throw Error("runner_hand_limit:deck_binding");
  const prepared = prepareFirstBloodSnapshot(deck, rules);
  if (prepared.status !== "ready")
    throw Error("runner_hand_limit:invalid_snapshot");
  const access = handLimitAccess(prepared.calculate());
  const {
    deckHash,
    deckSnapshotId,
    identityCardId,
    cardPoolSnapshotId,
    formatProfileVersion,
  } = deck;
  const cards = deck.cards.map(({ cardId, quantity }) => ({
    cardId,
    quantity,
  }));

  function read(input: AiDecisionInputWithDeckCapabilities) {
    const own = input.ownDeckSnapshot;
    const view = input.playerView;
    if (
      input.side !== "runner" ||
      view.side !== "runner" ||
      input.matchId !== matchId ||
      own?.side !== "runner" ||
      own.deckSnapshotId !== deckSnapshotId ||
      own.deckHash !== deckHash ||
      view.deckMetadata?.own.deckHash !== deckHash ||
      view.deckMetadata.own.identityCardId !== identityCardId ||
      view.deckMetadata.own.cardPoolSnapshotId !== cardPoolSnapshotId ||
      view.deckMetadata.own.formatProfileVersion !== formatProfileVersion ||
      view.deckMetadata.own.cardPoolVersion !== pool ||
      view.rulesFormatId !== format ||
      view.traceRulesProfile !== traceRules ||
      view.agendaPointsToWin !== agendaPointsToWin ||
      own.cards.length !== cards.length ||
      cards.some(
        (c, i) =>
          c.cardId !== own.cards[i]!.cardId ||
          c.quantity !== own.cards[i]!.quantity,
      )
    )
      throw Error("runner_hand_limit:input_binding");
    return structuredClone(access);
  }
  return {
    // Each decision gets a separate receipt. No reader ran if it stays empty.
    probe: (): HandLimitProbe => ({ read, observations: [] }),
  };
}
