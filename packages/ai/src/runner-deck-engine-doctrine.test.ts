import { describe, expect, it, vi } from "vitest";
import type { CardDefinitionId } from "@netgrid/shared";
import { syntheticCardDefinitionId } from "@netgrid/engine/test-fixtures/synthetic-card-definition-id";
import standardDeckCatalog from "../../../data/decks/standard-deck-catalog-1.0.0.json";
import type { AiDeckStrategyDeckSnapshot } from "./deck-strategy-snapshot";
import { buildRunnerDeckEngineDoctrine } from "./runner-deck-engine-doctrine";
import { AI_HINTS_BY_CARD as mockedHints, type AiCardHint } from "./ai-hints";

vi.mock(import("./ai-hints"), async (importOriginal) => {
  const actual = await importOriginal();
  const hints = actual.createAiHintsByCard();
  return {
    ...actual,
    AI_HINTS_BY_CARD: hints,
    createAiHintsByCard: () => new Map(hints),
  };
});

const AI_HINTS_BY_CARD = mockedHints as Map<CardDefinitionId, AiCardHint>;

describe("runner deck engine doctrine", () => {
  it("derives the Shell-game engine generically from providers and dependencies", () => {
    const doctrine = buildRunnerDeckEngineDoctrine(
      standardDeck("standard_runner_rent_i_con_shellspiel_2026_07_17"),
    );

    expect(doctrine).toBeDefined();
    expect(
      doctrine?.providers
        .filter((provider) =>
          provider.capabilities.includes("runner.coverage.breaker"),
        )
        .map((provider) => provider.cardId),
    ).toEqual([35]);
    expect(
      doctrine?.dependencies.find(
        (entry) => entry.dependencyId === "runner.dependency.breaker_coverage",
      ),
    ).toMatchObject({
      distinctProviderDefinitions: 1,
      providerCopies: 3,
      criticality: "single_definition",
    });
    expect(coherentLineIds(doctrine)).toEqual(
      expect.arrayContaining([
        "runner.engine.consumption_recovery",
        "runner.engine.delayed_install",
        "runner.engine.compatible_recurring_economy",
        "runner.engine.throughput_until_ready",
      ]),
    );
    expect(
      doctrine?.developmentTendencies.find(
        (entry) =>
          entry.tendencyId ===
          "runner.development.throughput_until_dependency_ready",
      ),
    ).toMatchObject({
      strength: "high",
      ownerModuleId: "runner.develop_board_and_hand",
      exitConditionIds: ["required_dependency_ready"],
    });
    expect(
      doctrine?.planContributions.map((entry) => entry.ownerModuleId),
    ).toEqual(
      expect.arrayContaining([
        "runner.rig_and_coverage",
        "runner.develop_board_and_hand",
        "runner.shell_traders_pipeline",
      ]),
    );
  });

  it("distinguishes additive staging cadence from redundant recovery copies", () => {
    const doctrine = buildRunnerDeckEngineDoctrine(
      standardDeck("standard_runner_rent_i_con_shellspiel_2026_07_17"),
    );
    const shell = doctrine?.providers.find(
      (provider) => provider.cardId === 388,
    );
    const junkyard = doctrine?.providers.find(
      (provider) => provider.cardId === 377,
    );

    expect(shell).toMatchObject({
      copies: 3,
      additivity: "additive_by_trigger_cadence",
    });
    expect(junkyard).toMatchObject({
      copies: 1,
      additivity: "redundant_by_default",
    });
  });

  it("does not invent staging or recovery when the matching provider is absent", () => {
    const base = standardDeck(
      "standard_runner_rent_i_con_shellspiel_2026_07_17",
    );
    const withoutShell = removeCards(base, [388]);
    const withoutRecovery = removeCards(base, [
      377,
      301,
      299,
    ]);

    expect(
      lineStatus(
        buildRunnerDeckEngineDoctrine(withoutShell),
        "runner.engine.delayed_install",
      ),
    ).toBe("supported");
    expect(
      lineStatus(
        buildRunnerDeckEngineDoctrine(withoutRecovery),
        "runner.engine.consumption_recovery",
      ),
    ).toBe("supported");
  });

  it("keeps a conventional stable breaker package out of recycle mode", () => {
    const doctrine = buildRunnerDeckEngineDoctrine({
      deckSnapshotId: "conventional-stable-breakers",
      side: "runner",
      cards: [
        { cardId: 226, quantity: 2 },
        { cardId: 233, quantity: 2 },
        { cardId: 251, quantity: 2 },
      ],
    });

    expect(lineStatus(doctrine, "runner.engine.persistent_rig")).toBe(
      "coherent",
    );
    expect(lineStatus(doctrine, "runner.engine.consumption_recovery")).not.toBe(
      "coherent",
    );
  });

  it("does not mistake bypass or unrestricted recurring economy for breaker support", () => {
    const doctrine = buildRunnerDeckEngineDoctrine({
      deckSnapshotId: "bypass-and-generic-economy",
      side: "runner",
      cards: [
        { cardId: 323, quantity: 3 },
        { cardId: 366, quantity: 3 },
      ],
    });

    expect(
      doctrine?.providers.some((provider) =>
        provider.capabilities.includes("runner.coverage.breaker"),
      ),
    ).toBe(false);
    expect(
      doctrine?.providers.some((provider) =>
        provider.capabilities.includes("runner.economy.recurring_breaker"),
      ),
    ).toBe(false);
    expect(
      lineStatus(doctrine, "runner.engine.compatible_recurring_economy"),
    ).not.toBe("coherent");
  });

  it("binds recovery and compatible recurring economy only from structured facts", () => {
    const recoveryId = syntheticCardDefinitionId("test-structured-top-trash-recovery");
    const breakerCreditId = syntheticCardDefinitionId("test-structured-non-noisy-breaker-credit");
    const killerCreditId = syntheticCardDefinitionId("test-structured-killer-credit");
    const legacyOnlyId = syntheticCardDefinitionId("test-legacy-runner-support-signals");
    const doctrine = withAiHints(
      [
        structuredHint(recoveryId, "resource", {
          kind: "card_recovery",
          timing: "action",
          scope: "heap",
          resource: "cards",
          target: "move_top_trash_to_grip",
          amount: 1,
          finite: true,
        }),
        structuredHint(breakerCreditId, "program", {
          kind: "recurring_economy",
          timing: "persistent",
          scope: "runner",
          resource: "credits",
          target: "non_noisy_icebreaker",
          amount: 2,
          repeatable: true,
        }),
        structuredHint(killerCreditId, "hardware", {
          kind: "recurring_economy",
          timing: "persistent",
          scope: "runner",
          resource: "credits",
          target: "killer",
          amount: 1,
          repeatable: true,
        }),
        {
          ...structuredHint(legacyOnlyId, "resource"),
          roles: ["trash_recovery", "icebreaker_support"],
          functionSignals: ["setup.top_trash_recovery", "economy.recurring"],
        },
      ],
      () =>
        buildRunnerDeckEngineDoctrine({
          deckSnapshotId: "structured-runner-provider-witnesses",
          side: "runner",
          cards: [
            recoveryId,
            breakerCreditId,
            killerCreditId,
            legacyOnlyId,
          ].map((cardId) => ({ cardId, quantity: 1 })),
        }),
    );

    expect(
      doctrine?.providers.find((provider) => provider.cardId === recoveryId)
        ?.capabilities,
    ).toContain("runner.recovery.program_or_hardware");
    expect(
      doctrine?.providers.find(
        (provider) => provider.cardId === breakerCreditId,
      )?.capabilities,
    ).toContain("runner.economy.recurring_breaker");
    expect(
      doctrine?.providers.find((provider) => provider.cardId === killerCreditId)
        ?.capabilities,
    ).toContain("runner.economy.recurring_breaker");
    const legacyOnlyProvider = doctrine?.providers.find(
      (provider) => provider.cardId === legacyOnlyId,
    );
    expect(legacyOnlyProvider?.capabilities).not.toContain(
      "runner.recovery.program_or_hardware",
    );
    expect(legacyOnlyProvider?.capabilities).not.toContain(
      "runner.economy.recurring_breaker",
    );
  });

  it("distinguishes an accumulating supply from finite, self-only and incompatible pools", () => {
    const deck = buildRunnerDeckEngineDoctrine(
      standardDeck("standard_runner_schlagzeilenjaeger"),
    );
    expect(lineStatus(deck, "runner.engine.compatible_recurring_economy")).toBe(
      "coherent",
    );
    expect(
      deck?.providers.find((p) => p.cardId === 1188)?.capabilities,
    ).toContain("runner.economy.recurring_breaker");
    expect(AI_HINTS_BY_CARD.get(1188)?.effects).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          kind: "recurring_economy",
          timing: "start_of_run",
          amount: 1,
          target: "non_noisy_icebreaker",
        }),
        expect.objectContaining({
          kind: "finite_economy_pool",
          timing: "install",
          amount: 2,
        }),
      ]),
    );
    for (const source of [
      52, 197, 336, 668, 1041, 1045, 209, 223, 247, 283, 353, 1053, 1188,
    ]) {
      const pair = buildRunnerDeckEngineDoctrine({
        deckSnapshotId: "payment-pair",
        side: "runner",
        cards: [1192, source].map((cardId) => ({ cardId, quantity: 1 })),
      });
      expect(
        lineStatus(pair, "runner.engine.compatible_recurring_economy") ===
          "coherent",
        String(source),
      ).toBe([209, 223, 247, 283, 353, 1053, 1188].includes(source));
    }
  });

  it("declares every compatible recurring-credit provider in R&D Express", () => {
    const doctrine = buildRunnerDeckEngineDoctrine(
      standardDeck("standard_runner_rd_express"),
    );

    expect(
      doctrine?.providers
        .filter((provider) =>
          provider.capabilities.includes("runner.economy.recurring_breaker"),
        )
        .map((provider) => provider.cardId),
    ).toEqual([283, 336]);
  });

  it("keeps sparse throughput support below high-strength development", () => {
    const doctrine = buildRunnerDeckEngineDoctrine({
      deckSnapshotId: "sparse-throughput",
      side: "runner",
      cards: [
        { cardId: 233, quantity: 2 },
        { cardId: 326, quantity: 1 },
      ],
    });

    expect(
      doctrine?.developmentTendencies.find(
        (entry) =>
          entry.tendencyId ===
          "runner.development.throughput_until_dependency_ready",
      )?.strength,
    ).toBe("medium");
  });

  it.each([Number.NaN, Number.POSITIVE_INFINITY, -1, 1.5])(
    "rejects invalid deck quantities instead of contaminating doctrine metrics: %s",
    (quantity) => {
      expect(() =>
        buildRunnerDeckEngineDoctrine({
          deckSnapshotId: "invalid-runner-quantity",
          side: "runner",
          cards: [{ cardId: 233, quantity }],
        }),
      ).toThrow(/quantity must be a non-negative safe integer/);
    },
  );
});

function standardDeck(standardDeckId: string): AiDeckStrategyDeckSnapshot {
  const deck = standardDeckCatalog.decks.find(
    (entry) => entry.standardDeckId === standardDeckId,
  );
  if (!deck) throw new Error(`Missing standard deck ${standardDeckId}`);
  return {
    deckSnapshotId: `${deck.standardDeckId}:${deck.version}`,
    side: deck.side as "runner" | "corp",
    formatProfileId: deck.formatProfileId,
    cards: deck.cards.map((entry) => ({ ...entry })),
  };
}

function structuredHint(
  cardId: CardDefinitionId,
  cardType: string,
  effect?: NonNullable<AiCardHint["effects"]>[number],
): AiCardHint {
  return {
    cardId,
    side: "runner",
    cardType,
    roles: [],
    planRoles: [],
    aiSupportStatus: "ai_supported",
    ...(effect ? { effects: [effect] } : {}),
  };
}

function withAiHints<T>(hints: readonly AiCardHint[], run: () => T): T {
  const previous = new Map(
    hints.map((hint) => [hint.cardId, AI_HINTS_BY_CARD.get(hint.cardId)]),
  );
  for (const hint of hints) AI_HINTS_BY_CARD.set(hint.cardId, hint);
  try {
    return run();
  } finally {
    for (const hint of hints) {
      const prior = previous.get(hint.cardId);
      if (prior) AI_HINTS_BY_CARD.set(hint.cardId, prior);
      else AI_HINTS_BY_CARD.delete(hint.cardId);
    }
  }
}

function removeCards(
  snapshot: AiDeckStrategyDeckSnapshot,
  cardIds: CardDefinitionId[],
): AiDeckStrategyDeckSnapshot {
  return {
    ...snapshot,
    deckSnapshotId: `${snapshot.deckSnapshotId}:without:${cardIds.join(",")}`,
    cards: snapshot.cards.filter((entry) => !cardIds.includes(entry.cardId)),
  };
}

function coherentLineIds(
  doctrine: ReturnType<typeof buildRunnerDeckEngineDoctrine>,
): string[] {
  return (
    doctrine?.engineLines
      .filter((entry) => entry.status === "coherent")
      .map((entry) => entry.lineId) ?? []
  );
}

function lineStatus(
  doctrine: ReturnType<typeof buildRunnerDeckEngineDoctrine>,
  lineId: NonNullable<
    ReturnType<typeof buildRunnerDeckEngineDoctrine>
  >["engineLines"][number]["lineId"],
): "unsupported" | "supported" | "coherent" | undefined {
  return doctrine?.engineLines.find((entry) => entry.lineId === lineId)?.status;
}
