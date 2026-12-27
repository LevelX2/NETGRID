import { CURRENT_RULES_BASELINE, type GameState } from "@netgrid/shared";
import { engineCardByDefinitionId } from "@netgrid/cards/engine";
import { describe, expect, it } from "vitest";
import {
  cardPoolSnapshotIdentityForState,
  hashStateSnapshot,
  hashStateSnapshotWithRulesContext,
  matchCardSpecDefinitionIdsForState,
  StateHashCardPoolError,
  stableStringifyForHash,
} from "./state-hash";
import { createCurrentCardRegistryRulesContext } from "./card-registry-rules-context";
import { createGame } from "./game/create-game";

describe("mechanical StateHash baseline", () => {
  it("retains the original canonical bytes for state records and escaped values", () => {
    function reference(value: unknown): string {
      if (value === null || typeof value !== "object")
        return JSON.stringify(value);
      if (Array.isArray(value))
        return "[" + value.map(reference).join(",") + "]";
      const record = value as Record<string, unknown>;
      return (
        "{" +
        Object.keys(record)
          .sort()
          .map((key) => JSON.stringify(key) + ":" + reference(record[key]))
          .join(",") +
        "}"
      );
    }
    const state = createGame({
      seed: "hash-canonical",
      setupMode: "completed",
    });
    const edgeCases = {
      'quote"\\\n': [
        "",
        "c123_4",
        "\u0000\u001f",
        "\ud800",
        "\udfff",
        "\ud83c\udfb2",
      ],
      numbers: [-0, 0.125, 1e30, NaN, Infinity, -Infinity],
      nested: {
        missing: undefined,
        empty: null,
        flags: [true, undefined, false],
      },
    };
    for (const value of [state, edgeCases])
      expect(stableStringifyForHash(value)).toBe(reference(value));
  });

  it("ignores journal storage and object insertion order but keeps the actual R&D order", () => {
    const initial = createGame({
      seed: "state-hash-order-contract",
      setupMode: "completed",
    });
    const first = initial.corp.rd[0]!;
    const second = initial.corp.rd[1]!;
    expect(first).not.toBe(second);

    const equivalent = structuredClone(initial);
    equivalent.eventLog = [];
    equivalent.cardInstances = Object.fromEntries(
      Object.entries(equivalent.cardInstances).reverse(),
    );
    expect(hashStateSnapshot(equivalent)).toBe(hashStateSnapshot(initial));

    const swapped = structuredClone(equivalent);
    swapped.corp.rd.splice(0, 2, second, first);
    expect(hashStateSnapshot(swapped)).not.toBe(hashStateSnapshot(equivalent));
  });

  it("ignores text provenance but retains mechanical schema versions", () => {
    const state = {
      baseline: { ...CURRENT_RULES_BASELINE },
      eventLog: [],
      stateVersion: 1,
      cardInstances: {},
    } as unknown as GameState;
    const textOnly = {
      ...state,
      baseline: {
        ...state.baseline,
        cardTextSource: "manual" as const,
        cardTextSnapshotId:
          "text-only-change" as typeof state.baseline.cardTextSnapshotId,
      },
    };
    expect(hashStateSnapshot(textOnly)).toBe(hashStateSnapshot(state));
    const engineChange = {
      ...state,
      baseline: {
        ...state.baseline,
        engineSchemaVersion: "mechanical-change",
      },
    } as unknown as GameState;
    expect(hashStateSnapshot(engineChange)).not.toBe(hashStateSnapshot(state));
    expect(hashStateSnapshotWithRulesContext(state, "primitives-v1")).not.toBe(
      hashStateSnapshotWithRulesContext(state, "primitives-v2"),
    );
  });

  it("keeps an explicit Modern Trace profile hash-compatible while hashing Blind profiles and reveal state", () => {
    const legacy = {
      baseline: CURRENT_RULES_BASELINE,
      eventLog: [],
      stateVersion: 1,
      cardInstances: {},
      trace: {
        traceId: 1,
        sourceCardInstanceId: "source",
        sourceDefinitionId: 462381168,
        traceLimit: 3,
        status: "runner_bid",
        successEffect: { type: "add_tag", amount: 1 },
      },
    } as unknown as GameState;
    const modern = {
      ...legacy,
      traceRulesProfile: "modern_open" as const,
      trace: {
        ...legacy.trace!,
        traceRulesProfile: "modern_open" as const,
        bidsRevealed: true,
      },
    };
    const blindHidden = {
      ...modern,
      traceRulesProfile: "classic_blind" as const,
      trace: {
        ...modern.trace,
        traceRulesProfile: "classic_blind" as const,
        bidsRevealed: false,
      },
    };
    const blindRevealed = {
      ...blindHidden,
      trace: { ...blindHidden.trace, bidsRevealed: true },
    };
    const blindCommitted = {
      ...blindHidden,
      trace: {
        ...blindHidden.trace,
        corpBid: 2,
        corpBidPaymentCommitment: {
          side: "corp" as const,
          bid: 2,
          canPay: true,
          breakdown: [{ kind: "corp_credits" as const, amount: 2 }],
          normalCreditsToPay: 2,
          temporaryTraceCreditsToPay: 0,
          fortTraceBitPoolToPay: 0,
          corpTraceBitsToPay: 0,
          corpTraceCountersToPay: 0,
        },
      },
    };

    expect(hashStateSnapshot(modern)).toBe(hashStateSnapshot(legacy));
    expect(hashStateSnapshot(blindHidden)).not.toBe(hashStateSnapshot(legacy));
    expect(hashStateSnapshot(blindRevealed)).not.toBe(
      hashStateSnapshot(blindHidden),
    );
    expect(hashStateSnapshot(blindCommitted)).not.toBe(
      hashStateSnapshot(blindHidden),
    );
  });

  it("keeps adversarial Corp and Runner snapshot IDs unambiguous", () => {
    const state = (corp: string, runner: string) =>
      ({
        baseline: CURRENT_RULES_BASELINE,
        eventLog: [],
        cardInstances: {},
        deckMetadata: {
          corp: { cardPoolSnapshotId: corp },
          runner: { cardPoolSnapshotId: runner },
        },
      }) as unknown as GameState;
    expect(cardPoolSnapshotIdentityForState(state("a|runner:b", "c"))).not.toBe(
      cardPoolSnapshotIdentityForState(state("a", "b|runner:c")),
    );
  });

  it("hashes canonical persisted capability identity deterministically", () => {
    const state = {
      baseline: CURRENT_RULES_BASELINE,
      eventLog: [],
      stateVersion: 3,
      cardInstances: {},
      pendingCorpDraw: {
        transactionId: 1,
        baseDrawCount: 1,
        replacementDrawCount: 0,
        drawnCardIds: ["drawn"],
        continuation: {
          kind: "card_effect_activated",
          sourceCardId: "source",
          sourceDefinitionId: 2403765484,
          sourceAbilityId: "test_card:draw",
          drawEffectIndex: 0,
          nextEffectIndex: 1,
          creditGainOrdinal: 0,
          originalActionPayload: {},
        },
      },
    } as unknown as GameState;
    expect(hashStateSnapshot(structuredClone(state))).toBe(
      hashStateSnapshot(state),
    );
    const changed = structuredClone(state);
    changed.pendingCorpDraw!.continuation = {
      ...changed.pendingCorpDraw!.continuation,
      sourceAbilityId: "test_card:gain",
    } as never;
    expect(hashStateSnapshot(changed)).not.toBe(hashStateSnapshot(state));
  });

  it("selects only unique sorted CardSpec definitions for the match rules context", () => {
    const state = {
      baseline: CURRENT_RULES_BASELINE,
      eventLog: [],
      cardInstances: {
        z: { instanceId: "z", definitionId: 366 },
        classic: {
          instanceId: "classic",
          definitionId: 35,
        },
        testset: { instanceId: "testset", definitionId: 588 },
        preview: {
          instanceId: "preview",
          definitionId: 2,
        },
        legacy: { instanceId: "legacy", definitionId: 213 },
        a: { instanceId: "a", definitionId: 380 },
        duplicate: {
          instanceId: "duplicate",
          definitionId: 366,
        },
      },
    } as unknown as GameState;

    expect(matchCardSpecDefinitionIdsForState(state)).toEqual([
      35,
      213,
      366,
      380,
      588,
    ]);
    const reordered = structuredClone(state);
    reordered.cardInstances = Object.fromEntries(
      Object.entries(reordered.cardInstances).reverse(),
    );
    expect(matchCardSpecDefinitionIdsForState(reordered)).toEqual(
      matchCardSpecDefinitionIdsForState(state),
    );
  });

  it("includes a formerly legacy-only Originalset card in the CardSpec rules slice", () => {
    const state = {
      baseline: CURRENT_RULES_BASELINE,
      eventLog: [],
      cardInstances: {
        legacy: { instanceId: "legacy", definitionId: 213 },
      },
    } as unknown as GameState;
    expect(matchCardSpecDefinitionIdsForState(state)).toEqual([
      213,
    ]);
  });

  it("binds a migrated match to its CardSpec rules fingerprint", () => {
    const snapshot = "state-hash-card-spec-test";
    const empty = createCurrentCardRegistryRulesContext({
      cardPoolSnapshotId: snapshot,
      matchCardPoolDefinitionIds: [],
    });
    const broker = createCurrentCardRegistryRulesContext({
      cardPoolSnapshotId: snapshot,
      matchCardPoolDefinitionIds: [366],
    });
    expect(broker.matchCardDefinitionIds).toEqual([366]);
    expect(
      engineCardByDefinitionId(366)?.cardRulesFingerprint,
    ).toMatch(/^fnv1a64x2:card-rules-v1:/);
    expect(broker.cardRulesAggregateFingerprint).not.toBe(
      empty.cardRulesAggregateFingerprint,
    );
    expect(broker.fingerprint).not.toBe(empty.fingerprint);
  });

  it("uses the canonical rules fingerprint across different match pools and snapshots", () => {
    const base = {
      baseline: CURRENT_RULES_BASELINE,
      eventLog: [],
      cardInstances: { card: { instanceId: "card", definitionId: 366 } },
      deckMetadata: {
        corp: { cardPoolSnapshotId: "state-hash-cache-a" },
        runner: { cardPoolSnapshotId: "state-hash-cache-b" },
      },
    } as unknown as GameState;
    const differentPool = structuredClone(base);
    differentPool.cardInstances.card!.definitionId = 380;
    const differentSnapshot = structuredClone(base);
    differentSnapshot.deckMetadata!.corp.cardPoolSnapshotId = "state-hash-cache-c";

    for (const state of [base, differentPool, differentSnapshot, base]) {
      const rules = createCurrentCardRegistryRulesContext({
        cardPoolSnapshotId: cardPoolSnapshotIdentityForState(state),
        matchCardPoolDefinitionIds: matchCardSpecDefinitionIdsForState(state),
      });
      expect(hashStateSnapshot(state)).toBe(
        hashStateSnapshotWithRulesContext(state, rules.fingerprint),
      );
    }
  });

  it("fails closed when the state has no card-instance authority", () => {
    const state = {
      baseline: CURRENT_RULES_BASELINE,
      eventLog: [],
    } as unknown as GameState;
    expect(() => matchCardSpecDefinitionIdsForState(state)).toThrowError(
      StateHashCardPoolError,
    );
    try {
      matchCardSpecDefinitionIdsForState(state);
    } catch (error) {
      expect(error).toMatchObject({ code: "missing_card_instances" });
    }
  });
});
