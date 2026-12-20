import { describe, it, expect } from "vitest";
import { updateReminder } from "./ServerUpdate";
describe("server update notices", () => {
  it.each([
    [901, "planned"],
    [301, "planned"],
    [300, "five"],
    [61, "five"],
    [60, "one"],
    [1, "one"],
    [0, "waiting"],
    [-30, "waiting"],
  ] as const)("chooses a single notice at %i seconds", (seconds, expected) => {
    expect(updateReminder(seconds)).toBe(expected);
  });
});
