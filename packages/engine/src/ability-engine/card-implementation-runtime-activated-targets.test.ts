import { DEMO_DECKS, type GameState } from "@netgrid/shared";
import { createGameAfterSetup } from "../index";
import { describe, expect, it } from "vitest";
import type { ActivatedCardAbilityImplementation } from "./definition-types";
import { cardImplementationForDefinitionId } from "../card-implementations/registry";
import {
  activatedAbilityPayload,
  scoreConversionCapabilityPayloadForEffects,
} from "./card-implementation-runtime-activated-targets";
import { actionCapacityLegalActionPayloadForEffects } from "./card-implementation-action-capacity";
import { canonicalCapabilityId, capabilityKey } from "@netgrid/cards/engine";
import type { ActivatedAbilityBinding } from "./card-capability-binding";

function binding(
  ability: ActivatedCardAbilityImplementation,
): ActivatedAbilityBinding {
  const key = capabilityKey("store_credits");
  return {
    kind: "card_spec_capability_key",
    ability,
    capabilityKey: key,
    sourceAbilityId: canonicalCapabilityId(366, key),
  };
}

describe("activatedAbilityPayload advancement semantics", () => {
  it.each([
    ["corp", "controller", 0, 0],
    ["corp", "corp", 5, 3],
    ["runner", "controller", 2, 0],
    ["runner", "runner", 5, 3],
  ] as const)(
    "publishes exact simple income for %s/%s with amount %s and credit cost %s",
    (controller, recipient, amount, price) => {
      const ability: ActivatedCardAbilityImplementation = {
        kind: "activated",
        timing: controller === "corp" ? "corp_main" : "runner_main",
        costs: [
          { kind: "action", amount: 1 },
          { kind: "credit", amount: price },
        ],
        effects: [
          { kind: "gain_credits", recipient, amount, visibility: "public" },
        ],
      };
      const state = createGameAfterSetup({
        seed: "simple-income-presentation",
        corpDeck: DEMO_DECKS.demo_corp_001,
        runnerDeck: DEMO_DECKS.demo_runner_001,
      });
      const source = Object.values(state.cardInstances).find(
        (card) => card.controller === controller,
      )!.instanceId;
      const payload = (profile: ActivatedCardAbilityImplementation) =>
        activatedAbilityPayload(source, profile, binding(profile), state);
      expect(payload(ability)).toMatchObject({
        cardId: source,
        cardImplementationEffectKind: "gain_credits",
        gainCreditsAmount: amount,
      });
      const compound: ActivatedCardAbilityImplementation = {
        ...ability,
        effects: [
          ...ability.effects,
          { kind: "draw_cards", recipient, amount: 1, visibility: "public" },
        ],
      };
      expect(payload(compound).cardImplementationEffectKind).toBeUndefined();
      expect(
        payload({
          ...ability,
          costs: [...ability.costs, { kind: "trash_source", amount: 1 }],
        }).cardImplementationEffectKind,
      ).toBeUndefined();
      expect(
        payload({
          ...ability,
          effects: [
            {
              kind: "gain_credits",
              recipient: controller === "corp" ? "runner" : "corp",
              amount,
              visibility: "public",
            },
          ],
        }).cardImplementationEffectKind,
      ).toBeUndefined();
    },
  );

  it("publishes restricted grant facts without a general credit gain or future consumer", () => {
    const ability: ActivatedCardAbilityImplementation = {
      kind: "activated",
      timing: "corp_paid",
      costs: [{ kind: "advancement_counter", amount: 2, source: "source" }],
      effects: [
        {
          kind: "gain_temporary_corp_credits",
          recipient: "corp",
          amount: 5,
          usableFor: "install_or_rez",
          cleanup: "end_of_turn",
          visibility: "public",
        },
      ],
    };
    const payload = activatedAbilityPayload(
      "arbitrary-source",
      ability,
      binding(ability),
    );
    expect(payload).toMatchObject({
      cardId: "arbitrary-source",
      cardImplementationEffectKind: "gain_temporary_corp_credits",
      restrictedCreditGainAmount: 5,
      restrictedCreditGainUsableFor: "corp_install_or_rez",
      restrictedCreditGainCleanup: "end_of_turn",
      restrictedCreditGainComplete: true,
      cardImplementationAdvancementCounterCost: 2,
    });
    expect(payload.gainCreditsAmount).toBeUndefined();
    expect(payload.targetCardId).toBeUndefined();
    const additionalCost: ActivatedCardAbilityImplementation = {
      ...ability,
      costs: [...ability.costs, { kind: "trash_source", amount: 1 }],
    };
    expect(
      activatedAbilityPayload(
        "arbitrary-source",
        additionalCost,
        binding(additionalCost),
      ).restrictedCreditGainComplete,
    ).toBeUndefined();
    const compound = {
      ...ability,
      effects: [
        ...ability.effects,
        {
          kind: "draw_cards" as const,
          recipient: "corp" as const,
          amount: 1,
          visibility: "public" as const,
        },
      ],
    };
    expect(
      activatedAbilityPayload("arbitrary-source", compound, binding(compound))
        .restrictedCreditGainComplete,
    ).toBeUndefined();
  });

  it("publishes a deterministic controller draw for abstract action planning", () => {
    const ability: ActivatedCardAbilityImplementation = {
      kind: "activated",
      timing: "corp_main",
      costs: [{ kind: "action", amount: 1 }],
      effects: [
        {
          kind: "draw_cards",
          recipient: "corp",
          amount: 2,
          visibility: "public",
        },
      ],
    };
    const state = {
      cardInstances: {
        source: { controller: "corp" },
      },
    } as unknown as GameState;

    expect(
      activatedAbilityPayload(
        "source" as never,
        ability,
        binding(ability),
        state,
      ),
    ).toMatchObject({
      cardImplementationEffectKind: "draw_cards",
      drawCardsRequestedAmount: 2,
      drawCardsAmount: 2,
    });
    const compound: ActivatedCardAbilityImplementation = {
      ...ability,
      effects: [
        ...ability.effects,
        {
          kind: "gain_credits",
          recipient: "controller",
          amount: 1,
          visibility: "public",
        },
      ],
    };
    const combined = activatedAbilityPayload(
      "source",
      compound,
      binding(compound),
      state,
    );
    expect(combined.drawCardsAmount).toBe(2);
    expect(combined.cardImplementationEffectKind).toBeUndefined();
    expect(combined.drawCardsRequestedAmount).toBeUndefined();
  });

  it("publishes the exact visible all-available hosted-credit cashout", () => {
    const ability: ActivatedCardAbilityImplementation = {
      kind: "activated",
      timing: "runner_main",
      costs: [{ kind: "action", amount: 1 }],
      effects: [
        {
          kind: "take_hosted_credits",
          source: "source",
          recipient: "controller",
          mode: "all",
          visibility: "public",
        },
      ],
    };
    const state = {
      cardInstances: {
        source: { counters: { bit: 12 } },
        other: { counters: { bit: 99 } },
      },
    } as unknown as GameState;

    expect(
      activatedAbilityPayload(
        "source" as never,
        ability,
        binding(ability),
        state,
      ),
    ).toMatchObject({
      gainCreditsAmount: 12,
      hostedCreditTakeAmount: 12,
      hostedCreditTakeMode: "all",
      cardImplementationHostedCreditCashOutMaxUses: 1,
    });
  });

  it("publishes the finite current-state use ceiling for repeatable hosted-credit cashout", () => {
    const ability: ActivatedCardAbilityImplementation = {
      kind: "activated",
      timing: "runner_main",
      costs: [{ kind: "action", amount: 1 }],
      effects: [
        {
          kind: "take_hosted_credits",
          source: "source",
          recipient: "controller",
          amount: 2,
          visibility: "public",
        },
      ],
    };
    const fullState = {
      cardInstances: {
        source: { counters: { bit: 12 } },
      },
    } as unknown as GameState;
    const partialState = {
      cardInstances: {
        source: { counters: { bit: 3 } },
      },
    } as unknown as GameState;

    expect(
      activatedAbilityPayload(
        "source" as never,
        ability,
        binding(ability),
        fullState,
      ),
    ).toMatchObject({
      gainCreditsAmount: 2,
      hostedCreditTakeAmount: 2,
      cardImplementationHostedCreditCashOutMaxUses: 6,
    });
    expect(
      activatedAbilityPayload(
        "source" as never,
        ability,
        binding(ability),
        partialState,
      ),
    ).toMatchObject({
      gainCreditsAmount: 2,
      hostedCreditTakeAmount: 2,
      cardImplementationHostedCreditCashOutMaxUses: 1,
    });
  });

  it("quotes the finite activation count separately from cost, condition and credit gain", () => {
    const state = createGameAfterSetup({
      seed: "counter-capacity",
      corpDeck: DEMO_DECKS.demo_corp_001,
      runnerDeck: DEMO_DECKS.demo_runner_001,
    });
    state.timingPoint = "corp_action.main";
    const source = state.corp.hq[0]!;
    state.cardInstances[source]!.advancementCounters = 8;
    const income = {
      kind: "gain_credits",
      recipient: "controller",
      amount: 5,
      visibility: "public",
    } as const;
    const fixed: ActivatedCardAbilityImplementation = {
      kind: "activated",
      timing: "corp_paid",
      costs: [{ kind: "advancement_counter", amount: 2, source: "source" }],
      condition: { kind: "source_has_advancement_counters", minimum: 3 },
      effects: [income],
    };
    const quote = (changes: Partial<ActivatedCardAbilityImplementation>) => {
      const a = { ...fixed, ...changes };
      return activatedAbilityPayload(source, a, binding(a), state);
    };
    // At 8, 6 and 4 counters the condition still holds. At 2 it fails.
    expect(quote({})).toMatchObject({
      gainCreditsAmount: 5,
      cardImplementationAdvancementCounterCost: 2,
      cardImplementationAdvancementCashOutMaxUses: 3,
    });
    const field = "cardImplementationAdvancementCashOutMaxUses";
    expect(
      quote({
        condition: { kind: "source_has_advancement_counters", minimum: 1 },
      })[field],
    ).toBe(4);
    expect(
      quote({
        limit: {
          kind: "once_per_turn_per_source",
          scope: "any_ability_on_source",
        },
      })[field],
    ).toBe(1);
    expect(
      quote({ costs: [...fixed.costs, { kind: "trash_source", amount: 1 }] })[
        field
      ],
    ).toBeUndefined();
    expect(
      quote({
        effects: [
          {
            ...income,
            condition: {
              kind: "controller_credits_at_most",
              maximumCredits: 5,
              amountIfMet: 2,
            },
          },
        ],
      })[field],
    ).toBeUndefined();
    expect(quote({ effects: [income, income] })[field]).toBeUndefined();
    state.timingPoint = "run.approach_ice";
    expect(quote({})[field]).toBeUndefined();
  });

  it("publishes an exact visible advancement-counter cashout", () => {
    const ability: ActivatedCardAbilityImplementation = {
      kind: "activated",
      timing: "corp_main",
      costs: [
        { kind: "action", amount: 1 },
        { kind: "trash_source", amount: 1 },
      ],
      effects: [
        {
          kind: "gain_credits",
          recipient: "controller",
          amount: 4,
          per: { of: "source_advancement_counters" },
          visibility: "public",
        },
      ],
    };
    const state = {
      cardInstances: {
        source: { controller: "corp", advancementCounters: 2 },
        other: { controller: "corp", advancementCounters: 99 },
      },
    } as unknown as GameState;

    expect(
      activatedAbilityPayload(
        "source" as never,
        ability,
        binding(ability),
        state,
      ),
    ).toMatchObject({
      gainCreditsAmount: 8,
      advancementCounterCount: 2,
      cardImplementationEconomyKind:
        "gain_credits_per_advancement_counter_on_source",
      cardImplementationAmountPerAdvancementCounter: 4,
      cardImplementationTrashSourceCost: true,
      cardImplementationTrashesSource: false,
    });
    const zeroCounterState = {
      cardInstances: {
        source: { controller: "corp", advancementCounters: 0 },
      },
    } as unknown as GameState;
    expect(
      activatedAbilityPayload(
        "source" as never,
        ability,
        binding(ability),
        zeroCounterState,
      ),
    ).toMatchObject({
      gainCreditsAmount: 0,
      advancementCounterCount: 0,
      cardImplementationEconomyKind:
        "gain_credits_per_advancement_counter_on_source",
      cardImplementationAmountPerAdvancementCounter: 4,
      cardImplementationTrashSourceCost: true,
      cardImplementationTrashesSource: false,
    });
  });

  it("publishes a side-safe run projection for declarative run abilities", () => {
    const ability: ActivatedCardAbilityImplementation = {
      kind: "activated",
      timing: "runner_main",
      costs: [{ kind: "action", amount: 1 }],
      effects: [
        {
          kind: "make_run",
          target: { kind: "central_server", server: "rd" },
          successfulRunAccessReplacement: "private_look_top_rd",
          successfulRunPrivateLookCount: 5,
          bypassFirstIce: true,
          visibility: "public",
        },
      ],
    };

    expect(
      activatedAbilityPayload("source" as never, ability, binding(ability)),
    ).toMatchObject({
      cardImplementationEffectKind: "make_run",
      runActionKind: "make_run",
      serverId: "rd",
      runServerId: "rd",
      successfulRunAccessReplacement: "private_look_top_rd",
      successfulRunPrivateLookCount: 5,
      bypassFirstIce: true,
    });
  });

  it("publishes a side-safe program-search projection for declarative stack tutors", () => {
    const ability: ActivatedCardAbilityImplementation = {
      kind: "activated",
      timing: "runner_main",
      costs: [
        { kind: "action", amount: 1 },
        { kind: "credit", amount: 1 },
      ],
      effects: [
        {
          kind: "search_stack_to_grip",
          filter: "program",
          revealToCorp: true,
          shuffleAfterwards: true,
          visibility: "hidden_info_barrier",
        },
      ],
    };

    expect(
      activatedAbilityPayload("source" as never, ability, binding(ability)),
    ).toMatchObject({
      cardImplementationEffectKind: "search_stack_to_grip",
      cardImplementationSearchFilter: "program",
    });
  });

  it("publishes exact tag-removal semantics for an activated ability", () => {
    const ability: ActivatedCardAbilityImplementation = {
      kind: "activated",
      timing: "runner_main",
      costs: [{ kind: "action", amount: 1 }],
      effects: [
        {
          kind: "remove_tags",
          recipient: "runner",
          mode: "up_to_amount",
          amount: 3,
          visibility: "public",
        },
      ],
    };

    expect(
      activatedAbilityPayload("source" as never, ability, binding(ability)),
    ).toMatchObject({
      cardImplementationEffectKind: "remove_tags",
      cardImplementationTagMode: "up_to_amount",
      cardImplementationTagAmount: 3,
    });
  });

  it("publishes scoring the visible source as an agenda", () => {
    const ability: ActivatedCardAbilityImplementation = {
      kind: "activated",
      timing: "runner_main",
      costs: [{ kind: "action", amount: 1 }],
      effects: [
        {
          kind: "score_source_as_agenda",
          visibility: "public",
        },
      ],
    };

    expect(
      activatedAbilityPayload("source" as never, ability, binding(ability)),
    ).toMatchObject({
      cardId: "source",
      cardImplementationScoresSourceAsAgenda: true,
    });
  });

  it("publishes advancement distribution amount and mode", () => {
    const ability: ActivatedCardAbilityImplementation = {
      kind: "activated",
      timing: "corp_main",
      costs: [{ kind: "action", amount: 1 }],
      effects: [
        {
          kind: "distribute_advancement_counters",
          amount: 2,
          target: "installed_advanceable_cards",
          distribution: "single_target",
          visibility: "public",
        },
      ],
    };

    expect(
      activatedAbilityPayload("source" as never, ability, binding(ability)),
    ).toMatchObject({
      cardImplementationEffectKind: "distribute_advancement_counters",
      advancementCounterAmount: 2,
      advancementCounterChoiceMode: "single_target",
      scoreConversionCapability: "place_advancement",
      scoreConversionAdvancementAmount: 2,
      scoreConversionAdvancementMode: "single_target",
      scoreConversionTargetMode: "installed_advanceable_cards",
      scoreConversionTiming: "immediate",
    });
  });

  it.each([
    "unlimited",
    "limit",
    "condition",
    "trash",
    "counters",
    "zero_clicks",
    "extra_effect",
  ] as const)(
    "certifies repeated placement only for persistent pure fixed-cost abilities: %s",
    (variant) => {
      const ability: ActivatedCardAbilityImplementation = {
        kind: "activated",
        timing: "corp_main",
        costs: [
          { kind: "action", amount: 1 },
          { kind: "credit", amount: 3 },
        ],
        effects: [
          {
            kind: "distribute_advancement_counters",
            amount: 2,
            target: "installed_advanceable_cards",
            distribution: "single_target",
            visibility: "public",
          },
        ],
      };
      if (variant === "limit")
        ability.limit = {
          kind: "once_per_turn_per_source",
          scope: "any_ability_on_source",
        };
      if (variant === "condition")
        ability.condition = {
          kind: "runner_made_successful_run_on_server_this_turn",
          server: "hq",
        };
      if (variant === "trash")
        ability.costs = [...ability.costs, { kind: "trash_source", amount: 1 }];
      if (variant === "counters")
        ability.costs = [
          ...ability.costs,
          { kind: "advancement_counter", amount: 1, source: "source" },
        ];
      if (variant === "zero_clicks")
        ability.costs = [{ kind: "credit", amount: 3 }];
      if (variant === "extra_effect")
        ability.effects = [
          ...ability.effects,
          {
            kind: "gain_credits",
            amount: 1,
            recipient: "corp",
            visibility: "public",
          },
        ];
      expect(
        activatedAbilityPayload("source" as never, ability, binding(ability))
          .scoreConversionRepeatable,
      ).toBe(variant === "unlimited" ? true : undefined);
    },
  );

  it("publishes advancement transfer semantics", () => {
    const ability: ActivatedCardAbilityImplementation = {
      kind: "activated",
      timing: "corp_main",
      costs: [{ kind: "action", amount: 1 }],
      effects: [
        {
          kind: "move_advancement_counters",
          source: "source_card",
          target: "chosen_installed_advanceable_card",
          maxAmount: "all",
          visibility: "public",
        },
      ],
    };

    expect(
      activatedAbilityPayload("source" as never, ability, binding(ability)),
    ).toMatchObject({
      cardImplementationEffectKind: "move_advancement_counters",
      advancementCounterMoveMaximum: "all",
      advancementCounterMoveSource: "source_card",
      advancementCounterMoveTarget: "chosen_installed_advanceable_card",
      scoreConversionCapability: "move_advancement",
      scoreConversionAdvancementMaximum: "all",
      scoreConversionSourceMode: "source_card",
      scoreConversionTargetMode: "chosen_installed_advanceable_card",
      scoreConversionTiming: "immediate",
    });
  });

  it("publishes immediate Corp action-capacity semantics", () => {
    const ability: ActivatedCardAbilityImplementation = {
      kind: "activated",
      timing: "corp_main",
      costs: [
        {
          kind: "source_counter",
          counterType: "boon",
          amount: 1,
          source: "source",
        },
      ],
      effects: [
        {
          kind: "gain_actions",
          recipient: "corp",
          amount: 2,
          visibility: "public",
        },
      ],
    };

    expect(
      activatedAbilityPayload("source" as never, ability, binding(ability)),
    ).toMatchObject({
      gainActionsAmount: 2,
      actionCapacityTiming: "immediate",
      actionCapacityRestriction: "unrestricted",
      actionCapacityReliability: "guaranteed",
      actionCapacityExpiresAt: "side_turn_end",
      scoreConversionCapability: "gain_action_capacity",
      scoreConversionTiming: "immediate",
    });
  });
});

describe("score-conversion card-family contract", () => {
  it.each([
    [516, 2, "any_combination"],
    [504, 3, "any_combination"],
    [512, 4, "any_combination"],
    [517, 2, "up_to_distinct_targets_one_each"],
    [524, 2, "single_target"],
  ] as const)(
    "%s publishes its exact placement amount and distribution",
    (definitionId, amount, distribution) => {
      expect(scoreConversionPayload(definitionId)).toMatchObject({
        scoreConversionCapability: "place_advancement",
        scoreConversionAdvancementAmount: amount,
        scoreConversionAdvancementMode: distribution,
        scoreConversionTiming: "immediate",
      });
    },
  );

  it.each([
    [503, "chosen_card", 3],
    [559, "source_card", "all"],
  ] as const)(
    "%s publishes its exact transfer source and maximum",
    (definitionId, sourceMode, maximum) => {
      expect(
        scoreConversionPayload(definitionId, "move_advancement_counters"),
      ).toMatchObject({
        scoreConversionCapability: "move_advancement",
        scoreConversionAdvancementMaximum: maximum,
        scoreConversionSourceMode: sourceMode,
        scoreConversionTiming: "immediate",
      });
    },
  );

  it.each([
    [509, 2],
    [546, 1],
    [404, 1],
  ] as const)(
    "%s publishes immediate action capacity",
    (definitionId, amount) => {
      expect(
        scoreConversionPayload(definitionId, "gain_actions"),
      ).toMatchObject({
        gainActionsAmount: amount,
        actionCapacityTiming: "immediate",
        actionCapacityRestriction: "unrestricted",
        actionCapacityReliability: "guaranteed",
        scoreConversionCapability: "gain_action_capacity",
        scoreConversionTiming: "immediate",
      });
    },
  );
});

function scoreConversionPayload(
  definitionId: number,
  effectKind?: string,
): Record<string, string | number | boolean> {
  const implementation = cardImplementationForDefinitionId(
    definitionId as never,
  );
  const ability = implementation?.abilities?.find((candidate) =>
    effectKind
      ? candidate.effects.some((effect) => effect.kind === effectKind)
      : candidate.effects.some(
          (effect) => effect.kind === "distribute_advancement_counters",
        ),
  );
  expect(
    ability,
    `missing score-conversion ability on ${definitionId}`,
  ).toBeDefined();
  return {
    ...scoreConversionCapabilityPayloadForEffects(ability!.effects),
    ...actionCapacityLegalActionPayloadForEffects(ability!.effects, "corp"),
  };
}
