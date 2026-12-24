import { expect, it } from "vitest";
import { sanitizeVisibleEffectiveSubroutine } from "./visible-effective-ice-run-quote";

it("preserves only a complete public text source, including printed index zero", () => {
  const subroutine = { id: "0", type: "end_the_run" };
  const textSource = { definitionId: 703, printedIndex: 0 };
  const input = { ...subroutine, textSource };
  const result = sanitizeVisibleEffectiveSubroutine(input);
  expect(result).toEqual(input);
  expect(result?.textSource).not.toBe(textSource);
  for (const invalid of [
    null,
    { definitionId: 703 },
    { ...textSource, definitionId: 0 },
    { ...textSource, printedIndex: -1 },
    { ...textSource, printedIndex: 0.5 },
    { ...textSource, instanceId: "private" },
  ]) {
    expect(
      sanitizeVisibleEffectiveSubroutine({ ...subroutine, textSource: invalid }),
    ).toBeUndefined();
  }
});

it("keeps the authoritative damage break restriction without accepting it on an unrelated subroutine", () => {
  const netDamage = {
    id: "net",
    type: "do_damage",
    amount: 1,
    damageType: "net",
  };
  const visible = sanitizeVisibleEffectiveSubroutine({
    ...netDamage,
    runnerBreakProhibited: true,
    sourceTitle: "Visible source label",
    // Synthetic foreign data is not part of the visible subroutine contract.
    hiddenCardInstanceId: "private-instance-sentinel",
  });
  expect(visible).toMatchObject({
    ...netDamage,
    runnerBreakProhibited: true,
  });
  expect(visible).not.toHaveProperty("hiddenCardInstanceId");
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
