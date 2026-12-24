import { expect, it } from "vitest";
import { assertCardSpecContract } from "../card-spec-validation";
import { cardSpec } from "../specs/maintenance-window/mw_r60_workers-fund.card-spec";
import {
  selectedHostedCreditAmount,
  selectedHostedCreditEffect,
  selectedHostedCreditMaximum,
} from "./hosted-credit-selection";
it("validates the bounded activated effect and rejects unsupported invocation shapes", () => {
  const ability = cardSpec.engine.abilities[0]!;
  const effect = selectedHostedCreditEffect(ability)!;
  // Printed Workers' Fund limit is three per action, even with its full bank.
  expect(effect.amount).toBe(3);
  for (const [available, maximum] of [
    [0, 0],
    [1, 1],
    [2, 2],
    [3, 3],
    [8, 3],
  ] as const) {
    expect(selectedHostedCreditMaximum(effect, available)).toBe(maximum);
    expect(selectedHostedCreditAmount(effect, available, maximum)).toBe(
      maximum,
    );
    expect(() =>
      selectedHostedCreditAmount(effect, available, maximum + 1),
    ).toThrow();
  }
  expect(selectedHostedCreditAmount(effect, 2, 0)).toBe(0);
  expect(selectedHostedCreditAmount(effect, 2, 2)).toBe(2);
  for (const amount of [undefined, 3, -1, 0.5, NaN])
    expect(() => selectedHostedCreditAmount(effect, 2, amount)).toThrow();
  for (const mutate of [
    (s: any) => (s.engine.abilities[0].effects[0].amount = -1),
    (s: any) => (s.engine.abilities[0].effects[0].amount = 1.5),
    (s: any) => delete s.engine.abilities[0].effects[0].amount,
    (s: any) => (s.engine.abilities[0].effects[0].recipient = "corp"),
    (s: any) => (s.engine.abilities[0].effects[0].source = "other"),
    (s: any) => delete s.engine.abilities[0].condition,
    (s: any) =>
      s.engine.abilities[0].costs.push({ kind: "trash_source", amount: 1 }),
    (s: any) =>
      s.engine.abilities[0].effects.push({
        kind: "gain_credits",
        recipient: "controller",
        amount: 1,
        visibility: "public",
      }),
    (s: any) => (s.engine.abilities[0].kind = "on_play"),
    (s: any) =>
      s.engine.lifecycle.on_install.push(s.engine.abilities[0].effects[0]),
  ]) {
    const spec = JSON.parse(JSON.stringify(cardSpec));
    mutate(spec);
    expect(() => assertCardSpecContract(spec)).toThrow();
  }
});
