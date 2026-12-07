import { syntheticCardDefinitionId } from "@netgrid/engine/test-fixtures/synthetic-card-definition-id";
import { describe, expect, it } from "vitest";
import type { VisibleCard } from "@netgrid/shared";

import {
  programSacrificeCandidate,
  runnerProgramInstallTrashAssessmentEvidence,
  runnerProgramInstallTrashAssessmentFromCards,
  selectedMinimalProgramSacrificeCandidates,
  type ProgramSacrificeCandidate,
} from "./runner-program-install-trash-policy";

describe("programSacrificeCandidate", () => {
  it("classifies structured support and breaker roles", () => {
    expect(candidate(["setup"]).reasonCategories).toContain(
      "setup_or_support_role",
    );
    expect(candidate(["stack_search"]).reasonCategories).toContain(
      "setup_or_support_role",
    );
    expect(candidate(["breaker_fracter"]).reasonCategories).toContain(
      "breaker_coverage",
    );
    expect(candidate(["support_breaker_fracter"]).reasonCategories).toContain(
      "breaker_coverage",
    );
  });

  it("ignores substring-only sacrifice role noise", () => {
    expect(candidate(["setupsomething_noise"]).reasonCategories).toEqual([
      "low_visible_role",
    ]);
    expect(candidate(["searchlight_noise"]).reasonCategories).toEqual([
      "low_visible_role",
    ]);
    expect(candidate(["breakerish_noise"]).reasonCategories).toEqual([
      "low_visible_role",
    ]);
    expect(candidate(["breaker_fracterish_noise"]).reasonCategories).toEqual([
      "low_visible_role",
    ]);
  });

  it("counts counter-value reason categories exactly in evidence", () => {
    const counterValueCandidate = candidateWithReasonCategories([
      "counters_or_stored_value",
    ]);
    const noisyCandidate = candidateWithReasonCategories([
      "counters_or_stored_value_noise",
    ]);

    expect(
      runnerProgramInstallTrashAssessmentEvidence({
        requiredMemoryToFree: 1,
        candidates: [counterValueCandidate, noisyCandidate],
        selection: {
          selectedCandidates: [counterValueCandidate],
          memoryFreed: 1,
          canFreeRequiredMemory: true,
        },
      }),
    ).toContain("program_sacrifice_counter_value_candidates:1");
  });
});

describe("selectedMinimalProgramSacrificeCandidates", () => {
  it("does not reward surplus MU beyond the actual deficit", () => {
    const economy = selectableCandidate("economy", 2, -305, 445);
    const support = selectableCandidate("support", 1, -335, 405);
    expect(
      selectedMinimalProgramSacrificeCandidates([economy, support], 1).map(
        (entry) => entry.option?.id,
      ),
    ).toEqual(["support"]);
    expect(
      runnerProgramInstallTrashAssessmentFromCards({
        memoryUsed: 5,
        memoryLimit: 5,
        sourceMemoryCost: 1,
        candidates: [economy, support],
      }).selectedCandidates.map((entry) => entry.option?.id),
    ).toEqual(["support"]);
  });

  it("still frees two MU when the current installation requires them", () => {
    const economy = selectableCandidate("economy", 2, -305, 445);
    const support = selectableCandidate("support", 1, -335, 405);
    expect(
      selectedMinimalProgramSacrificeCandidates([economy, support], 2).map(
        (entry) => entry.option?.id,
      ),
    ).toEqual(["economy"]);
    const assessment = runnerProgramInstallTrashAssessmentFromCards({
      memoryUsed: 5,
      memoryLimit: 5,
      sourceMemoryCost: 2,
      candidates: [economy, support],
    });
    expect(assessment.canFreeRequiredMemory).toBe(true);
    expect(
      assessment.selectedCandidates.map((entry) => entry.option?.id),
    ).toEqual(["economy"]);
  });

  it("does not bundle a cheap but unnecessary sacrifice into an optional install", () => {
    const small = selectableCandidate("small", 2, 100, 40);
    const sufficient = selectableCandidate("sufficient", 3, 20, 80);
    const assessment = runnerProgramInstallTrashAssessmentFromCards({
      memoryUsed: 5,
      memoryLimit: 5,
      sourceMemoryCost: 3,
      candidates: [small, sufficient],
    });
    expect(
      assessment.selectedCandidates.map((entry) => entry.option?.id),
    ).toEqual(["sufficient"]);
    expect(assessment.memoryFreedBySelectedCandidates).toBe(3);
  });

  it("does not reward surplus MU accumulated across a sufficient set", () => {
    expect(
      selectedMinimalProgramSacrificeCandidates(
        [
          selectableCandidate("two_mu_a", 2, 100, 40),
          selectableCandidate("one_mu", 1, 40, 30),
          selectableCandidate("two_mu_b", 2, 100, 40),
        ],
        3,
      ).map((entry) => entry.option?.id),
    ).toEqual(["one_mu", "two_mu_a"]);
  });

  it("selects a sufficient inclusion-minimal set deterministically", () => {
    const selected = selectedMinimalProgramSacrificeCandidates(
      [
        selectableCandidate("small_favorite", 1, 100, 10),
        selectableCandidate("large_unfavorite", 3, 10, 80),
        selectableCandidate("medium_a", 2, 30, 30),
        selectableCandidate("medium_b", 2, 30, 30),
      ],
      3,
    );

    expect(selected.map((entry) => entry.option?.id)).toEqual([
      "medium_a",
      "small_favorite",
    ]);
    const memoryFreed = selected.reduce(
      (sum, entry) => sum + entry.memoryCost,
      0,
    );
    expect(memoryFreed).toBe(3);
    expect(selected.every((entry) => memoryFreed - entry.memoryCost < 3)).toBe(
      true,
    );
  });

  it("does not add an attractive small program to an already sufficient trash", () => {
    const selected = selectedMinimalProgramSacrificeCandidates(
      [
        selectableCandidate("small_favorite", 1, 100, 10),
        selectableCandidate("large_unfavorite", 3, 10, 80),
      ],
      3,
    );

    expect(selected.map((entry) => entry.option?.id)).toEqual([
      "large_unfavorite",
    ]);
  });

  it("still selects a critical program when the checkpoint requires it", () => {
    const selected = selectedMinimalProgramSacrificeCandidates(
      [selectableCandidate("critical_program", 1, -1400, 1500, false)],
      1,
    );

    expect(selected.map((entry) => entry.option?.id)).toEqual([
      "critical_program",
    ]);
  });
});

function candidate(roles: readonly string[]) {
  return programSacrificeCandidate(card(), new Map(), undefined, {
    protectUniqueBreakerCoverage: true,
    protectExposeInformation: false,
    visibleMemoryCost: () => 1,
    rolesForCardId: () => roles,
    visibleBreakerRoles: () => [],
    isRunnerPressureRole: () => false,
    isRunnerEconomyRole: () => false,
    visibleCounterValue: () => 0,
    visibleInstallCost: () => 0,
    isRedundant: () => false,
  });
}

function card(): VisibleCard {
  return {
    instanceId: "program-instance",
    definitionId: syntheticCardDefinitionId("program-definition"),
    title: "Program",
    type: "program",
    known: true,
  } as VisibleCard;
}

function candidateWithReasonCategories(
  reasonCategories: string[],
): ProgramSacrificeCandidate {
  return {
    card: card(),
    memoryCost: 1,
    protectedRole: false,
    sacrificePenalty: 40,
    category: "low",
    acceptable: true,
    score: 30,
    reasonCategories,
  };
}

function selectableCandidate(
  id: string,
  memoryCost: number,
  score: number,
  sacrificePenalty: number,
  acceptable = true,
): ProgramSacrificeCandidate {
  return {
    option: { id, label: id, value: id },
    card: { ...card(), instanceId: id, title: id },
    memoryCost,
    protectedRole: !acceptable,
    sacrificePenalty,
    category: acceptable ? "low" : "critical",
    acceptable,
    score,
    reasonCategories: acceptable
      ? ["low_visible_role"]
      : ["unique_breaker_coverage"],
  };
}
