import { expect, it } from "vitest";
import { corpStartCreditProfile } from "./engine/corp-start-credit-profile";
import { cardSpec as cyclesForLease } from "./specs/maintenance-window/mw_c45_cycles-for-lease.card-spec";

function conditionalGrant(amount: number) {
  return {
    condition: { kind: "source_fort_no_successful_run_last_runner_turn" },
    effects: [
      {
        kind: "gain_credits",
        recipient: "controller",
        visibility: "public",
        amount,
      },
    ],
  } as const;
}

it.each([1, 2, 5])(
  "retains an independent %s-credit conditional amount",
  (amount) => {
    const lifecycle = { start_of_corp_turn: [conditionalGrant(amount)] };
    expect(corpStartCreditProfile({ lifecycle })).toEqual([
      {
        condition: "source_fort_no_successful_run_last_runner_turn",
        credits: amount,
      },
    ]);
  },
);

it("keeps independent unconditional and conditional terms and sums simultaneous copies", () => {
  const conditional = conditionalGrant(2);
  const fixed = {
    effects: [
      {
        kind: "gain_credits" as const,
        recipient: "corp" as const,
        visibility: "public" as const,
        amount: 1,
      },
    ],
  };
  expect(
    corpStartCreditProfile({
      lifecycle: { start_of_corp_turn: [fixed, conditional, conditional] },
    }),
  ).toEqual([
    { condition: "always", credits: 1 },
    { condition: "source_fort_no_successful_run_last_runner_turn", credits: 4 },
  ]);
});

it("keeps the variable Cycles for Lease cashout out of fixed income profiles", () => {
  const { lifecycle } = cyclesForLease.engine;
  expect(lifecycle.on_runner_start_corp_fort_income_bank).toEqual({
    amount: 2,
    clearOn: "successful_run_on_source_fort",
    visibility: "public",
  });
  expect(lifecycle.start_of_corp_turn).toMatchObject([
    {
      condition: { kind: "source_has_hosted_credits" },
      effects: [
        {
          kind: "take_hosted_credits",
          source: "source",
          recipient: "controller",
          mode: "all",
          visibility: "public",
        },
      ],
    },
  ]);
  expect(corpStartCreditProfile(cyclesForLease.engine)).toBeUndefined();
  expect(
    corpStartCreditProfile({
      lifecycle: {
        start_of_corp_turn: [
          conditionalGrant(2),
          ...lifecycle.start_of_corp_turn,
        ],
      },
    }),
  ).toBeUndefined();
});

it("rejects unsupported effects and conditions", () => {
  const valid = conditionalGrant(2);
  for (const change of [
    { recipient: "runner" },
    { visibility: "hidden_info_barrier" },
    { condition: { kind: "runner_is_tagged" } },
    { amount: 0 },
    { amount: 1.5 },
    { per: { of: "rezzed_corp_root_cards" } },
  ]) {
    const changed = { ...valid, effects: [{ ...valid.effects[0], ...change }] };
    expect(
      corpStartCreditProfile({
        lifecycle: { start_of_corp_turn: [valid, changed] },
      }),
      JSON.stringify(change),
    ).toBeUndefined();
  }
  expect(
    corpStartCreditProfile({
      lifecycle: {
        start_of_corp_turn: [
          {
            effects: [
              {
                kind: "draw_cards",
                recipient: "controller",
                amount: 1,
                visibility: "public",
              },
            ],
          },
        ],
      },
    }),
  ).toBeUndefined();
  expect(
    corpStartCreditProfile({
      lifecycle: {
        start_of_corp_turn: [
          {
            condition: { kind: "runner_is_tagged" },
            effects: [
              {
                kind: "gain_credits",
                recipient: "controller",
                amount: 2,
                visibility: "public",
              },
            ],
          },
        ],
      },
    }),
  ).toBeUndefined();
});
