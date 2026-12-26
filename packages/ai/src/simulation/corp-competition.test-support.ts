import { classicFormatProfile, createDeckSnapshot } from "@netgrid/decks";
import { RUNTIME_CARDS } from "../ai-hints";
import { standardSnapshot } from "./rd-express.test-support";

export function iceOpening(
  suffix: number,
  threePoints: boolean | "two_incomes" = false,
) {
  const base = standardSnapshot("standard_corp_original_speed_v10");
  const profile = classicFormatProfile("unlimited");
  const corp = createDeckSnapshot(
    {
      ...base,
      deckId: "trial-fort",
      createdAt: "2026-12-19",
      updatedAt: "2026-12-19",
      cards: threePoints
        ? [
            { cardId: 402, quantity: 7 },
            { cardId: 449, quantity: 8 },
            ...(threePoints === "two_incomes"
              ? [
                  { cardId: 493, quantity: 15 },
                  { cardId: 502, quantity: 15 },
                ]
              : [{ cardId: 502, quantity: 30 }]),
          ]
        : [
            { cardId: 65, quantity: 10 },
            { cardId: 449, quantity: 12 },
            { cardId: 502, quantity: 23 },
          ],
    },
    { profile, cardsById: RUNTIME_CARDS, requireAiSupported: true },
    { rulesBaselineId: profile.rulesBaselineIds[0]! },
  );
  const seed = "ice-target-449-" + suffix;
  return {
    replayPolicy: "always",
    seed,
    matchId: seed,
    simulationRngSeed: seed + ":sim-rng",
    maxActions: 7,
    corpDifficulty: "hard",
    runnerDifficulty: "hard",
    rulesFormatId: "unlimited",
    agendaPointsToWin: 7,
    deckSnapshots: {
      corp,
      runner: standardSnapshot("standard_runner_rd_express"),
    },
  } as const;
}

export function developmentStart() {
  const seed = "corp-linear-full-dev01-synthetic-001";
  return {
    replayPolicy: "always",
    seed,
    matchId: seed,
    simulationRngSeed: seed + "-rng",
    corpDifficulty: "hard",
    runnerDifficulty: "hard",
    rulesFormatId: "unlimited",
    agendaPointsToWin: 7,
    deckSnapshots: {
      corp: standardSnapshot("standard_corp_original_speed_v10"),
      runner: standardSnapshot("standard_runner_rd_express"),
    },
  } as const;
}
