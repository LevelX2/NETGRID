import { expect, it } from "vitest";
import { assertReplay, pick, ready } from "./fixture";

it.each([0, 1, 3])(
  "pays exactly three unreserved credits per actually removed point: %i",
  (amount) => {
    const f = ready();
    expect(f.opened.runner.clicks).toBe(f.state.runner.clicks - 1);
    expect(f.opened.runner.credits).toBe(f.state.runner.credits);
    expect(f.opened.pendingChoice?.options.map((o) => o.id)).toEqual([
      "amount_0",
      "amount_1",
      "amount_2",
      "amount_3",
    ]);
    expect(() => pick(f.opened, 4)).toThrow();
    const after = pick(f.opened, amount);
    expect(after.runner.credits).toBe(10 + 3 * amount);
    expect(after.corp.badPublicity).toBe(3 - amount);
    expect(after.pendingChoice).toBeUndefined();
    assertReplay(f.state, after);
  },
);

it("allows the zero case with no spurious pending choice", () => {
  const f = ready(0);
  expect(f.opened.pendingChoice).toBeUndefined();
  expect(f.opened.runner.credits).toBe(10);
  assertReplay(f.state, f.opened);
});
