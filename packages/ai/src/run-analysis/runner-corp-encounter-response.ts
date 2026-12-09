import type { VisibleCard } from "@netgrid/shared";

/** Public alternatives on top of the fort's ordinary path. The responses are
 * free to compose, and taking a wear counter may make an encounter cheaper. */
export function runnerCorpEncounterResponsePaths(
  ice: readonly VisibleCard[],
): VisibleCard[][] {
  const augmented = ice.flatMap((card, index) => {
    const quote = card.runnerFutureEncounterAugmentation;
    return quote
      ? [
          {
            index,
            card: {
              ...card,
              strength: quote.effectiveStrength,
              effectiveRunQuote: quote,
            },
          },
        ]
      : [];
  });
  const individual = augmented.map(({ index, card }) =>
    ice.map((iceCard, iceIndex) => (iceIndex === index ? card : iceCard)),
  );
  if (augmented.length <= 1) return individual;
  const combined = ice.slice();
  for (const { index, card } of augmented) combined[index] = card;
  return [...individual, combined];
}
