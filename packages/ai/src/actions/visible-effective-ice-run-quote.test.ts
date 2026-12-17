import { expect, it } from "vitest";
import { sanitizeVisibleEffectiveSubroutine } from "./visible-effective-ice-run-quote";

it("keeps the authoritative damage break restriction without accepting it on an unrelated subroutine", () => {
  const netDamage = {
    id: "net",
    type: "do_damage",
    amount: 1,
    damageType: "net",
  };
  expect(
    sanitizeVisibleEffectiveSubroutine({
      ...netDamage,
      runnerBreakProhibited: true,
    }),
  ).toEqual({
    ...netDamage,
    runnerBreakProhibited: true,
  });
  expect(
    sanitizeVisibleEffectiveSubroutine({
      id: "end",
      type: "end_the_run",
      runnerBreakProhibited: true,
    }),
  ).toBeUndefined();
  expect(
    sanitizeVisibleEffectiveSubroutine({
      id: "trace",
      type: "initiate_trace",
      runnerBreakProhibited: true,
    }),
  ).toMatchObject({
    type: "initiate_trace",
    runnerBreakProhibited: true,
  });
});
