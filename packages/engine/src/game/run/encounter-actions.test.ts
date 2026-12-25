import { CARD_DEFINITIONS_BY_ID } from "../../card-definitions";
import {
  type CardDefinition,
  type CardInstance,
  type CardInstanceId,
  type GameState,
  type LegalAction,
} from "@netgrid/shared";
import { describe, expect, it } from "vitest";
import { buildLegalAction } from "../turn/action-builders";
import { proteusTestCardDefinition } from "../../test/proteus-card-definitions";
import { publicIceRunSubroutineDerivation } from "./public-ice-run-derivation";
import {
  buildRunnerEncounterActions,
  buildRunnerMovementActions,
  type RunnerEncounterActionHost,
} from "./encounter-actions";
import {
  availableRunnerRunCredits,
  runDurationPaymentHost,
} from "./run-duration-payment";

function instance(
  id: string,
  definitionId: number,
  options: Partial<CardInstance> = {},
): CardInstance {
  return {
    id: id as CardInstanceId,
    definitionId,
    owner: options.owner ?? "runner",
    controller: options.controller ?? "runner",
    zone: options.zone ?? { side: "runner", zone: "rig" },
    faceup: options.faceup ?? true,
    rezzed: options.rezzed ?? true,
    strengthModifier: options.strengthModifier ?? 0,
    ...options,
  } as CardInstance;
}

function iceDefinition(options: Partial<CardDefinition> = {}): CardDefinition {
  return {
    ...CARD_DEFINITIONS_BY_ID[601],
    title: "Test Sentry",
    side: "corp",
    type: "ice",
    subtypes: ["sentry"],
    strength: 1,
    subroutines: [{ id: "test_sentry_etr", type: "end_the_run" }],
    ...options,
  } as CardDefinition;
}

function makeState(
  options: {
    breakerDefinitionId?: number;
    ice?: CardDefinition;
    runnerCredits?: number;
    encounteredIceId?: CardInstanceId | undefined;
    timingPoint?: GameState["timingPoint"];
    runPhase?: NonNullable<GameState["run"]>["phase"];
  } = {},
): GameState {
  const breakerId = "breaker_1" as CardInstanceId;
  const iceId = "ice_1" as CardInstanceId;
  const encounteredIceId = Object.hasOwn(options, "encounteredIceId")
    ? options.encounteredIceId
    : iceId;
  return {
    rulesFormatId: "unlimited",
    rulesFormatRevision: "classic-2026-12-06",
    stateVersion: 7,
    activeSide: "runner",
    phase: "run",
    timingPoint: options.timingPoint ?? "run.encounter_ice",
    runner: {
      credits: options.runnerCredits ?? 5,
      clicks: 0,
      tags: 0,
      stack: [],
      grip: [],
      heap: [],
      scoreArea: [],
      identity: "runner_identity" as CardInstanceId,
      rig: {
        programs: [breakerId],
        hardware: [],
        resources: [],
      },
    },
    corp: {
      credits: 5,
      hq: [],
      rd: [],
      archives: [],
      scoreArea: [],
      identity: "corp_identity" as CardInstanceId,
      servers: [
        {
          id: "rd",
          kind: "rd",
          label: "R&D",
          ice: [iceId],
          root: [],
        },
      ],
    },
    cardInstances: {
      [breakerId]: instance(breakerId, options.breakerDefinitionId ?? 598),
      [iceId]: instance(iceId, options.ice?.id ?? 601, {
        owner: "corp",
        controller: "corp",
        zone: { side: "corp", zone: "serverIce", serverId: "rd" },
      }),
    },
    run: {
      runId: 1,
      attackedServerId: "rd",
      phase: options.runPhase ?? "encounter_ice",
      position: { kind: "ice", serverId: "rd", iceIndex: 0 },
      encounteredIceId,
      brokenSubroutineIndexes: [],
      resolvedSubroutineIndexes: [],
    },
    eventLog: [],
    randomCounter: 0,
  } as unknown as GameState;
}

function hostFor(
  state: GameState,
  definitions: Record<string, CardDefinition>,
): RunnerEncounterActionHost {
  return {
    state,
    cards: {
      definitionFor: (cardId) =>
        definitions[state.cardInstances[cardId]!.definitionId]!,
      cardInstanceFor: (cardId) => state.cardInstances[cardId]!,
      cardCounter: () => 0,
      effectiveSubtypesForCard: (_cardId, definition) =>
        definition?.subtypes ?? [],
      hostedProgramStrengthModifier: () => 0,
      publicServerLabel: () => "R&D",
    },
    run: {
      currentRun: () => state.run!,
      currentEncounterSubroutines: (definition) => definition.subroutines ?? [],
      runnerDuringRunCardImplementationLegalActions: () => [],
      runRemainderStrengthBonusForBreaker: () => 0,
      canUseBreakerOnCurrentFort: () => true,
    },
    ice: {
      strengthForIce: (iceId) =>
        definitions[state.cardInstances[iceId]!.definitionId]!.strength ?? 0,
    },
    breaker: {
      selectedServerIcebreakerStrengthCounterBonus: () => 0,
    },
    payment: {
      availableRunnerRunCredits: () => state.runner.credits,
      runJackOutAdditionalCost: (run) =>
        Math.max(0, Math.floor(run.jackOutAdditionalCostForRun ?? 0)),
    },
    actions: {
      buildLegalAction: (type, label, source, costs, payload, metadata) =>
        buildLegalAction(
          state,
          "runner",
          type,
          label,
          source,
          costs,
          payload,
          metadata,
        ),
      abilityMetadata: (sourceCardInstanceId, abilityId, encounteredIceId) => ({
        abilityRef: { sourceCardInstanceId, sourceAbilityId: abilityId },
        effectRef: `effect.${abilityId}`,
        targetRequirements: [
          { id: "encounteredIce", kind: "card", visibility: "public" },
          {
            id: "subroutine",
            kind: "subroutine",
            ...(encounteredIceId ? { sourceIceRef: encounteredIceId } : {}),
          },
        ],
      }),
    },
    costs: {
      breakSubroutineCostBreakdown: (baseCost) => ({
        baseCost,
        legacyRunAdditionalCost: 0,
        runnerHardwareAdditionalCost: 0,
        cardImplementationAdditionalCost: 0,
        additionalCost: 0,
        totalCost: baseCost,
        publicPayload: { breakSubroutineBaseCost: baseCost },
      }),
    },
    callbacks: {
      postPassSpecialWindowActions: () => [],
    },
  };
}

function definitionsFor(
  state: GameState,
  ice: CardDefinition,
): Record<string, CardDefinition> {
  const breakerDefinition =
    CARD_DEFINITIONS_BY_ID[state.cardInstances.breaker_1!.definitionId]!;
  return {
    [breakerDefinition.id]: breakerDefinition,
    [ice.id]: ice,
  };
}

describe("runner encounter action generation", () => {
  it.each([
    { active: false, broken: [], expected: 0 },
    { active: true, broken: [], expected: 3 },
    { active: true, broken: [0], expected: 3 },
    { active: true, broken: [0, 1], expected: 0 },
  ])(
    "quotes outstanding full-break damage: %j",
    ({ active, broken, expected }) => {
      const ice = iceDefinition({
        subroutines: [
          { id: "damage", type: "do_damage", damageType: "net", amount: 3 },
          { id: "lock", type: "set_next_encounter_no_break_subroutines" },
        ],
      });
      const state = makeState({ breakerDefinitionId: 251, ice });
      state.run!.fatalDamageActiveForEncounter = active;
      state.run!.fatalDamageAmountForEncounter = 3;
      state.run!.brokenSubroutineIndexes = broken;
      const actions = buildRunnerEncounterActions(
        hostFor(state, definitionsFor(state, ice)),
      ).legalActions;
      expect(
        actions.find((action) => action.type === "continue_run")?.payload
          ?.encounterFullBreakDamage,
      ).toBe(expected);
    },
  );
  it.each(
    [251, 219].flatMap((breakerDefinitionId) =>
      [0, 1, undefined].map((amount) => ({ breakerDefinitionId, amount })),
    ),
  )(
    "certifies only explicit zero damage for $breakerDefinitionId, amount=$amount",
    ({ amount, breakerDefinitionId }) => {
      const ice = iceDefinition({
        strength: 0,
        subroutines: [
          {
            id: "damage",
            type: "do_damage",
            damageType: "net",
            ...(amount !== undefined ? { amount } : {}),
          },
          { id: "stop", type: "end_the_run" },
        ],
      });
      const state = makeState({ breakerDefinitionId, ice });
      const actions = buildRunnerEncounterActions(
        hostFor(state, definitionsFor(state, ice)),
      ).legalActions;
      expect(actions.filter((a) => a.type === "break_subroutine").map(
        (a) => [a.payload?.iceId, a.payload?.subroutineIndex],
      )).toEqual([["ice_1", 0], ["ice_1", 1]]);
      expect(
        actions.find(
          (a) =>
            a.type === "break_subroutine" && a.payload?.subroutineIndex === 0,
        )?.payload?.breakSubroutinePurpose,
      ).toBe(amount === 0 ? "zero_damage_no_secondary_effect" : undefined);
      expect(
        actions.find(
          (a) =>
            a.type === "break_subroutine" && a.payload?.subroutineIndex === 1,
        )?.payload?.breakSubroutinePurpose,
      ).toBeUndefined();
      state.run!.fatalDamageActiveForEncounter = true;
      expect(
        buildRunnerEncounterActions(
          hostFor(state, definitionsFor(state, ice)),
        ).legalActions.every(
          (a) => a.payload?.breakSubroutinePurpose === undefined,
        ),
      ).toBe(true);
    },
  );

  it.each([37, 164, 258])(
    "retains full-break value from %s",
    (definitionId) => {
      const ice = iceDefinition({
        strength: 0,
        subroutines: [
          { id: "damage", type: "do_damage", damageType: "net", amount: 0 },
        ],
      });
      const state = makeState({ breakerDefinitionId: 251, ice });
      state.runner.rig.programs.push("support" as CardInstanceId);
      state.cardInstances.support = instance("support", definitionId);
      const definitions = definitionsFor(state, ice);
      definitions[definitionId] = CARD_DEFINITIONS_BY_ID[definitionId]!;
      const host = hostFor(state, definitions);
      const actions = buildRunnerEncounterActions(host).legalActions;
      expect(actions.some((a) => a.type === "break_subroutine" &&
        a.payload?.iceId === "ice_1" && a.payload?.subroutineIndex === 0)).toBe(true);
      expect(
        actions.every(
          (a) => a.payload?.breakSubroutinePurpose === undefined,
        ),
      ).toBe(true);
    },
  );

  it.each([0, 1])(
    "uses the current derived damage with %i outer ICE",
    (outerCount) => {
      const ice = proteusTestCardDefinition(79);
      const state = makeState({ breakerDefinitionId: 251, ice });
      state.cardInstances.ice_1!.definitionId = ice.id;
      if (outerCount) {
        state.cardInstances.outer = instance("outer", ice.id, {
          owner: "corp",
          controller: "corp",
          zone: { side: "corp", zone: "serverIce", serverId: "rd" },
        });
        state.corp.servers[0]!.ice.push("outer" as CardInstanceId);
      }
      const host = hostFor(state, definitionsFor(state, ice));
      host.ice.strengthForIce = () => 0;
      host.run.currentEncounterSubroutines = (definition) => {
        const quote = publicIceRunSubroutineDerivation(
          state,
          "ice_1" as CardInstanceId,
          definition.subroutines!,
        );
        return [...quote.printedSubroutines, ...quote.appendedSubroutines];
      };
      const action = buildRunnerEncounterActions(host).legalActions.find(
        (a) =>
          a.type === "break_subroutine" && a.payload?.subroutineIndex === 0,
      )!;
      expect(action.payload?.breakSubroutinePurpose).toBe(
        outerCount ? undefined : "zero_damage_no_secondary_effect",
      );
    },
  );
  it("returns no encounter actions without an active encountered ICE", () => {
    const state = makeState({ encounteredIceId: undefined });
    const ice = iceDefinition();

    const result = buildRunnerEncounterActions(
      hostFor(state, definitionsFor(state, ice)),
    );

    expect(result.legalActions).toEqual([]);
  });

  it("does not expose breaker actions beyond the active run-action spending cap", () => {
    const state = makeState();
    const ice = iceDefinition();
    state.run!.runActionSpendingCap = {
      sourceCardInstanceId: "wilson" as CardInstanceId,
      limit: 3,
      spent: 3,
    };
    const host = hostFor(state, definitionsFor(state, ice));
    host.payment.availableRunnerRunCredits = (breakerId) =>
      availableRunnerRunCredits(runDurationPaymentHost(state), breakerId);

    const result = buildRunnerEncounterActions(host);

    expect(
      result.legalActions.filter(
        (action) =>
          action.type === "pump_breaker" || action.type === "break_subroutine",
      ),
    ).toEqual([]);
    expect(
      result.legalActions.some((action) => action.type === "continue_run"),
    ).toBe(true);
  });

  it("keeps pump, break and continue action order and payloads stable", () => {
    const state = makeState();
    const ice = iceDefinition();
    const other = "same_sentry_other_fort" as CardInstanceId;
    state.cardInstances[other] = instance(other, ice.id, {
      owner: "corp", controller: "corp", zone: { side: "corp", zone: "serverIce", serverId: "hq" },
    });
    state.corp.servers.push({ id: "hq", kind: "hq", label: "HQ", ice: [other], root: [] });
    const before = structuredClone(state);

    const result = buildRunnerEncounterActions(
      hostFor(state, definitionsFor(state, ice)),
    );

    expect(result.legalActions.map((action) => action.type)).toEqual([
      "pump_breaker",
      "break_subroutine",
      "continue_run",
    ]);
    const pump = result.legalActions[0]!;
    expect(pump.actionId).toBe("rj.breaker_1.breaker_1.breaker_1.installed-position-v2:1.701");
    expect(pump.payload).toMatchObject({
      cardId: "breaker_1",
      breakerId: "breaker_1",
      iceId: "ice_1",
      pumpStrengthAmount: 1,
      cardImplementationCapabilityBindingKind: "card_spec_capability_key",
      cardImplementationAbilityKey: "simple_killer_pump",
      cardImplementationAbilityId: 701,
    });
    expect(pump.payload).not.toHaveProperty("cardImplementationAbilityIndex");
    expect(pump.payload).not.toHaveProperty(
      "cardImplementationLifecycleAbilityIndex",
    );
    expect(pump.abilityRef).toEqual({
      sourceCardInstanceId: "breaker_1",
      sourceAbilityId: 701,
    });
    const breaker = result.legalActions[1]!;
    expect(breaker.actionId).toBe(
      "r3.breaker_1.breaker_1.breaker_1.installed-position-v2:1.0.test_sentry_etr.700",
    );
    expect(breaker.costs).toEqual([{ credits: 1 }]);
    expect(breaker.payload).toMatchObject({
      cardId: "breaker_1",
      breakerId: "breaker_1",
      iceId: "ice_1",
      subroutineIndex: 0,
      subroutineId: "test_sentry_etr",
      targetIceDefinitionId: 601,
      targetIceTitle: "Test Sentry",
      breakSubroutineBaseCost: 1,
      cardImplementationCapabilityBindingKind: "card_spec_capability_key",
      cardImplementationAbilityKey: "simple_killer_break_sentry",
      cardImplementationAbilityId: 700,
    });
    expect(breaker.abilityRef).toEqual({
      sourceCardInstanceId: "breaker_1",
      sourceAbilityId: 700,
    });
    expect(result.legalActions[2]!).toMatchObject({
      encounterSubroutineIds: ["test_sentry_etr"],
      payload: {
        encounterContinue: true,
        sourceDefinitionId: 601,
        unbrokenSubroutineCount: 1,
        encounterWillEndRun: true,
      },
    });
    expect(state).toEqual(before);
  });

  it("describes a combined end-run and delayed source-trash subroutine", () => {
    const state = makeState();
    const ice = iceDefinition({
      subroutines: [
        {
          id: "test_sentry_etr_and_delayed_self_trash",
          type: "end_the_run_and_trash_source_at_end_of_turn",
        },
      ],
    });

    const result = buildRunnerEncounterActions(
      hostFor(state, definitionsFor(state, ice)),
    );
    const continueRun = result.legalActions.find(
      (action) => action.type === "continue_run",
    );

    expect(continueRun?.label).toBe("Subroutinen auslösen (Run endet)");
    expect(continueRun).toMatchObject({
      encounterSubroutineIds: ["test_sentry_etr_and_delayed_self_trash"],
      payload: {
        encounterContinue: true,
        encounterWillEndRun: true,
        encounterSourceWillTrashAtEndOfTurn: true,
      },
    });
  });

  it("keeps the independent pump available when the breaker cannot break this ICE type", () => {
    const state = makeState({ breakerDefinitionId: 591 });
    const ice = iceDefinition();

    const result = buildRunnerEncounterActions(
      hostFor(state, definitionsFor(state, ice)),
    );

    expect(result.legalActions.map((action) => action.type)).toEqual([
      "pump_breaker",
      "continue_run",
    ]);
    expect(result.legalActions[0]!.payload).toMatchObject({
      breakerId: "breaker_1", iceId: "ice_1",
    });
    expect(result.legalActions[1]!.encounterSubroutineIds).toEqual(["test_sentry_etr"]);
  });

  it("builds Proteus PRO004 simple icebreaker pump and break LegalActions from real Proteus definitions", () => {
    const cases = [
      {
        definitionId: 137,
        title: "Big Frackin' Gun",
        iceSubtype: "sentry",
        offSubtype: "wall",
        subroutineCount: 5,
        breakCost: 6,
        breakIndexes: "0,1,2,3,4",
        pumpCost: 1,
        pumpAmount: 1,
      },
      {
        definitionId: 139,
        title: "Boring Bit",
        iceSubtype: "wall",
        offSubtype: "sentry",
        subroutineCount: 1,
        breakCost: 2,
        pumpCost: 1,
        pumpAmount: 1,
      },
      {
        definitionId: 141,
        title: "Corrosion",
        iceSubtype: "wall",
        offSubtype: "sentry",
        subroutineCount: 1,
        breakCost: 0,
        pumpCost: 1,
        pumpAmount: 1,
      },
      {
        definitionId: 151,
        title: "Redecorator",
        iceSubtype: "sentry",
        offSubtype: "wall",
        subroutineCount: 2,
        breakCost: 1,
        breakIndexes: "0,1",
        pumpCost: 3,
        pumpAmount: 1,
      },
      {
        definitionId: 153,
        title: "Skeleton Passkeys",
        iceSubtype: "code_gate",
        offSubtype: "wall",
        subroutineCount: 1,
        breakCost: 0,
        pumpCost: 3,
        pumpAmount: 4,
      },
      {
        definitionId: 158,
        title: "Wrecking Ball",
        iceSubtype: "wall",
        offSubtype: "sentry",
        subroutineCount: 1,
        breakCost: 0,
        pumpCost: 2,
        pumpAmount: 1,
      },
    ] as const;

    for (const testCase of cases) {
      const state = makeState({
        breakerDefinitionId: testCase.definitionId,
        runnerCredits: 20,
      });
      const breakerDefinition = proteusTestCardDefinition(
        testCase.definitionId,
      );
      const matchingIce = iceDefinition({
        id: 601,
        title: `Test ${testCase.iceSubtype}`,
        subtypes: [testCase.iceSubtype],
        strength: 0,
        subroutines: Array.from(
          { length: testCase.subroutineCount },
          (_unused, index) => ({
            id: `test_${testCase.iceSubtype}_${index}`,
            type: "end_the_run" as const,
          }),
        ),
      });

      const result = buildRunnerEncounterActions(
        hostFor(state, {
          [breakerDefinition.id]: breakerDefinition,
          [matchingIce.id]: matchingIce,
        }),
      );

      expect(
        result.legalActions.find((action) => action.type === "pump_breaker"),
        String(testCase.definitionId),
      ).toMatchObject({
        costs: [{ credits: testCase.pumpCost }],
        payload: {
          breakerId: "breaker_1",
          iceId: "ice_1",
          pumpStrengthAmount: testCase.pumpAmount,
        },
      });
      expect(
        result.legalActions.find((action) => action.type === "pump_breaker"),
        String(testCase.definitionId),
      ).toMatchObject({
        label: `${testCase.title}: Stärke +${testCase.pumpAmount}`,
      });

      const breakIndexes =
        "breakIndexes" in testCase ? testCase.breakIndexes : undefined;
      const breakAction = breakIndexes
        ? result.legalActions.find(
            (action) =>
              action.type === "break_subroutine" &&
              action.subroutineIndexes?.join(",") === breakIndexes,
          )
        : result.legalActions.find(
            (action) =>
              action.type === "break_subroutine" &&
              action.payload?.subroutineIndex === 0,
          );
      expect(breakAction, String(testCase.definitionId)).toMatchObject({
        costs: [{ credits: testCase.breakCost }],
        payload: {
          breakerId: "breaker_1",
          iceId: "ice_1",
          breakSubroutineBaseCost: testCase.breakCost,
          ...(breakIndexes ? { multiBreakSubroutines: true } : {}),
        },
      });
      expect(breakAction?.label, String(testCase.definitionId)).toContain(
        testCase.title,
      );
      expect(breakAction?.label, String(testCase.definitionId)).not.toContain(
        "Pile Driver",
      );

      const offTypeState = makeState({
        breakerDefinitionId: testCase.definitionId,
        runnerCredits: 20,
      });
      const offTypeIce = iceDefinition({
        id: 601,
        title: `Test ${testCase.offSubtype}`,
        subtypes: [testCase.offSubtype],
        strength: 0,
      });
      const offTypeResult = buildRunnerEncounterActions(
        hostFor(offTypeState, {
          [breakerDefinition.id]: breakerDefinition,
          [offTypeIce.id]: offTypeIce,
        }),
      );
      expect(
        offTypeResult.legalActions.some(
          (action) => action.type === "break_subroutine",
        ),
        String(testCase.definitionId),
      ).toBe(false);
    }
  });

  it("emits one canonical multi-break action per equivalent subroutine effect multiset", () => {
    const state = makeState({
      breakerDefinitionId: 137,
      runnerCredits: 20,
    });
    const breakerDefinition = proteusTestCardDefinition(137);
    const matchingIce = iceDefinition({
      subroutines: Array.from({ length: 16 }, (_unused, index) => ({
        id: `paid_end_the_run_${index + 1}`,
        type: "end_the_run" as const,
      })),
    });

    const result = buildRunnerEncounterActions(
      hostFor(state, {
        [breakerDefinition.id]: breakerDefinition,
        [matchingIce.id]: matchingIce,
      }),
    );
    const breakActions = result.legalActions.filter(
      (action) => action.type === "break_subroutine",
    );

    expect(breakActions.map((action) => action.subroutineIndexes)).toEqual([
      [0],
      [0, 1],
      [0, 1, 2],
      [0, 1, 2, 3],
      [0, 1, 2, 3, 4],
    ]);
  });

  it("preserves multi-break choices with different subroutine effects", () => {
    const state = makeState({
      breakerDefinitionId: 137,
      runnerCredits: 20,
    });
    const breakerDefinition = proteusTestCardDefinition(137);
    const matchingIce = iceDefinition({
      subroutines: [
        { id: "end", type: "end_the_run" },
        { id: "net_1", type: "do_damage", damageType: "net", amount: 1 },
        { id: "net_2", type: "do_damage", damageType: "net", amount: 2 },
      ],
    });

    const result = buildRunnerEncounterActions(
      hostFor(state, {
        [breakerDefinition.id]: breakerDefinition,
        [matchingIce.id]: matchingIce,
      }),
    );
    const breakActions = result.legalActions.filter(
      (action) => action.type === "break_subroutine",
    );

    expect(breakActions).toHaveLength(7);
    expect(breakActions.map((action) => action.subroutineIndexes)).toEqual(
      expect.arrayContaining([
        [0, 1],
        [0, 2],
        [1, 2],
        [0, 1, 2],
      ]),
    );
    expect(new Set(breakActions.map((action) => action.subroutineIndexes!.join(",")))).toEqual(
      new Set(["0", "1", "2", "0,1", "0,2", "1,2", "0,1,2"]),
    );
  });

  it("offers paid and unpaid continue actions for pay-or-end-run subroutines", () => {
    const state = makeState({
      breakerDefinitionId: 591,
      ice: iceDefinition({
        subroutines: [
          {
            id: "test_pay_or_end",
            type: "end_the_run_unless_runner_pays",
            amount: 2,
          },
        ],
      }),
    });
    const ice = iceDefinition({
      subroutines: [
        {
          id: "test_pay_or_end",
          type: "end_the_run_unless_runner_pays",
          amount: 2,
        },
      ],
    });

    const result = buildRunnerEncounterActions(
      hostFor(state, definitionsFor(state, ice)),
    );

    expect(result.legalActions.map((action) => action.type)).toEqual([
      "pump_breaker",
      "continue_run",
      "continue_run",
    ]);
    const continuations = result.legalActions.filter(
      (action) => action.type === "continue_run",
    );
    expect(continuations[0]!.label).toBe(
      "Subroutinen auslösen (Runner zahlt 2 Credit)",
    );
    expect(continuations[0]!.costs).toEqual([{ credits: 2 }]);
    expect(continuations[0]!).toMatchObject({
      payOrEndRunSubroutineIndexes: [0],
      payload: {
        encounterContinue: true,
        encounterWillEndRun: false,
        payOrEndRunSubroutinePayment: 2,
      },
    });
    expect(continuations[1]!.payload).toMatchObject({
      encounterContinue: true,
      encounterWillEndRun: true,
    });
    expect(continuations[0]!.actionId).not.toBe(continuations[1]!.actionId);
  });

  it("offers only the first unresolved pay-or decision", () => {
    const ice = iceDefinition({
      subroutines: [
        {
          id: "first_pay_or_end",
          type: "end_the_run_unless_runner_pays",
          amount: 1,
        },
        {
          id: "second_pay_or_end",
          type: "end_the_run_unless_runner_pays",
          amount: 2,
        },
      ],
    });
    const state = makeState({ ice, runnerCredits: 2 });

    const result = buildRunnerEncounterActions(
      hostFor(state, definitionsFor(state, ice)),
    );

    const continueActions = result.legalActions.filter(
      (legalAction) => legalAction.type === "continue_run",
    );
    expect(continueActions).toHaveLength(2);
    expect(continueActions[0]).toMatchObject({
      costs: [{ credits: 1 }],
      payload: { payOrEndRunSubroutinePayment: 1 },
      encounterSubroutineIds: ["first_pay_or_end"],
      payOrEndRunSubroutineIndexes: [0],
    });
    expect(continueActions[1]).toMatchObject({
      encounterSubroutineIds: ["first_pay_or_end"],
    });
    const progressed = structuredClone(state);
    progressed.run!.resolvedSubroutineIndexes = [0];
    const next = buildRunnerEncounterActions(hostFor(progressed, definitionsFor(progressed, ice)))
      .legalActions.filter((a) => a.type === "continue_run");
    expect(next).toHaveLength(2);
    expect(next[0]).toMatchObject({
      costs: [{ credits: 2 }],
      encounterSubroutineIds: ["second_pay_or_end"],
      payOrEndRunSubroutineIndexes: [1],
    });
    expect(next[1]?.encounterSubroutineIds).toEqual(["second_pay_or_end"]);
  });

  it("resolves earlier deterministic subroutines before offering payment", () => {
    const ice = iceDefinition({
      subroutines: [
        { id: "gain_credit", type: "corp_gain_credit", amount: 1 },
        {
          id: "pay_or_end",
          type: "end_the_run_unless_runner_pays",
          amount: 1,
        },
      ],
    });
    const state = makeState({ ice, runnerCredits: 1 });

    const result = buildRunnerEncounterActions(
      hostFor(state, definitionsFor(state, ice)),
    );
    const continueActions = result.legalActions.filter(
      (legalAction) => legalAction.type === "continue_run",
    );

    expect(continueActions).toHaveLength(1);
    expect(continueActions[0]).toMatchObject({
      costs: [],
      payload: {},
      encounterSubroutineIds: ["gain_credit"],
    });
    expect(continueActions[0]).not.toHaveProperty(
      "payOrEndRunSubroutineIndexes",
    );
    state.run!.resolvedSubroutineIndexes = [0];
    const next = buildRunnerEncounterActions(hostFor(state, definitionsFor(state, ice)))
      .legalActions.filter((a) => a.type === "continue_run");
    expect(next).toHaveLength(2);
    expect(next[0]).toMatchObject({
      costs: [{ credits: 1 }],
      encounterSubroutineIds: ["pay_or_end"],
      payOrEndRunSubroutineIndexes: [1],
    });
  });

  it("keeps movement jack-out and continue actions stable", () => {
    const state = makeState({
      timingPoint: "run.jack_out_window",
      runPhase: "movement",
    });
    const { encounteredIceId: _encounteredIceId, ...movementRun } = state.run!;
    void _encounteredIceId;
    state.run = {
      ...movementRun,
      jackOutAdditionalCostForRun: 2,
      activeIceProgramTrashSourceIceId: "ice_1" as CardInstanceId,
    };
    const ice = iceDefinition();

    const result = buildRunnerMovementActions(
      hostFor(state, definitionsFor(state, ice)),
    );

    expect(result.legalActions.map((action) => action.type)).toEqual([
      "jack_out",
      "continue_run",
    ]);
    expect(result.legalActions[0]!.actionId).toBe("rd");
    expect(result.legalActions[0]!.costs).toEqual([{ credits: 2 }]);
    expect(result.legalActions[0]!.payload).toMatchObject({
      v1922CorpIceAbility: "jack_out_tax_after_passed_rezzed_ice",
      jackOutAdditionalCost: 2,
      sourceDefinitionId: 601,
    });
    expect(result.legalActions[1]!.actionId).toBe("r5");
  });
});
