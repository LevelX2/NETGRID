import { syntheticCardDefinitionId } from "@netgrid/engine/test-fixtures/synthetic-card-definition-id";
import type { AiDecisionInput, CardDefinitionId } from "@netgrid/shared";
import { describe, expect, it } from "vitest";
import { AI_HINTS_BY_CARD } from "../ai-hints";
import { planningCardFactsByDefinitionId } from "@netgrid/cards/planning";
import {
  isSearchChoice,
  selectedSearchChoiceOptionIds,
} from "./search-choice-option";

type PendingChoice = NonNullable<
  AiDecisionInput["playerView"]["pendingChoice"]
>;

describe("selectedSearchChoiceOptionIds", () => {
  it.each([true, false])(
    "takes only the prebound optional target without ranking alternatives: %s",
    (hasTarget) => {
      const choice = searchChoice(
        [
          option("other", "Other", "program"),
          ...(hasTarget ? [option("target", "Target", "program")] : []),
        ],
        2,
      );
      choice.minSelections = 0;
      const selected = selectedSearchChoiceOptionIds(choice, choice.options, {
        features: {
          credits: 2,
          memoryRemaining: 2,
          hasInstalledNonNoisyIcebreaker: false,
          rigRoles: new Set(),
          rigDefinitionIds: new Set(),
        },
        preferredCardDefinitionId: syntheticCardDefinitionId("target"),
        optionalExactTargetOnly: true,
        effectsForCardId: () => {
          throw Error("No strategic reevaluation during bounded choice");
        },
        rolesForCardId: () => {
          throw Error("No strategic reevaluation during bounded choice");
        },
      });
      expect(selected).toEqual(hasTarget ? ["target"] : []);
    },
  );
  it("leaves an optional exact-instance search empty when only another copy is offered", () => {
    const choice = searchChoice([
      option("target", "Another copy", "program", {
        instanceId: "other-copy",
      }),
    ]);
    choice.minSelections = 0;
    expect(
      selectedSearchChoiceOptionIds(choice, choice.options, {
        features: {
          credits: 2,
          memoryRemaining: 2,
          hasInstalledNonNoisyIcebreaker: false,
          rigRoles: new Set(),
          rigDefinitionIds: new Set(),
        },
        preferredCardInstanceId: "specific-copy",
        preferredCardDefinitionId: syntheticCardDefinitionId("target"),
        optionalExactTargetOnly: true,
        effectsForCardId: () => [],
        rolesForCardId: () => [],
      }),
    ).toEqual([]);
  });
  it("matches search choices by bounded source tokens", () => {
    expect(isSearchChoice(sourceOnlyChoice("stack search"))).toBe(true);
    expect(isSearchChoice(sourceOnlyChoice("searchlight stackish"))).toBe(
      false,
    );
  });

  it("matches search option roles by bounded role terms", () => {
    const choice = searchChoice([
      option("memory", "Memory card"),
      option("economy", "Economy card"),
      option("noise", "Noise card"),
    ]);
    const selected = selectedSearchChoiceOptionIds(choice, choice.options, {
      features: {
        credits: 3,
        memoryRemaining: 1,
        hasInstalledNonNoisyIcebreaker: false,
        rigRoles: new Set(),
        rigDefinitionIds: new Set(),
      },
      effectsForCardId: () => [],
      rolesForCardId: (cardId) => {
        if (cardId === syntheticCardDefinitionId("memory"))
          return ["support_memory"];
        if (cardId === syntheticCardDefinitionId("economy"))
          return ["runner_economy"];
        return ["memoryish_noise", "economyish_noise"];
      },
    });

    expect(selected).toEqual(["memory", "economy"]);
  });

  it("matches breaker option and rig roles by bounded role terms", () => {
    const choice = searchChoice([
      option("duplicate", "Duplicate breaker", "program"),
      option("fresh", "Fresh breaker", "program"),
      option("noise", "Noise breaker", "program"),
    ]);
    const selected = selectedSearchChoiceOptionIds(choice, choice.options, {
      features: {
        credits: 5,
        memoryRemaining: 4,
        hasInstalledNonNoisyIcebreaker: false,
        rigRoles: new Set(["breaker_fracter"]),
        rigDefinitionIds: new Set(),
      },
      effectsForCardId: () => [],
      rolesForCardId: (cardId) => {
        if (cardId === syntheticCardDefinitionId("duplicate"))
          return ["support_breaker_fracter"];
        if (cardId === syntheticCardDefinitionId("fresh"))
          return ["breaker_decoder"];
        return ["breaker_fracterish_noise"];
      },
    });

    expect(selected).toEqual(["fresh", "duplicate"]);
  });

  it("prioritizes a direct required-coverage answer over generic programs", () => {
    const choice = searchChoice(
      [
        option("generic", "Generic program", "program"),
        option("memory", "Memory chip", "program", { memoryLimitBonus: 1 }),
        option("ap-breaker", "AP Breaker", "program", {
          subtypes: ["Icebreaker", "AP"],
        }),
      ],
      1,
    );
    const selected = selectedSearchChoiceOptionIds(choice, choice.options, {
      features: {
        credits: 5,
        memoryRemaining: 3,
        hasInstalledNonNoisyIcebreaker: false,
        rigRoles: new Set(["breaker_fracter"]),
        rigDefinitionIds: new Set(),
      },
      effectsForCardId: () => [],
      rolesForCardId: () => [],
      requiredCoverage: "breaker_ap",
    });

    expect(selected).toEqual(["ap-breaker"]);
  });

  it("executes the exact target definition prebound by the coverage plan", () => {
    const choice = searchChoice(
      [
        option("psychic-friend", "Psychic Friend", "program", {
          definitionId: 34,
          installCost: 2,
          memoryCost: 1,
        }),
        option("rent-i-con-a", "Rent-I-Con", "program", {
          definitionId: 35,
          installCost: 3,
          memoryCost: 2,
        }),
      ],
      1,
    );

    expect(
      selectedSearchChoiceOptionIds(choice, choice.options, {
        features: {
          credits: 8,
          memoryRemaining: 4,
          hasInstalledNonNoisyIcebreaker: true,
          rigRoles: new Set(["breaker_killer"]),
          rigDefinitionIds: new Set([32]),
        },
        effectsForCardId: () => [],
        rolesForCardId: (definitionId) =>
          definitionId === 35
            ? ["breaker_universal"]
            : ["breaker_code_gate"],
        requiredCoverage: "breaker_code_gate",
        preferredCardDefinitionId: 35,
      }),
    ).toEqual(["rent-i-con-a"]);
  });

  it("executes the exact hidden-zone copy prebound by the coverage plan", () => {
    const choice = searchChoice(
      [
        hiddenOption("rent-i-con-3", "Rent-I-Con"),
        hiddenOption("rent-i-con-2", "Rent-I-Con"),
        hiddenOption("rent-i-con-1", "Rent-I-Con"),
      ],
      1,
    );

    expect(
      selectedSearchChoiceOptionIds(choice, choice.options, {
        features: {
          credits: 8,
          memoryRemaining: 1,
          hasInstalledNonNoisyIcebreaker: true,
          rigRoles: new Set(),
          rigDefinitionIds: new Set(),
        },
        effectsForCardId: () => [],
        rolesForCardId: () => [],
        requiredCoverage: "breaker_code_gate",
        preferredCardInstanceId: "rent-i-con-3",
        preferredCardDefinitionId: 35,
      }),
    ).toEqual(["option-rent-i-con-3"]);
  });

  it("prefers a new installable support program over breaker copies already in rig and grip", () => {
    const choice = searchChoice(
      [
        canonicalProgramOption("krash", 251),
        canonicalProgramOption("lockjaw", 149),
      ],
      1,
    );
    const selected = selectedSearchChoiceOptionIds(choice, choice.options, {
      features: {
        credits: 4,
        memoryRemaining: 2,
        hasInstalledNonNoisyIcebreaker: true,
        rigRoles: new Set(AI_HINTS_BY_CARD.get(251)!.roles),
        rigDefinitionIds: new Set([251]),
        gripDefinitionCounts: new Map([[251, 1]]),
      },
      effectsForCardId: (id) => AI_HINTS_BY_CARD.get(id!)!.effects ?? [],
      rolesForCardId: (id) => AI_HINTS_BY_CARD.get(id!)!.roles,
    });

    expect(selected).toEqual(["lockjaw"]);
  });

  it("prefers a fresh support definition over another copy already in grip", () => {
    const choice = searchChoice(
      [
        canonicalProgramOption("lockjaw", 149),
        canonicalProgramOption("clown", 224),
      ],
      1,
    );
    const selected = selectedSearchChoiceOptionIds(choice, choice.options, {
      features: {
        credits: 4,
        memoryRemaining: 2,
        hasInstalledNonNoisyIcebreaker: true,
        rigRoles: new Set(AI_HINTS_BY_CARD.get(251)!.roles),
        rigDefinitionIds: new Set([251]),
        gripDefinitionCounts: new Map([[149, 1]]),
      },
      effectsForCardId: (id) => AI_HINTS_BY_CARD.get(id!)!.effects ?? [],
      rolesForCardId: (id) => AI_HINTS_BY_CARD.get(id!)!.roles,
    });

    expect(selected).toEqual(["clown"]);
  });

  it("takes an affordable plan-aligned event before ordering an unusable program", () => {
    const choice = takeOneArrangeRestChoice([
      option("cloak-a", "Cloak", "program", {
        definitionId: syntheticCardDefinitionId("cloak"),
        memoryCost: 1,
        installCost: 7,
      }),
      option("wiretaps", "Executive Wiretaps", "event", {
        definitionId: syntheticCardDefinitionId("wiretaps"),
        cost: 2,
        playCost: { kind: "fixed", credits: 2 },
      }),
      option("mouse", "Mouse", "program", {
        definitionId: syntheticCardDefinitionId("mouse"),
        memoryCost: 1,
        installCost: 2,
      }),
    ]);
    const selected = selectedSearchChoiceOptionIds(choice, choice.options, {
      features: {
        credits: 3,
        memoryRemaining: 0,
        hasInstalledNonNoisyIcebreaker: false,
        rigRoles: new Set(),
        rigDefinitionIds: new Set(),
      },
      effectsForCardId: () => [],
      rolesForCardId: (cardId) => {
        if (cardId === syntheticCardDefinitionId("cloak"))
          return ["icebreaker_support"];
        if (cardId === syntheticCardDefinitionId("wiretaps"))
          return ["multiaccess", "pressure_hq"];
        return ["hidden_zone_tool"];
      },
      preferredServerId: "hq",
    });

    expect(selected).toBeDefined();
    if (!selected) throw new Error("expected a stack-search selection");
    expect(selected[0]).toBe("wiretaps");
  });

  it("keeps a funded Cloak first and devalues its duplicate in the rest order", () => {
    const choice = takeOneArrangeRestChoice([
      option("cloak-a", "Cloak A", "program", {
        definitionId: syntheticCardDefinitionId("cloak"),
        memoryCost: 1,
        installCost: 7,
      }),
      option("cloak-b", "Cloak B", "program", {
        definitionId: syntheticCardDefinitionId("cloak"),
        memoryCost: 1,
        installCost: 7,
      }),
      option("wiretaps", "Executive Wiretaps", "event", {
        definitionId: syntheticCardDefinitionId("wiretaps"),
        cost: 2,
        playCost: { kind: "fixed", credits: 2 },
      }),
      option("mouse", "Mouse", "program", {
        definitionId: syntheticCardDefinitionId("mouse"),
        memoryCost: 1,
        installCost: 2,
      }),
    ]);
    const selected = selectedSearchChoiceOptionIds(choice, choice.options, {
      features: {
        credits: 8,
        memoryRemaining: 1,
        hasInstalledNonNoisyIcebreaker: true,
        rigRoles: new Set(),
        rigDefinitionIds: new Set(),
      },
      effectsForCardId: (cardId) =>
        cardId === syntheticCardDefinitionId("cloak")
          ? [
              {
                kind: "recurring_economy",
                scope: "runner",
                timing: "persistent",
                resource: "credits",
                target: "non_noisy_icebreaker",
                amount: 3,
                economyMode: "restricted_credit",
                repeatable: true,
              },
            ]
          : [],
      rolesForCardId: (cardId) => {
        if (cardId === syntheticCardDefinitionId("cloak"))
          return ["economy", "icebreaker_support"];
        if (cardId === syntheticCardDefinitionId("wiretaps"))
          return ["multiaccess", "pressure_hq"];
        return ["hidden_zone_tool"];
      },
      preferredServerId: "hq",
    });

    expect(selected).toBeDefined();
    if (!selected) throw new Error("expected a stack-search selection");
    const cloakOptions = choice.options.filter(
      (option) => option.card?.definitionId === syntheticCardDefinitionId("cloak"),
    );
    expect(cloakOptions.map((option) => option.id)).toContain(selected[0]);
    const remainingCloak = cloakOptions.find((option) => option.id !== selected[0])!;
    const mouseIndex = selected.indexOf("mouse");
    expect(mouseIndex).toBeGreaterThan(0);
    expect(selected.indexOf(remainingCloak.id)).toBeGreaterThan(mouseIndex);
  });

  it.each([
    {
      label: "only a noisy breaker can consume the restricted credits",
      credits: 8,
      memoryRemaining: 1,
      hasInstalledNonNoisyIcebreaker: false,
    },
    {
      label: "the recurring-credit program is not immediately usable",
      credits: 6,
      memoryRemaining: 1,
      hasInstalledNonNoisyIcebreaker: true,
    },
  ])("keeps Mouse ahead when $label", (scenario) => {
    const choice = takeOneArrangeRestChoice([
      option("cloak", "Cloak", "program", {
        memoryCost: 1,
        installCost: 7,
      }),
      option("mouse", "Mouse", "program", {
        memoryCost: 1,
        installCost: 2,
      }),
    ]);
    const selected = selectedSearchChoiceOptionIds(choice, choice.options, {
      features: {
        credits: scenario.credits,
        memoryRemaining: scenario.memoryRemaining,
        hasInstalledNonNoisyIcebreaker: scenario.hasInstalledNonNoisyIcebreaker,
        rigRoles: new Set(),
        rigDefinitionIds: new Set(),
      },
      effectsForCardId: (cardId) =>
        cardId === syntheticCardDefinitionId("cloak")
          ? [
              {
                kind: "recurring_economy",
                scope: "runner",
                timing: "persistent",
                resource: "credits",
                target: "non_noisy_icebreaker",
                amount: 3,
                economyMode: "restricted_credit",
                repeatable: true,
              },
            ]
          : [],
      rolesForCardId: (cardId) =>
        cardId === syntheticCardDefinitionId("cloak")
          ? ["icebreaker_support"]
          : ["hidden_zone_tool"],
    });

    expect(selected?.[0]).toBe("mouse");
  });

  it("fails closed for a search-result event with missing play cost", () => {
    const choice = searchChoice(
      [
        option("modeled", "Modeled event", "event", {
          playCost: { kind: "fixed", credits: 1 },
        }),
        option("unmodeled", "Unmodeled event", "event", {
          playCost: undefined,
        }),
      ],
      1,
    );
    expect(() =>
      selectedSearchChoiceOptionIds(choice, choice.options, {
        features: {
          credits: 1,
          memoryRemaining: 4,
          hasInstalledNonNoisyIcebreaker: false,
          rigRoles: new Set(),
          rigDefinitionIds: new Set(),
        },
        effectsForCardId: () => [],
        rolesForCardId: () => [],
      }),
    ).toThrow(
      "Invalid visible play-cost projection for a known event or operation search option.",
    );
  });
});

function searchChoice(
  options: PendingChoice["options"],
  maxSelections = 2,
): PendingChoice {
  return {
    id: "search-choice",
    source: "stack search",
    minSelections: maxSelections,
    maxSelections,
    options,
    cardSearchPresentation: {
      destination: "grip",
    },
  } as unknown as PendingChoice;
}

function sourceOnlyChoice(source: string): PendingChoice {
  const { cardSearchPresentation, stackSearchResolution, ...choice } =
    searchChoice([]);
  void cardSearchPresentation;
  void stackSearchResolution;
  return {
    ...choice,
    source,
  } as PendingChoice;
}

function takeOneArrangeRestChoice(
  options: PendingChoice["options"],
): PendingChoice {
  const { cardSearchPresentation, stackSearchResolution, ...choice } =
    searchChoice(options, options.length);
  void cardSearchPresentation;
  void stackSearchResolution;
  return {
    ...choice,
    source: "p3_37.runner_stack_top5_choose_one_arrange_rest:test:1",
  } as PendingChoice;
}

function option(
  id: string,
  label: string,
  type: string = "event",
  cardOverrides: Record<string, unknown> = {},
): PendingChoice["options"][number] {
  return {
    id,
    label,
    card: {
      definitionId: syntheticCardDefinitionId(id),
      title: label,
      type,
      known: true,
      ...(type === "event" || type === "operation"
        ? { playCost: { kind: "fixed", credits: 0 } }
        : {}),
      ...cardOverrides,
    },
  } as unknown as PendingChoice["options"][number];
}

function hiddenOption(
  instanceId: string,
  label: string,
): PendingChoice["options"][number] {
  return {
    id: `option-${instanceId}`,
    label,
    value: instanceId,
  } as PendingChoice["options"][number];
}

function canonicalProgramOption(optionId: string, definitionId: CardDefinitionId) {
  const card = planningCardFactsByDefinitionId(definitionId)!;
  return option(optionId, card.title, card.type, {
    definitionId: card.id,
    subtypes: card.subtypes,
    memoryCost: card.memoryCost,
    installCost: card.installCost,
    rulesText: card.rulesText,
  });
}
