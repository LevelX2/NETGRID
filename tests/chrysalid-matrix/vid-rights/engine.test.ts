import { expect, it } from "vitest";
import { apply, assertReplay, offer, pick, ready } from "./fixture";

it.each([0, 1, 3])(
  "pays exactly three unreserved credits per actually removed point: %i",
  (amount) => {
    const f = ready();
    expect(f.opened.runner.clicks).toBe(f.state.runner.clicks - 1);
    expect(f.opened.runner.credits).toBe(f.state.runner.credits);
    expect(f.opened.pendingChoice?.options.map((o) => o.value).sort()).toEqual([
      0, 1, 2, 3,
    ]);
    expect(() => pick(f.opened, 4)).toThrow();
    const selected = f.opened.pendingChoice!.options.find(
      (o) => o.value === amount,
    )!;
    const after = apply(
      f.opened,
      offer(f.opened, "runner", (a) => a.type === "resolve_choice"),
      {
        choiceId: f.opened.pendingChoice!.choiceId,
        selectedOptionIds: [selected.id],
      },
    );
    expect(after.runner.credits).toBe(f.opened.runner.credits + 3 * amount);
    expect(after.corp.badPublicity).toBe(f.opened.corp.badPublicity - amount);
    expect(after.pendingChoice).toBeUndefined();
    assertReplay(f.state, after);
  },
);

it("allows the zero case with no spurious pending choice", () => {
  const f = ready(0);
  expect(f.opened.pendingChoice).toBeUndefined();
  expect(f.opened.runner.credits).toBe(f.state.runner.credits);
  assertReplay(f.state, f.opened);
});
