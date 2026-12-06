import { expect, it } from "vitest";
import { corpStartCreditProfile } from "./engine/corp-start-credit-profile";
import { cardSpec } from "./specs/maintenance-window/mw_c45_cycles-for-lease.card-spec";

it.each([1, 2, 5])(
  "retains an independent %s-credit conditional amount",
  (amount) => {
    const lifecycle = {
      start_of_corp_turn: [
        {
          ...cardSpec.engine.lifecycle.start_of_corp_turn[0]!,
          effects: [
            {
              ...cardSpec.engine.lifecycle.start_of_corp_turn[0]!.effects[0]!,
              amount,
            },
          ],
        },
      ],
    };
    expect(corpStartCreditProfile({ lifecycle })).toEqual([
      {
        condition: "source_fort_no_successful_run_last_runner_turn",
        credits: amount,
      },
    ]);
  },
);

it("keeps independent unconditional and conditional terms and sums simultaneous copies", () => {
  const conditional = cardSpec.engine.lifecycle.start_of_corp_turn[0]!;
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

it("does not assert a partial profile for a mixed or unsupported lifecycle", () => {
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
