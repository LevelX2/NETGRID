import { describe, expect, it } from "vitest";
import {
  abilityKey,
  assertAbilityRefIdentity,
  capabilityKey,
  canonicalCapabilityId,
  CapabilityIdentityError,
} from "./capability-identity";
import {
  assertCardSpecContract,
  assertSetSpecContract,
  CardSpecValidationError,
  finalizeCardSpec,
} from "./card-spec-validation";
import { canonicalSerialize } from "./serializable";
import { minimalCardSpec } from "./test-fixtures";
import type { CardSpec } from "./contracts";
import { cardSpec as borrowedTimeSpec } from "./specs/maintenance-window/mw_c41_running-on-borrowed-time.card-spec";
import { cardSpec as installedCountSpec } from "./specs/chrysalid-matrix/cm_c026_juniper-samurai.card-spec";
import { cardSpec as lineNineSpec } from "./specs/maintenance-window/mw_c51_prefabrication-line.card-spec";
import { cardSpec as incidentLogSpec } from "./specs/maintenance-window/mw_c728_incident-log.card-spec";
import { cardSpec as patienceSpec } from "./specs/chrysalid-matrix/cm_r004_patience.card-spec";
import { cardSpec as dummyPlugSpec } from "./specs/maintenance-window/mw_r58_dummy-plug.card-spec";
import { cardSpec as programReserveSpec } from "./specs/maintenance-window/mw_r59_recovery-thread.card-spec";
import { cardSpec as runIncomeSpec } from "./specs/maintenance-window/mw_c64_anika-pell-security-officer.card-spec";
import { cardSpec as storedAccessLimitSpec } from "./specs/maintenance-window/mw_c65_one-at-a-time.card-spec";
import { cardSpec as runAwardSpec } from "./specs/chrysalid-matrix/cm_r007_snowball-in-beta.card-spec";
import { cardSpec as reserveTradeSpec } from "./specs/maintenance-window/mw_r69_ring-road-grey-market.card-spec";
import { cardSpec as measurementSpec } from "./specs/maintenance-window/mw_r66_pulse-l2-logic-analyzer.card-spec";
import { cardSpec as strengthSupportSpec } from "./specs/maintenance-window/mw_r68_uncalibrated-test-adapter.card-spec";

function untypedSpec(): Record<string, unknown> {
  return JSON.parse(JSON.stringify(minimalCardSpec())) as Record<
    string,
    unknown
  >;
}

function engineOf(spec: Record<string, unknown>): Record<string, unknown> {
  return spec.engine as Record<string, unknown>;
}

function validateUntyped(spec: Record<string, unknown>): void {
  assertCardSpecContract(spec as unknown as CardSpec);
}

describe("CardSpec validation", () => {
  it("binds the price basis independently of normal advancement reward amount", () => {
    const spec = JSON.parse(JSON.stringify(lineNineSpec));
    const reward = spec.engine.normalAdvanceReward;
    for (const creditCostBasis of ["fixed", "per_active_copy_in_fort"]) {
      Object.assign(reward, { creditCostBasis, creditCost: 0, amount: 3 });
      expect(finalizeCardSpec(JSON.parse(JSON.stringify(spec))).engine.normalAdvanceReward).toMatchObject({
        creditCostBasis, creditCost: 0, amount: 3,
      });
    }
    delete reward.creditCostBasis;
    expect(() => assertCardSpecContract(spec)).toThrow(CardSpecValidationError);
    for (const creditCostBasis of ["per_selected_copy", 1]) {
      reward.creditCostBasis = creditCostBasis;
      expect(() => assertCardSpecContract(spec)).toThrow(
        CardSpecValidationError,
      );
    }
  });
  it.each(["grip", "heap"])(
    "accepts reserve-trade preparation from %s",
    (fromZone) => {
      const spec = JSON.parse(JSON.stringify(reserveTradeSpec));
      spec.engine.runnerReserveTrade.fromZone = fromZone;
      expect(() => assertCardSpecContract(spec)).not.toThrow();
    },
  );

  it("validates independent reserve-trade parameters and closed source/target semantics", () => {
    for (const actions of [1, 2])
      for (const saleCredits of [0, 6])
        for (const installDiscount of [0, 3])
          for (const target of [
            ["program"],
            ["hardware"],
            ["program", "hardware"],
          ]) {
            const spec = JSON.parse(JSON.stringify(reserveTradeSpec));
            Object.assign(spec.engine.runnerReserveTrade, {
              actions,
              saleCredits,
              installDiscount,
              target,
            });
            expect(() => finalizeCardSpec(spec)).not.toThrow();
          }
    for (const patch of [
      { actions: 0 },
      { saleCredits: -1 },
      { installDiscount: 1.5 },
      { target: [] },
      { target: ["resource"] },
      { target: ["program", "program"] },
      { fromZone: "stack" },
      { fromZone: null },
      { installActions: 1 },
      { resolveAt: "this_owner_turn_end" },
      { onSourceLeave: "keep" },
      { ignored: true },
    ]) {
      const spec = JSON.parse(JSON.stringify(reserveTradeSpec));
      Object.assign(spec.engine.runnerReserveTrade, patch);
      expect(() => assertCardSpecContract(spec)).toThrow(
        CardSpecValidationError,
      );
    }
    const ambiguous = JSON.parse(JSON.stringify(reserveTradeSpec));
    ambiguous.engine.runnerProgramReserve = JSON.parse(
      JSON.stringify(programReserveSpec.engine.runnerProgramReserve),
    );
    expect(() => assertCardSpecContract(ambiguous)).toThrow(
      CardSpecValidationError,
    );
  });
  it("accepts positive stored-access ceilings and rejects costs, altered protection, timing or ambiguous sources", () => {
    for (const maximum of [1, 2, 4]) {
      const spec = JSON.parse(JSON.stringify(storedAccessLimitSpec));
      spec.engine.successfulRunFollowups[0].maximum = maximum;
      expect(() => assertCardSpecContract(spec)).not.toThrow();
    }
    for (const patch of [
      { maximum: 0 },
      { maximum: 1.5 },
      { cost: { kind: "credit", amount: 1 } },
      { timing: "after_access" },
      { target: "all_cards_in_source_fort" },
      { upgradeAccess: "all" },
      { cost: { kind: "trash_source" } },
      { visibility: "hidden" },
      { ignored: true },
    ]) {
      const spec = JSON.parse(JSON.stringify(storedAccessLimitSpec));
      Object.assign(spec.engine.successfulRunFollowups[0], patch);
      expect(() => assertCardSpecContract(spec)).toThrow(
        CardSpecValidationError,
      );
    }
    const duplicate = JSON.parse(JSON.stringify(storedAccessLimitSpec));
    duplicate.engine.successfulRunFollowups.push({
      ...duplicate.engine.successfulRunFollowups[0],
      capabilityKey: "duplicate_limit",
    });
    expect(() => assertCardSpecContract(duplicate)).toThrow(
      CardSpecValidationError,
    );
  });

  it("validates independent strength amounts, die thresholds, durations and source costs", () => {
    for (const duration of ["current_run", "current_encounter"])
      for (const cost of [
        {},
        { tap: true },
        { trashSelf: true },
        { tap: true, trashSelf: true },
      ])
        for (const threshold of [1, 4, 6]) {
          const spec = JSON.parse(JSON.stringify(strengthSupportSpec));
          Object.assign(spec.engine.runnerRunStrengthBoost, {
            duration,
            cost,
            amount: 2,
            dieAlternative: { sides: 6, successAtLeast: threshold, amount: 5 },
          });
          expect(() => assertCardSpecContract(spec)).not.toThrow();
        }
    for (const patch of [
      { amount: 0 },
      { amount: -1 },
      { amount: 1.5 },
      { cost: { tap: false } },
      { cost: { credits: 2 } },
      { duration: "forever" },
      { target: "any_card" },
      { visibility: "hidden" },
      { dieAlternative: { sides: 8, successAtLeast: 4, amount: 3 } },
      { dieAlternative: { sides: 6, successAtLeast: 0, amount: 3 } },
      { dieAlternative: { sides: 6, successAtLeast: 7, amount: 3 } },
      { dieAlternative: { sides: 6, successAtLeast: 4, amount: 0 } },
      {
        dieAlternative: {
          sides: 6,
          successAtLeast: 4,
          amount: 3,
          ignored: true,
        },
      },
    ]) {
      const spec = JSON.parse(JSON.stringify(strengthSupportSpec));
      Object.assign(spec.engine.runnerRunStrengthBoost, patch);
      expect(() => assertCardSpecContract(spec)).toThrow(
        CardSpecValidationError,
      );
    }
  });

  it("validates the independent unsuccessful-run amount and first-event limit", () => {
    for (const amount of [1, 3])
      for (const limited of [false, true]) {
        const spec = JSON.parse(JSON.stringify(runIncomeSpec));
        spec.engine.fortRunWindows[0].amount = amount;
        if (!limited) delete spec.engine.fortRunWindows[0].limit;
        expect(() => assertCardSpecContract(spec)).not.toThrow();
      }
    for (const patch of [
      { amount: 0 },
      { amount: -1 },
      { amount: 1.5 },
      { limit: "first_per_game" },
      { timing: "at_run_start" },
      { visibility: "hidden" },
      { ignored: true },
    ]) {
      const spec = JSON.parse(JSON.stringify(runIncomeSpec));
      Object.assign(spec.engine.fortRunWindows[0], patch);
      expect(() => assertCardSpecContract(spec)).toThrow(
        CardSpecValidationError,
      );
    }
  });

  it("validates signed preparation independently of exposure and rejects unsupported callers and costs", () => {
    for (const amount of [-4, -2, 3])
      for (const exposeUnrezzed of [true, false]) {
        const spec = JSON.parse(JSON.stringify(measurementSpec));
        Object.assign(spec.engine.abilities[0]!.effects[0]!, {
          amount,
          exposeUnrezzed,
        });
        expect(() => assertCardSpecContract(spec)).not.toThrow();
      }
    for (const patch of [
      { amount: 0 },
      { amount: 0.5 },
      { exposeUnrezzed: "yes" },
      { visibility: "private" },
      { target: "any_card" },
      { ignored: true },
    ]) {
      const spec = JSON.parse(JSON.stringify(measurementSpec));
      Object.assign(spec.engine.abilities[0]!.effects[0]!, patch);
      expect(() => assertCardSpecContract(spec)).toThrow(
        CardSpecValidationError,
      );
    }
    for (const patch of [
      { kind: "triggered" },
      { timing: "on_play" },
      { additionalTimings: ["runner_main"] },
      { costs: [{ kind: "trash_source", amount: 1 }] },
    ]) {
      const spec = JSON.parse(JSON.stringify(measurementSpec));
      Object.assign(spec.engine.abilities[0]!, patch);
      expect(() => assertCardSpecContract(spec)).toThrow(
        CardSpecValidationError,
      );
    }
  });

  it("validates independent reserve server/discount parameters and rejects unsupported rules", () => {
    for (const server of ["hq", "rd", "archives"])
      for (const installDiscount of [0, 2, 5]) {
        const spec = JSON.parse(JSON.stringify(programReserveSpec));
        Object.assign(spec.engine.runnerProgramReserve, {
          server,
          installDiscount,
        });
        expect(() => assertCardSpecContract(spec)).not.toThrow();
      }
    for (const patch of [
      { server: "remote" },
      { installDiscount: -1 },
      { installDiscount: 0.5 },
      { capacity: 2 },
      { fromZone: "grip" },
      { wait: "this_turn" },
      { onSourceLeave: "trash" },
      { visibility: "hidden" },
      { ignored: true },
    ]) {
      const spec = JSON.parse(JSON.stringify(programReserveSpec));
      Object.assign(spec.engine.runnerProgramReserve, patch);
      expect(() => assertCardSpecContract(spec)).toThrow(
        CardSpecValidationError,
      );
    }
  });

  it("validates the shared single source cost independently of break quantity, price and strength", () => {
    for (const kind of ["trash_source", "enter_maintenance"])
      for (const price of [0, 3])
        for (const count of [1, 2]) {
          const spec = JSON.parse(JSON.stringify(dummyPlugSpec));
          Object.assign(spec.engine.icebreakerAbilities[0], {
            count,
            additionalCost: { kind, amount: 1 },
            cost: { kind: "credit", amount: price },
          });
          expect(() => validateUntyped(spec)).not.toThrow();
        }
    for (const additionalCost of [
      { kind: "trash_source", amount: 0 },
      { kind: "trash_source", amount: 2 },
      { kind: "trash_source", amount: 1, ignored: true },
      { kind: "unknown", amount: 1 },
    ]) {
      const spec = JSON.parse(JSON.stringify(dummyPlugSpec));
      spec.engine.icebreakerAbilities[0].additionalCost = additionalCost;
      expect(() => validateUntyped(spec)).toThrow(CardSpecValidationError);
    }
  });

  it("keeps delayed breaker rewards independent of zero/non-default prices and validates the source restriction", () => {
    for (const price of [0, 3]) {
      const spec = JSON.parse(JSON.stringify(patienceSpec));
      spec.engine.icebreakerAbilities[0].cost.amount = price;
      spec.engine.icebreakerAbilities[0].onSuccessfulBreak[0].amount = 4;
      expect(() => validateUntyped(spec)).not.toThrow();
    }
    for (const amount of [0, -1, 0.5, Number.MAX_SAFE_INTEGER + 1]) {
      const spec = JSON.parse(JSON.stringify(patienceSpec));
      spec.engine.icebreakerAbilities[0].onSuccessfulBreak[0].amount = amount;
      expect(() => validateUntyped(spec)).toThrow(CardSpecValidationError);
    }
    const spec = JSON.parse(JSON.stringify(patienceSpec));
    spec.engine.icebreakerCreditSourceRestriction = "ordinary";
    expect(() => validateUntyped(spec)).toThrow(CardSpecValidationError);
  });

  it("validates independent run-end counter type and amount before registry publication", () => {
    for (const counterType of ["power", "bit"]) {
      for (const amount of [1, 3]) {
        const spec = JSON.parse(JSON.stringify(runAwardSpec));
        Object.assign(spec.engine.icebreakerAbilities[0].onSuccessfulBreak[0], {
          counterType,
          amount,
        });
        expect(() => validateUntyped(spec)).not.toThrow();
      }
    }
    for (const amount of [0, -1, 1.5, Number.MAX_SAFE_INTEGER + 1]) {
      const spec = JSON.parse(JSON.stringify(runAwardSpec));
      spec.engine.icebreakerAbilities[0].onSuccessfulBreak[0].amount = amount;
      expect(() => validateUntyped(spec)).toThrow(CardSpecValidationError);
    }
    for (const change of ["conflict", "counter", "restriction", "binding"]) {
      const spec = JSON.parse(JSON.stringify(runAwardSpec));
      const effect = spec.engine.icebreakerAbilities[0].onSuccessfulBreak[0];
      if (change === "conflict")
        spec.engine.icebreakerAbilities[0].onSuccessfulBreak.push({
          ...effect,
          amount: 2,
        });
      if (change === "counter") effect.counterType = "virus";
      if (change === "restriction")
        spec.engine.icebreakerCreditSourceRestriction = "any";
      if (change === "binding")
        spec.engine.restrictedHostedCreditSource.requireSelfBreakerForIcebreakerUse = false;
      expect(() => validateUntyped(spec)).toThrow(CardSpecValidationError);
    }
  });

  it("accepts independent installed-card count parameters and rejects ambiguous encounter profiles", () => {
    for (const cardTypes of [
      ["program"],
      ["hardware"],
      ["hardware", "program"],
    ]) {
      const spec = JSON.parse(JSON.stringify(installedCountSpec));
      Object.assign(spec.engine.iceEncounter, { cardTypes, divisor: 3 });
      expect(() => assertCardSpecContract(spec)).not.toThrow();
    }
    for (const change of [
      { divisor: 0 },
      { divisor: -1 },
      { divisor: 1.5 },
      { cardTypes: [] },
      { cardTypes: ["resource"] },
      { cardTypes: ["program", "program"] },
      { rounding: "up" },
      { visibility: "owner" },
      { subroutine: { kind: "end_the_run", visibility: "public", amount: 2 } },
      { subroutine: { kind: "do_damage", visibility: "public" } },
      { recalculateDuringEncounter: true },
    ]) {
      const spec = JSON.parse(JSON.stringify(installedCountSpec));
      Object.assign(spec.engine.iceEncounter, change);
      expect(() => validateUntyped(spec)).toThrow(CardSpecValidationError);
    }
  });

  it("limits conditional optional traces to resumable Corp effect boundaries", () => {
    expect(() => assertCardSpecContract(incidentLogSpec)).not.toThrow();
    for (const change of [
      { optional: false },
      { condition: { kind: "runner_attempted_run_last_turn", minimumRuns: 0 } },
      {
        condition: { kind: "runner_attempted_run_last_turn", minimumRuns: 1.5 },
      },
      {
        condition: {
          kind: "runner_attempted_run_last_turn",
          minimumRuns: 1,
          fallback: true,
        },
      },
      { condition: { kind: "runner_is_tagged" } },
    ]) {
      const spec = JSON.parse(JSON.stringify(incidentLogSpec));
      Object.assign(spec.engine.abilities[0].effects[1], change);
      expect(() => validateUntyped(spec)).toThrow(CardSpecValidationError);
    }
    const spec = JSON.parse(JSON.stringify(incidentLogSpec));
    spec.engine.abilities[0].effects.push(spec.engine.abilities[0].effects[0]);
    expect(() => validateUntyped(spec)).toThrow(
      /optional trace must be the final effect/,
    );
    spec.engine.abilities[0].effects.pop();
    spec.engine.abilities[0].kind = "triggered";
    expect(() => validateUntyped(spec)).toThrow(CardSpecValidationError);
  });

  it("binds continuous counter-dependent subroutines and rejects encounter snapshots", () => {
    expect(() => assertCardSpecContract(borrowedTimeSpec)).not.toThrow();
    for (const change of [
      { minimumCounters: 0 },
      { sourceZone: "corp_root" },
      { activeWhile: "rezzed" },
      { target: "own_ice" },
      { timing: "encounter_start_after_optional_abilities" },
      { expires: "encounter_end" },
    ]) {
      const spec = JSON.parse(JSON.stringify(borrowedTimeSpec));
      Object.assign(spec.engine.modifiers[0], change);
      expect(() => validateUntyped(spec)).toThrow(CardSpecValidationError);
    }
  });

  it("validates credit-pool thresholds inside conjunctions and rejects malformed conditions", () => {
    const condition = {
      kind: "all_of",
      conditions: [
        { kind: "runner_attempted_run_last_turn", minimumRuns: 1 },
        { kind: "credit_pool_at_least", side: "runner", amount: 2 },
      ],
    };
    const withCondition = (value: unknown) => {
      const spec = untypedSpec();
      engineOf(spec).abilities = [
        {
          kind: "on_play",
          costs: "printed",
          effects: [],
          capabilityKey: "conditional_play",
          addressability: ["action"],
          condition: value,
        },
      ];
      return spec;
    };
    expect(() => validateUntyped(withCondition(condition))).not.toThrow();
    for (const invalidCondition of [
      { kind: "all_of", conditions: [] },
      { kind: "all_of" },
      ...[-1, 0.5, Number.MAX_SAFE_INTEGER + 1].map((amount) => ({
        ...condition,
        conditions: [{ kind: "credit_pool_at_least", side: "runner", amount }],
      })),
      { kind: "credit_pool_at_least", side: "spectator", amount: 2 },
      {
        kind: "credit_pool_at_least",
        side: "runner",
        amount: 2,
        fallback: true,
      },
    ]) {
      expect(() => validateUntyped(withCondition(invalidCondition))).toThrow(
        CardSpecValidationError,
      );
    }
  });

  it("validates an exact relative-ICE derived-damage capability binding", () => {
    const spec = untypedSpec();
    const engine = engineOf(spec);
    engine.relativeIce = {
      capabilityKey: "relative_dynamic_damage_owner",
      addressability: ["quote", "debug"],
      kind: "rezzed_ice_outside_this_ice",
      dynamicDamageSubroutine: {
        subroutineCapabilityKey: "relative_dynamic_damage_subroutine",
        amountPerCount: 2,
        visibility: "public",
      },
    };
    engine.printedSubroutines = [
      {
        capabilityKey: "relative_dynamic_damage_subroutine",
        addressability: ["quote", "debug"],
        kind: "damage",
        damageType: "net",
        amount: {
          kind: "derived",
          source: "relative_ice_dynamic_damage",
          ownerCapabilityKey: "relative_dynamic_damage_owner",
        },
        preventable: true,
      },
    ];
    expect(() => validateUntyped(spec)).not.toThrow();

    const forged = JSON.parse(JSON.stringify(spec)) as Record<string, unknown>;
    const forgedEngine = engineOf(forged);
    const forgedRelative = forgedEngine.relativeIce as Record<string, unknown>;
    forgedRelative.dynamicDamageSubroutine = {
      subroutineCapabilityKey: "forged_missing_subroutine",
      amountPerCount: 2,
      visibility: "public",
    };
    expect(() => validateUntyped(forged)).toThrow(
      "must reference exactly one printed subroutine",
    );

    const mismatch = JSON.parse(JSON.stringify(spec)) as Record<
      string,
      unknown
    >;
    const mismatchPrinted = engineOf(mismatch).printedSubroutines as Record<
      string,
      unknown
    >[];
    (mismatchPrinted[0]!.amount as Record<string, unknown>).ownerCapabilityKey =
      "forged_owner";
    expect(() => validateUntyped(mismatch)).toThrow(
      "must reference the owning relative ICE capability",
    );

    const duplicate = JSON.parse(JSON.stringify(spec)) as Record<
      string,
      unknown
    >;
    const duplicatePrinted = engineOf(duplicate).printedSubroutines as Record<
      string,
      unknown
    >[];
    duplicatePrinted.push({ ...duplicatePrinted[0]! });
    expect(() => validateUntyped(duplicate)).toThrow(
      "must not reference duplicate printed subroutines",
    );
  });

  it("accepts only canonical AbilityRef identities", () => {
    expect(() =>
      assertAbilityRefIdentity({
        sourceCardInstanceId: "source",
        sourceAbilityId: canonicalCapabilityId(
          366,
          capabilityKey("store_credits"),
        ),
      }),
    ).not.toThrow();
    for (const invalid of [
      { sourceCardInstanceId: "source" },
      { sourceCardInstanceId: "source", abilityId: "legacy" },
      {
        sourceCardInstanceId: "source",
        abilityId: "legacy",
        sourceAbilityId: canonicalCapabilityId(
          366,
          capabilityKey("store_credits"),
        ),
      },
      { sourceCardInstanceId: "source", sourceAbilityId: "not-canonical" },
    ])
      expect(() => assertAbilityRefIdentity(invalid)).toThrow(
        CapabilityIdentityError,
      );
  });
  it("roundtrips, canonically serializes, and deeply freezes a complete contract", () => {
    const spec = minimalCardSpec();
    assertCardSpecContract(spec);
    expect(JSON.parse(canonicalSerialize(spec))).toEqual(spec);
    const frozen = finalizeCardSpec(spec);
    expect(Object.isFrozen(frozen)).toBe(true);
    expect(Object.isFrozen(frozen.engine.characteristics.numeric)).toBe(true);
  });

  it("requires an explicit closed virus-counter scope", () => {
    const valid = untypedSpec();
    engineOf(valid).virusCounter = {
      capabilityKey: "virus_counter",
      addressability: ["plan", "action", "quote", "debug"],
      counterKind: "boardwalk",
      addOnSuccessfulRun: {
        server: "hq",
        counterScope: { kind: "shared_corp_pool" },
        amount: 1,
        visibility: "public",
      },
    };
    expect(() => validateUntyped(valid)).not.toThrow();

    const legacyTarget = JSON.parse(JSON.stringify(valid)) as Record<
      string,
      unknown
    >;
    const legacyTrigger = (
      engineOf(legacyTarget).virusCounter as Record<string, unknown>
    ).addOnSuccessfulRun as Record<string, unknown>;
    delete legacyTrigger.counterScope;
    legacyTrigger.target = "source";
    expect(() => validateUntyped(legacyTarget)).toThrowError(
      /unknown_contract_field|invalid_contract_shape/,
    );

    const unknownScope = JSON.parse(JSON.stringify(valid)) as Record<
      string,
      unknown
    >;
    const unknownTrigger = (
      engineOf(unknownScope).virusCounter as Record<string, unknown>
    ).addOnSuccessfulRun as Record<string, unknown>;
    unknownTrigger.counterScope = { kind: "shared_card_guess" };
    expect(() => validateUntyped(unknownScope)).toThrowError(
      /invalid_contract_shape/,
    );

    const openScope = JSON.parse(JSON.stringify(valid)) as Record<
      string,
      unknown
    >;
    const openTrigger = (
      engineOf(openScope).virusCounter as Record<string, unknown>
    ).addOnSuccessfulRun as Record<string, unknown>;
    openTrigger.counterScope = {
      kind: "shared_corp_pool",
      fallback: "source_card",
    };
    expect(() => validateUntyped(openScope)).toThrowError(
      /unknown_contract_field/,
    );
  });

  it.each([
    (spec: Record<string, unknown>) => delete spec.identity,
    (spec: Record<string, unknown>) =>
      ((spec.identity as Record<string, unknown>).side = "neutral"),
    (spec: Record<string, unknown>) =>
      ((spec.text as Record<string, unknown>).rulesText = 2),
    (spec: Record<string, unknown>) =>
      ((engineOf(spec).characteristics as Record<string, unknown>).cost = 1),
    (spec: Record<string, unknown>) =>
      ((spec.publication as Record<string, unknown>).engine_supported = true),
  ])("rejects malformed or authority-duplicating root input", (mutate) => {
    const spec = untypedSpec();
    mutate(spec);
    expect(() => validateUntyped(spec)).toThrow();
  });

  it("rejects duplicate printing IDs", () => {
    const spec = minimalCardSpec();
    const first = spec.printings[0]!;
    const second = { ...first, printingId: "test_card:second", setId: "other" };
    const valid = { ...spec, printings: [first, second] };
    expect(finalizeCardSpec(valid).printings.map((item) => item.printingId)).toEqual([
      first.printingId, second.printingId,
    ]);
    expect(() => assertCardSpecContract({
      ...spec, printings: [first, { ...second, printingId: first.printingId }],
    })).toThrowError(/duplicate_printing_id/);
  });

  it("requires keys and addressability for always-addressable capabilities", () => {
    const spec = untypedSpec();
    engineOf(spec).abilities = [{ kind: "on_play", costs: {}, effects: [] }];
    expect(() => validateUntyped(spec)).toThrowError(/missing_capability_key/);
  });

  it("requires addressability only on the capability root, not nested mechanics", () => {
    const spec = untypedSpec();
    (spec.text as Record<string, unknown>).capabilityText = [
      { capabilityKey: "gain-credit", actionLabel: "2 Credits erhalten" },
    ];
    engineOf(spec).abilities = [
      {
        kind: "activated",
        timing: "runner_main",
        costs: [{ kind: "credit", amount: 1 }],
        effects: [
          {
            kind: "gain_credits",
            recipient: "runner",
            amount: 2,
            visibility: "public",
          },
        ],
        capabilityKey: "gain-credit",
        addressability: ["action", "plan"],
      },
    ];
    expect(() => validateUntyped(spec)).not.toThrow();
  });

  it("validates additional timing windows without splitting an ability identity", () => {
    const withAdditionalTiming = () => {
      const spec = untypedSpec();
      engineOf(spec).abilities = [
        {
          kind: "activated",
          timing: "runner_main",
          additionalTimings: [
            {
              timing: "during_run",
              condition: { kind: "current_encounter_ice" },
            },
          ],
          costs: [],
          effects: [],
          capabilityKey: "single_ability_multiple_windows",
          addressability: ["action"],
        },
      ];
      (spec.text as Record<string, unknown>).capabilityText = [
        {
          capabilityKey: "single_ability_multiple_windows",
          actionLabel: "Fähigkeit im erlaubten Fenster nutzen",
        },
      ];
      return spec;
    };
    expect(() => validateUntyped(withAdditionalTiming())).not.toThrow();

    const duplicateBase = withAdditionalTiming();
    (
      (engineOf(duplicateBase).abilities as Record<string, unknown>[])[0]!
        .additionalTimings as Record<string, unknown>[]
    )[0]!.timing = "runner_main";
    expect(() => validateUntyped(duplicateBase)).toThrow(
      /must not duplicate the ordinary timing/,
    );

    const duplicateAdditional = withAdditionalTiming();
    (
      (engineOf(duplicateAdditional).abilities as Record<string, unknown>[])[0]!
        .additionalTimings as Record<string, unknown>[]
    ).push({
      timing: "during_run",
    });
    expect(() => validateUntyped(duplicateAdditional)).toThrow(
      /must not duplicate an additional timing/,
    );
  });

  it("requires a declarative trace cancel and a complete forced D6 table", () => {
    const traceWithoutCancel = untypedSpec();
    engineOf(traceWithoutCancel).abilities = [
      {
        kind: "activated",
        timing: "trace_success_cancel_window",
        costs: [],
        effects: [
          {
            kind: "add_bad_publicity_if_cancelled_trace_has_non_tag_effect",
            amount: 1,
            visibility: "public",
          },
        ],
        capabilityKey: "trace_cancel",
        addressability: ["action"],
      },
    ];
    (traceWithoutCancel.text as Record<string, unknown>).capabilityText = [
      { capabilityKey: "trace_cancel", actionLabel: "Trace-Effekt aufheben" },
    ];
    expect(() => validateUntyped(traceWithoutCancel)).toThrow(
      /require exactly one cancel effect/,
    );

    const forcedTable = untypedSpec();
    engineOf(forcedTable).uniqueDirectLongtail = {
      kind: "runner_start_turn_forced_random_action",
      startsTurnAfterInstall: true,
      mustTakeIfPossible: true,
      outcomes: [
        { dieRoll: 1, action: "draw_card" },
        { dieRoll: 2, action: "gain_credit" },
        { dieRoll: 3, action: "make_run_rd" },
        { dieRoll: 4, action: "make_run_hq" },
        { dieRoll: 5, action: "make_run_remote" },
        {
          dieRoll: 6,
          action: "reveal_random_grip_card_to_corp_and_play_or_install",
        },
      ],
      visibility: "hidden_info_barrier",
      capabilityKey: "forced_random_action",
      addressability: ["action"],
    };
    expect(() => validateUntyped(forcedTable)).not.toThrow();
    const malformedTable = JSON.parse(JSON.stringify(forcedTable)) as Record<
      string,
      unknown
    >;
    const outcomes = (
      engineOf(malformedTable).uniqueDirectLongtail as Record<string, unknown>
    ).outcomes as Record<string, unknown>[];
    outcomes[5] = { dieRoll: 5, action: "draw_card" };
    expect(() => validateUntyped(malformedTable)).toThrow(
      /must not be duplicated/,
    );
  });

  it("requires keys for conditionally addressable capability variants", () => {
    const spec = untypedSpec();
    engineOf(spec).fortRunWindows = [{ kind: "server_run_start_restriction" }];
    expect(() => validateUntyped(spec)).toThrowError(/missing_capability_key/);
  });

  it("rejects display copy in the mechanical graph", () => {
    const spec = untypedSpec();
    engineOf(spec).modifiers = [{ kind: "test", label: "display" }];
    expect(() => validateUntyped(spec)).toThrowError(/display copy/);
  });

  it("accepts only the exact unowned regionBaseline declaration shape", () => {
    const spec = untypedSpec();
    const exactRegion = {
      kind: "region_baseline",
      rezOnInstall: true,
      installOnlyIfRezAffordable: true,
      oneRegionPerFort: true,
      trashOlderRegions: true,
    };
    engineOf(spec).regionBaseline = exactRegion;
    expect(() => validateUntyped(spec)).not.toThrow();
    for (const malformed of [
      { ...exactRegion, kind: "region" },
      { ...exactRegion, rezOnInstall: false },
      { ...exactRegion, installOnlyIfRezAffordable: false },
      { ...exactRegion, oneRegionPerFort: false },
      { ...exactRegion, trashOlderRegions: false },
      { ...exactRegion, extra: true },
    ]) {
      const invalid = untypedSpec();
      engineOf(invalid).regionBaseline = malformed;
      expect(() => validateUntyped(invalid)).toThrowError(
        /invalid_contract_shape|unknown_contract_field/,
      );
    }
  });

  it("requires complete literal-only flatline replacement resolutions", () => {
    const flatlineTagReplacement = {
      capabilityKey: "flatline_tag_replacement",
      addressability: ["action"],
      kind: "flatline_replacement_from_grip",
      replacement: "flatline_tag_replacement",
      resolution: {
        trashSource: true,
        removeAllCoreDamage: true,
        refreshGripToMax: true,
        gainCredits: 10,
        removeAllTags: true,
        futureActionDebt: 4,
        futureAgendaPointForfeit: 3,
      },
      visibility: "public",
    };
    const installedFlatlinePrevention = {
      capabilityKey: "installed_flatline_prevention",
      addressability: ["action"],
      kind: "flatline_replacement_installed",
      replacement: "installed_flatline_prevention",
      resolution: {
        trashAllGrip: true,
        removeAllCoreDamage: true,
        maxHandSizeModifier: -1,
        runnerActionsPerTurnOverride: 3,
        permanentMeatDamagePrevention: true,
      },
      cost: { kind: "trash_source" },
      visibility: "public",
    };
    for (const replacement of [
      flatlineTagReplacement,
      installedFlatlinePrevention,
    ]) {
      const valid = untypedSpec();
      engineOf(valid).flatlineReplacementSources = [replacement];
      expect(() => validateUntyped(valid)).not.toThrow();
    }

    const missingResolution = untypedSpec();
    const { resolution: _missingResolution, ...withoutResolution } =
      flatlineTagReplacement;
    engineOf(missingResolution).flatlineReplacementSources = [
      withoutResolution,
    ];
    expect(() => validateUntyped(missingResolution)).toThrowError(
      /invalid_contract_shape/,
    );

    const wrongLiteral = untypedSpec();
    engineOf(wrongLiteral).flatlineReplacementSources = [
      {
        ...installedFlatlinePrevention,
        resolution: {
          ...installedFlatlinePrevention.resolution,
          runnerActionsPerTurnOverride: 4,
        },
      },
    ];
    expect(() => validateUntyped(wrongLiteral)).toThrowError(
      /runnerActionsPerTurnOverride.*must be 3/,
    );

    const wrongCost = untypedSpec();
    engineOf(wrongCost).flatlineReplacementSources = [
      { ...installedFlatlinePrevention, cost: { kind: "none" } },
    ];
    expect(() => validateUntyped(wrongCost)).toThrowError(
      /cost.kind.*must be trash_source/,
    );
  });

  it.each([
    {
      name: "event play cost",
      mutate(spec: Record<string, unknown>) {
        (engineOf(spec).characteristics as Record<string, unknown>).playCost =
          null;
      },
    },
    {
      name: "resource rez cost",
      mutate(spec: Record<string, unknown>) {
        (spec.identity as Record<string, unknown>).cardType = "resource";
        const characteristics = engineOf(spec).characteristics as Record<
          string,
          unknown
        >;
        characteristics.playCost = null;
        (characteristics.numeric as Record<string, unknown>).installCost = 1;
        (characteristics.numeric as Record<string, unknown>).rezCost = 1;
      },
    },
    {
      name: "non-breaker program strength",
      mutate(spec: Record<string, unknown>) {
        (spec.identity as Record<string, unknown>).cardType = "program";
        const characteristics = engineOf(spec).characteristics as Record<
          string,
          unknown
        >;
        characteristics.playCost = null;
        const numeric = characteristics.numeric as Record<string, unknown>;
        numeric.installCost = 1;
        numeric.memoryCost = 1;
        characteristics.strength = { kind: "fixed", value: 1 };
      },
    },
    {
      name: "ICE without strength",
      mutate(spec: Record<string, unknown>) {
        (spec.identity as Record<string, unknown>).cardType = "ice";
        const characteristics = engineOf(spec).characteristics as Record<
          string,
          unknown
        >;
        characteristics.playCost = null;
        (characteristics.numeric as Record<string, unknown>).rezCost = 1;
      },
    },
  ])("rejects characteristic ownership drift: $name", ({ mutate }) => {
    const spec = untypedSpec();
    mutate(spec);
    expect(() => validateUntyped(spec)).toThrowError(CardSpecValidationError);
  });

  it("binds paid-X strength to ordered variable-rez bounds", () => {
    const paidX = (): Record<string, unknown> => {
      const spec = untypedSpec();
      (spec.identity as Record<string, unknown>).cardType = "ice";
      const characteristics = engineOf(spec).characteristics as Record<
        string,
        unknown
      >;
      characteristics.playCost = null;
      (characteristics.numeric as Record<string, unknown>).rezCost = 6;
      characteristics.strength = {
        kind: "paid_x",
        minimumStrength: 0,
        maximumStrength: 6,
      };
      engineOf(spec).variableRez = {
        capabilityKey: "variable_rez_x",
        addressability: ["choice", "plan", "quote", "debug"],
        kind: "x_strength",
        additionalCostPerValue: 1,
        minValue: 0,
        maxValue: 6,
        visibility: "public",
      };
      return spec;
    };
    expect(() => validateUntyped(paidX())).not.toThrow();

    const mismatched = paidX();
    (engineOf(mismatched).characteristics as Record<string, unknown>).strength =
      {
        kind: "paid_x",
        minimumStrength: 0,
        maximumStrength: 5,
      };
    expect(() => validateUntyped(mismatched)).toThrowError(
      /x_strength bounds must match paid_x strength bounds/,
    );

    const reversed = paidX();
    (engineOf(reversed).characteristics as Record<string, unknown>).strength = {
      kind: "paid_x",
      minimumStrength: 7,
      maximumStrength: 6,
    };
    (engineOf(reversed).variableRez as Record<string, unknown>).minValue = 7;
    expect(() => validateUntyped(reversed)).toThrowError(
      /maximumStrength must not be below minimumStrength/,
    );

    const wrongCost = paidX();
    (
      engineOf(wrongCost).variableRez as Record<string, unknown>
    ).additionalCostPerValue = 2;
    expect(() => validateUntyped(wrongCost)).toThrowError(
      /x-strength requires cost 1/,
    );

    const forgedTraceFlag = paidX();
    (
      engineOf(forgedTraceFlag).variableRez as Record<string, unknown>
    ).traceLimitFromValue = false;
    expect(() => validateUntyped(forgedTraceFlag)).toThrowError(
      /must be true when present/,
    );

    const missingVisibility = paidX();
    delete (engineOf(missingVisibility).variableRez as Record<string, unknown>)
      .visibility;
    expect(() => validateUntyped(missingVisibility)).toThrowError(
      /visibility.*must be public/,
    );
    const wrongVisibility = paidX();
    (
      engineOf(wrongVisibility).variableRez as Record<string, unknown>
    ).visibility = "hidden_info_barrier";
    expect(() => validateUntyped(wrongVisibility)).toThrowError(
      /visibility.*must be public/,
    );
  });

  it("validates both non-X variable-rez variants as closed required contracts", () => {
    const variableRezSpec = (
      variableRez: Record<string, unknown>,
    ): Record<string, unknown> => {
      const spec = untypedSpec();
      (spec.identity as Record<string, unknown>).cardType = "ice";
      const characteristics = engineOf(spec).characteristics as Record<
        string,
        unknown
      >;
      characteristics.playCost = null;
      (characteristics.numeric as Record<string, unknown>).rezCost = 2;
      characteristics.strength = { kind: "fixed", value: 1 };
      engineOf(spec).variableRez = {
        capabilityKey: "variable_rez_mode",
        addressability: ["choice", "plan", "quote", "debug"],
        visibility: "public",
        ...variableRez,
      };
      return spec;
    };

    const alternate = () =>
      variableRezSpec({
        kind: "alternate_subtype",
        additionalCost: 1,
        baseSubtypes: ["wall"],
        alternateSubtypes: ["code_gate"],
      });
    expect(() => validateUntyped(alternate())).not.toThrow();
    const missingCost = alternate();
    delete (engineOf(missingCost).variableRez as Record<string, unknown>)
      .additionalCost;
    expect(() => validateUntyped(missingCost)).toThrowError(
      /alternate subtype requires cost/,
    );
    const emptySubtypes = alternate();
    (
      engineOf(emptySubtypes).variableRez as Record<string, unknown>
    ).alternateSubtypes = [];
    expect(() => validateUntyped(emptySubtypes)).toThrowError(
      /both subtype sets/,
    );

    const paid = variableRezSpec({
      kind: "paid_end_the_run_subroutines",
      additionalCostPerSubroutine: 2,
      minSubroutines: 0,
    });
    expect(() => validateUntyped(paid)).not.toThrow();
    (
      engineOf(paid).variableRez as Record<string, unknown>
    ).additionalCostPerSubroutine = 1;
    expect(() => validateUntyped(paid)).toThrowError(
      /require cost 2 and minimum 0/,
    );
  });

  it("rejects mismatched ability aliases and duplicate keys", () => {
    const spec = untypedSpec();
    engineOf(spec).abilities = [
      {
        kind: "on_play",
        costs: {},
        effects: [],
        capabilityKey: "first",
        abilityKey: "second",
        addressability: ["action"],
      },
    ];
    expect(() => validateUntyped(spec)).toThrowError(CapabilityIdentityError);

    const duplicate = untypedSpec();
    engineOf(duplicate).abilities = [
      {
        kind: "on_play",
        costs: {},
        effects: [],
        capabilityKey: "same",
        addressability: ["action"],
      },
      {
        kind: "on_play",
        costs: {},
        effects: [],
        capabilityKey: "same",
        addressability: ["action"],
      },
    ];
    expect(() => validateUntyped(duplicate)).toThrowError(
      /duplicate_capability_key/,
    );
  });

  it("rejects invalid definition IDs", () => {
    const spec = untypedSpec();
    (spec.identity as Record<string, unknown>).cardDefinitionId = -1;
    expect(() => validateUntyped(spec)).toThrowError(CapabilityIdentityError);
  });

  it("rejects orphan planning capability annotations", () => {
    const spec = untypedSpec();
    spec.planningAnnotations = {
      schemaVersion: "card-planning-annotations-v1",
      capabilities: [{ capabilityKey: "ghost", annotations: [] }],
    };
    expect(() => validateUntyped(spec)).toThrowError(
      /orphan_planning_capability/,
    );
  });

  it("keeps card evidence profiles and capability evidence anchors disjoint", () => {
    const strategySupport = {
      kind: "strategy_support",
      strategyKey: "corp.tag_trace_punish",
      role: "anchor_evidence",
      roleDetail: "anchor_evidence_trace_source",
      confidence: "high",
    };
    const cardAnchor = untypedSpec();
    cardAnchor.planningAnnotations = {
      schemaVersion: "card-planning-annotations-v1",
      card: [{ ...strategySupport, evidenceAnchor: "trace.source" }],
    };
    expect(() => validateUntyped(cardAnchor)).toThrowError(
      /forbidden on card annotations/,
    );

    const capabilityProfile = untypedSpec();
    engineOf(capabilityProfile).abilities = [
      {
        kind: "on_play",
        costs: {},
        effects: [],
        capabilityKey: "trace-source",
        addressability: ["action"],
      },
    ];
    capabilityProfile.planningAnnotations = {
      schemaVersion: "card-planning-annotations-v1",
      capabilities: [
        {
          capabilityKey: "trace-source",
          annotations: [
            {
              ...strategySupport,
              evidenceProfile: "x_strength_trace_ice",
            },
          ],
        },
      ],
    };
    expect(() => validateUntyped(capabilityProfile)).toThrowError(
      /forbidden on capability annotations/,
    );

    const both = untypedSpec();
    both.planningAnnotations = {
      schemaVersion: "card-planning-annotations-v1",
      card: [
        {
          ...strategySupport,
          evidenceProfile: "x_strength_trace_ice",
          evidenceAnchor: "trace.source",
        },
      ],
    };
    expect(() => validateUntyped(both)).toThrowError(
      /forbidden on card annotations/,
    );
  });

  it("requires unique capability text bound to an engine capability", () => {
    const orphan = untypedSpec();
    (orphan.text as Record<string, unknown>).capabilityText = [
      { capabilityKey: "ghost", actionLabel: "Ghost" },
    ];
    expect(() => validateUntyped(orphan)).toThrowError(
      /orphan_capability_text/,
    );

    const duplicate = untypedSpec();
    (duplicate.text as Record<string, unknown>).capabilityText = [
      { capabilityKey: "same", actionLabel: "First" },
      { capabilityKey: "same", actionLabel: "Second" },
    ];
    expect(() => validateUntyped(duplicate)).toThrowError(
      /duplicate capability text key/,
    );
  });

  it("requires canonical action text for every activated action capability", () => {
    const missing = untypedSpec();
    engineOf(missing).abilities = [
      {
        kind: "activated",
        timing: "runner_main",
        costs: [],
        effects: [],
        capabilityKey: "visible_action",
        addressability: ["action"],
      },
    ];
    expect(() => validateUntyped(missing)).toThrowError(
      /missing_capability_text/,
    );

    (missing.text as Record<string, unknown>).capabilityText = [
      {
        capabilityKey: "visible_action",
        actionLabel: "Sichtbare Fähigkeit nutzen",
      },
    ];
    expect(() => validateUntyped(missing)).not.toThrow();
  });

  it("rejects non-string ability aliases and duplicate addressability", () => {
    for (const node of [
      { capabilityKey: "key", abilityKey: 42, addressability: ["action"] },
      { capabilityKey: "key", addressability: ["action", "action"] },
    ]) {
      const spec = untypedSpec();
      engineOf(spec).abilities = [
        { kind: "on_play", costs: "printed", effects: [], ...node },
      ];
      expect(() => validateUntyped(spec)).toThrow();
    }
  });
});

describe("identity and set contracts", () => {
  it("uses one capability key domain and canonical card-scoped IDs", () => {
    const key = capabilityKey("gain-credit");
    expect(abilityKey("gain-credit")).toBe(key);
    expect(canonicalCapabilityId(366, capabilityKey("store_credits"))).toBe(
      440,
    );
    expect(() => canonicalCapabilityId(901, key)).toThrow(
      CapabilityIdentityError,
    );
    expect(() => capabilityKey("Bad/Key")).toThrow(CapabilityIdentityError);
  });

  it("validates editorial SetSpec publication", () => {
    const set = {
      schemaVersion: "set-spec-v1",
      setId: "testset",
      name: "Test Set",
      displayNames: { de: "Test", en: "Test", fr: "Test" },
      cardPoolRole: "internal",
      sortOrder: 0,
      publication: { status: "disabled", blockReason: "fixture only" },
    };
    expect(() => assertSetSpecContract(set)).not.toThrow();
    expect(() =>
      assertSetSpecContract({
        ...set,
        displayNames: { de: "Test", en: "Test" },
      }),
    ).toThrow(/displayNames.fr/);
    expect(() =>
      assertSetSpecContract({ ...set, publication: { status: "disabled" } }),
    ).toThrow();
  });
});
