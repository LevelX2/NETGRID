import { DEMO_DECKS, MATCH_RANDOM_ALGORITHM } from "@netgrid/shared";
import { describe, expect, it } from "vitest";
import { createGame } from "../../index";
import { cardInstanceIdForCopy } from "./card-instance-id";

const SECRET_A = "a".repeat(64);
const SECRET_B = "b".repeat(64);

const newGame = (seed: string, secret: boolean) =>
  createGame({
    matchId: "card-names",
    seed,
    runnerDeck: DEMO_DECKS.demo_runner_008,
    corpDeck: DEMO_DECKS.demo_corp_008,
    ...(secret ? { randomAlgorithm: MATCH_RANDOM_ALGORITHM } : {}),
  });
const definitions = (game: ReturnType<typeof newGame>) =>
  Object.fromEntries(
    Object.values(game.cardInstances).map((card) => [
      card.instanceId,
      card.definitionId,
    ]),
  );

describe("card instance names", () => {
  it("say nothing about the card in a match with a secret seed", () => {
    const first = newGame(SECRET_A, true);
    const second = newGame(SECRET_B, true);
    const names = Object.keys(first.cardInstances);
    // Both matches use the same names, and mostly for different cards.
    expect(new Set(names)).toEqual(new Set(Object.keys(second.cardInstances)));
    const other = definitions(second);
    const equal = Object.entries(definitions(first)).filter(
      ([id, definition]) => other[id] === definition,
    );
    expect(equal.length).toBeLessThan(names.length / 3);
  });

  it("repeat for the same seed and draw nothing from the game randomness", () => {
    const first = newGame(SECRET_A, true);
    expect(newGame(SECRET_A, true)).toEqual(first);
    const readable = newGame(SECRET_A, false);
    expect(first.randomDrawRecords.length).toBe(readable.randomDrawRecords.length);
  });

  it("keep the readable key in a reproducible match", () => {
    const game = newGame("stated-seed", false);
    for (const card of Object.values(game.cardInstances))
      expect(
        [0, 1, 2, 3].map((copy) =>
          cardInstanceIdForCopy(card.owner, card.definitionId, copy),
        ),
      ).toContain(card.instanceId);
  });
});
