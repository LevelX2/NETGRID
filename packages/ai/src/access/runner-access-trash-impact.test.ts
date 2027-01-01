import { createGameAfterSetup, getPlayerView } from "@netgrid/engine";
import { syntheticCardDefinitionId } from "@netgrid/engine/test-fixtures/synthetic-card-definition-id";
import {
  planningCardByDefinitionId,
  type PlanningCardView,
} from "@netgrid/cards/planning";
import type { VisibleCard } from "@netgrid/shared";
import { describe, expect, it } from "vitest";
import { assessRunnerAccessTrashImpactFromPlanningCard } from "./runner-access-trash-impact";

describe("assessRunnerAccessTrashImpactFromPlanningCard", () => {
  it("only treats fixed operation income as guaranteed profit for a Solo trash", () => {
    const planningCard = structuredClone(lookupPlanningCard(515));
    const ability = planningCard.engine.abilities?.[0];
    if (!ability) throw new Error("expected an operation");
    // Isolate the per-unit rate from the separate on-play condition.
    Reflect.deleteProperty(ability, "condition");
    const gain = ability.effects[0];
    if (gain?.kind !== "gain_credits" || !gain.per) throw new Error("expected counted income");
    const playerView = getPlayerView(createGameAfterSetup({ seed: "counted-credit-trash" }), "runner");
    const impact = () => assessRunnerAccessTrashImpactFromPlanningCard({
      planningCard,
      accessed: { known: true, definitionId: 515 },
      trashCost: 0,
      runnerCredits: 10,
      economyReserve: 0,
      finiteSoloGrant: true,
      decisionContext: { side: "runner", playerView },
    });
    const profit = "runner_access_solo_denied_operation_profit:3";
    expect(impact()?.evidenceCodes).not.toContain(profit);
    Reflect.deleteProperty(gain, "per");
    expect(impact()?.evidenceCodes).toContain(profit);
  });

  it("uses the advancement mechanic on a different definition and respects bound funds", () => {
    const source = lookupPlanningCard(722);
    const definitionId = syntheticCardDefinitionId("central-advance-reward");
    const params = {
      planningCard: { ...source, cardDefinitionId: definitionId },
      accessed: { known: true, definitionId, rezzed: false },
      centralZone: "hq" as const,
      runnerCredits: 12,
      trashCost: 3,
      economyReserve: 6,
      minimumCreditFloor: 2,
    };
    const impact = assessRunnerAccessTrashImpactFromPlanningCard(params);
    expect(impact).toMatchObject({
      targetDefinitionId: definitionId,
      recommendation: "trash",
      generalCreditCost: 3,
      creditsAfterTrash: 9,
      impactClasses: expect.arrayContaining(["scoring_support"]),
    });
    for (const change of [{ parentReservedCredits: 10 }, { trashCost: 6 }]) {
      const impact = assessRunnerAccessTrashImpactFromPlanningCard({
        ...params,
        ...change,
      });
      expect(impact?.recommendation).toBe("decline");
    }
    expect(
      assessRunnerAccessTrashImpactFromPlanningCard({
        ...params,
        accessed: { ...params.accessed, known: false },
      }),
    ).toBeUndefined();
  });

  it("recognizes an access limit without a tag or economy effect", () => {
    const impact = assess({
      definitionId: 1234,
      trashCost: 2,
      runnerCredits: 6,
      economyReserve: 2,
    });
    expect(impact?.impactClasses).toContain("defense_or_tax");
    expect(impact?.visibleImpactValue).toBeGreaterThan(0);
  });

  it.each([
    { credits: 5, cost: 3, parent: 0, expected: "trash" },
    { credits: 4, cost: 3, parent: 0, expected: "decline" },
    { credits: 5, cost: 3, parent: 5, expected: "decline" },
    { credits: 18, cost: 3, parent: 0, expected: "trash" },
    { credits: 8, cost: 6, parent: 0, expected: "decline" },
    { credits: 2, cost: 3, parent: 0, expected: "decline" },
  ])(
    "values generic recurring income against real liquidity: $credits credits, $cost cost, $parent bound",
    ({ credits, cost, parent, expected }) => {
      const source = lookupPlanningCard(706);
      const definitionId = syntheticCardDefinitionId(
        "human-1bb4-recurring-income",
      );
      const result = assessRunnerAccessTrashImpactFromPlanningCard({
        planningCard: { ...source, cardDefinitionId: definitionId },
        accessed: { known: true, definitionId, rezzed: true },
        runnerCredits: credits,
        trashCost: cost,
        economyReserve: 24,
        minimumCreditFloor: 2,
        parentReservedCredits: parent,
      });
      expect(result).toMatchObject({
        recommendation: expected,
        economyReserve: 2,
        requiredReserve: Math.max(2, parent),
      });
      expect(result!.impactClasses).toContain("recurring_economy");
    },
  );

  it("values profitable repeatable action income without binding its trash to an unbuilt ten-credit economy", () => {
    const income = lookupPlanningCard(671);
    const gain = income.engine
      .abilities!.flatMap((a) => a.effects)
      .find((e) => e.kind === "gain_credits");
    if (!gain || typeof gain.amount !== "number")
      throw Error("Expected fixed credit income");
    const impact = assessRunnerAccessTrashImpactFromPlanningCard({
      planningCard: income,
      accessed: { known: true, definitionId: 671, rezzed: false },
      trashCost: 3,
      runnerCredits: 5,
      economyReserve: 10,
      minimumCreditFloor: 2,
    });
    expect(impact).toMatchObject({
      recommendation: "trash",
      creditsAfterTrash: 2,
      economyReserve: 2,
      repeatableActionCreditProfit: gain.amount - 1,
    });
    expect(impact?.impactClasses).toContain("action_economy");
    const reserved = assessRunnerAccessTrashImpactFromPlanningCard({
      planningCard: lookupPlanningCard(671),
      accessed: { known: true, definitionId: 671 },
      trashCost: 3,
      runnerCredits: 5,
      economyReserve: 10,
      minimumCreditFloor: 2,
      parentReservedCredits: 5,
    });
    expect(reserved).toMatchObject({
      recommendation: "decline",
      requiredReserve: 5,
    });
  });

  it("does not invent repeatable action profit for a source-consuming credit ability", () => {
    const source = lookupPlanningCard(671);
    const ability = source.engine.abilities!.find(
      (ability) => ability.kind === "activated",
    )!;
    const consumed = {
      ...source,
      engine: {
        ...source.engine,
        abilities: [
          {
            ...ability,
            costs: [
              { kind: "action" as const, amount: 1 },
              { kind: "trash_source" as const },
            ],
          },
        ],
      },
    };
    const result = assessRunnerAccessTrashImpactFromPlanningCard({
      planningCard: consumed,
      accessed: { known: true, definitionId: 671 },
      trashCost: 3,
      runnerCredits: 5,
      economyReserve: 10,
      minimumCreditFloor: 2,
    });
    expect(result?.repeatableActionCreditProfit).toBe(0);
    expect(result?.economyReserve).toBe(10);
    expect(result?.impactClasses).not.toContain("action_economy");
  });
  it.each([0, 2])(
    "charges only the reserve deficit caused by spending %s credits",
    (trashCost) => {
      expect(
        assess({
          definitionId: 525,
          trashCost,
          runnerCredits: 3,
          economyReserve: 10,
        }),
      ).toMatchObject({
        recommendation: "trash",
        reserveDeficitBefore: 7,
        additionalReserveDeficit: trashCost,
        liquidityPenalty: trashCost * 180,
      });
    },
  );

  it.each([false, true, undefined])(
    "distinguishes future initialization from an exhausted pool: rezzed=%s",
    (rezzed) => {
      expect(
        assess({
          definitionId: 521,
          rezzed,
          counters: { bit: 0 },
          trashCost: 4,
          runnerCredits: 4,
          economyReserve: 10,
        }),
      ).toMatchObject({
        recommendation: rezzed === false ? "trash" : "decline",
        prospectiveHostedCredits: rezzed === false ? 16 : 0,
        visibleImpactValue: rezzed === false ? 2240 : 0,
      });
    },
  );

  it.each([0, 10])(
    "derives future credits generically and deducts the canonical rez cost %s",
    (rezCost) => {
      const source = lookupPlanningCard(521);
      const definitionId = syntheticCardDefinitionId(
        "fixture-unrezzed-stored-economy",
      );
      const planningCard = {
        ...source,
        engine: {
          ...source.engine,
          characteristics: {
            ...source.engine.characteristics,
            numeric: { ...source.engine.characteristics.numeric, rezCost },
          },
        },
        cardDefinitionId: definitionId,
      };
      expect(
        assess({
          definitionId,
          planningCard,
          rezzed: false,
          trashCost: 4,
          runnerCredits: 4,
          economyReserve: 10,
        }),
      ).toMatchObject({
        prospectiveHostedCredits: 16,
        visibleImpactValue: 2240 - rezCost * 180,
        recommendation: rezCost === 0 ? "trash" : "decline",
      });
    },
  );

  it("fails closed when a prospective pool has no canonical rez cost", () => {
    const source = lookupPlanningCard(521);
    const planningCard = {
      ...source,
      engine: {
        ...source.engine,
        characteristics: {
          ...source.engine.characteristics,
          numeric: { ...source.engine.characteristics.numeric, rezCost: null },
        },
      },
    } as unknown as PlanningCardView;
    expect(() =>
      assess({
        definitionId: source.cardDefinitionId,
        planningCard,
        rezzed: false,
        trashCost: 4,
        runnerCredits: 4,
        economyReserve: 10,
      }),
    ).toThrow("runner_access_trash_missing_prospective_rez_cost");
  });

  it("does not attribute another target's initialization to the accessed source", () => {
    const source = lookupPlanningCard(521);
    const planningCard = {
      ...source,
      prospectiveCapabilities: {
        ...source.prospectiveCapabilities,
        capabilities: source.prospectiveCapabilities.capabilities.map(
          (capability) => ({
            ...capability,
            descriptors: capability.descriptors.map((descriptor) =>
              descriptor.kind === "target"
                ? { ...descriptor, value: "other" }
                : descriptor,
            ),
          }),
        ),
      },
    } as PlanningCardView;
    expect(
      assess({
        definitionId: source.cardDefinitionId,
        planningCard,
        rezzed: false,
        trashCost: 4,
        runnerCredits: 4,
        economyReserve: 10,
      }),
    ).toMatchObject({ recommendation: "decline", prospectiveHostedCredits: 0 });
  });

  it("values a recurring draw-tag threat across a temporary reserve deficit", () => {
    expect(
      assess({
        definitionId: 525,
        trashCost: 2,
        runnerCredits: 10,
        economyReserve: 10,
      }),
    ).toMatchObject({
      recommendation: "trash",
      creditsAfterTrash: 8,
      economyReserve: 10,
      liquidityPenalty: 360,
      impactClasses: ["damage_or_tags"],
    });
  });
  it.each([true, false])(
    "derives recurring draw-tag impact from capability facts, present=%s",
    (present) => {
      const source = lookupPlanningCard(525);
      const definitionId = syntheticCardDefinitionId(
        "fixture-recurring-draw-tax",
      );
      const planningCard = {
        ...source,
        cardDefinitionId: definitionId,
        planningAnnotations: {
          schemaVersion: "card-planning-annotations-v1",
          card: [],
          capabilities: [],
        },
        prospectiveCapabilities: {
          ...source.prospectiveCapabilities,
          capabilities: present
            ? source.prospectiveCapabilities.capabilities
            : [],
        },
      } as PlanningCardView;
      const result = assess({
        definitionId,
        planningCard,
        trashCost: 2,
        runnerCredits: 10,
        economyReserve: 10,
      });
      expect(result?.recommendation).toBe(present ? "trash" : "decline");
      expect(result?.impactClasses.includes("damage_or_tags")).toBe(present);
      expect(
        assessRunnerAccessTrashImpactFromPlanningCard({
          planningCard,
          accessed: { known: false, definitionId },
          trashCost: 2,
          runnerCredits: 10,
          economyReserve: 10,
        }),
      ).toBeUndefined();
    },
  );
  it("does not invent recurring income for a depleted finite pool even at zero trash cost", () => {
    expect(
      assess({
        definitionId: 538,
        counters: { bit: 0 },
        trashCost: 0,
        runnerCredits: 10,
        economyReserve: 4,
      }),
    ).toMatchObject({
      recommendation: "decline",
      visibleImpactValue: 0,
      impactClasses: [],
    });
  });

  it("values observed transferable advancement counters without a card-name rule", () => {
    const planningCard = lookupPlanningCard(559);
    const project = (advancementCounters: number, rezzed = true, trashCost = 1) =>
      assessRunnerAccessTrashImpactFromPlanningCard({
        planningCard,
        accessed: {
          known: true,
          definitionId: planningCard.cardDefinitionId,
          advancementCounters,
          rezzed,
        },
        trashCost,
        runnerCredits: 4,
        economyReserve: 5,
      });
    expect(project(0, false)?.recommendation).toBe("decline");
    expect(project(0, true, 3)?.recommendation).toBe("decline");
    expect(project(0)).toMatchObject({
      recommendation: "trash",
      impactClasses: ["scoring_support"],
    });
    expect(project(2)).toMatchObject({
      recommendation: "trash",
      impactClasses: ["scoring_support"],
    });
    expect(
      project(2)!.visibleImpactValue - project(0)!.visibleImpactValue,
    ).toBe(800);
  });

  it("recognizes canonical damage and tag access effects as hazardous assets", () => {
    expect(
      assess({
        definitionId: 557,
        trashCost: 0,
        runnerCredits: 10,
        economyReserve: 4,
      }),
    ).toMatchObject({
      recommendation: "trash",
      impactClasses: ["damage_or_tags"],
    });
  });

  it("recognizes the visible value of removing a persistent link penalty upgrade", () => {
    const impact = assess({
      definitionId: 566,
      trashCost: 2,
      runnerCredits: 18,
      economyReserve: 4,
    });

    expect(impact).toMatchObject({
      recommendation: "trash",
      opportunityCost: 360,
    });
    expect(impact?.impactClasses).not.toContain("damage_or_tags");
  });

  it("justifies trashing a finite campaign with fourteen visible stored credits", () => {
    const assessment = assess({
      definitionId: 521,
      counters: { bit: 14 },
      trashCost: 4,
      runnerCredits: 5,
      economyReserve: 4,
    });

    expect(assessment).toMatchObject({
      targetDefinitionId: 521,
      recommendation: "trash",
      trashCost: 4,
      generalCreditCost: 4,
      dedicatedTrashCredits: 0,
      creditsAfterTrash: 1,
      visibleImpactValue: 1960,
      impactClasses: ["stored_economy"],
    });
    expect(assessment?.evidenceCodes).toEqual(
      expect.arrayContaining([
        "runner_access_trash_cost:4",
        "runner_access_trash_credits_after:1",
        "runner_access_trash_visible_stored_credits:14",
        "runner_access_trash_uncertainty:conservative",
        "runner_access_trash_opportunity_cost:720",
        expect.stringMatching(/^runner_access_trash_margin:/u),
      ]),
    );
  });

  it("declines an exhausted finite campaign when the trash cost is high", () => {
    const assessment = assess({
      definitionId: 521,
      counters: { bit: 0 },
      trashCost: 4,
      runnerCredits: 5,
      economyReserve: 4,
    });

    expect(assessment).toMatchObject({
      recommendation: "decline",
      visibleImpactValue: 0,
      impactClasses: [],
    });
  });

  it("values a differently named recurring campaign from canonical timing and counters", () => {
    const assessment = assess({
      definitionId: 523,
      counters: { bit: 8 },
      trashCost: 7,
      runnerCredits: 16,
      economyReserve: 3,
    });

    expect(assessment).toMatchObject({
      recommendation: "trash",
      impactClasses: ["stored_economy", "recurring_economy"],
    });
    expect(assessment?.evidenceCodes).toContain(
      "runner_access_trash_recurring_economy_per_turn:2",
    );
  });

  it("recognizes visible scoring protection without an economy effect", () => {
    const assessment = assess({
      definitionId: 578,
      trashCost: 1,
      runnerCredits: 5,
      economyReserve: 3,
    });

    expect(assessment).toMatchObject({
      recommendation: "trash",
      impactClasses: ["scoring_support", "defense_or_tax"],
      visibleImpactValue: 1200,
    });
  });

  it("declines an expensive fixture with no current visible impact", () => {
    const source = lookupPlanningCard(578);
    const inert = {
      ...source,
      prospectiveCapabilities: {
        ...source.prospectiveCapabilities,
        capabilities: [],
      },
      planningAnnotations: {
        schemaVersion: "card-planning-annotations-v1",
        card: [],
        capabilities: [],
      },
    } as PlanningCardView;
    const assessment = assess({
      definitionId: 578,
      trashCost: 6,
      runnerCredits: 10,
      economyReserve: 2,
      planningCard: inert,
    });

    expect(assessment).toMatchObject({
      recommendation: "decline",
      visibleImpactValue: 0,
      opportunityCost: 1080,
      impactClasses: [],
    });
  });

  it("lets a bound parent reserve flip an otherwise attractive trash", () => {
    const unconstrained = assess({
      definitionId: 523,
      counters: { bit: 8 },
      trashCost: 7,
      runnerCredits: 16,
      economyReserve: 3,
    });
    const constrained = assess({
      definitionId: 523,
      counters: { bit: 8 },
      trashCost: 7,
      runnerCredits: 16,
      economyReserve: 3,
      parentReservedCredits: 15,
    });

    expect(unconstrained?.recommendation).toBe("trash");
    expect(constrained).toMatchObject({
      recommendation: "decline",
      parentReservedCredits: 15,
      creditsAfterTrash: 9,
      liquidityPenalty: 1080,
    });
  });
});

function assess(params: {
  definitionId: number;
  counters?: VisibleCard["counters"];
  rezzed?: boolean | undefined;
  trashCost: number;
  runnerCredits: number;
  economyReserve: number;
  parentReservedCredits?: number;
  planningCard?: PlanningCardView;
}) {
  const planningCard =
    params.planningCard ?? lookupPlanningCard(params.definitionId);
  return assessRunnerAccessTrashImpactFromPlanningCard({
    planningCard,
    accessed: {
      definitionId: params.definitionId,
      known: true,
      ...(params.rezzed !== undefined ? { rezzed: params.rezzed } : {}),
      ...(params.counters ? { counters: params.counters } : {}),
    },
    trashCost: params.trashCost,
    runnerCredits: params.runnerCredits,
    economyReserve: params.economyReserve,
    ...(params.parentReservedCredits !== undefined
      ? { parentReservedCredits: params.parentReservedCredits }
      : {}),
  });
}

function lookupPlanningCard(definitionId: number): PlanningCardView {
  const card = planningCardByDefinitionId(definitionId);
  if (!card) throw new Error(`missing test planning card: ${definitionId}`);
  return card;
}
