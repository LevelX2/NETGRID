import { expect } from "vitest";
import { classicFormatProfile, createDeckSnapshot } from "@netgrid/decks";
import { RUNTIME_CARDS } from "../ai-hints";
import {
  simulateAiGame,
  evaluateDeterministicCorpStrategy,
  type CorpStrategyBatch,
  type CorpStrategyExperiment,
} from "../simulation";
import { standardSnapshot } from "./rd-express.test-support";
import {
  simulateCorpProbe,
  type CorpProbeOpening,
} from "./corp-probe-opening.test-support";

export function deck(id: string) {
  const d = standardSnapshot(id),
    profile = classicFormatProfile("unlimited");
  return createDeckSnapshot(
    {
      ...d,
      deckId: d.sourceDeckId,
      createdAt: "2026-12-13",
      updatedAt: "2026-12-13",
    },
    { profile, cardsById: RUNTIME_CARDS, requireAiSupported: true },
    { rulesBaselineId: profile.rulesBaselineIds[0]! },
  );
}

// Controlled counterpart: Systematic Layoffs now correctly accelerates the
// agendas held in HQ. The intended earlier-install tie requires no such
// operation. Use a recovery operation inactive on turn one. With Fetch
// 4.0.1 at R&D the free opening leaves both copies in HQ, but the
// installation must justify extra exposure. Filter isolates equal risk.
export function openingDeck(rdIce: 455 | 456) {
  const historical = deck("standard_corp_trq10_a3_2");
  const profile = classicFormatProfile("unlimited");
  return createDeckSnapshot(
    {
      ...historical,
      deckId: historical.sourceDeckId + "-no-score-acceleration-" + rdIce,
      cards: historical.cards.map((entry) =>
        entry.cardId === 516
          ? { ...entry, cardId: 515 }
          : entry.cardId === 456
            ? { ...entry, cardId: rdIce }
            : entry,
      ),
      createdAt: "2026-12-13",
      updatedAt: "2026-12-13",
    },
    { profile, cardsById: RUNTIME_CARDS, requireAiSupported: true },
    { rulesBaselineId: profile.rulesBaselineIds[0]! },
  );
}

export const seed = "34c3d4545fb0ef9ea4ce54ed6f1e92a0";
export const setup = {
  seed,
  simulationRngSeed: seed + ":sim-rng",
  matchId: "corp-strategic-choice-test",
  maxActions: 10,
  corpDifficulty: "hard",
  runnerDifficulty: "hard",
  rulesFormatId: "unlimited",
  deckSnapshots: {
    corp: deck("standard_corp_universal_fast_advance"),
    runner: deck("standard_classic_runner_prep_economy_pressure_2026_07_01"),
  },
} as const;

export function run(
  experiment?: CorpStrategyExperiment,
  initial: string = seed,
  deckSnapshots = setup.deckSnapshots,
  maxActions: number = setup.maxActions,
  opening?: CorpProbeOpening,
) {
  const batches: CorpStrategyBatch[] = [];
  const config = {
    ...setup,
    maxActions,
    deckSnapshots,
    seed: initial,
    simulationRngSeed: initial + ":sim-rng",
    ...(experiment ? { corpStrategyExperiment: experiment } : {}),
    corpStrategyCapture: (b: CorpStrategyBatch) => batches.push(b),
  };
  const game = opening
    ? simulateCorpProbe(config, opening)
    : simulateAiGame({ ...config, replayPolicy: "always" });
  expect(game.replayOk).toBe(true);
  expect(game.errors).toEqual([]);
  expect(batches).toHaveLength(1);
  const batch = batches[0]!;
  const choices = batch.windows.flatMap(
    (w) => w.domain?.search.strategicChoice ?? [],
  );
  return { batch, choices, game };
}

export const followUp = {
  mode: "evaluate",
  scope: "portfolio",
  positionPlanning: true,
  purposeCredits: true,
  continuation: "bind",
  evaluate: evaluateDeterministicCorpStrategy,
} as const;

export const receipts = {
  ...followUp,
  followUpOffers: true,
  resolveTies: true,
  incomeActions: true,
} as const;

export const measuredConfig = {
  ...receipts,
  earlyDefense: true,
  defenseVariants: true,
  planReview: true,
  goalPressure: true,
  explainDecisions: true,
} as const;
