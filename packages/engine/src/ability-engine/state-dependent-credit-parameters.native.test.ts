import { afterEach, expect, it, vi } from "vitest";
import {
  getLegalActions,
  hashState,
  replayEvents,
  validateGameState,
} from "../index";
import * as registry from "../card-implementations/registry";
import * as capabilities from "./card-capability-binding";
import * as playCost from "../game/payment/play-cost";
import { removeFromAllZones } from "../game/state/zone-mutation";
import type {
  CardEffectImplementation,
  OnPlayCardAbilityImplementation,
} from "./definition-types";
import { apply } from "../test-fixtures/mechanic-smoke-fixtures";
import {
  addIncomeFixtureGripCard,
  ripRunnerIncomeFixture,
} from "../test-fixtures/rip-runner-income";

afterEach(() => vi.restoreAllMocks());

/** Parameter variants preserve the native source/capability identity and all host rules. */
function variant(
  effects: CardEffectImplementation[],
  price: number,
  damage = 0,
) {
  const project = (
    ability: OnPlayCardAbilityImplementation,
  ): OnPlayCardAbilityImplementation => ({
    ...ability,
    effects,
    ...(damage > 0
      ? {
          costs: {
            kind: "printed" as const,
            additionalClicks: 0,
            additionalUnpreventableNetDamage: damage,
          },
        }
      : {}),
  });
  const implementation = registry.cardImplementationForDefinitionId;
  vi.spyOn(registry, "cardImplementationForDefinitionId").mockImplementation(
    (id) => {
      const rule = implementation(id);
      return id === 1198 && rule
        ? {
            ...rule,
            abilities: rule.abilities!.map((ability) =>
              ability.kind === "on_play" ? project(ability) : ability,
            ),
          }
        : rule;
    },
  );
  const binding = capabilities.onPlayAbilityBindingForDefinition;
  vi.spyOn(
    capabilities,
    "onPlayAbilityBindingForDefinition",
  ).mockImplementation((definition, sources) => {
    const result = binding(definition, sources);
    return definition.id === 1198 && result
      ? { ...result, ability: project(result.ability) }
      : result;
  });

  const continuation = capabilities.onPlayAbilityForCapabilityIdentity;
  vi.spyOn(
    capabilities,
    "onPlayAbilityForCapabilityIdentity",
  ).mockImplementation((definition, identity, sources) => {
    const result = continuation(definition, identity, sources);
    return definition.id === 1198 && result ? project(result) : result;
  });
  const cost = playCost.fixedPlayCostCredits;
  vi.spyOn(playCost, "fixedPlayCostCredits").mockImplementation((definition) =>
    definition.id === 1198 ? price : cost(definition),
  );
}

it.each([
  {
    credits: 3,
    price: 1,
    restricted: false,
    maximum: 2,
    low: 6,
    high: 2,
    prefix: 0,
    elena: false,
    gained: 6,
    after: 8,
  },
  {
    credits: 3,
    price: 1,
    restricted: true,
    maximum: 2,
    low: 6,
    high: 2,
    prefix: 0,
    elena: false,
    gained: 2,
    after: 5,
  },
  {
    credits: 5,
    price: 2,
    restricted: false,
    maximum: 3,
    low: 9,
    high: 4,
    prefix: 0,
    elena: false,
    gained: 9,
    after: 12,
  },
  {
    credits: 5,
    price: 0,
    restricted: false,
    maximum: 3,
    low: 9,
    high: 4,
    prefix: 0,
    elena: false,
    gained: 4,
    after: 9,
  },
  {
    credits: 0,
    price: 0,
    restricted: false,
    maximum: 0,
    low: 0,
    high: 5,
    prefix: 0,
    elena: false,
    gained: 0,
    after: 0,
  },
  {
    credits: 0,
    price: 0,
    restricted: false,
    maximum: 2,
    low: 6,
    high: 2,
    prefix: 3,
    elena: false,
    gained: 5,
    after: 5,
  },
  {
    credits: 3,
    price: 0,
    restricted: false,
    maximum: 2,
    low: 6,
    high: 2,
    prefix: -1,
    elena: false,
    gained: 6,
    after: 8,
  },
  {
    credits: 2,
    price: 0,
    restricted: false,
    maximum: 2,
    low: 6,
    high: 2,
    prefix: 1,
    elena: true,
    gained: 4,
    after: 6,
  },
  {
    credits: 2,
    price: 1,
    restricted: false,
    maximum: 1,
    low: 4,
    high: 0,
    prefix: 0,
    elena: true,
    gained: 5,
    after: 6,
  },
])(
  "resolves the independent current threshold after native price $price, restricted=$restricted, prefix=$prefix, maximum=$maximum",
  (test) => {
    const effects: CardEffectImplementation[] = [
      ...(test.prefix > 0
        ? [
            {
              kind: "gain_credits",
              recipient: "controller",
              amount: test.prefix,
              visibility: "public",
            } as const,
          ]
        : test.prefix < 0
          ? [
              {
                kind: "lose_credits",
                recipient: "controller",
                amount: -test.prefix,
                visibility: "public",
              } as const,
            ]
          : []),
      {
        kind: "gain_credits",
        recipient: "controller",
        amount: test.high,
        condition: {
          kind: "controller_credits_at_most",
          maximumCredits: test.maximum,
          amountIfMet: test.low,
        },
        visibility: "public",
      },
    ];
    variant(effects, test.price);
    let { state, source } = ripRunnerIncomeFixture(1198, 20, test.elena);
    let station: string | undefined;
    if (test.restricted) {
      station = addIncomeFixtureGripCard(state, 56, "formula-portastation");
      state = apply(
        state,
        "runner",
        (action) => action.type === "install_card" && action.source === station,
      );
      expect(state.cardInstances[station]!.counters?.bit).toBe(1);
    }
    state.runner.credits = test.credits;
    const before = structuredClone(state);
    const action = getLegalActions(state, "runner").find(
      (action) => action.type === "play_event" && action.source === source,
    )!;
    expect(action).toBeDefined();
    expect(action.costs).toEqual([{ clicks: 1, credits: test.price }]);
    expect(action.payload?.gainCreditsAmount).toBe(test.gained);
    expect(action.runnerDrawTaxQuote).toMatchObject({
      complete: true,
      projectedCreditsGained: test.gained,
      creditsAfterResourceEffectsAndTaxes: test.after,
    });
    const after = apply(
      state,
      "runner",
      (candidate) => candidate.actionId === action.actionId,
    );
    expect(after.runner.credits).toBe(test.after);
    expect(after.runner.clicks).toBe(state.runner.clicks - 1);
    if (station)
      expect(after.cardInstances[station]!.counters?.bit ?? 0).toBe(0);
    expect(validateGameState(after)).toEqual({ ok: true, errors: [] });
    const replay = replayEvents(
      before,
      after.eventLog.slice(before.eventLog.length),
    );
    expect(replay.ok).toBe(true);
    expect(replay.actualFinalStateHash).toBe(hashState(after));
  },
);

it("does not certify income across an unresolved damage cost or a native fatal payment", () => {
  variant(
    [
      {
        kind: "gain_credits",
        recipient: "controller",
        amount: 2,
        condition: {
          kind: "controller_credits_at_most",
          maximumCredits: 2,
          amountIfMet: 6,
        },
        visibility: "public",
      },
    ],
    0,
    1,
  );
  const { state, source } = ripRunnerIncomeFixture(1198, 0);
  for (const id of [...state.runner.grip]) {
    if (id === source) continue;
    removeFromAllZones(state, id);
    state.runner.stack.push(id);
    state.cardInstances[id]!.zone = { side: "runner", zone: "stack" };
  }
  const offered = getLegalActions(state, "runner").find(
    (action) => action.type === "play_event" && action.source === source,
  )!;
  expect(offered).toBeDefined();
  expect(offered.runnerDrawTaxQuote).toMatchObject({
    complete: false,
    reason: "unsupported_effect_sequence",
  });
  expect(offered.payload).not.toHaveProperty("gainCreditsAmount");
  const after = apply(
    state,
    "runner",
    (action) => action.actionId === offered.actionId,
  );
  expect(after.winner).toBe("corp");
  expect(after.runner.credits).toBe(0);
  expect(validateGameState(after)).toEqual({ ok: true, errors: [] });
  const replay = replayEvents(
    state,
    after.eventLog.slice(state.eventLog.length),
  );
  expect(replay.ok).toBe(true);
  expect(replay.actualFinalStateHash).toBe(hashState(after));
});
