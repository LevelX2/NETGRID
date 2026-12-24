import {
  isCardDefinitionId,
  MATCH_RANDOM_ALGORITHM,
  matchKeyedDigest,
  type CardDefinitionId,
  type CardInstanceId,
  type MatchRandomAlgorithm,
  type Side,
} from "@netgrid/shared";

type CardCopy = { side: Side; definitionId: CardDefinitionId; copy: number };

/**
 * Names the cards of one match.
 *
 * A player legitimately sees the instance of a card that was revealed or
 * accessed. In a match with a secret seed the name is therefore opaque: a
 * numbered rank in an order keyed by the seed. It states neither definition
 * nor number of copies, and it draws nothing from the recorded game randomness.
 *
 * Reproducible matches with a stated seed have no such secret. They keep the
 * readable key of side, definition and copy that analyses and fixtures use.
 */
export function createCardInstanceNaming(
  seed: string,
  algorithm: MatchRandomAlgorithm | undefined,
  cards: readonly CardCopy[],
): (side: Side, definitionId: CardDefinitionId, copy: number) => CardInstanceId {
  if (algorithm !== MATCH_RANDOM_ALGORITHM) return cardInstanceIdForCopy;
  const names = new Map(
    cards
      .map(({ side, definitionId, copy }) => {
        const key = cardInstanceIdForCopy(side, definitionId, copy);
        return {
          key,
          rank: matchKeyedDigest(
            seed,
            JSON.stringify([algorithm, "card_instance", key]),
          ),
        };
      })
      .sort((left, right) =>
        left.rank < right.rank ? -1 : left.rank > right.rank ? 1 : 0,
      )
      .map(
        ({ key }, index) =>
          [key, `c${index.toString(36).padStart(2, "0")}`] as const,
      ),
  );
  if (names.size !== cards.length)
    throw new Error("card_instance_name_not_unique");
  return (side, definitionId, copy) => {
    const name = names.get(cardInstanceIdForCopy(side, definitionId, copy));
    if (!name) throw new Error("card_instance_name_missing");
    return name;
  };
}

/** The readable key of a reproducible match. */
export function cardInstanceIdForCopy(
  side: Side,
  definitionId: CardDefinitionId,
  copy: number,
): CardInstanceId {
  const card = definitionId * 2 + (side === "corp" ? 1 : 0);
  const compact = card * 4 + Math.min(copy, 3);
  if (
    !isCardDefinitionId(definitionId) ||
    !Number.isSafeInteger(copy) ||
    copy < 0 ||
    !Number.isSafeInteger(compact)
  )
    throw new Error("Ungültige Kartenkopie bei der Instanzvergabe.");
  return copy <= 3
    ? `c${compact.toString(36)}`
    : `c${card.toString(36)}_${copy.toString(36)}`;
}
