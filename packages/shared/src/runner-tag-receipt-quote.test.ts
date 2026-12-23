import { expect, it } from "vitest";
import { runnerTagReceiptRigBinding } from "./runner-tag-receipt-quote";
import type { CounterDisplay, CounterCreditPool } from "./index";

it("binds mechanical counters independently of labels and DTO property order", () => {
  const first: CounterDisplay = {
    id: "net",
    amount: 2,
    displayKind: "damage_prevention",
    label: "English",
    ariaLabel: "English prevention",
  };
  const second: CounterDisplay = {
    ariaLabel: "Deutsche Prävention",
    label: "Deutsch",
    displayKind: "damage_prevention",
    amount: 2,
    id: "net",
  };
  const card = { instanceId: "rig-source", definitionId: 273 };
  expect(
    runnerTagReceiptRigBinding([{ ...card, counterDisplays: [first] }]),
  ).toBe(runnerTagReceiptRigBinding([{ ...card, counterDisplays: [second] }]));
  expect(
    runnerTagReceiptRigBinding([{ ...card, counterDisplays: [first] }]),
  ).not.toBe(
    runnerTagReceiptRigBinding([
      { ...card, counterDisplays: [{ ...second, amount: 1 }] },
    ]),
  );
});
it("keeps source identity, shutdown and tap changes in the binding", () => {
  const card = { instanceId: "rig-source", definitionId: 273 },
    original = runnerTagReceiptRigBinding([card]);
  for (const change of [
    { instanceId: "other" },
    { definitionId: 373 },
    { maintenance: true as const },
    { tapped: true as const },
  ])
    expect(runnerTagReceiptRigBinding([{ ...card, ...change }])).not.toBe(
      original,
    );
});
it("keeps the current restricted balance separate from the bound next-run pool", () => {
  const pool: CounterCreditPool = {
    kind: "restricted_credit",
    capacity: 1,
    expires: "run_end",
    refresh: { timing: "run_start", behavior: "reset_to_capacity" },
    runStartQuote: {
      sourceCardInstanceId: "deck",
      sourceDefinitionId: 1053,
      stateVersion: 8,
      assumption: "next_run_starts_with_source_active",
      amount: 1,
    },
  };
  const bind = (creditPool: CounterCreditPool, currentAmount = 0) =>
    runnerTagReceiptRigBinding([
      {
        instanceId: "deck",
        definitionId: 1053,
        counterDisplays: [
          {
            id: "reserve",
            amount: currentAmount,
            displayKind: "restricted_pool",
            label: "",
            ariaLabel: "",
            creditPool,
          },
        ],
      },
    ]);
  const original = bind(pool);
  const noRunStartQuote = { ...pool };
  delete noRunStartQuote.runStartQuote;

  expect(bind(pool, 1)).not.toBe(original);
  expect(bind(noRunStartQuote)).not.toBe(original);
  // One available now is not the same as zero now with one conditional credit.
  expect(bind(noRunStartQuote, 1)).not.toBe(original);

  const withoutExpiry = { ...pool };
  delete withoutExpiry.expires;
  expect(bind(withoutExpiry)).not.toBe(original);
  for (const change of [
    { amount: 2 },
    { stateVersion: 9 },
    { sourceCardInstanceId: "other" },
    { sourceDefinitionId: 52 },
  ])
    expect(
      bind({ ...pool, runStartQuote: { ...pool.runStartQuote!, ...change } }),
    ).not.toBe(original);
  expect(
    bind({
      ...pool,
      runStartQuote: {
        amount: 1,
        assumption: "next_run_starts_with_source_active",
        stateVersion: 8,
        sourceDefinitionId: 1053,
        sourceCardInstanceId: "deck",
      },
    }),
  ).toBe(original);
});

it("accepts equivalent recurring pool data with reordered fields", () => {
  const card = { instanceId: "rig-source", definitionId: 273 };
  const pool: NonNullable<CounterDisplay["creditPool"]> = {
    capacity: 2,
    kind: "recurring_credit",
  };
  const display: CounterDisplay = {
    id: "cash",
    amount: 2,
    displayKind: "recurring_credit",
    label: "Cash",
    ariaLabel: "Cash",
    creditPool: pool,
  };
  const reconstructed = {
    ...display,
    creditPool: { kind: pool.kind, capacity: 2 },
  };
  expect(
    runnerTagReceiptRigBinding([{ ...card, counterDisplays: [display] }]),
  ).toBe(
    runnerTagReceiptRigBinding([{ ...card, counterDisplays: [reconstructed] }]),
  );
});

it("binds accumulation separately from current stock and the renewal amount", () => {
  const quote = {
    sourceCardInstanceId: "accumulator",
    sourceDefinitionId: 1188,
    stateVersion: 8,
    assumption: "next_run_starts_with_accumulating_source_active" as const,
    amount: 3,
    creditGain: 1,
  };
  const bind = (creditGain: number) =>
    runnerTagReceiptRigBinding([
      {
        instanceId: "accumulator",
        definitionId: 1188,
        counterDisplays: [
          {
            id: "restricted",
            amount: 2,
            displayKind: "restricted_pool",
            label: "",
            ariaLabel: "",
            creditPool: {
              kind: "restricted_credit",
              runStartQuote: { ...quote, creditGain },
            },
          },
        ],
      },
    ]);
  expect(bind(1)).not.toBe(bind(2));
});
