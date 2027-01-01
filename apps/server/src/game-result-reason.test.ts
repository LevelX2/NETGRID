import { describe, expect, it } from "vitest";
import { gameResultReason } from "./game-result-reason";

describe("gameResultReason", () => {
  it.each([
    ["card_effect", "corp", "card_effect"],
    ["obligation_debt_unpaid", "runner", "card_effect"],
    ["nevinyrral_left_play", "runner", "card_effect"],
    ["flatline", "corp", "flatline"],
    ["corp_deck_empty", "runner", "corp_deck_empty"],
    ["unknown", "corp", "unknown"],
  ] as const)("maps %s for a %s win to %s", (gameEndReason, winner, expected) => {
    expect(gameResultReason({ gameEndReason }, winner, 2, 3, 7)).toBe(expected);
  });

  it("keeps a draw and the agenda fallback for states without a reason", () => {
    expect(
      gameResultReason({ gameEndReason: "agenda_points" }, "draw", 7, 7, 7),
    ).toBe("draw");
    expect(gameResultReason({}, "runner", 7, 0, 7)).toBe("agenda_points");
  });
});
