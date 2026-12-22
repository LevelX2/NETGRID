import { aiVariationKey } from "@netgrid/shared";

/** Recorded inputs keep the match seed and event hashes they were captured
 * with. This copy follows the current contract; the files stay unchanged.
 * Everything around the inputs, including Engine states, is copied as is. */
export function currentStoredAiInputs<Stored>(stored: Stored): Stored {
  const copy = structuredClone(stored);
  convert(copy);
  return copy;
}

function convert(value: unknown): void {
  if (typeof value !== "object" || value === null) return;
  if (isStoredInput(value)) {
    const { seed } = value;
    delete value.seed;
    value.variationKey = aiVariationKey(seed!);
    for (const event of [
      ...(value.eventTail ?? []),
      ...(value.playerView.publicEvents ?? []),
    ])
      delete event.stateHashAfter;
    return;
  }
  for (const child of Object.values(value)) convert(child);
}

type StoredEvent = { stateHashAfter?: string };
type StoredInput = {
  seed?: string;
  variationKey?: string;
  eventTail?: StoredEvent[];
  playerView: { publicEvents?: StoredEvent[] };
};

function isStoredInput(value: object): value is StoredInput {
  return "playerView" in value && "legalActions" in value && "seed" in value;
}
