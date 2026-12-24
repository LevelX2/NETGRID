import { syntheticCardDefinitionId } from "../../test-fixtures/synthetic-card-definition-id";
import {
  type CardDefinition,
  type CardInstance,
  type CardInstanceId,
  type ChoiceRequest,
  type CounterType,
  type GameState,
  type ImminentEvent,
  type LegalAction,
  type SubroutineDefinition,
} from "@netgrid/shared";
import { describe, expect, it, vi } from "vitest";
import {
  applyPrintedTraceSuccessFollowups,
  encounterPrintedEffectHost,
  resolvePrintedDamageSubroutine,
  resolvePrintedRandomDamageSubroutine,
  startTraceFromPrintedSubroutine,
  type EncounterPrintedEffectHost,
} from "./encounter-printed-effects";
import type { DamageSummary } from "./encounter-resolution";

function instance(
  id: string,
  definitionId: number,
  zone: CardInstance["zone"],
  options: Partial<CardInstance> = {},
): CardInstance {
  return {
    id: id as CardInstanceId,
    definitionId,
    owner: zone.side,
    controller: zone.side,
    zone,
    faceup: options.faceup ?? true,
    rezzed: options.rezzed ?? true,
    counters: options.counters,
    ...options,
  } as CardInstance;
}

function makeState(): GameState {
  return {
    rulesFormatId: "unlimited",
    rulesFormatRevision: "classic-2026-12-06",
    stateVersion: 9,
    activeSide: "runner",
    phase: "run",
    timingPoint: "run.encounter_ice",
    runner: {
      credits: 5,
      tags: 0,
      identity: "runner_identity" as CardInstanceId,
      grip: ["grip_1" as CardInstanceId, "grip_2" as CardInstanceId],
      heap: [],
      rig: {
        programs: [],
        hardware: [],
        resources: [],
      },
      scoreArea: [],
      coreDamage: 0,
    },
    corp: {
      credits: 4,
      hq: [],
      rd: [],
      archives: [],
      servers: [
        {
          id: "rd",
          kind: "rd",
          ice: ["ice_1" as CardInstanceId],
          root: [],
        },
        { id: "hq", kind: "hq", ice: [], root: [] },
        { id: "archives", kind: "archives", ice: [], root: [] },
      ],
    },
    cardInstances: {
      runner_identity: instance("runner_identity", 2123179990, {
        side: "runner",
        zone: "rig",
      }),
      ice_1: instance("ice_1", 2528423081, {
        side: "corp",
        zone: "serverIce",
        serverId: "rd",
      }),
      grip_1: instance("grip_1", 2501560768, {
        side: "runner",
        zone: "grip",
      }),
      grip_2: instance("grip_2", 2551893625, {
        side: "runner",
        zone: "grip",
      }),
    },
    run: {
      runId: 1,
      attackedServerId: "rd",
      phase: "encounter_ice",
      position: { kind: "ice", serverId: "rd", iceIndex: 0 },
      encounteredIceId: "ice_1" as CardInstanceId,
      brokenSubroutineIndexes: [],
      resolvedSubroutineIndexes: [],
    },
  } as unknown as GameState;
}

function definitionFor(cardId: CardInstanceId): CardDefinition {
  const definitions: Record<string, CardDefinition> = {
    ice_1: {
      id: 2528423081,
      title: "Test ICE",
      type: "ice",
      subtypes: ["ap"],
    } as CardDefinition,
    runner_identity: {
      id: 2123179990,
      title: "Runner Identity",
      type: "identity",
      baseLink: 0,
    } as CardDefinition,
  };
  return (
    definitions[cardId] ??
    ({
      id: syntheticCardDefinitionId(cardId),
      title: String(cardId),
      type: "program",
    } as CardDefinition)
  );
}

function makeHost(
  state: GameState,
  legalAction?: LegalAction,
  overrides: Partial<EncounterPrintedEffectHost["callbacks"]> = {},
): EncounterPrintedEffectHost {
  const callbacks: EncounterPrintedEffectHost["callbacks"] = {
    addCardCounter: (cardId, counterType, amount) => {
      const card = state.cardInstances[cardId]!;
      card.counters = {
        ...(card.counters ?? {}),
        [counterType]: (card.counters?.[counterType] ?? 0) + amount,
      };
    },
    addCorpTraceCounterPoolCounters: () => 0,
    addRunnerTagsWithPrevention: (action, amount) => {
      state.runner.tags += amount;
      action.payload = {
        ...(action.payload ?? {}),
        tagsAdded: amount,
        runnerTagsAfter: state.runner.tags,
      };
      return false;
    },
    calculateRunnerLink: () => 0,
    cardCounter: (cardId, counterType) =>
      state.cardInstances[cardId]?.counters?.[counterType] ?? 0,
    createDamageImminentEvent: (request) =>
      ({
        eventId: `imminent_damage_${request.damageId}`,
        eventType: "damage",
        source: { kind: "game_rule" },
        controller: "corp",
        affectedSide: "runner",
        payload: request,
        visibility: "hidden_info_barrier",
        createdAtStateVersion: state.stateVersion + 1,
      }) as ImminentEvent,
    definitionFor,
    ensureRunnerTurnFlags: () =>
      (state.runnerTurnFlags ??= {
        stoleAgendaThisTurn: false,
        stoleAgendaLastTurn: false,
        stolenAgendaAdvancementCountersThisTurn: 0,
        stolenAgendaAdvancementCountersLastTurn: 0,
        runnerReceivedTagThisTurn: false,
        stoleResearchAgendaThisTurn: false,
        stoleGrayOpsAgendaThisTurn: false,
        stoleBlackOpsAgendaThisTurn: false,
        runAttemptsThisTurn: 0,
        runAttemptsLastTurn: 0,
        successfulHqRunThisTurn: false,
        successfulRunThisTurn: false,
        damagePreventionUsage: {},
        runnerActionOrdinal: 0,
        abilityUsedSourceIdsByLimitKey: {},
        startOfTurnFloatingCreditsApplied: false,
        bonusRunPending: false,
        forgoNextActionPending: false,
        forgoNextActionsPending: 0,
        runLockActionsPending: 0,
        runnerRunLockCreditCost: 0,
        valuPakProgramInstallActionsRemaining: 0,
        valuPakTemporaryProgramInstallCredits: 0,
      }),
    finishRun: (successful) => {
      legalAction?.payload && (legalAction.payload.finishedRun = successful);
      delete state.run;
    },
    corpTraceCounterPoolTotal: () => 0,
    recurringTraceCreditPoolTotal: () => 0,
    openDamageResolutionWindow: () => false,
    openEventModificationWindow: () => false,
    openReplacementWindow: () => false,
    fortTraceBitPoolSource: () => undefined,
    rabbitTraceLimitReductionForIceTrace: () => 0,
    resolveDamageImminentEvent: (event) =>
      ({
        damageType: event.payload.damageType,
        amount: event.payload.amount,
        cardsTrashed: event.payload.amount,
        flatline: false,
        runnerGripBefore: 4,
        runnerGripAfter: 2,
      }) as DamageSummary,
    resolveTraceHardwareWreckerSuccess: () => ({
      payload: {},
      suspended: false,
    }),
    resolveTraceTrashRunnerResourceSuccess: () => ({}),
    resolveTraceSuccessTrashProgramSubroutine: () => ({ suspended: false }),
    setDamagePayload: (summary) => {
      if (!legalAction) return;
      legalAction.payload = {
        ...(legalAction.payload ?? {}),
        damageResolved: true,
        damageType: summary.damageType,
        damageAmount: summary.amount,
        cardsTrashed: summary.cardsTrashed,
        flatline: summary.flatline,
        ...(summary.runnerGripBefore !== undefined
          ? { runnerGripBefore: summary.runnerGripBefore }
          : {}),
        ...(summary.runnerGripAfter !== undefined
          ? { runnerGripAfter: summary.runnerGripAfter }
          : {}),
      };
    },
    supportsTraceSuccessEffect: () => true,
    traceBidChoice: (side, traceId, prompt, maxBid) =>
      ({
        choiceId: `${traceId}.${side}.bid.10`,
        side,
        source: `trace:${traceId}`,
        prompt,
        kind: "bid_amount",
        options: Array.from({ length: maxBid + 1 }, (_, amount) => ({
          id: `bid_${amount}`,
          label: `${amount} Credits`,
          value: amount,
        })),
        minSelections: 1,
        maxSelections: 1,
        stateVersion: 10,
        visibility: "public",
      }) as ChoiceRequest,
    ...overrides,
  };
  return encounterPrintedEffectHost(state, callbacks);
}

describe("encounter printed effects boundary", () => {
  it.each(
    [true, false].flatMap((preventable) =>
      (["net", "core"] as const).map((damageType) => ({
        preventable,
        damageType,
      })),
    ),
  )(
    "only opens damage modification for preventable $damageType damage: $preventable",
    ({ preventable, damageType }) => {
      const state = makeState();
      const legalAction = { payload: {} } as LegalAction;
      const summaries: DamageSummary[] = [];
      const openDamageResolutionWindow = vi.fn(() => true);
      const host = makeHost(state, legalAction, { openDamageResolutionWindow });
      const finalizeDamage = vi.spyOn(host.callbacks, "resolveDamageImminentEvent");
      const result = resolvePrintedDamageSubroutine(
        host,
        {
          definition: definitionFor("ice_1" as CardInstanceId),
          subroutine: {
            id: "0",
            provenance: ["p", 2528423081, 0],
            type: "do_damage",
            damageType,
            amount: 3,
            preventable,
          },
          subroutineIndex: 0,
          damageSummaries: summaries,
          legalAction,
        },
      );
      expect(openDamageResolutionWindow).toHaveBeenCalledTimes(
        preventable ? 1 : 0,
      );
      expect(result).toMatchObject({
        handled: true,
        suspended: preventable,
        damageAmount: 3,
        damageType,
      });
      expect(finalizeDamage).toHaveBeenCalledTimes(preventable ? 0 : 1);
      expect(summaries).toHaveLength(preventable ? 0 : 1);
      expect(state.run?.resolvedSubroutineIndexes).toEqual([0]);
      if (!preventable) {
        expect(legalAction.resolvedEffects).toContainEqual(
          expect.objectContaining({
            kind: "resolve_subroutine",
            damageType,
            amount: 3,
            preventable: false,
          }),
        );
      }
    },
  );

  it.each([true, false])(
    "only applies the AP hardware damage cap when preventable=%s",
    (preventable) => {
      const state = makeState();
      const trodesId = "trodes" as CardInstanceId;
      state.runner.rig.hardware.push(trodesId);
      state.cardInstances[trodesId] = instance(trodesId, 344, {
        side: "runner",
        zone: "rig",
      });
      const legalAction = { payload: {} } as LegalAction;
      const result = resolvePrintedDamageSubroutine(
        makeHost(state, legalAction, {
          definitionFor: (cardId) =>
            cardId === trodesId
              ? ({
                  id: 344,
                  title: "Microtech ’Trode Set",
                  type: "hardware",
                } as CardDefinition)
              : definitionFor(cardId),
        }),
        {
          definition: definitionFor("ice_1" as CardInstanceId),
          subroutine: {
            id: "0",
            provenance: ["p", 2528423081, 0],
            type: "do_damage",
            damageType: "net",
            amount: 3,
            preventable,
          },
          subroutineIndex: 0,
          damageSummaries: [],
          legalAction,
        },
      );
      expect(result.damageAmount).toBe(preventable ? 1 : 3);
      expect(legalAction.resolvedEffects).toContainEqual(
        expect.objectContaining({ amount: preventable ? 1 : 3, preventable }),
      );
      if (preventable) {
        expect(legalAction.payload).toMatchObject({
          printedDamageAmount: 3,
          sourceDefinitionId: 344,
          damageAmount: 1,
        });
      } else {
        expect(legalAction.payload).not.toHaveProperty("runnerHardwareAbility");
      }
    },
  );

  it("delegates printed Net damage through the damage callback and preserves payload shape", () => {
    const state = makeState();
    const legalAction = { payload: {} } as LegalAction;
    const summaries: DamageSummary[] = [];

    const host = makeHost(state, legalAction);
    const requested = vi.spyOn(host.callbacks, "createDamageImminentEvent");
    const result = resolvePrintedDamageSubroutine(
      host,
      {
        definition: definitionFor("ice_1" as CardInstanceId),
        subroutine: {
          id: "0",
          provenance: ["p", 2528423081, 0],
          type: "do_damage",
          damageType: "net",
          amount: 2,
        } as SubroutineDefinition,
        subroutineIndex: 0,
        damageSummaries: summaries,
        legalAction,
      },
    );

    expect(result).toMatchObject({
      handled: true,
      damageType: "net",
      damageAmount: 2,
    });
    expect(requested).toHaveBeenCalledOnce();
    expect(requested).toHaveBeenCalledWith(expect.objectContaining({
      damageId: "1.ice_1.0", damageType: "net", amount: 2,
      randomSource: ["s", 1, "ice_1", ["p", 2528423081, 0]],
    }));
    expect(summaries).toHaveLength(1);
    expect(state.run?.resolvedSubroutineIndexes).toEqual([0]);
    expect(legalAction.payload).toMatchObject({
      damageResolved: true,
      damageType: "net",
      damageAmount: 2,
      cardsTrashed: 2,
      flatline: false,
      runnerGripBefore: 4,
      runnerGripAfter: 2,
    });
    expect(legalAction.resolvedEffects).toEqual([
      expect.objectContaining({
        kind: "resolve_subroutine",
        sourceDefinitionId: 2528423081,
        subroutineType: "do_damage",
        amount: 2,
      }),
    ]);
  });

  it("rolls printed random damage deterministically and misses without damage", () => {
    const state = makeState();
    const legalAction = { payload: {} } as LegalAction;
    const summaries: DamageSummary[] = [];

    const rollDie = vi.fn(() => 4);
    const host = makeHost(state, legalAction, { rollDie });
    const finalizeDamage = vi.spyOn(host.callbacks, "resolveDamageImminentEvent");
    const result = resolvePrintedRandomDamageSubroutine(
      host,
      {
        definition: definitionFor("ice_1" as CardInstanceId),
        subroutine: {
          id: "0",
          provenance: ["p", 2528423081, 0],
          type: "random_damage",
          damageType: "core",
          dieFaces: 6,
          damageOnResults: [1],
          amount: 3,
        } as SubroutineDefinition,
        subroutineIndex: 0,
        damageSummaries: summaries,
        legalAction,
      },
    );

    expect(result).toMatchObject({
      handled: true,
      dieRoll: 4,
      damageType: "core",
      damageAmount: 0,
    });
    expect(rollDie).toHaveBeenCalledOnce();
    expect(finalizeDamage).toHaveBeenCalledTimes(0);
    expect(summaries).toHaveLength(0);
    expect(state.run?.resolvedSubroutineIndexes).toContain(0);
    expect(legalAction.payload).toMatchObject({
      printedRandomDamageDieRoll: 4,
      printedRandomDamageApplies: false,
      printedRandomDamageResults: "1",
    });
    expect(legalAction.resolvedEffects).toEqual([
      expect.objectContaining({
        kind: "resolve_subroutine",
        subroutineType: "random_damage",
        dieRoll: 4,
        randomDamageApplied: false,
        damageType: "core",
      }),
    ]);
  });

  it("rolls printed random damage deterministically and applies damage on matching results", () => {
    const state = makeState();
    const legalAction = { payload: {} } as LegalAction;
    const summaries: DamageSummary[] = [];

    const rollDie = vi.fn(() => 1);
    const host = makeHost(state, legalAction, { rollDie });
    const finalizeDamage = vi.spyOn(host.callbacks, "resolveDamageImminentEvent");
    const result = resolvePrintedRandomDamageSubroutine(
      host,
      {
        definition: definitionFor("ice_1" as CardInstanceId),
        subroutine: {
          id: "0",
          provenance: ["p", 2528423081, 0],
          type: "random_damage",
          damageType: "core",
          dieFaces: 6,
          damageOnResults: [1],
          amount: 3,
        } as SubroutineDefinition,
        subroutineIndex: 0,
        damageSummaries: summaries,
        legalAction,
      },
    );

    expect(result).toMatchObject({
      handled: true,
      dieRoll: 1,
      damageType: "core",
      damageAmount: 3,
    });
    expect(rollDie).toHaveBeenCalledOnce();
    expect(finalizeDamage).toHaveBeenCalledTimes(1);
    expect(summaries).toHaveLength(1);
    expect(state.run?.resolvedSubroutineIndexes).toEqual([0]);
    expect(legalAction.payload).toMatchObject({
      printedRandomDamageDieRoll: 1,
      printedRandomDamageApplies: true,
      damageResolved: true,
      damageType: "core",
      damageAmount: 3,
    });
    expect(legalAction.resolvedEffects).toEqual([
      expect.objectContaining({
        kind: "resolve_subroutine",
        subroutineType: "random_damage",
        dieRoll: 1,
        randomDamageApplied: true,
        damageType: "core",
        amount: 3,
      }),
    ]);
  });

  it("resolves zero printed damage without opening a damage event", () => {
    const state = makeState();
    const legalAction = { payload: {} } as LegalAction;
    const summaries: DamageSummary[] = [];

    const result = resolvePrintedDamageSubroutine(
      makeHost(state, legalAction, {
        createDamageImminentEvent: () => {
          throw new Error("Zero damage must not create an imminent event.");
        },
        openDamageResolutionWindow: () => {
          throw new Error("Zero damage must not open a prevention window.");
        },
        resolveDamageImminentEvent: () => {
          throw new Error("Zero damage must not resolve damage.");
        },
      }),
      {
        definition: definitionFor("ice_1" as CardInstanceId),
        subroutine: {
          id: "zero_net_damage",
          type: "do_damage",
          damageType: "net",
          amount: 0,
          derivedAmount: {
            kind: "relative_ice_dynamic_damage",
            ownerCapabilityKey: "relative_damage_owner",
          },
        } as SubroutineDefinition,
        subroutineIndex: 0,
        damageSummaries: summaries,
        legalAction,
      },
    );

    expect(result).toMatchObject({
      handled: true,
      damageType: "net",
      damageAmount: 0,
    });
    expect(summaries).toHaveLength(0);
    expect(state.run?.resolvedSubroutineIndexes).toEqual([0]);
    expect(legalAction.payload).toEqual({});
    expect(legalAction.resolvedEffects).toBeUndefined();
  });

  it("rejects a derived damage subroutine before its public amount is resolved", () => {
    expect(() =>
      resolvePrintedDamageSubroutine(makeHost(makeState()), {
        definition: definitionFor("ice_1" as CardInstanceId),
        subroutine: {
          id: "unresolved_net_damage",
          type: "do_damage",
          damageType: "net",
          derivedAmount: {
            kind: "relative_ice_dynamic_damage",
            ownerCapabilityKey: "relative_damage_owner",
          },
        },
        subroutineIndex: 0,
        damageSummaries: [],
      }),
    ).toThrow("runtime_unresolved_derived_damage_subroutine");
  });

  it("opens prevention/replacement windows without resolving printed core damage", () => {
    const state = makeState();
    const legalAction = { payload: {} } as LegalAction;
    const host = makeHost(state, legalAction, { openDamageResolutionWindow: () => true });
    const finalizeDamage = vi.spyOn(host.callbacks, "resolveDamageImminentEvent");
    const result = resolvePrintedDamageSubroutine(
      host,
      {
        definition: definitionFor("ice_1" as CardInstanceId),
        subroutine: {
          id: "0",
          provenance: ["p", 2528423081, 0],
          type: "do_damage",
          damageType: "core",
          amount: 1,
        } as SubroutineDefinition,
        subroutineIndex: 1,
        damageSummaries: [],
        legalAction,
      },
    );

    expect(result).toMatchObject({
      handled: true,
      suspended: true,
      damageType: "core",
      damageAmount: 1,
    });
    expect(state.run?.resolvedSubroutineIndexes).toEqual([1]);
    expect(finalizeDamage).not.toHaveBeenCalled();
    expect(legalAction.payload).toEqual({});
  });

  it("starts printed Trace with stable trace id, source metadata, bid choice, and credit pools", () => {
    const state = makeState();
    state.run!.encounterTemporaryTraceCredits = {
      sourceIceId: "ice_1" as CardInstanceId,
      sourceDefinitionId: 2528423081,
      remaining: 2,
      usableFor: "this_ice_printed_trace_subroutines",
    };
    const legalAction = { payload: {} } as LegalAction;

    const result = startTraceFromPrintedSubroutine(
      makeHost(state, legalAction, {
        corpTraceCounterPoolTotal: () => 1,
        recurringTraceCreditPoolTotal: () => 1,
        rabbitTraceLimitReductionForIceTrace: () => 2,
      }),
      {
        sourceCardInstanceId: "ice_1" as CardInstanceId,
        subroutineIndex: 2,
        subroutine: {
          id: "trace_tag",
          type: "initiate_trace",
          traceLimit: 4,
          traceSuccessEffect: { type: "add_tag", amount: 1 },
        } as SubroutineDefinition,
        legalAction,
      },
    );

    expect(result).toMatchObject({
      handled: true,
      suspended: true,
      traceId: 10,
      traceLimit: 4,
      corpBidMax: 8,
    });
    expect(state.trace).toMatchObject({
      traceId: 10,
      sourceRunId: 1,
      sourceCardInstanceId: "ice_1",
      sourceDefinitionId: 2528423081,
      subroutineIndex: 2,
      traceLimit: 4,
      effectiveTraceLimit: 2,
      corpBidMax: 8,
      rabbitTraceLimitReduction: 2,
      encounterTemporaryTraceCreditSourceIceId: "ice_1",
      encounterTemporaryTraceCreditSourceDefinitionId: 2528423081,
      status: "corp_bid",
    });
    expect(state.pendingChoice).toMatchObject({
      choiceId: "10.corp.bid.10",
      source: "trace:10",
      kind: "bid_amount",
      visibility: "public",
    });
    expect(legalAction.payload).toMatchObject({
      traceStarted: true,
      traceId: 10,
      traceSourceRunId: 1,
      sourceCardId: "ice_1",
      sourceDefinitionId: 2528423081,
      traceLimit: 4,
      effectiveTraceLimit: 2,
      corpBidMax: 8,
      rabbitTraceLimitReduction: 2,
      temporaryTraceCreditsAvailable: 2,
    });
    expect(state.run?.resolvedSubroutineIndexes).toEqual([2]);
    expect(state.pendingChoice?.options.map((option) => option.value)).toEqual(
      Array.from({ length: 9 }, (_, amount) => amount),
    );
    expect(state.corp.credits).toBe(4);
    expect(state.run?.encounterTemporaryTraceCredits?.remaining).toBe(2);
  });

  it.each([Number.NaN, Number.POSITIVE_INFINITY, -1, 1.5])(
    "rejects invalid encounter temporary trace credit remainder %s before trace mutation",
    (remaining) => {
      const state = makeState();
      state.run!.encounterTemporaryTraceCredits = {
        sourceIceId: "ice_1" as CardInstanceId,
        sourceDefinitionId: 2528423081,
        remaining,
        usableFor: "this_ice_printed_trace_subroutines",
      };
      const legalAction = {
        payload: { preserved: true },
      } as unknown as LegalAction;

      const before = structuredClone(state);
      expect(() =>
        startTraceFromPrintedSubroutine(makeHost(state, legalAction), {
          sourceCardInstanceId: "ice_1" as CardInstanceId,
          subroutineIndex: 2,
          subroutine: {
            id: "trace_tag",
            type: "initiate_trace",
            traceLimit: 4,
            traceSuccessEffect: { type: "add_tag", amount: 1 },
          } as SubroutineDefinition,
          legalAction,
        }),
      ).toThrow("runtime_invalid_encounter_temporary_trace_credit_remainder");

      expect(state.run?.traceAttemptedThisRun).toBeUndefined();
      expect(state.run?.resolvedSubroutineIndexes).toEqual([]);
      expect(state.run?.encounterTemporaryTraceCredits?.remaining).toBe(
        remaining,
      );
      expect(state.trace).toBeUndefined();
      expect(state.pendingChoice).toBeUndefined();
      expect(legalAction.payload).toEqual({ preserved: true });
      expect(state).toEqual(before);
    },
  );

  it("uses the reduced effective limit plus explicit Trace counters as the Classic Corp bid cap", () => {
    const state = makeState();
    state.traceRulesProfile = "classic_blind";
    const legalAction = { payload: {} } as LegalAction;

    const result = startTraceFromPrintedSubroutine(
      makeHost(state, legalAction, {
        corpTraceCounterPoolTotal: () => 1,
        recurringTraceCreditPoolTotal: () => 1,
        rabbitTraceLimitReductionForIceTrace: () => 2,
      }),
      {
        sourceCardInstanceId: "ice_1" as CardInstanceId,
        subroutineIndex: 2,
        subroutine: {
          id: "trace_tag",
          type: "initiate_trace",
          traceLimit: 4,
          traceSuccessEffect: { type: "add_tag", amount: 1 },
        } as SubroutineDefinition,
        legalAction,
      },
    );

    expect(result).toMatchObject({
      handled: true,
      suspended: true,
      traceLimit: 4,
      corpBidMax: 3,
    });
    expect(state.trace).toMatchObject({
      traceRulesProfile: "classic_blind",
      traceLimit: 4,
      effectiveTraceLimit: 2,
      corpBidMax: 3,
      rabbitTraceLimitReduction: 2,
    });
    expect(state.pendingChoice).toMatchObject({
      side: "corp",
      kind: "bid_amount",
      visibility: "hidden_info_barrier",
    });
    expect(state.pendingChoice?.options.map((option) => option.id)).toEqual([
      "bid_0",
      "bid_1",
      "bid_2",
      "bid_3",
    ]);
  });

  it("applies printed Trace-success tag and counter followups without changing trace identifiers", () => {
    const state = makeState();
    state.trace = {
      traceId: 9,
      sourceRunId: state.run!.runId,
      sourceCardInstanceId: "ice_1" as CardInstanceId,
      sourceDefinitionId: 2528423081,
      subroutineIndex: 0,
      traceLimit: 3,
      corpBid: 1,
      runnerBid: 0,
      status: "runner_bid",
      successEffect: {
        type: "add_tag_and_counter",
        tagAmount: 1,
        counterType: "trace_tag_counter",
        amount: 1,
      },
    };
    state.pendingChoice = { choiceId: "trace_choice" } as ChoiceRequest;
    const legalAction = { payload: {} } as LegalAction;

    const result = applyPrintedTraceSuccessFollowups(
      makeHost(state, legalAction, {
        addCorpTraceCounterPoolCounters: () => 1,
      }),
      {
        trace: state.trace,
        traceStep: "runner_bid",
        legalAction,
        runnerLinkFallback: 0,
        extraPayload: { runnerTraceCreditsSpent: 0 },
        deletePendingChoice: true,
      },
    );

    expect(result).toMatchObject({
      handled: true,
      traceSuccessful: true,
      tagsAdded: 1,
      hackerTrackerCountersAdded: 1,
    });
    expect(state.trace).toBeUndefined();
    expect(state.pendingChoice).toBeUndefined();
    expect(state.runner.tags).toBe(1);
    expect(
      state.cardInstances.runner_identity?.counters?.trace_tag_counter,
    ).toBe(1);
    expect(state.run?.traceSuccessBySubroutineIndex).toEqual({ 0: true });
    expect(legalAction.payload).toMatchObject({
      traceId: 9,
      traceStep: "runner_bid",
      traceLimit: 3,
      sourceDefinitionId: 2528423081,
      corpBid: 1,
      traceValue: 4,
      runnerBid: 0,
      runnerStrength: 0,
      traceSuccessful: true,
      tagsAdded: 1,
      addedCounterAmount: 1,
      counterType: "trace_tag_counter",
      remainingCounters: 1,
      hackerTrackerCountersAdded: 1,
      traceHostedCreditsAdded: 1,
    });
  });

  it.each([
    {
      profile: "modern_open" as const,
      corp: 7,
      base: 0,
      payment: 6,
      strength: 6,
      tags: 1,
    },
    {
      profile: "classic_blind" as const,
      corp: 6,
      base: 1,
      payment: 4,
      strength: 3,
      tags: 3,
    },
    {
      profile: "classic_blind_corp_ties" as const,
      corp: 6,
      base: 1,
      payment: 10,
      strength: 6,
      tags: 0,
    },
  ])(
    "uses final profile strength for a printed margin effect under $profile",
    ({ profile, corp, base, payment, strength, tags }) => {
      const state = makeState();
      state.trace = {
        traceId: 9,
        sourceRunId: state.run!.runId,
        sourceCardInstanceId: "ice_1" as CardInstanceId,
        sourceDefinitionId: 2528423081,
        subroutineIndex: 0,
        status: "post_bid_link",
        traceRulesProfile: profile,
        traceLimit: 6,
        corpBid: 1,
        traceValue: corp,
        runnerLink: base,
        runnerBid: payment,
        runnerStrength: strength,
        successEffect: { type: "add_tags_by_trace_margin_over_runner_link" },
      };
      const legalAction = { payload: {} } as LegalAction;
      applyPrintedTraceSuccessFollowups(makeHost(state, legalAction), {
        trace: state.trace,
        traceStep: "post_bid_link",
        legalAction,
      });
      expect(state.runner.tags).toBe(tags);
      expect(state.trace).toBeUndefined();
      expect(state.run?.traceSuccessBySubroutineIndex).toEqual({0: true});
      expect(legalAction.payload).toMatchObject({
        traceValue: corp,
        runnerStrength: strength,
        tagsAdded: tags,
        traceSuccessful: true,
      });
    },
  );

  it("applies printed Trace-success run-lock/end-run followups through callbacks", () => {
    const state = makeState();
    state.trace = {
      traceId: 9,
      sourceRunId: state.run!.runId,
      sourceCardInstanceId: "ice_1" as CardInstanceId,
      sourceDefinitionId: 2528423081,
      subroutineIndex: 1,
      traceLimit: 2,
      corpBid: 1,
      runnerBid: 0,
      status: "runner_bid",
      successEffect: { type: "end_run_and_run_lock", amount: 2 },
    };
    const legalAction = { payload: {} } as LegalAction;
    let finished: boolean | undefined;
    let finishingAction: LegalAction | undefined;

    applyPrintedTraceSuccessFollowups(
      makeHost(state, legalAction, {
        finishRun: (successful, actionToResolve) => {
          finished = successful;
          finishingAction = actionToResolve;
          delete state.run;
        },
      }),
      {
        trace: state.trace,
        traceStep: "post_bid_link",
        legalAction,
        runnerLinkFallback: 0,
      },
    );

    expect(finished).toBe(false);
    expect(finishingAction).toBe(legalAction);
    expect(state.runnerTurnFlags?.runnerRunLockCreditCost).toBe(2);
    expect(legalAction.payload).toMatchObject({
      traceId: 9,
      traceStep: "post_bid_link",
      traceSuccessful: true,
      tagsAdded: 0,
      fangRunEnded: true,
      runnerRunEnded: true,
      runnerRunLockCreditCost: 2,
    });
    expect(state.run).toBeUndefined();
    expect(state.trace).toBeUndefined();
    expect(state.runner.tags).toBe(0);
  });
});
