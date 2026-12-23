import { syntheticCardDefinitionId } from "@netgrid/engine/test-fixtures/synthetic-card-definition-id";
import { planningCardByDefinitionId } from "@netgrid/cards/planning";
import { expect, it } from "vitest";
import {
  runnerRestrictedRunCreditProfile,
  runnerRestrictedRunCreditRegenerationAmount,
  runnerRestrictedRunCreditProfileFromPlanningCard,
} from "./runner-canonical-card-facts";
it.each([
  [52, 2],
  [192, 2],
  [331, 3],
  [334, 2],
  [349, 1],
  [352, 1],
])(
  "projects the canonical generic breaker pool of %s without treating it as liquid bank",
  (id, capacity) => {
    expect(runnerRestrictedRunCreditProfile(id)).toEqual({
      kind: "refill",
      capacity,
      uses: ["using_icebreaker_during_run"],
      refreshTiming: "start_of_runner_turn",
    });
  },
);
it("preserves non-noisy and killer restrictions and the distinct host/event owners", () => {
  expect(runnerRestrictedRunCreditProfile(283)?.uses).toEqual([
    "using_icebreaker_during_run_non_noisy",
  ]);
  expect(runnerRestrictedRunCreditProfile(336)?.uses).toEqual([
    "using_killer_during_run",
  ]);
  expect(runnerRestrictedRunCreditProfile(197)).toBeUndefined();
  expect(runnerRestrictedRunCreditProfile(56)).toBeUndefined();
});
it("derives the use qualifier for a differently named canonical fixture", () => {
  const card = {
    side: "runner",
    engine: {
      restrictedHostedCreditSource: {
        capacity: 4,
        usableFor: ["using_icebreaker_during_run", "increase_link"],
        refresh: {
          timing: "start_of_runner_turn",
          mode: "refill_to_capacity_if_used",
        },
      },
    },
  };
  expect(
    runnerRestrictedRunCreditProfileFromPlanningCard(card as never),
  ).toEqual({
    kind: "refill",
    capacity: 4,
    uses: ["using_icebreaker_during_run"],
    refreshTiming: "start_of_runner_turn",
  });
  delete (card.engine.restrictedHostedCreditSource as { refresh?: unknown })
    .refresh;
  expect(
    runnerRestrictedRunCreditProfileFromPlanningCard(card as never),
  ).toBeUndefined();
});

it("preserves accumulating non-noisy credits as initial stock and a per-run grant, not a refill capacity", () => {
  expect(runnerRestrictedRunCreditProfile(1188)).toEqual({
    kind: "accumulating",
    initialCredits: 2,
    runStartCreditGain: 1,
    uses: ["using_icebreaker_during_run_non_noisy"],
  });
});

it("keeps independent initial and per-run amounts for a source with a different identity and rejects conditional renewal", () => {
  const original = planningCardByDefinitionId(1188)!;
  const card = {
    ...original,
    cardDefinitionId: syntheticCardDefinitionId("independent-accumulator"),
    engine: {
      ...original.engine,
      lifecycle: {
        ...original.engine.lifecycle,
        on_install: [
          {
            kind: "add_hosted_credits",
            target: "source",
            amount: 7,
            visibility: "public",
          },
        ],
        on_runner_run_start: [
          {
            effects: [
              {
                kind: "add_hosted_credits",
                target: "source",
                amount: 2,
                visibility: "public",
              },
            ],
          },
        ],
      },
    },
  } as const;
  const profile = runnerRestrictedRunCreditProfileFromPlanningCard(card)!;
  expect(profile).toMatchObject({
    kind: "accumulating",
    initialCredits: 7,
    runStartCreditGain: 2,
  });
  expect(runnerRestrictedRunCreditRegenerationAmount(profile)).toBe(2);
  const conditional = {
    ...card,
    engine: {
      ...card.engine,
      lifecycle: {
        ...card.engine.lifecycle,
        on_runner_run_start: [
          {
            condition: { kind: "synthetic_unresolved_condition" },
            effects: card.engine.lifecycle!.on_runner_run_start![0]!.effects,
          },
        ],
      },
    },
  };
  expect(
    runnerRestrictedRunCreditProfileFromPlanningCard(conditional as never),
  ).toBeUndefined();
});
