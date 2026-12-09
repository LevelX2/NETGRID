import { expect, it } from "vitest";
import {
  configurableDeckCoverageCandidates,
  deckBreakerCoverage,
} from "./deck-breaker-coverage";
import { buildDeckStrategyProfile } from "./deck-doctrine-strategy";

it.each([1, 2, 3])(
  "assigns each configurable physical copy once: %i",
  (quantity) => {
    const profile = buildDeckStrategyProfile({
      deckSnapshotId: "configuration-capacity",
      side: "runner",
      cards: [{ cardId: 150, quantity }],
    });
    expect(
      profile.runnerProfile?.coverageProfile.configurationCapacity,
    ).toMatchObject({ copies: quantity, maximumSimultaneousTypes: quantity });
    const gaps = profile.strategyScores["runner.rig_first"]!.supportGaps;
    if (quantity < 3)
      expect(gaps).toContain("insufficient_simultaneous_breaker_coverage");
    else
      for (const gap of [
        "missing_wall_coverage",
        "missing_code_gate_coverage",
        "weak_sentry_coverage",
        "insufficient_simultaneous_breaker_coverage",
      ])
        expect(gaps).not.toContain(gap);
  },
);
it("combines fixed coverage with separate configurable copies and keeps one-copy capacity visible", () => {
  const profile = buildDeckStrategyProfile({
    deckSnapshotId: "fixed-plus-configurable",
    side: "runner",
    cards: [
      { cardId: 150, quantity: 2 },
      { cardId: 145, quantity: 1 },
    ],
  });
  expect(
    profile.runnerProfile?.coverageProfile.configurationCapacity
      ?.maximumSimultaneousTypes,
  ).toBe(3);
  expect(profile.strategyScores["runner.rig_first"]!.supportGaps).not.toContain(
    "insufficient_simultaneous_breaker_coverage",
  );
});
it("does not assign a restricted source or reuse one copy for three modes", () => {
  const source = {
    quantity: 1,
    accessBreakerCoverageBlocked: false,
    functionSignals: [],
    configurableCoverageCandidates: ["wall", "code_gate", "sentry"] as const,
  };
  expect(deckBreakerCoverage([source])).toMatchObject({
    maximumSimultaneousTypes: 1,
    insufficientSimultaneousCopies: true,
  });
  expect(
    deckBreakerCoverage([{ ...source, accessBreakerCoverageBlocked: true }]),
  ).toMatchObject({ maximumSimultaneousTypes: 0, configurableCopies: 0 });
  expect(() => deckBreakerCoverage([{ ...source, quantity: 1.5 }])).toThrow(
    "Invalid deck breaker copy count",
  );
});

it("preserves actual missing types when every configurable copy has only the same narrow choice", () => {
  expect(
    deckBreakerCoverage([
      {
        quantity: 3,
        accessBreakerCoverageBlocked: false,
        functionSignals: [],
        configurableCoverageCandidates: ["wall"],
      },
    ]),
  ).toMatchObject({
    maximumSimultaneousTypes: 1,
    missingTypes: ["code_gate", "sentry"],
    insufficientSimultaneousCopies: false,
  });
});

it("requires the candidate facts for declared configurable coverage", () => {
  expect(() =>
    configurableDeckCoverageCandidates({ configurableCoverage: true }),
  ).toThrow("Missing configurable deck coverage candidates");
});
