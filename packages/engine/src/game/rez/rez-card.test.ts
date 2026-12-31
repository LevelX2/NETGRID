import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { effectDrivenCorpIceRezAgendaPointCost, rezCard, type RezCardHost } from "./rez-card";
import type {
  CardDefinition,
  CardDefinitionId,
  CardInstance,
  CardInstanceId,
  CounterType,
  GameState,
  LegalAction,
  Side,
} from "@netgrid/shared";
import type { CardVariableRezImplementation } from "../../ability-engine/definition-types";
import { CARD_DEFINITIONS_BY_ID } from "../../card-definitions";
import { cardImplementationForDefinitionId } from "../../card-implementations/registry";
import { assertCorpRezCostQuoteValid, type CostQuote } from "../payment";

describe("rez card execution", () => {
  it("rezzes installed ICE by mutating the existing card instance and continuing the encounter", () => {
    const iceId = "ice_1" as CardInstanceId;
    const iceDefinition = CARD_DEFINITIONS_BY_ID[491]!;
    const state = minimalState({
      cardInstances: {
        [iceId]: instance(iceId, iceDefinition.id, "serverIce"),
      },
    });
    const calls = testCalls();
    const action = rezAction(iceId, { rezCostPaid: 3 });
    const poor = structuredClone(state);
    poor.corp.credits = 2;
    const poorBefore = structuredClone(poor);
    const poorCalls = testCalls();
    expect(() =>
      rezCard(
        testHost(poor, { [iceDefinition.id]: iceDefinition }, poorCalls),
        iceId,
        false,
        rezAction(iceId, { rezCostPaid: 3 }),
      ),
    ).toThrow("Corp kann die Rez-Kosten nicht zahlen.");
    expect(poor).toEqual(poorBefore);
    expect(poorCalls).toEqual(testCalls());

    rezCard(
      testHost(state, { [iceDefinition.id]: iceDefinition }, calls),
      iceId,
      false,
      action,
    );

    expect(state.corp.credits).toBe(7);
    expect(state.cardInstances[iceId]).toMatchObject({
      instanceId: iceId,
      rezzed: true,
      faceup: true,
    });
    expect(state.runnerTurnFlags?.corpRezzedIceThisTurn).toBe(1);
    expect(calls.beginEncounter).toEqual([iceId]);
    expect(calls.rootRez).toEqual([]);
    expect(calls.lifecycle).toEqual([iceId]);
    expect(state.corp.servers[0]?.ice).toEqual([iceId]);
    expect(state.cardInstances[iceId]?.zone).toEqual({ side: "corp", zone: "serverIce", serverId: "r1" });
    const after = structuredClone(state);
    expect(() =>
      rezCard(
        testHost(state, { [iceDefinition.id]: iceDefinition }, calls),
        iceId,
        false,
        rezAction(iceId, { rezCostPaid: 3 }),
      ),
    ).toThrow("ICE ist bereits gerezzt.");
    expect(state).toEqual(after);
    expect(calls.lifecycle).toEqual([iceId]);
    expect(calls.beginEncounter).toEqual([iceId]);
  });

  it("preserves variable ICE rez payload validation and stored variable state", () => {
    const iceId = "variable_ice" as CardInstanceId;
    const iceDefinition = CARD_DEFINITIONS_BY_ID[78]!;
    const state = minimalState({
      cardInstances: {
        [iceId]: instance(iceId, iceDefinition.id, "serverIce"),
      },
    });
    const action = rezAction(iceId, {
      variableRezKind: "x_strength",
      variableRezAdditionalCost: 3,
      variableRezValue: 3,
      variableRezCap: 6,
      effectiveStrengthAfterRez: 3,
      rezCostPaid: 9,
    });
    const variableRez = cardImplementationForDefinitionId(
      iceDefinition.id,
    )!.variableRez!;
    const calls = testCalls();

    rezCard(
      testHost(state, { [iceDefinition.id]: iceDefinition }, calls, {
        variableRez,
      }),
      iceId,
      false,
      action,
    );

    expect(state.corp.credits).toBe(1);
    expect(state.cardInstances[iceId]?.variableIceState).toEqual({
      family: "x_strength",
      additionalCostPaid: 3,
      value: 3,
      cap: 6,
      strength: 3,
    });
  });

  it("uses the current quoted base cost when a run surcharge affects variable ICE", () => {
    const iceId = "surcharged_variable_ice" as CardInstanceId;
    const iceDefinition = CARD_DEFINITIONS_BY_ID[78]!;
    const state = minimalState({
      cardInstances: {
        [iceId]: instance(iceId, iceDefinition.id, "serverIce"),
      },
    });
    state.corp.credits = 20;
    state.run!.corpRezCostSurcharge = {
      kind: "matching_printed_rez_cost",
      sourceDefinitionId: 47 as CardDefinitionId,
    };
    const action = rezAction(iceId, {
      variableRezKind: "x_strength",
      variableRezAdditionalCost: 3,
      variableRezValue: 3,
      variableRezCap: 6,
      effectiveStrengthAfterRez: 3,
      baseRezCost: 12,
      rezCostPaid: 15,
    });
    const variableRez = cardImplementationForDefinitionId(
      iceDefinition.id,
    )!.variableRez!;
    const price = assertCorpRezCostQuoteValid(state, iceId, action, 3);
    expect(price.finalCredits).toBe(12);
    expect(price.publicPayload).toMatchObject({
      corpRezCostSurchargeAmount: 6,
      corpRezCostSurchargeSourceDefinitionId: 47,
    });

    rezCard(
      testHost(state, { [iceDefinition.id]: iceDefinition }, testCalls(), {
        variableRez,
      }),
      iceId,
      false,
      action,
    );

    expect(state.corp.credits).toBe(5);
    expect(state.cardInstances[iceId]?.variableIceState).toMatchObject({
      additionalCostPaid: 3,
      value: 3,
    });
  });

  it("waives only printed rez credits while preserving variable additional credits", () => {
    const iceId = "effect_variable_ice" as CardInstanceId;
    // Both the execution host and the real finite-credit payment owner must
    // refer to the same registered variable ICE and its actual implementation.
    const iceDefinition = CARD_DEFINITIONS_BY_ID[78]!;
    const state = minimalState({
      cardInstances: {
        [iceId]: instance(iceId, iceDefinition.id, "serverIce"),
      },
    });
    const action = rezAction(iceId, {
      variableRezKind: "x_strength",
      variableRezAdditionalCost: 3,
      variableRezValue: 3,
      variableRezCap: 6,
      effectiveStrengthAfterRez: 3,
      rezCostPaid: 3,
    });
    action.costs = [];
    const variableRez = cardImplementationForDefinitionId(
      iceDefinition.id,
    )!.variableRez!;
    const calls = testCalls();

    rezCard(
      testHost(state, { [iceDefinition.id]: iceDefinition }, calls, {
        variableRez,
      }),
      iceId,
      false,
      action,
      { runContinuation: "none", waiveBaseCreditCost: true },
    );

    expect(state.corp.credits).toBe(7);
    expect(action.payload).toMatchObject({
      rezBaseCreditCostWaived: iceDefinition.rezCost,
      rezCostPaid: 3,
    });
    expect(state.cardInstances[iceId]?.variableIceState).toMatchObject({
      additionalCostPaid: 3,
      value: 3,
    });
    expect(calls.lifecycle).toEqual([iceId]);
  });

  it("limits effect-driven agenda point costs to ICE with a public surcharge", () => {
    expect(effectDrivenCorpIceRezAgendaPointCost(CARD_DEFINITIONS_BY_ID[15]!)).toBe(1);
    expect(effectDrivenCorpIceRezAgendaPointCost(CARD_DEFINITIONS_BY_ID[491]!)).toBe(0);
    // Keep the registered surcharge ID to isolate the definition type guard.
    expect(effectDrivenCorpIceRezAgendaPointCost(definition(15, "asset", {}))).toBe(0);
  });

  it("preserves agenda-point rez costs when an effect waives printed credits", () => {
    const glacierId = "effect_glacier" as CardInstanceId;
    const glacierDefinition = definition(15, "ice", {
      rezCost: 6,
    });
    const state = minimalState({
      cardInstances: {
        [glacierId]: instance(glacierId, glacierDefinition.id, "serverIce"),
      },
    });
    state.corpBonusAgendaPoints = 1;
    const action = rezAction(glacierId, { agendaPointCost: 1 });
    action.costs = [];

    rezCard(
      testHost(state, { [glacierDefinition.id]: glacierDefinition }),
      glacierId,
      false,
      action,
      { runContinuation: "none", waiveBaseCreditCost: true },
    );

    expect(state.corp.credits).toBe(10);
    expect(state.corpBonusAgendaPoints).toBe(0);
    expect(action.payload).toMatchObject({
      rezBaseCreditCostWaived: 6,
      rezCostPaid: 0,
      agendaPointCostPaid: 1,
      selfRezAdditionalCostKind: "agenda_point",
    });
  });

  it("keeps ACME agenda-point rez payloads stable", () => {
    const assetId = "acme" as CardInstanceId;
    const assetDefinition = definition(2827789559, "asset", { rezCost: 0 });
    const state = minimalState({
      cardInstances: {
        [assetId]: instance(assetId, assetDefinition.id, "serverRoot"),
      },
    });
    state.activeObligationDebtCount = 2;
    state.corpBonusAgendaPoints = 1;
    const action = rezAction(assetId, { agendaPointCost: 1 }, "rez_card");
    const calls = testCalls();

    rezCard(
      testHost(state, { [assetDefinition.id]: assetDefinition }, calls, {
        acmeDefinitions: new Set([assetDefinition.id]),
      }),
      assetId,
      true,
      action,
    );

    expect(action.payload).toMatchObject({
      agendaPointCost: 1,
      agendaPointCostPaid: 1,
      obligationDebtAbility: "rez_with_agenda_point_cost",
      obligationDebtCountBefore: 2,
      corpBonusAgendaPointsSpent: 1,
    });
    expect(calls.rootQuote).toEqual([assetId]);
  });

  it("spends Glacier's public agenda-point self-rez cost", () => {
    const glacierId = "glacier" as CardInstanceId;
    const glacierDefinition = CARD_DEFINITIONS_BY_ID[15]!;
    const state = minimalState({
      cardInstances: {
        [glacierId]: instance(glacierId, glacierDefinition.id, "serverIce"),
      },
    });
    state.corpBonusAgendaPoints = 1;
    const action = rezAction(glacierId, { agendaPointCost: 1 });

    rezCard(
      testHost(state, { [glacierDefinition.id]: glacierDefinition }),
      glacierId,
      false,
      action,
    );

    expect(state.corpBonusAgendaPoints).toBe(0);
    expect(state.cardInstances[glacierId]).toMatchObject({
      rezzed: true,
      faceup: true,
    });
    expect(action.payload).toMatchObject({
      agendaPointCost: 1,
      agendaPointCostPaid: 1,
      selfRezAdditionalCostKind: "agenda_point",
      corpBonusAgendaPointsSpent: 1,
    });
  });

  it("preserves Paris trace-pool counter payloads", () => {
    const upgradeId = "paris" as CardInstanceId;
    const upgradeDefinition = definition(3414179284, "upgrade", {
      rezCost: 1,
    });
    const state = minimalState({
      cardInstances: {
        [upgradeId]: instance(upgradeId, upgradeDefinition.id, "serverRoot"),
      },
    });
    const action = rezAction(upgradeId, {}, "rez_card");

    rezCard(
      testHost(
        state,
        { [upgradeDefinition.id]: upgradeDefinition },
        testCalls(),
        {
          parisCapacity: new Map([[upgradeId, 4]]),
        },
      ),
      upgradeId,
      true,
      action,
    );

    expect(state.cardInstances[upgradeId]?.counters).toEqual({ bit: 4 });
    expect(action.payload).toMatchObject({
      sourceDefinitionId: upgradeDefinition.id,
      counterType: "bit",
      addedCounterAmount: 4,
      remainingCounters: 4,
    });
  });

  it.each([0, 2, 8])(
    "consumes a bound discount after an effect-driven free rez, amount %i",
    (amount) => {
      const iceId = "effect_target";
      const sourceId = "effect_source";
      const target = CARD_DEFINITIONS_BY_ID[491]!;
      const source = CARD_DEFINITIONS_BY_ID[1249]!;
      const state = minimalState({
        cardInstances: {
          [iceId]: instance(iceId, target.id, "serverIce"),
          [sourceId]: instance(sourceId, source.id, "serverIce"),
        },
      });
      state.run!.nextApproachRezDiscounts = [
        {
          sourceCardInstanceId: sourceId,
          sourceDefinitionId: source.id,
          targetIceId: iceId,
          serverId: "r1",
          runId: state.run!.runId,
          createdAtStateVersion: 1,
          amount,
        },
      ];
      const action = rezAction(iceId, { rezCostPaid: 0 });
      rezCard(
        testHost(state, { [target.id]: target, [source.id]: source }),
        iceId,
        false,
        action,
        { runContinuation: "none", waiveBaseCreditCost: true },
      );
      expect(state.corp.credits).toBe(10);
      expect(state.cardInstances[iceId]!.rezzed).toBe(true);
      expect(state.run!.nextApproachRezDiscounts).toBeUndefined();
      expect(
        JSON.parse(String(action.payload?.nextApproachRezDiscountChangesJson)),
      ).toMatchObject([{ status: "consumed", amount, applied: 0 }]);
    },
  );

  it.each([0, 2, 8])(
    "applies amount %i after variable extras even when the printed rez price is waived",
    (amount) => {
      const iceId = "effect_variable_target";
      const sourceId = "effect_source";
      const target = CARD_DEFINITIONS_BY_ID[78]!;
      const source = CARD_DEFINITIONS_BY_ID[1249]!;
      const state = minimalState({
        cardInstances: {
          [iceId]: instance(iceId, target.id, "serverIce"),
          [sourceId]: instance(sourceId, source.id, "serverIce"),
        },
      });
      state.run!.nextApproachRezDiscounts = [
        {
          sourceCardInstanceId: sourceId,
          sourceDefinitionId: source.id,
          targetIceId: iceId,
          serverId: "r1",
          runId: state.run!.runId,
          createdAtStateVersion: 1,
          amount,
        },
      ];
      const action = rezAction(iceId, {
        variableRezKind: "x_strength",
        variableRezValue: 3,
        variableRezCap: 6,
        variableRezAdditionalCost: 3,
        effectiveStrengthAfterRez: 3,
        rezCostPaid: Math.max(0, 3 - amount),
      });
      action.costs = [];
      rezCard(
        testHost(
          state,
          { [target.id]: target, [source.id]: source },
          testCalls(),
          {
            variableRez: cardImplementationForDefinitionId(target.id)!
              .variableRez!,
          },
        ),
        iceId,
        false,
        action,
        { runContinuation: "none", waiveBaseCreditCost: true },
      );
      expect(state.corp.credits).toBe(10 - Math.max(0, 3 - amount));
      expect(state.cardInstances[iceId]!.variableIceState).toMatchObject({
        value: 3,
        additionalCostPaid: Math.max(0, 3 - amount),
      });
      expect(state.run!.nextApproachRezDiscounts).toBeUndefined();
      expect(
        JSON.parse(String(action.payload?.nextApproachRezDiscountChangesJson)),
      ).toMatchObject([
        { status: "consumed", amount, applied: Math.min(3, amount) },
      ]);
    },
  );

  it("does not import from index.ts", () => {
    const source = readFileSync(
      new URL("./rez-card.ts", import.meta.url),
      "utf8",
    );

    expect(source).not.toContain("../index");
    expect(source).not.toContain("../../index");
  });
});

function definition(
  id: number,
  type: CardDefinition["type"],
  extras: Partial<CardDefinition> = {},
): CardDefinition {
  return {
    id: id as CardDefinitionId,
    title: id,
    type,
    installCost: 0,
    rezCost: 0,
    agendaPoints: 0,
    advancementRequirement: 0,
    mechanics: [],
    subtypes: [],
    ...extras,
  } as CardDefinition;
}

function instance(
  id: CardInstanceId,
  definitionId: CardDefinitionId,
  zone: "serverIce" | "serverRoot",
): CardInstance {
  return {
    instanceId: id,
    definitionId,
    owner: "corp",
    controller: "corp",
    faceup: false,
    rezzed: false,
    advancementCounters: 0,
    strengthModifier: 0,
    zone: { side: "corp", zone, serverId: "r1" },
  } as unknown as CardInstance;
}

function minimalState(input: {
  cardInstances: Record<CardInstanceId, CardInstance>;
}): GameState {
  const ice = Object.values(input.cardInstances)
    .filter((card) => card.zone.zone === "serverIce")
    .map((card) => card.instanceId);
  const root = Object.values(input.cardInstances)
    .filter((card) => card.zone.zone === "serverRoot")
    .map((card) => card.instanceId);
  return {
    rulesFormatId: "unlimited",
    rulesFormatRevision: "classic-2026-12-06",
    stateVersion: 1,
    randomCounter: 0,
    activeSide: ice.length > 0 ? "runner" : "corp",
    phase: ice.length > 0 ? "run" : "corp_action_phase",
    timingPoint: ice.length > 0 ? "run.approach_ice" : "corp_action.main",
    ...(ice.length > 0
      ? {
          run: {
            runId: 1,
            attackedServerId: "r1",
            phase: "approach_ice",
            approachedIceId: ice[0],
            position: { kind: "ice", serverId: "r1", iceIndex: 0 },
          },
        }
      : {}),
    runner: {
      clicks: 4,
      credits: 5,
      stack: [],
      grip: [],
      heap: [],
      scoreArea: [],
      tags: 0,
      memoryUsed: 0,
      memoryLimit: 4,
      rig: { programs: [], hardware: [], resources: [] },
    },
    corp: {
      clicks: 3,
      credits: 10,
      rd: [],
      hq: [],
      archives: [],
      scoreArea: [],
      badPublicity: 0,
      servers: [
        {
          id: "r1",
          kind: "remote",
          label: "Remote 1",
          ice,
          root,
        },
      ],
    },
    cardInstances: input.cardInstances,
    eventLog: [],
  } as unknown as GameState;
}

function rezAction(
  cardId: CardInstanceId,
  payload: NonNullable<LegalAction["payload"]> = {},
  type: "rez_ice" | "rez_card" = "rez_ice",
): LegalAction {
  return {
    actionId: `corp.${type}.${cardId}`,
    type,
    side: "corp",
    label: "Rez",
    source: cardId,
    timingPoint: type === "rez_ice" ? "run.approach_ice" : "corp_action.main",
    expiresAtStateVersion: 1,
    targetRequirements: [],
    costs: [{ credits: Number(payload.rezCostPaid ?? 0) }],
    payload: { cardId, ...payload },
  } as unknown as LegalAction;
}

type TestCalls = {
  beginEncounter: CardInstanceId[];
  rootRez: CardInstanceId[];
  rootQuote: CardInstanceId[];
  lifecycle: CardInstanceId[];
};

function testCalls(): TestCalls {
  return {
    beginEncounter: [],
    rootRez: [],
    rootQuote: [],
    lifecycle: [],
  };
}

type HostOptions = {
  variableRez?: CardVariableRezImplementation;
  acmeDefinitions?: Set<CardDefinitionId>;
  parisCapacity?: Map<CardInstanceId, number>;
};

function testHost(
  state: GameState,
  definitions: Record<CardDefinitionId, CardDefinition>,
  calls = testCalls(),
  options: HostOptions = {},
): RezCardHost {
  const definitionFor = (cardId: CardInstanceId) => {
    const definition = definitions[state.cardInstances[cardId]!.definitionId];
    if (!definition) throw new Error(`Definition fehlt: ${cardId}`);
    return definition;
  };
  return {
    state,
    cards: {
      definitionFor,
      mustInstance: (cardId) => state.cardInstances[cardId]!,
      hasCardImplementationForDefinition: () => false,
      variableRezForDefinition: () => options.variableRez,
      stableSubtypeList: (subtypes) =>
        [...new Set(subtypes.map((subtype) => subtype.toLowerCase()))].sort(),
    },
    run: {
      mustRun: () => {
        if (!state.run) throw new Error("Run fixture fehlt.");
        return state.run;
      },
      handleRunRootRezPostRez: (cardId) => {
        calls.rootRez.push(cardId);
      },
      beginEncounter: (cardId) => {
        calls.beginEncounter.push(cardId);
      },
    },
    payment: {
      rezCostForCard: (cardId) => definitionFor(cardId).rezCost ?? 0,
      assertCorpRezCostQuoteValid: (
        cardId,
        legalAction,
        additionalCreditCost,
      ) =>
        assertCorpRezCostQuoteValid(
          state,
          cardId,
          legalAction,
          additionalCreditCost,
        ),
      assertCorpRootRezCostQuoteValid: (cardId, legalAction) => {
        calls.rootQuote.push(cardId);
        return quote(
          cardId,
          Number(definitionFor(cardId).rezCost ?? 0),
          legalAction,
        );
      },
      creditCostForAction: (legalAction) =>
        legalAction.costs.reduce(
          (sum, cost) => sum + Number(cost.credits ?? 0),
          0,
        ),
      spendCredits: (side: Side, amount) => {
        state[side].credits -= amount;
      },
    },
    corp: {
      isObligationDebtDefinition: (definitionId) =>
        options.acmeDefinitions?.has(definitionId) ?? false,
      spendCorpAgendaPointCost: (requiredPoints) => {
        const paidPoints = Math.min(
          requiredPoints,
          Math.max(0, Math.floor(state.corpBonusAgendaPoints ?? 0)),
        );
        state.corpBonusAgendaPoints =
          Math.max(0, Math.floor(state.corpBonusAgendaPoints ?? 0)) -
          paidPoints;
        return {
          paidPoints,
          bonusPointsSpent: paidPoints,
          spentAgendaIds: [],
          spentAgendaDefinitionIds: [],
        };
      },
      activeObligationCount: () =>
        Math.max(0, Math.floor(state.activeObligationDebtCount ?? 0)),
    },
    runner: {
      ensureTurnFlags: () =>
        (state.runnerTurnFlags ??= {
          stoleAgendaThisTurn: false,
          stoleAgendaLastTurn: false,
        }),
    },
    counters: {
      setCardCounter: (cardId, counterType, amount) => {
        const key = counterType as CounterType;
        const card = state.cardInstances[cardId]!;
        card.counters = { ...(card.counters ?? {}), [key]: amount };
      },
    },
    lifecycle: {
      executeOnRez: (_legalAction, _definition, cardId) => {
        calls.lifecycle.push(cardId);
      },
    },
    fort: {
      isFortTraceBitPoolSource: (cardId) =>
        options.parisCapacity?.has(cardId) ?? false,
      fortTraceBitPoolCapacityForCard: (cardId) =>
        options.parisCapacity?.get(cardId) ?? 0,
    },
  };
}

function quote(
  cardId: CardInstanceId,
  finalCredits: number,
  legalAction: LegalAction,
): CostQuote {
  return {
    purpose: "corp_rez",
    side: "corp",
    targetCardId: cardId,
    baseCredits: finalCredits,
    finalCredits,
    costs: [{ credits: finalCredits }],
    modifiers: [],
    canPay: true,
    publicPayload: {
      ...(legalAction.payload ?? {}),
      rezCostPaid: finalCredits,
    },
  };
}
