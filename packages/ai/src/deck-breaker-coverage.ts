import type {
  AiHintBreakerProfile,
  KnownHintBreakerCoverage,
} from "./hint-ontology";

/** Configurable metadata is mandatory when its capability is declared. */
export function configurableDeckCoverageCandidates(
  profile: AiHintBreakerProfile | undefined,
) {
  if (!profile?.configurableCoverage) return undefined;
  if (!profile.coverageCandidates?.length)
    throw new Error("Missing configurable deck coverage candidates", {
      cause: {
        code: "missing_configurable_deck_coverage_candidates",
        owner: "ai.deck-breaker-coverage",
      },
    });
  return profile.coverageCandidates;
}

const kinds = ["wall", "code_gate", "sentry"] as const;
export type DeckBreakerType = (typeof kinds)[number];

/** Static deck supply, not installed coverage or a quoted payable run path. */
export function deckBreakerCoverage(
  cards: readonly {
    quantity: number;
    accessBreakerCoverageBlocked: boolean;
    functionSignals: readonly string[];
    configurableCoverageCandidates?: readonly KnownHintBreakerCoverage[];
  }[],
) {
  const usable = cards.filter(
    (c) => !c.accessBreakerCoverageBlocked && c.quantity > 0,
  );
  for (const card of usable)
    if (!Number.isSafeInteger(card.quantity))
      throw new Error("Invalid deck breaker copy count", {
        cause: {
          code: "invalid_deck_breaker_copy_count",
          owner: "ai.deck-breaker-coverage",
          quantity: card.quantity,
        },
      });
  const fixedCounts = Object.fromEntries(
    kinds.map((kind) => [
      kind,
      usable.reduce(
        (n, c) =>
          n +
          (c.functionSignals.includes("breaker.universal") ||
          c.functionSignals.includes(`breaker.${kind}`)
            ? c.quantity
            : 0),
        0,
      ),
    ]),
  ) as Record<DeckBreakerType, number>;
  const configurable = usable
    .map((card) => ({
      quantity: card.quantity,
      choices: kinds.filter((kind) =>
        card.configurableCoverageCandidates?.includes(kind),
      ),
    }))
    .filter((c) => c.choices.length > 0);
  const fixedMask = kinds.reduce(
    (mask, kind, index) => mask | (fixedCounts[kind] > 0 ? 1 << index : 0),
    0,
  );
  let possible = new Set([fixedMask]);
  // At most eight masks and three relevant copies: one configurable copy fills
  // one type, while a genuine universal source supplies all its printed types.
  for (const source of configurable)
    for (let copy = 0; copy < Math.min(3, source.quantity); copy++) {
      const next = new Set(possible);
      for (const mask of possible)
        for (const kind of source.choices)
          next.add(mask | (1 << kinds.indexOf(kind)));
      possible = next;
    }
  const maximumSimultaneousTypes = Math.max(
    ...[...possible].map(
      (mask) => kinds.filter((_, index) => (mask & (1 << index)) !== 0).length,
    ),
  );
  const availableTypes = kinds.filter((kind) =>
    configurable.some((c) => c.choices.includes(kind)),
  );
  const missingTypes = kinds.filter(
    (kind) => fixedCounts[kind] === 0 && !availableTypes.includes(kind),
  );
  return {
    fixedCounts,
    maximumSimultaneousTypes,
    missingTypes,
    configurableCopies: configurable.reduce((n, c) => n + c.quantity, 0),
    availableTypes,
    insufficientSimultaneousCopies:
      maximumSimultaneousTypes < 3 && missingTypes.length === 0,
  };
}
