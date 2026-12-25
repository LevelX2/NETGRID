import { syntheticCardDefinitionId } from "@netgrid/engine/test-fixtures/synthetic-card-definition-id";
import { describe, expect, it, vi } from "vitest";

import type {
  AiDecisionInput,
  LegalAction,
  PlayerView,
  Side,
  VisibleCard,
} from "@netgrid/shared";
import {
  evaluateRunnerHandDevelopment,
  redactedRunnerHandDevelopmentFacts,
} from "./hand-development-evaluation";
import {
  RUNNER_STRATEGIC_INTENT_SCHEMA_VERSION,
  type RunnerStrategicIntentProfile,
} from "../../runner-strategic-intent";
import { discardKeepScore } from "../../runtime/discard-keep-score";
import { selectedSearchChoiceOptionIds } from "../../runtime/search-choice-option";
import {
  AI_HINTS_BY_CARD as mockedHints,
  type AiCardHint,
} from "../../ai-hints";
import type { DeckCapabilityProfile } from "../../deck-capabilities";
import {
  actionMatchesCard,
  concreteBreakerCoverageOverlaps,
  persistentEngineProfileForCard,
} from "./runner-persistent-install-evaluation";
import {
  breakerVariantDeckCapabilities,
  findByInstance,
  installAction,
  playEventAction,
  runnerInput,
  startRunAction,
  strategicIntent,
  visibleCard,
  visibleIdentity,
} from "../../runner-hand-development.test-support";

vi.mock(import("../../ai-hints"), async (importOriginal) => {
  const actual = await importOriginal();
  const hints = actual.createAiHintsByCard();
  return {
    ...actual,
    AI_HINTS_BY_CARD: hints,
    createAiHintsByCard: () => new Map(hints),
  };
});

const AI_HINTS_BY_CARD = mockedHints as Map<number, AiCardHint>;

describe("RunnerHandDevelopmentEvaluation persistent installs", () => {
  it("does not treat an ordinary installed program as an overlapping universal breaker", () => {
    expect(concreteBreakerCoverageOverlaps(["universal"], [])).toBe(false);
    expect(concreteBreakerCoverageOverlaps([], ["universal"])).toBe(false);
    expect(concreteBreakerCoverageOverlaps(["universal"], ["wall"])).toBe(true);
  });

  it("requires an instance or actual definition to bind a grip action", () => {
    const card = visibleCard("unbound", { type: "event" });
    delete card.definitionId;
    expect(actionMatchesCard({
      ...playEventAction("event", card, 0),
      source: "basic_action",
      payload: {},
    }, card)).toBe(false);
  });

  it("recognizes the first delayed-install engine as an actionable doctrine provider", () => {
    const shellTraders = shellTradersCard("shell-traders-hand");
    const rentICon = visibleCard("rent-i-con-hand", {
      definitionId: 35,
      title: "Rent-I-Con",
      type: "program",
      subtypes: ["icebreaker"],
      installCost: 5,
      memoryCost: 2,
    });
    const evaluation = findByInstance(
      evaluateRunnerHandDevelopment({
        input: runnerInput({
          credits: 8,
          hand: [shellTraders, rentICon],
          legalActions: [
            installAction("install-first-shell-traders", shellTraders, 0),
          ],
        }),
        strategicIntent: shellTradersStrategicIntent(),
      }),
      shellTraders.instanceId,
    );

    expect(evaluation).toMatchObject({
      developmentRole: "delayed_install_engine",
      availability: "legal_now",
      strategicFit: "strong",
      currentNeed: "useful_now",
      deferReason: "none",
      legalActionId: "install-first-shell-traders",
      persistentInstallEvaluation: {
        stackabilityClass: "cumulative_capacity",
        capabilityDelta: "new_coverage",
        duplicateRole: "none",
        engineAssessment: {
          kind: "delayed_install_engine",
          readiness: "ready_now",
          outputCapabilities: ["install"],
          repeatable: true,
          deckCompatible: true,
          alreadySatisfied: false,
        },
      },
    });
    expect(
      evaluation.persistentInstallEvaluation?.finalInstallFit,
    ).toBeGreaterThan(0);
  });

  it("keeps the second and third delayed-install engines useful through bounded trigger cadence", () => {
    const target = visibleCard("expensive-program-hand", {
      definitionId: 35,
      title: "Rent-I-Con",
      type: "program",
      subtypes: ["icebreaker"],
      installCost: 5,
      memoryCost: 2,
    });

    for (const installedCount of [1, 2]) {
      const candidate = shellTradersCard(
        `shell-traders-hand-${installedCount + 1}`,
      );
      const installed = Array.from({ length: installedCount }, (_, index) =>
        shellTradersCard(`shell-traders-installed-${index + 1}`),
      );
      const evaluation = findByInstance(
        evaluateRunnerHandDevelopment({
          input: runnerInput({
            credits: 8,
            hand: [candidate, target],
            rig: installed,
            legalActions: [
              installAction(
                `install-shell-traders-${installedCount + 1}`,
                candidate,
                0,
              ),
            ],
          }),
          strategicIntent: shellTradersStrategicIntent(),
        }),
        candidate.instanceId,
      );

      expect(evaluation).toMatchObject({
        developmentRole: "delayed_install_engine",
        availability: "legal_now",
        strategicFit: "strong",
        currentNeed: "useful_now",
        deferReason: "none",
        persistentInstallEvaluation: {
          installedSameDefinitionCount: installedCount,
          installedSameFunctionalGroupCount: installedCount,
          stackabilityClass: "cumulative_capacity",
          capabilityDelta: "cumulative_capacity",
          duplicateRole: "useful_backup",
          engineAssessment: {
            kind: "delayed_install_engine",
            readiness: "ready_now",
            deckCompatible: true,
            alreadySatisfied: false,
          },
        },
      });
      expect(
        evaluation.persistentInstallEvaluation?.finalInstallFit,
      ).toBeGreaterThan(0);
    }
  });

  it("does not build a delayed-install engine without doctrine or visible demand", () => {
    const shellTraders = shellTradersCard("shell-traders-unsupported");
    const evaluation = findByInstance(
      evaluateRunnerHandDevelopment({
        input: runnerInput({
          credits: 8,
          hand: [shellTraders],
          legalActions: [
            installAction("install-unsupported-shell", shellTraders, 0),
          ],
        }),
        strategicIntent: strategicIntent(),
      }),
      shellTraders.instanceId,
    );

    expect(evaluation).toMatchObject({
      developmentRole: "delayed_install_engine",
      strategicFit: "weak",
      currentNeed: "none",
      deferReason: "no_current_need",
      persistentInstallEvaluation: {
        engineAssessment: {
          kind: "delayed_install_engine",
          readiness: "blocked",
          deckCompatible: false,
        },
      },
    });
  });

  it("keeps first risky universal breaker install valuable when coverage is missing", () => {
    const blink = visibleCard("blink-1", {
      definitionId: syntheticCardDefinitionId("test-risky-universal-breaker"),
      title: "Blink",
      type: "program",
      subtypes: ["icebreaker"],
      installCost: 2,
      memoryCost: 1,
      rulesText:
        "Icebreaker. Break any ice subroutine. Whenever you use this breaker, suffer 2 net damage.",
    });
    const input = runnerInput({
      credits: 6,
      hand: [blink],
      memoryUsed: 1,
      memoryLimit: 4,
      legalActions: [installAction("install-blink", blink, 2)],
    });

    const evaluation = findByInstance(
      evaluateRunnerHandDevelopment({ input }),
      "blink-1",
    );

    expect(evaluation).toMatchObject({
      developmentRole: "breaker_or_rig_piece",
      availability: "legal_now",
      deferReason: "none",
      persistentInstallEvaluation: {
        capabilityDelta: "new_coverage",
        duplicateRole: "none",
        stackabilityClass: "replacement_upgrade",
      },
    });
    expect(
      evaluation.persistentInstallEvaluation?.finalInstallFit,
    ).toBeGreaterThan(0);
  });

  it("values a second structured random breaker by its independent success gain", () => {
    const installedBlink = visibleCard("blink-installed", {
      definitionId: 219,
      title: "Blink",
      type: "program",
      subtypes: ["icebreaker"],
      memoryCost: 1,
    });
    const secondBlink = visibleCard("blink-2", {
      definitionId: 219,
      title: "Blink",
      type: "program",
      subtypes: ["icebreaker"],
      installCost: 2,
      memoryCost: 1,
    });
    const handBuffer = Array.from({ length: 4 }, (_, index) =>
      visibleCard(`buffer-${index}`, {
        definitionId: syntheticCardDefinitionId(`buffer-${index}`),
        title: "Buffer",
        type: "event",
      }),
    );
    const input = runnerInput({
      credits: 8,
      hand: [secondBlink, ...handBuffer],
      rig: [installedBlink],
      memoryUsed: 1,
      memoryLimit: 4,
      legalActions: [installAction("install-second-blink", secondBlink, 2)],
    });

    const evaluation = findByInstance(
      evaluateRunnerHandDevelopment({ input }),
      "blink-2",
    );

    expect(evaluation).toMatchObject({
      developmentRole: "breaker_or_rig_piece",
      availability: "legal_now",
      deferReason: "none",
      persistentInstallEvaluation: {
        capabilityDelta: "risk_reduction",
        duplicateRole: "useful_backup",
        stackabilityClass: "risk_mitigation",
      },
    });
    expect(
      evaluation.persistentInstallEvaluation?.finalInstallFit,
    ).toBeGreaterThan(0);
    expect(evaluation.persistentInstallEvaluation?.evidence).toEqual(
      expect.arrayContaining([
        "random_break_or_damage_profile:random_break_or_damage:net:0.5:3",
        "random_break_attempts_before:1",
        "random_break_success_probability_before:0.5",
        "random_break_success_probability_after:0.75",
        "random_break_success_probability_delta:0.25",
      ]),
    );
  });

  it("bounds persistent breaker coverage terms to exact tokens", () => {
    const fracter = visibleCard("fracter-1", {
      definitionId: syntheticCardDefinitionId("test-text-fracter"),
      title: "Text Fracter",
      type: "program",
      installCost: 0,
      memoryCost: 1,
      rulesText: "Fracter. Break one ice subroutine.",
    });
    const noise = visibleCard("fracteroid-1", {
      definitionId: syntheticCardDefinitionId("test-fracteroid-noise"),
      title: "Fracteroid",
      type: "program",
      installCost: 0,
      memoryCost: 1,
      rulesText: "Fracteroid barrierish traceish breakish subroutineish.",
    });
    const input = runnerInput({
      credits: 5,
      hand: [fracter, noise],
      memoryUsed: 0,
      memoryLimit: 4,
      legalActions: [
        installAction("install-fracter", fracter, 0),
        installAction("install-fracteroid", noise, 0),
      ],
    });

    const evaluations = evaluateRunnerHandDevelopment({ input });
    const coverageTokens = (instanceId: string) =>
      findByInstance(evaluations, instanceId).evidence
        .find((entry) => entry.startsWith("persistent_functional_coverage:"))
        ?.slice("persistent_functional_coverage:".length)
        .split("|") ?? [];

    expect(coverageTokens("fracter-1")).toContain("breaker:wall");
    expect(coverageTokens("fracter-1")).toContain("breaker:subtype_limited");
    expect(
      coverageTokens("fracteroid-1").some((token) => token.startsWith("breaker:")),
    ).toBe(false);
  });

  it("values breaker support programs without misclassifying them as duplicate breakers", () => {
    const krash = visibleCard("krash-installed", {
      definitionId: 251,
      title: "Krash",
      type: "program",
      subtypes: ["icebreaker"],
      rulesText: "Break any ice subroutine. 2 credits: +1 strength.",
      memoryCost: 1,
    });
    const lockjaw = visibleCard("lockjaw-1", {
      definitionId: 149,
      title: "Lockjaw",
      type: "program",
      rulesText:
        "[T]: Give one of your icebreakers +2 strength for the remainder of this run. Use this ability only during an encounter with a piece of ice.",
      installCost: 0,
      memoryCost: 1,
    });
    const clown = visibleCard("clown-1", {
      definitionId: 224,
      title: "Clown",
      type: "program",
      rulesText: "All ice is encountered with its strength reduced by 1.",
      installCost: 4,
      memoryCost: 1,
    });
    const vewy = visibleCard("vewy-1", {
      definitionId: 283,
      title: "Vewy Vewy Quiet",
      type: "program",
      rulesText:
        "2 recurring credits. Use these credits only for using an icebreaker during a run.",
      installCost: 4,
      memoryCost: 1,
    });
    const input = runnerInput({
      credits: 10,
      hand: [lockjaw, clown, vewy],
      rig: [krash],
      memoryUsed: 1,
      memoryLimit: 4,
      legalActions: [
        installAction("install-lockjaw", lockjaw, 0),
        installAction("install-clown", clown, 4),
        installAction("install-vewy", vewy, 4),
      ],
    });

    const evaluations = evaluateRunnerHandDevelopment({ input });
    for (const id of ["lockjaw-1", "clown-1", "vewy-1"]) {
      const evaluation = findByInstance(evaluations, id);
      const coverage = evaluation.evidence.find(
        (entry) => entry.startsWith("persistent_functional_coverage:"),
      );
      expect(
        coverage?.slice("persistent_functional_coverage:".length)
          .split("|").some((token) => token.startsWith("breaker:")),
      ).toBe(false);
      expect(
        evaluation.persistentInstallEvaluation?.finalInstallFit,
      ).toBeGreaterThan(0);
      expect(evaluation.deferReason).toBe("none");
    }
  });

  it("carries a Krash support search through install evaluation and discard", () => {
    const krash = visibleCard("krash-installed", {
      definitionId: 251,
      title: "Krash",
      type: "program",
      subtypes: ["icebreaker"],
      rulesText: "Break any ice subroutine. 2 credits: +1 strength.",
      memoryCost: 1,
    });
    const duplicateKrash = visibleCard("krash-copy", {
      definitionId: 251,
      title: "Krash",
      type: "program",
      subtypes: ["icebreaker"],
      rulesText: "Break any ice subroutine. 2 credits: +1 strength.",
      memoryCost: 1,
    });
    const lockjaw = visibleCard("lockjaw", {
      definitionId: 149,
      title: "Lockjaw",
      type: "program",
      rulesText:
        "[T]: Give one of your icebreakers +2 strength for the remainder of this run. Use this ability only during an encounter with a piece of ice.",
      installCost: 0,
      memoryCost: 1,
    });
    const clown = visibleCard("clown", {
      definitionId: 224,
      title: "Clown",
      type: "program",
      rulesText: "All ice is encountered with its strength reduced by 1.",
      installCost: 4,
      memoryCost: 1,
    });
    // Consumer checks must use the same generated roles as the productive path.
    const rolesForCardId = (id: number | undefined) =>
      id === undefined ? [] : AI_HINTS_BY_CARD.get(id)?.roles ?? [];
    const searchChoice = {
      id: "short-circuit-search",
      source: "stack search",
      minSelections: 2,
      maxSelections: 2,
      options: [duplicateKrash, lockjaw, clown].map((card) => ({
        id: card.definitionId!,
        label: card.title!,
        card,
      })),
      cardSearchPresentation: { destination: "grip" as const },
    } as unknown as NonNullable<AiDecisionInput["playerView"]["pendingChoice"]>;

    expect(
      selectedSearchChoiceOptionIds(searchChoice, searchChoice.options, {
        features: {
          credits: 8,
          memoryRemaining: 3,
          rigRoles: new Set(rolesForCardId(krash.definitionId)),
          rigDefinitionIds: new Set([krash.definitionId!]),
          gripDefinitionCounts: new Map([[krash.definitionId!, 1]]),
          hasInstalledNonNoisyIcebreaker: true,
        },
        rolesForCardId,
        effectsForCardId: (cardId) =>
          cardId === undefined ? [] : AI_HINTS_BY_CARD.get(cardId)?.effects ?? [],
      })?.slice().sort(),
    ).toEqual([lockjaw.definitionId, clown.definitionId].sort());

    const input = runnerInput({
      credits: 8,
      hand: [duplicateKrash, lockjaw, clown],
      rig: [krash],
      memoryUsed: 1,
      memoryLimit: 4,
      legalActions: [
        installAction("install-lockjaw", lockjaw, 0),
        installAction("install-clown", clown, 4),
      ],
    });
    const development = evaluateRunnerHandDevelopment({ input });
    expect(
      findByInstance(development, "lockjaw").persistentInstallEvaluation
        ?.finalInstallFit,
    ).toBeGreaterThan(0);
    expect(
      findByInstance(development, "clown").persistentInstallEvaluation
        ?.finalInstallFit,
    ).toBeGreaterThan(0);

    const dependencies = {
      rolesForCardId,
      definitionTypeForCardId: () => "program",
      visibleCardPlayOrInstallCost: (card: VisibleCard) =>
        card.installCost ?? 0,
      runnerCardAddressesVisibleBreakerNeed: () => false,
      runnerBadPublicityOrTraceTechCard: () => false,
      isRunnerEconomyRole: (role: string) => role === "economy",
      runnerCardLooksLikeCreditPayout: () => false,
    };
    const duplicateScore = discardKeepScore(
      input,
      duplicateKrash,
      dependencies,
    );
    const lockjawScore = discardKeepScore(input, lockjaw, dependencies);
    const clownScore = discardKeepScore(input, clown, dependencies);

    expect(duplicateScore.baseValue).toBeLessThan(lockjawScore.baseValue);
    expect(duplicateScore.baseValue).toBeLessThan(clownScore.baseValue);
  });

  it("devalues a second risky universal breaker when it adds no capability and reduces buffer", () => {
    const secondBlink = visibleCard("blink-2", {
      definitionId: syntheticCardDefinitionId("test-risky-universal-breaker"),
      title: "Blink",
      type: "program",
      subtypes: ["icebreaker"],
      installCost: 2,
      memoryCost: 1,
      rulesText:
        "Icebreaker. Break any ice subroutine. Whenever you use this breaker, suffer 2 net damage.",
    });
    const installedBlink = visibleCard("blink-installed", {
      definitionId: syntheticCardDefinitionId("test-risky-universal-breaker"),
      title: "Blink",
      type: "program",
      subtypes: ["icebreaker"],
      memoryCost: 1,
      rulesText:
        "Icebreaker. Break any ice subroutine. Whenever you use this breaker, suffer 2 net damage.",
    });
    const input = runnerInput({
      credits: 6,
      hand: [secondBlink],
      rig: [installedBlink],
      memoryUsed: 1,
      memoryLimit: 4,
      legalActions: [installAction("install-second-blink", secondBlink, 2)],
    });

    const evaluation = findByInstance(
      evaluateRunnerHandDevelopment({ input }),
      "blink-2",
    );

    expect(evaluation).toMatchObject({
      developmentRole: "duplicate_or_low_value",
      strategicFit: "weak",
      deferReason: "duplicate",
      persistentInstallEvaluation: {
        capabilityDelta: "backup_only",
        duplicateRole: "redundant_duplicate",
        installedSameDefinitionCount: 1,
      },
    });
    expect(
      evaluation.persistentInstallEvaluation?.finalInstallFit,
    ).toBeLessThan(0);
    expect(evaluation.persistentInstallEvaluation?.evidence).toEqual(
      expect.arrayContaining([
        "why_duplicate_install_deferred:low_marginal_utility",
        "duplicate_install_reduces_damage_buffer",
      ]),
    );
  });

  it("carries breaker marginal utility through a Shell Traders preparation route", () => {
    const dwarf = visibleCard("dwarf-hand", {
      definitionId: 233,
      title: "Dwarf",
      type: "program",
      subtypes: ["icebreaker"],
      installCost: 5,
      memoryCost: 1,
      rulesText: "Break wall subroutine. +1 strength.",
    });
    const pileDriver = visibleCard("pile-driver-installed", {
      definitionId: 259,
      title: "Pile Driver",
      type: "program",
      subtypes: ["icebreaker", "noisy"],
      memoryCost: 1,
      rulesText: "Break up to four wall subroutines on a single piece of ICE.",
    });
    const prepare: LegalAction = {
      actionId: "prepare-dwarf",
      side: "runner",
      type: "trigger_ability",
      source: "shell-traders-installed",
      label: "The Shell Traders: Dwarf vorbereiten",
      timingPoint: "runner_action.main",
      costs: [{ clicks: 1 }],
      targetRequirements: [],
      visibility: "private_to_actor",
      expiresAtStateVersion: 2,
      payload: {
        delayedInstallAbility: "set_aside_from_grip",
        targetCardId: dwarf.instanceId,
        ...(dwarf.definitionId
          ? { targetCardDefinitionId: dwarf.definitionId }
          : {}),
      },
    };
    const input = runnerInput({
      credits: 5,
      hand: [dwarf],
      rig: [pileDriver],
      memoryUsed: 1,
      memoryLimit: 4,
      legalActions: [prepare],
    });

    const evaluation = findByInstance(
      evaluateRunnerHandDevelopment({ input }),
      dwarf.instanceId,
    );

    expect(evaluation.legalActionId).toBe(prepare.actionId);
    expect(evaluation.persistentInstallEvaluation).toMatchObject({
      capabilityDelta: "backup_only",
      duplicateRole: "redundant_duplicate",
    });
    expect(
      evaluation.persistentInstallEvaluation?.finalInstallFit,
    ).toBeLessThan(0);
  });

  it("allows a deck-supported cheaper breaker variant after primary coverage is complete", () => {
    const dwarf = visibleCard("dwarf-variant", {
      definitionId: 233,
      title: "Dwarf",
      type: "program",
      subtypes: ["icebreaker"],
      installCost: 0,
      memoryCost: 1,
      rulesText: "1 credit: Break wall subroutine. 1 credit: +1 strength.",
    });
    const pileDriver = visibleCard("pile-driver-installed", {
      definitionId: 259,
      title: "Pile Driver",
      type: "program",
      subtypes: ["icebreaker", "noisy"],
      memoryCost: 1,
      rulesText: "3 credits: Break up to four wall subroutines.",
    });
    const input = runnerInput({
      credits: 8,
      hand: [dwarf, visibleCard("buffer", { type: "event" })],
      rig: [pileDriver],
      memoryUsed: 1,
      memoryLimit: 4,
      legalActions: [installAction("install-dwarf-variant", dwarf, 0)],
    });

    const evaluation = findByInstance(
      evaluateRunnerHandDevelopment({
        input: {
          ...input,
          ownDeckSnapshot: {
            deckSnapshotId: "breaker-variant-deck",
            side: "runner",
            cards: [
              { cardId: 233, quantity: 2 },
              { cardId: 259, quantity: 2 },
            ],
          },
        } as AiDecisionInput,
        deckCapabilities: breakerVariantDeckCapabilities(),
        strategicIntent: strategicIntent({
          setupEngine: ["runner.rig_first"],
        }),
      }),
      dwarf.instanceId,
    );

    expect(evaluation.persistentInstallEvaluation).toMatchObject({
      capabilityDelta: "cost_upgrade",
      duplicateRole: "useful_backup",
    });
    expect(evaluation.persistentInstallEvaluation?.evidence).toEqual(
      expect.arrayContaining([
        "breaker_variant_supported:true",
        expect.stringContaining("lower_break_cost"),
      ]),
    );
    expect(
      evaluation.persistentInstallEvaluation?.finalInstallFit,
    ).toBeGreaterThan(0);

    const incompleteRig = breakerVariantDeckCapabilities();
    incompleteRig.runner!.breakerCoverageMatrix.code_gate.installed = false;
    incompleteRig.runner!.breakerCoverageMatrix.code_gate.inHand = true;
    const blockedVariant = findByInstance(
      evaluateRunnerHandDevelopment({
        input: {
          ...input,
          ownDeckSnapshot: {
            deckSnapshotId: "breaker-variant-deck",
            side: "runner",
            cards: [
              { cardId: 233, quantity: 2 },
              { cardId: 259, quantity: 2 },
            ],
          },
        } as AiDecisionInput,
        deckCapabilities: incompleteRig,
        strategicIntent: strategicIntent({
          setupEngine: ["runner.rig_first"],
        }),
      }),
      dwarf.instanceId,
    );
    expect(blockedVariant.persistentInstallEvaluation).toMatchObject({
      capabilityDelta: "backup_only",
      duplicateRole: "redundant_duplicate",
    });
    expect(blockedVariant.persistentInstallEvaluation?.evidence).toEqual(
      expect.arrayContaining([
        expect.stringContaining("primary_coverage_not_installed:code_gate"),
      ]),
    );
  });

  it("devalues a second Junkyard BBS as non-additive recovery utility", () => {
    const secondJunkyard = visibleCard("junkyard-2", {
      definitionId: 377,
      title: "Junkyard BBS",
      type: "resource",
      installCost: 0,
      rulesText: "A, [1]: Bring the top card from your trash into your hand.",
    });
    const installedJunkyard = visibleCard("junkyard-installed", {
      definitionId: 377,
      title: "Junkyard BBS",
      type: "resource",
      rulesText: "A, [1]: Bring the top card from your trash into your hand.",
    });
    const input = runnerInput({
      credits: 6,
      hand: [
        secondJunkyard,
        visibleCard("buffer-1", { type: "event" }),
        visibleCard("buffer-2", { type: "event" }),
        visibleCard("buffer-3", { type: "event" }),
        visibleCard("buffer-4", { type: "event" }),
      ],
      rig: [installedJunkyard],
      legalActions: [
        installAction("install-second-junkyard", secondJunkyard, 0),
      ],
    });

    const evaluation = findByInstance(
      evaluateRunnerHandDevelopment({ input }),
      "junkyard-2",
    );

    expect(evaluation).toMatchObject({
      developmentRole: "duplicate_or_low_value",
      deferReason: "duplicate",
      persistentInstallEvaluation: {
        capabilityDelta: "backup_only",
        duplicateRole: "redundant_duplicate",
        stackabilityClass: "absolute_non_stackable",
        installedSameDefinitionCount: 1,
        installedSameFunctionalGroupCount: 1,
      },
    });
    expect(
      evaluation.persistentInstallEvaluation?.finalInstallFit,
    ).toBeLessThan(0);
    expect(
      evaluation.persistentInstallEvaluation?.handBufferPenalty,
    ).toBeLessThan(0);
    expect(evaluation.persistentInstallEvaluation?.evidence).toEqual(
      expect.arrayContaining([
        "non_additive_utility_duplicate",
        "action_gated_utility_already_installed",
        "duplicate_install_reduces_damage_buffer",
        "why_duplicate_install_deferred:low_marginal_utility",
      ]),
    );
  });

  it("devalues a functionally similar second search resource", () => {
    const shortCircuit = visibleCard("short-circuit-2", {
      definitionId: 389,
      title: "The Short Circuit",
      type: "resource",
      installCost: 2,
      rulesText:
        "A, [1]: Search your stack for a program. Show that program to the Corp, and then bring it into your hand. Reshuffle your stack afterwards.",
    });
    const installedAujourdOui = visibleCard("aujourdoui-installed", {
      definitionId: 363,
      title: "Aujourd'Oui",
      type: "resource",
      rulesText:
        "A: Look at the top five cards of your stack. You may bring any program cards among them into your hand. Pay [1] for each card taken in this way, and show those cards to the Corp. Shuffle your stack.",
    });
    const input = runnerInput({
      credits: 7,
      hand: [
        shortCircuit,
        visibleCard("buffer-1", { type: "event" }),
        visibleCard("buffer-2", { type: "event" }),
        visibleCard("buffer-3", { type: "event" }),
      ],
      rig: [installedAujourdOui],
      legalActions: [installAction("install-short-circuit", shortCircuit, 2)],
    });

    const evaluation = findByInstance(
      evaluateRunnerHandDevelopment({
        input,
        strategicIntent: strategicIntent({
          setupEngine: ["runner.search_breaker_setup"],
        }),
      }),
      "short-circuit-2",
    );

    expect(evaluation).toMatchObject({
      developmentRole: "draw_or_search_engine",
      deferReason: "duplicate",
      persistentInstallEvaluation: {
        capabilityDelta: "backup_only",
        duplicateRole: "redundant_duplicate",
        stackabilityClass: "absolute_non_stackable",
        installedSameDefinitionCount: 0,
        installedSameFunctionalGroupCount: 1,
      },
    });
    expect(
      evaluation.persistentInstallEvaluation?.newFunctionalCoverage,
    ).toEqual([]);
    expect(
      evaluation.persistentInstallEvaluation?.finalInstallFit,
    ).toBeLessThan(0);
    expect(evaluation.persistentInstallEvaluation?.evidence).toEqual(
      expect.arrayContaining([
        "non_additive_utility_duplicate",
        "action_gated_utility_already_installed",
      ]),
    );
  });

  it("bounds non-additive search utility signals to exact tokens", () => {
    const searchResource = visibleCard("search-resource-1", {
      definitionId: 389,
      title: "The Short Circuit",
      type: "resource",
      installCost: 0,
      rulesText: "program_search hidden_zone_tool search",
    });
    const noisyResource = visibleCard("search-resource-noise", {
      definitionId: syntheticCardDefinitionId("test-search-resource-noise"),
      title: "Search Resource Noise",
      type: "resource",
      installCost: 0,
      rulesText: "program_searchish hidden_zone_toolish searchlight",
    });
    const input = runnerInput({
      credits: 5,
      hand: [searchResource, noisyResource],
      legalActions: [
        installAction("install-search-resource", searchResource, 0),
        installAction("install-search-resource-noise", noisyResource, 0),
      ],
    });

    const evaluations = evaluateRunnerHandDevelopment({ input });
    const positive = findByInstance(evaluations, "search-resource-1");
    const noise = findByInstance(evaluations, "search-resource-noise");

    expect(positive.persistentInstallEvaluation?.newFunctionalCoverage).toEqual(
      expect.arrayContaining([
        "non_additive_utility:program_search",
        "non_additive_utility:hidden_zone_search",
      ]),
    );
    const noiseCoverage = noise.persistentInstallEvaluation?.newFunctionalCoverage;
    expect(noiseCoverage).not.toContain("non_additive_utility:program_search");
    expect(noiseCoverage).not.toContain("non_additive_utility:hidden_zone_search");
  });

  it("defers recovery-only setup while the visible heap is empty", () => {
    const junkyard = visibleCard("junkyard-empty-heap", {
      definitionId: 377,
      title: "Junkyard BBS",
      type: "resource",
      installCost: 0,
      rulesText: "A, [1]: Bring the top card from your trash into your hand.",
    });
    const input = runnerInput({
      credits: 5,
      hand: [junkyard],
      rig: [],
      legalActions: [installAction("install-empty-junkyard", junkyard, 0)],
    });

    const evaluation = findByInstance(
      evaluateRunnerHandDevelopment({ input }),
      "junkyard-empty-heap",
    );

    expect(evaluation).toMatchObject({
      developmentRole: "draw_or_search_engine",
      currentNeed: "none",
      deferReason: "no_current_need",
    });
  });

  it("prepares the first recovery provider for a coherent consumable-coverage engine", () => {
    const junkyard = visibleCard("junkyard-doctrine", {
      definitionId: 377,
      title: "Junkyard BBS",
      type: "resource",
      installCost: 0,
      rulesText: "A, [1]: Bring the top card from your trash into your hand.",
    });
    const input = runnerInput({
      credits: 5,
      hand: [junkyard],
      rig: [],
      legalActions: [installAction("install-doctrine-junkyard", junkyard, 0)],
    });

    const evaluation = findByInstance(
      evaluateRunnerHandDevelopment({
        input,
        strategicIntent: strategicIntent({
          engineLineIds: ["runner.engine.consumption_recovery"],
          engineProviders: [
            {
              providerId: "runner.provider:recovery",
              cardId: 377,
              copies: 2,
              capabilities: ["runner.recovery.program_or_hardware"],
              supportCapabilities: [],
              persistence: "persistent",
              additivity: "redundant_by_default",
              compatibleDemandIds: [],
              evidence: [],
            },
          ],
        }),
      }),
      "junkyard-doctrine",
    );

    expect(evaluation).toMatchObject({
      developmentRole: "draw_or_search_engine",
      currentNeed: "setup",
      deferReason: "none",
    });
    expect(evaluation.evidence).toEqual(
      expect.arrayContaining([
        "runner_engine_doctrine:prospective_recovery_infrastructure",
        "runner_engine_owner:runner.develop_board_and_hand",
      ]),
    );
  });

  it("keeps recovery as new coverage when another action-gated search family is installed", () => {
    const junkyard = visibleCard("junkyard-after-search", {
      definitionId: 377,
      title: "Junkyard BBS",
      type: "resource",
      installCost: 1,
      rulesText: "A, [1]: Bring the top card from your trash into your hand.",
    });
    const installedProgramSearch = visibleCard("installed-program-search", {
      definitionId: syntheticCardDefinitionId("test-installed-program-search"),
      title: "Program Search",
      type: "resource",
      rulesText: "A: Search your stack for a program.",
    });
    const input = runnerInput({
      credits: 1,
      hand: [junkyard],
      rig: [installedProgramSearch],
      legalActions: [
        installAction("install-junkyard-after-search", junkyard, 1),
      ],
    });

    const evaluation = findByInstance(
      evaluateRunnerHandDevelopment({
        input,
        strategicIntent: strategicIntent({
          engineLineIds: ["runner.engine.consumption_recovery"],
          engineProviders: [
            {
              providerId: "runner.provider:recovery",
              cardId: 377,
              copies: 1,
              capabilities: ["runner.recovery.program_or_hardware"],
              supportCapabilities: [],
              persistence: "persistent",
              additivity: "redundant_by_default",
              compatibleDemandIds: [],
              evidence: [],
            },
          ],
        }),
      }),
      "junkyard-after-search",
    );

    expect(evaluation.persistentInstallEvaluation).toMatchObject({
      capabilityDelta: "new_coverage",
      duplicateRole: "useful_backup",
      newFunctionalCoverage: expect.arrayContaining([
        "non_additive_utility:recovery",
      ]),
    });
    expect(evaluation.persistentInstallEvaluation?.evidence).not.toEqual(
      expect.arrayContaining(["non_additive_utility_duplicate"]),
    );
  });

  it("allows recovery utility setup when the visible heap has a target", () => {
    const replacementJunkyard = visibleCard("junkyard-replacement", {
      definitionId: 377,
      title: "Junkyard BBS",
      type: "resource",
      installCost: 0,
      rulesText: "A, [1]: Bring the top card from your trash into your hand.",
    });
    const input = runnerInput({
      credits: 5,
      hand: [replacementJunkyard],
      heap: [visibleCard("visible-recovery-target", { type: "event" })],
      rig: [],
      legalActions: [
        installAction("install-replacement-junkyard", replacementJunkyard, 0),
      ],
    });

    const evaluation = findByInstance(
      evaluateRunnerHandDevelopment({ input }),
      "junkyard-replacement",
    );

    expect(evaluation).toMatchObject({
      deferReason: "none",
      persistentInstallEvaluation: {
        capabilityDelta: "new_coverage",
        duplicateRole: "none",
        installedSameDefinitionCount: 0,
        installedSameFunctionalGroupCount: 0,
      },
    });
    expect(
      evaluation.persistentInstallEvaluation?.finalInstallFit,
    ).toBeGreaterThan(0);
    expect(evaluation.persistentInstallEvaluation?.evidence).not.toEqual(
      expect.arrayContaining(["non_additive_utility_duplicate"]),
    );
  });

  it("keeps cumulative damage prevention useful under risky breaker pressure", () => {
    const prevention = visibleCard("prevention-2", {
      definitionId: 273,
      title: "Shield",
      type: "program",
      installCost: 0,
      rulesText: "Prevent 2 net damage.",
    });
    const installedPrevention = visibleCard("prevention-installed", {
      definitionId: 273,
      title: "Shield",
      type: "program",
      rulesText: "Prevent 2 net damage.",
    });
    const installedBlink = visibleCard("blink-installed", {
      definitionId: 219,
      title: "Blink",
      type: "program",
      subtypes: ["icebreaker"],
      rulesText:
        "Icebreaker. Break any ice subroutine. Whenever you use this breaker, suffer 2 net damage.",
    });
    const input = runnerInput({
      credits: 4,
      hand: [prevention],
      rig: [installedBlink, installedPrevention],
      legalActions: [installAction("install-prevention", prevention, 0)],
    });

    const evaluation = findByInstance(
      evaluateRunnerHandDevelopment({ input }),
      "prevention-2",
    );

    expect(evaluation).toMatchObject({
      developmentRole: "defense_support",
      currentNeed: "none",
      deferReason: "no_current_need",
      persistentInstallEvaluation: {
        capabilityDelta: "cumulative_capacity",
        duplicateRole: "useful_backup",
        stackabilityClass: "cumulative_capacity",
      },
    });
    expect(
      evaluation.persistentInstallEvaluation?.finalInstallFit,
    ).toBeGreaterThan(0);
    expect(evaluation.persistentInstallEvaluation?.evidence).toEqual(
      expect.arrayContaining([
        "why_cumulative_copy_still_useful:bounded_diminishing_returns",
        "why_support_over_duplicate_breaker:damage_or_hand_buffer",
      ]),
    );
  });

  it.each([
    ["Militech MRAM Chip", 345, 2, 3],
    ["MRAM Chip", 346, 1, 2],
  ])(
    "values %s as proactive option capacity and damage-buffer setup",
    (title, definitionId, installCost, maxHandSizeBonus) => {
      const mram = visibleCard(`mram-${maxHandSizeBonus}`, {
        definitionId,
        title,
        type: "hardware",
        subtypes: ["chip", "cybernetics"],
        rulesText: `Hand size +${maxHandSizeBonus}.`,
        installCost,
        maxHandSizeBonus,
      });
      const input = runnerInput({
        credits: installCost,
        clicks: 4,
        hand: [
          mram,
          visibleCard("buffer-a", { type: "event" }),
          visibleCard("buffer-b", { type: "event" }),
        ],
        legalActions: [
          installAction(`install-${definitionId}`, mram, installCost),
        ],
      });

      const evaluation = findByInstance(
        evaluateRunnerHandDevelopment({ input }),
        mram.instanceId,
      );

      expect(evaluation).toMatchObject({
        developmentRole: "defense_support",
        availability: "legal_now",
        currentNeed: "setup",
        deferReason: "none",
        legalActionId: `install-${definitionId}`,
        persistentInstallEvaluation: {
          stackabilityClass: "cumulative_capacity",
          capabilityDelta: "cumulative_capacity",
          reservePenalty: 0,
        },
      });
      expect(
        evaluation.persistentInstallEvaluation?.finalInstallFit,
      ).toBeGreaterThan(0);
      expect(evaluation.persistentInstallEvaluation?.evidence).toEqual(
        expect.arrayContaining([
          `hand_size_option_capacity:+${maxHandSizeBonus}`,
          "hand_size_damage_buffer_setup:true",
        ]),
      );
    },
  );

  it("values a stable breaker alternative over already installed risky coverage", () => {
    const stableWallBreaker = visibleCard("stable-wall-breaker", {
      definitionId: syntheticCardDefinitionId("test-stable-wall-breaker"),
      title: "Stable Wall Breaker",
      type: "program",
      subtypes: ["icebreaker", "fracter"],
      installCost: 1,
      memoryCost: 1,
      rulesText: "Icebreaker. Break wall subroutines.",
    });
    const installedBlink = visibleCard("blink-installed", {
      definitionId: syntheticCardDefinitionId("test-risky-universal-breaker"),
      title: "Blink",
      type: "program",
      subtypes: ["icebreaker"],
      rulesText:
        "Icebreaker. Break any ice subroutine. Whenever you use this breaker, suffer 2 net damage.",
    });
    const input = runnerInput({
      credits: 6,
      hand: [
        stableWallBreaker,
        visibleCard("buffer-1", { type: "event" }),
        visibleCard("buffer-2", { type: "event" }),
      ],
      rig: [installedBlink],
      memoryUsed: 1,
      memoryLimit: 4,
      legalActions: [
        installAction("install-stable-wall", stableWallBreaker, 1),
      ],
    });

    const evaluation = findByInstance(
      evaluateRunnerHandDevelopment({ input }),
      "stable-wall-breaker",
    );

    expect(evaluation).toMatchObject({
      developmentRole: "breaker_or_rig_piece",
      persistentInstallEvaluation: {
        capabilityDelta: "risk_reduction",
        duplicateRole: "useful_backup",
        stackabilityClass: "risk_mitigation",
      },
    });
    expect(
      evaluation.persistentInstallEvaluation?.finalInstallFit,
    ).toBeGreaterThan(0);
  });

  it("marks useful but currently unavailable run events as timing-blocked", () => {
    const runEvent = visibleCard("run-event-1", {
      definitionId: syntheticCardDefinitionId("test-run-event"),
      title: "Run Event",
      type: "event",
      cost: 2,
      rulesText: "Make a run on HQ; if successful, access 1 additional card.",
    });
    const input = runnerInput({
      credits: 5,
      hand: [runEvent],
      legalActions: [],
    });

    const evaluations = evaluateRunnerHandDevelopment({
      input,
      strategicIntent: strategicIntent({
        executionStyle: "runner.run_event_tempo",
        pressureVectors: ["runner.central_probe_pressure"],
      }),
    });
    const evaluation = findByInstance(evaluations, "run-event-1");

    expect(evaluation).toMatchObject({
      developmentRole: "run_event",
      availability: "timing_blocked",
      currentNeed: "useful_now",
      strategicFit: "strong",
      deferReason: "timing",
    });
  });

  it("recognizes a combined economy and draw engine without false duplicate overlap", () => {
    const saloon = visibleCard("saloon-candidate", {
      definitionId: 391,
      title: "Silicon Saloon Franchise",
      type: "resource",
      installCost: 8,
      rulesText: "A: Gain 1 credit and draw one card.",
    });
    const installedEconomy = visibleCard("installed-economy", {
      definitionId: syntheticCardDefinitionId("test-installed-economy"),
      title: "Installed Economy",
      type: "resource",
      rulesText: "A: Gain 1 credit.",
    });
    const installedDraw = visibleCard("installed-draw", {
      definitionId: syntheticCardDefinitionId("test-installed-draw"),
      title: "Installed Draw",
      type: "resource",
      rulesText: "A: Draw one card.",
    });
    const installedActionEconomy = visibleCard("installed-action-economy", {
      definitionId: syntheticCardDefinitionId("test-installed-action-economy"),
      title: "Installed Action Economy",
      type: "resource",
      rulesText: "Action economy: gain 1 credit.",
    });
    const input = runnerInput({
      credits: 46,
      hand: [
        saloon,
        visibleCard("buffer-1", { type: "event" }),
        visibleCard("buffer-2", { type: "event" }),
        visibleCard("buffer-3", { type: "event" }),
      ],
      rig: [installedEconomy, installedDraw, installedActionEconomy],
      legalActions: [installAction("install-saloon", saloon, 8)],
    });

    const evaluation = findByInstance(
      evaluateRunnerHandDevelopment({
        input,
        strategicIntent: strategicIntent({
          setupEngine: [
            "runner.economy_setup_before_pressure",
            "runner.draw_or_search_setup",
          ],
        }),
      }),
      saloon.instanceId,
    );

    expect(evaluation).toMatchObject({
      developmentRole: "economy_engine",
      deferReason: "none",
      persistentInstallEvaluation: {
        installedSameDefinitionCount: 0,
        installedSameFunctionalGroupCount: 0,
        capabilityDelta: "new_coverage",
        duplicateRole: "none",
        engineAssessment: {
          kind: "multi_output_action_engine",
          readiness: "ready_now",
          repeatable: true,
          consumptionBlockers: [],
          deckCompatible: true,
          alreadySatisfied: false,
        },
      },
    });
    expect(
      evaluation.persistentInstallEvaluation?.engineAssessment?.outputCapabilities.slice().sort(),
    ).toEqual(["cards", "credits"]);
    expect(
      evaluation.persistentInstallEvaluation?.newFunctionalCoverage,
    ).toContain("persistent_engine:multi_output_action:cards+credits");
  });

  it("keeps a second identical combined engine redundant", () => {
    const candidate = visibleCard("saloon-second-copy", {
      definitionId: 391,
      type: "resource",
      installCost: 8,
    });
    const installed = visibleCard("saloon-installed-copy", {
      definitionId: 391,
      type: "resource",
    });
    const evaluation = findByInstance(
      evaluateRunnerHandDevelopment({
        input: runnerInput({
          credits: 20,
          hand: [candidate, visibleCard("buffer", { type: "event" })],
          rig: [installed],
          legalActions: [installAction("install-saloon-second", candidate, 8)],
        }),
        strategicIntent: strategicIntent({
          setupEngine: [
            "runner.economy_setup_before_pressure",
            "runner.draw_or_search_setup",
          ],
        }),
      }),
      candidate.instanceId,
    );

    expect(evaluation).toMatchObject({
      deferReason: "duplicate",
      persistentInstallEvaluation: {
        installedSameDefinitionCount: 1,
        installedSameFunctionalGroupCount: 1,
        duplicateRole: "redundant_duplicate",
        engineAssessment: {
          readiness: "already_satisfied",
          alreadySatisfied: true,
        },
      },
    });
  });

  it("recognizes the same combined engine semantics without a known card id", () => {
    const definitionId = syntheticCardDefinitionId("test-generic-combined-action-engine");
    AI_HINTS_BY_CARD.set(definitionId, {
      cardId: definitionId,
      side: "runner",
      cardType: "resource",
      roles: ["economy", "draw"],
      planRoles: ["recover_economy", "draw_for_answers"],
      aiSupportStatus: "ai_supported",
      costProfile: { clicks: 1, credits: 5 },
      requiredMechanics: ["activated", "take_click_ability"],
      actionCapabilitySemantics: [
        {
          capabilityKey: "combined_credit_and_draw",
          effects: [
            {
              kind: "action_economy",
              scope: "runner",
              timing: "action",
              resource: "credits",
              amount: 1,
            },
            {
              kind: "draw",
              scope: "runner",
              timing: "action",
              resource: "cards",
              amount: 1,
            },
          ],
        },
      ],
    });
    try {
      const engine = visibleCard("generic-engine", {
        definitionId,
        type: "resource",
        installCost: 5,
      });
      const evaluation = findByInstance(
        evaluateRunnerHandDevelopment({
          input: runnerInput({
            credits: 12,
            hand: [engine],
            legalActions: [installAction("install-generic-engine", engine, 5)],
          }),
          strategicIntent: strategicIntent({
            setupEngine: ["runner.economy_setup_before_pressure"],
          }),
        }),
        engine.instanceId,
      );

      expect(
        evaluation.persistentInstallEvaluation?.engineAssessment,
      ).toMatchObject({
        kind: "multi_output_action_engine",
        readiness: "ready_now",
        repeatable: true,
      });
      expect(
        evaluation.persistentInstallEvaluation?.engineAssessment?.outputCapabilities.slice().sort(),
      ).toEqual(["cards", "credits"]);
    } finally {
      AI_HINTS_BY_CARD.delete(definitionId);
    }
  });

  it("does not treat a consuming multi-output ability as a persistent engine", () => {
    const definitionId = syntheticCardDefinitionId("test-consuming-combined-action");
    AI_HINTS_BY_CARD.set(definitionId, {
      cardId: definitionId,
      side: "runner",
      cardType: "resource",
      roles: ["economy", "draw", "self_trash"],
      planRoles: [],
      aiSupportStatus: "ai_supported",
      costProfile: { clicks: 1, credits: 0 },
      riskTags: ["self_trash"],
      requiredMechanics: ["activated", "take_click_ability", "trash_source"],
      actionCapabilitySemantics: [
        {
          capabilityKey: "trash_for_credit_and_draw",
          effects: [
            {
              kind: "action_economy",
              scope: "runner",
              timing: "action",
              resource: "credits",
              amount: 2,
            },
            {
              kind: "draw",
              scope: "runner",
              timing: "action",
              resource: "cards",
              amount: 1,
            },
          ],
        },
      ],
    });
    try {
      const consumable = visibleCard("consuming-engine", {
        definitionId,
        type: "resource",
        installCost: 0,
      });
      const evaluation = findByInstance(
        evaluateRunnerHandDevelopment({
          input: runnerInput({
            credits: 5,
            hand: [consumable],
            legalActions: [
              installAction("install-consuming-engine", consumable, 0),
            ],
          }),
        }),
        consumable.instanceId,
      );

      expect(
        evaluation.persistentInstallEvaluation?.engineAssessment,
      ).toMatchObject({
        kind: "none",
        readiness: "not_applicable",
        repeatable: false,
        consumptionBlockers: expect.arrayContaining([
          "mechanic:trash_source",
          "risk:self_trash",
          "role:self_trash",
        ]),
      });
    } finally {
      AI_HINTS_BY_CARD.delete(definitionId);
    }
  });

  it.each([
    ["source_counter_cost", "mechanic:source_counter_cost"],
    ["once_per_game", "mechanic:once_per_game"],
  ])(
    "excludes a multi-output ability constrained by %s",
    (mechanic, expectedBlocker) => {
      const definitionId = syntheticCardDefinitionId(`test-limited-combined-action-${mechanic}`);
      AI_HINTS_BY_CARD.set(definitionId, {
        cardId: definitionId,
        side: "runner",
        cardType: "resource",
        roles: ["economy", "draw"],
        planRoles: [],
        aiSupportStatus: "ai_supported",
        costProfile: { clicks: 1, credits: 0 },
        requiredMechanics: ["activated", "take_click_ability", mechanic],
        actionCapabilitySemantics: [
          {
            capabilityKey: "limited_credit_and_draw",
            effects: [
              {
                kind: "action_economy",
                scope: "runner",
                timing: "action",
                resource: "credits",
                amount: 2,
              },
              {
                kind: "draw",
                scope: "runner",
                timing: "action",
                resource: "cards",
                amount: 1,
              },
            ],
          },
        ],
      });
      try {
        expect(
          persistentEngineProfileForCard(
            visibleCard(`limited-${mechanic}`, {
              definitionId,
              type: "resource",
            }),
          ),
        ).toMatchObject({
          kind: "none",
          repeatable: false,
          consumptionBlockers: [expectedBlocker],
        });
      } finally {
        AI_HINTS_BY_CARD.delete(definitionId);
      }
    },
  );

  it("creates a desired-reserve funding demand for a payable expensive engine", () => {
    const saloon = visibleCard("saloon-reserve-candidate", {
      definitionId: 391,
      title: "Silicon Saloon Franchise",
      type: "resource",
      installCost: 8,
      rulesText: "A: Gain 1 credit and draw one card.",
    });
    const input = runnerInput({
      credits: 10,
      hand: [saloon, visibleCard("buffer", { type: "event" })],
      legalActions: [installAction("install-saloon", saloon, 8)],
    });

    const evaluation = findByInstance(
      evaluateRunnerHandDevelopment({
        input,
        strategicIntent: strategicIntent({
          setupEngine: [
            "runner.economy_setup_before_pressure",
            "runner.draw_or_search_setup",
          ],
        }),
      }),
      saloon.instanceId,
    );

    expect(evaluation).toMatchObject({
      availability: "legal_now",
      deferReason: "preserve_credit_floor",
      fundingNeed: {
        installOrPlayCost: 8,
        targetCredits: 12,
        missingCredits: 2,
        reason: "would_break_floor",
      },
    });
    expect(evaluation.persistentInstallEvaluation).toMatchObject({
      installCost: 8,
      creditsAfterInstall: 2,
      protectedCreditReserve: 4,
      safeInstallTargetCredits: 12,
    });
    expect(evaluation.persistentInstallEvaluation?.reservePenalty).toBeLessThan(0);
  });

  it("raises the engine target to five credits with an installed risky breaker", () => {
    const saloon = visibleCard("saloon-risk-reserve", {
      definitionId: 391,
      type: "resource",
      installCost: 8,
    });
    const riskyBreaker = visibleCard("installed-risky-breaker", {
      definitionId: 219,
      type: "program",
      subtypes: ["icebreaker"],
      rulesText:
        "Icebreaker. Break any ice subroutine. Whenever you use this breaker, suffer 2 net damage.",
    });
    const evaluation = findByInstance(
      evaluateRunnerHandDevelopment({
        input: runnerInput({
          credits: 12,
          hand: [saloon, visibleCard("buffer", { type: "event" })],
          rig: [riskyBreaker],
          legalActions: [installAction("install-saloon-risk", saloon, 8)],
        }),
        strategicIntent: strategicIntent({
          setupEngine: ["runner.economy_setup_before_pressure"],
        }),
      }),
      saloon.instanceId,
    );

    expect(evaluation).toMatchObject({
      deferReason: "preserve_credit_floor",
      fundingNeed: {
        targetCredits: 13,
        missingCredits: 1,
        reason: "would_break_floor",
      },
      persistentInstallEvaluation: {
        protectedCreditReserve: 5,
        safeInstallTargetCredits: 13,
      },
    });
  });

  it("raises the engine target to six credits for a visible remote score threat", () => {
    const saloon = visibleCard("saloon-remote-reserve", {
      definitionId: 391,
      type: "resource",
      installCost: 8,
    });
    const evaluation = findByInstance(
      evaluateRunnerHandDevelopment({
        input: runnerInput({
          credits: 13,
          hand: [saloon, visibleCard("buffer", { type: "event" })],
          legalActions: [installAction("install-saloon-remote", saloon, 8)],
          servers: [
            {
              id: "r1",
              label: "Remote 1",
              ice: [],
              root: [
                visibleCard("visible-remote-agenda", {
                  type: "agenda",
                  advancementRequirement: 3,
                }),
              ],
            },
          ],
        }),
        strategicIntent: strategicIntent({
          setupEngine: ["runner.economy_setup_before_pressure"],
        }),
      }),
      saloon.instanceId,
    );

    expect(evaluation).toMatchObject({
      deferReason: "preserve_credit_floor",
      fundingNeed: {
        targetCredits: 14,
        missingCredits: 1,
        reason: "would_break_run_reserve",
      },
      persistentInstallEvaluation: {
        protectedCreditReserve: 6,
        safeInstallTargetCredits: 14,
      },
    });
  });

  it("recognizes Data Creche as a conditional successful-run followup engine", () => {
    const creche = visibleCard("creche-candidate", {
      definitionId: 335,
      title: "Bodyweight Data Creche",
      type: "hardware",
      subtypes: ["deck"],
      installCost: 3,
      rulesText:
        "Provides +1 MU. Once per turn, right after making a successful run, you can choose to make another run without taking an action.",
    });
    const input = runnerInput({
      credits: 10,
      hand: [creche, visibleCard("buffer", { type: "event" })],
      legalActions: [installAction("install-creche", creche, 3)],
    });

    const evaluation = findByInstance(
      evaluateRunnerHandDevelopment({
        input,
        strategicIntent: strategicIntent({
          setupEngine: ["runner.rig_first"],
          pressureVectors: ["runner.central_probe_pressure"],
        }),
      }),
      creche.instanceId,
    );

    expect(evaluation).toMatchObject({
      developmentRole: "memory_support",
      persistentInstallEvaluation: {
        engineAssessment: {
          kind: "successful_run_followup_engine",
          readiness: "ready_now",
          outputCapabilities: ["conditional_run"],
          repeatable: true,
          consumptionBlockers: [],
          deckCompatible: true,
          alreadySatisfied: false,
        },
      },
    });
    expect(
      evaluation.persistentInstallEvaluation?.newFunctionalCoverage.slice().sort(),
    ).toEqual(["memory", "persistent_engine:successful_run_followup"]);
  });

  it("admits an exclusive deck replacement that strictly adds coverage", () => {
    const installedDefinitionId = syntheticCardDefinitionId("test-exclusive-memory-deck");
    AI_HINTS_BY_CARD.set(
      installedDefinitionId,
      exclusiveDeckHint(installedDefinitionId, false),
    );
    try {
      const installedDeck = visibleCard("installed-memory-deck", {
        definitionId: installedDefinitionId,
        type: "hardware",
        subtypes: ["deck"],
        rulesText: "Provides +1 MU.",
      });
      const creche = visibleCard("creche-positive-replacement", {
        definitionId: 335,
        type: "hardware",
        subtypes: ["deck"],
        installCost: 3,
      });
      const evaluation = findByInstance(
        evaluateRunnerHandDevelopment({
          input: runnerInput({
            credits: 10,
            hand: [creche, visibleCard("buffer", { type: "event" })],
            rig: [installedDeck],
            legalActions: [installAction("install-creche-upgrade", creche, 3)],
          }),
          strategicIntent: strategicIntent({
            setupEngine: ["runner.rig_first"],
            pressureVectors: ["runner.central_probe_pressure"],
          }),
        }),
        creche.instanceId,
      );

      expect(evaluation).toMatchObject({
        deferReason: "none",
        persistentInstallEvaluation: {
          displacementPenalty: 0,
          replacementAssessment: {
            status: "positive_upgrade",
            admitted: true,
            conflictingDefinitionIds: [installedDefinitionId],
            gainedFunctionalCoverage: [
              "persistent_engine:successful_run_followup",
            ],
            lostFunctionalCoverage: [],
          },
        },
      });
    } finally {
      AI_HINTS_BY_CARD.delete(installedDefinitionId);
    }
  });

  it("blocks an exclusive deck replacement that would lose unique coverage", () => {
    const installedDefinitionId = syntheticCardDefinitionId("test-exclusive-hand-buffer-deck");
    AI_HINTS_BY_CARD.set(
      installedDefinitionId,
      exclusiveDeckHint(installedDefinitionId, true),
    );
    try {
      const installedDeck = visibleCard("installed-hand-buffer-deck", {
        definitionId: installedDefinitionId,
        type: "hardware",
        subtypes: ["deck"],
        rulesText: "Provides +1 MU and increases maximum hand size by 2.",
      });
      const creche = visibleCard("creche-negative-replacement", {
        definitionId: 335,
        type: "hardware",
        subtypes: ["deck"],
        installCost: 3,
      });
      const evaluation = findByInstance(
        evaluateRunnerHandDevelopment({
          input: runnerInput({
            credits: 10,
            hand: [creche, visibleCard("buffer", { type: "event" })],
            rig: [installedDeck],
            legalActions: [
              installAction("install-creche-regression", creche, 3),
            ],
          }),
          strategicIntent: strategicIntent({
            setupEngine: ["runner.rig_first"],
            pressureVectors: ["runner.central_probe_pressure"],
          }),
        }),
        creche.instanceId,
      );

      expect(evaluation).toMatchObject({
        deferReason: "replacement_conflict",
        persistentInstallEvaluation: {
          replacementAssessment: {
            status: "blocked_unvalued_loss",
            admitted: false,
            conflictingDefinitionIds: [installedDefinitionId],
            gainedFunctionalCoverage: [
              "persistent_engine:successful_run_followup",
            ],
            lostFunctionalCoverage: ["hand_size"],
          },
        },
      });
      expect(evaluation.persistentInstallEvaluation?.displacementPenalty).toBeLessThan(0);
    } finally {
      AI_HINTS_BY_CARD.delete(installedDefinitionId);
    }
  });

  it("fails closed when the installed exclusive deck has no assessable coverage", () => {
    const installedDeck = visibleCard("installed-unassessed-deck", {
      definitionId: syntheticCardDefinitionId("test-unassessed-exclusive-deck"),
      type: "hardware",
      subtypes: ["deck"],
    });
    const creche = visibleCard("creche-unassessed-replacement", {
      definitionId: 335,
      type: "hardware",
      subtypes: ["deck"],
      installCost: 3,
    });
    const evaluation = findByInstance(
      evaluateRunnerHandDevelopment({
        input: runnerInput({
          credits: 10,
          hand: [creche, visibleCard("buffer", { type: "event" })],
          rig: [installedDeck],
          legalActions: [
            installAction("install-creche-unknown-loss", creche, 3),
          ],
        }),
        strategicIntent: strategicIntent({
          setupEngine: ["runner.rig_first"],
          pressureVectors: ["runner.central_probe_pressure"],
        }),
      }),
      creche.instanceId,
    );

    expect(evaluation).toMatchObject({
      deferReason: "replacement_conflict",
      persistentInstallEvaluation: {
        replacementAssessment: {
          status: "blocked_unvalued_loss",
          admitted: false,
          conflictingDefinitionIds: [syntheticCardDefinitionId("test-unassessed-exclusive-deck")],
          unassessedDefinitionIds: [syntheticCardDefinitionId("test-unassessed-exclusive-deck")],
        },
      },
    });
  });
});

function exclusiveDeckHint(cardId: number, handSize: boolean) {
  return {
    cardId,
    side: "runner" as const,
    cardType: "hardware",
    roles: ["hardware", "deck", "memory"],
    planRoles: ["runner_install_hardware"],
    aiSupportStatus: "ai_supported" as const,
    effects: [
      {
        kind: "hardware_trait" as const,
        scope: "hardware" as const,
        timing: "persistent" as const,
        target: "deck_exclusive",
      },
      {
        kind: "global_modifier" as const,
        scope: "runner" as const,
        timing: "persistent" as const,
        resource: "memory" as const,
        amount: 1,
      },
      ...(handSize
        ? [
            {
              kind: "global_modifier" as const,
              scope: "runner" as const,
              timing: "persistent" as const,
              resource: "cards" as const,
              target: "hand_size",
              amount: 2,
            },
          ]
        : []),
    ],
    requiredMechanics: ["deck_unique_replacement", "install_hardware"],
  };
}

function shellTradersCard(instanceId: string): VisibleCard {
  return visibleCard(instanceId, {
    definitionId: 388,
    title: "The Shell Traders",
    type: "resource",
    installCost: 0,
  });
}

function shellTradersStrategicIntent(): RunnerStrategicIntentProfile {
  return strategicIntent({
    engineLineIds: ["runner.engine.delayed_install"],
    engineProviders: [
      {
        providerId: "runner.provider:onr_v1_176_the-shell-traders",
        cardId: 388,
        copies: 3,
        capabilities: ["runner.staging.delayed_install"],
        supportCapabilities: [],
        persistence: "persistent",
        additivity: "additive_by_trigger_cadence",
        compatibleDemandIds: [],
        evidence: ["test_shell_traders_provider"],
      },
    ],
  });
}
