import { currentOffer } from "../../test-fixtures/current-offer.test-support";
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { buildAiDecisionInputDto } from "../../input-dto";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import { restoreAiRuntimeCheckpoint } from "../../evaluation/decision-checkpoints/runtime-checkpoint";
import { resetResidentPlanPortfolioMemory } from "../../plans/resident-plan-portfolio-memory";
import { evaluateRunnerRunTargets } from "../../runner-run-target-evaluation";
import type { AiDecisionInputWithDeckCapabilities } from "../../runtime/ai-decision-input";
import { createRunnerProgramInstallTrashContext } from "../../runtime/runner-program-install-trash-context";
import {
  visibleBreakerRoles,
  visibleBreakerRoleCounts,
} from "../../runtime/runner-visible-breaker-coverage";
import {
  visibleCounterValue,
  visibleMemoryCost,
  visibleInstallCost,
} from "../../runtime/visible-card-heuristics";
import { breakerPreparationHasCurrentLiability } from "./coverage-same-turn-breaker-preparation";

function checkpoint() {
  return JSON.parse(
    readFileSync(
      new URL(
        "../../runtime/test-fixtures/meta586-g30-d339-cheaper-wall.json",
        import.meta.url,
      ),
      "utf8",
    ),
  );
}

function nativeInput(): AiDecisionInputWithDeckCapabilities {
  const source = checkpoint();
  return { ...source.input, ...buildAiDecisionInputDto(source.input) };
}

function installAssessment(input: AiDecisionInputWithDeckCapabilities) {
  const context = createRunnerProgramInstallTrashContext({
    safeNonNegativeInteger: (value) => Math.max(0, value ?? 0),
    visibleMemoryCost,
    visibleBreakerRoles,
    visibleBreakerRoleCounts,
    visibleCounterValue,
    visibleInstallCost,
    visibleCardsByInstanceId: (view) =>
      new Map((view.own.rig ?? []).map((card) => [card.instanceId, card])),
    rolesForCardId: () => [],
    isRunnerPressureRole: () => false,
    isRunnerEconomyRole: () => false,
  });
  const incoming = input.playerView.own.gripOrHq.find(
    (card) => card.definitionId === 248,
  )!;
  return context.runnerProgramInstallTrashAssessmentForCard(input, incoming);
}

describe("native same-turn cheaper breaker replacement", () => {
  it("installs the affordable wall upgrade through Coverage when the remembered remote has no current payoff", () => {
    const source = checkpoint();
    expect(source.validation).toMatchObject({
      snapshotHashMatches: true,
      sideSafeInput: true,
      inputMatchesActor: true,
      inputMatchesStateVersion: true,
      legalActionSetMatchesHistoricalAudit: true,
      actorStateMatchesHistoricalSnapshot: true,
      publicEventPrefixComplete: true,
      deckConsumersMatchPersistedProjection: true,
      humanPrivateHandExcluded: true,
    });
    const input = nativeInput();
    expect(input.playerView.own).toMatchObject({
      credits: 3,
      clicks: 4,
      memoryUsed: 4,
      memoryLimit: 4,
    });
    const held = input.playerView.own.gripOrHq.find(
      (card) => card.definitionId === 248,
    );
    const install = input.legalActions.find(
      (action) =>
        action.type === "install_card" &&
        action.payload?.cardId === held!.instanceId &&
        action.payload?.runnerProgramTrashBeforeInstall === true,
    );
    expect(install).toBeDefined();
    expect(
      evaluateRunnerRunTargets({ input }).find(
        (run) => run.actionId === currentOffer(input, "start_run", "r1").actionId,
      ),
    ).toMatchObject({ knownAccessState: "known_no_current_payoff" });
    resetResidentPlanPortfolioMemory();
    restoreAiRuntimeCheckpoint(
      input,
      input.ownDeckSnapshot!.deckSnapshotId,
      source.runtime,
    );
    const decision = chooseAiAction(input);
    expect(decision.fallbackUsed).toBe(false);
    expect(decision.timeoutUsed).toBe(false);
    expect(decision.actionId).toBe(install!.actionId);
    const plan = decision.decisionDebug?.planFirstDecision;
    expect(
      plan?.portfolio.find(
        (instance) => instance.instanceId === plan?.rootPlanInstanceId,
      )?.moduleId,
    ).toBe("runner.rig_and_coverage");
    expect(
      plan?.portfolio.find(
        (instance) => instance.instanceId === plan?.leafExecutorInstanceId,
      )?.moduleId,
    ).toBe("runner.rig_and_coverage");
    expect(plan?.selectedPlan).toMatchObject({
      dedupeKey: "coverage:breaker_wall:efficiency:hq",
      evidenceCodes: expect.arrayContaining([
        "coverage_efficiency_current_operating_cost:7",
        "coverage_efficiency_visible_answer_total_cost:6",
      ]),
    });
    expect(plan?.rootPlanInstanceId).toBe(plan?.leafExecutorInstanceId);
    expect(plan?.route).toMatchObject({
      actionId: install!.actionId,
      stateVersion: input.playerView.stateVersion,
    });
  });

  it("preserves gate and sentry coverage while replacing the wall breaker", () => {
    const input = nativeInput();
    const assessment = installAssessment(input);
    expect(assessment.canFreeRequiredMemory).toBe(true);
    expect(
      assessment.selectedCandidates.map((c) => c.card?.definitionId),
    ).toEqual([259]);
    const lost = new Set(
      assessment.selectedCandidates.map((c) => c.card!.instanceId),
    );
    const before = visibleBreakerRoleCounts(input.playerView.own.rig!);
    const after = visibleBreakerRoleCounts([
      ...input.playerView.own.rig!.filter((c) => !lost.has(c.instanceId)),
      input.playerView.own.gripOrHq.find((c) => c.definitionId === 248)!,
    ]);
    for (const role of ["decoder", "killer"]) {
      expect(before.get(role)).toBeGreaterThan(0);
      expect(after.get(role)).toBe(before.get(role));
    }
  });

  it.each(["low-confidence", "restriction", "new-risk", "unknown-incoming"])(
    "keeps the existing unique wall coverage for %s",
    (kind) => {
      const input = nativeInput();
      const breaker = input.ownDeckCapabilities!.runner!.breakerInventory.find(
        (b) => b.cardId === 248,
      )!;
      if (kind === "low-confidence") breaker.confidence = "low";
      if (kind === "restriction") breaker.restrictions.push("once_per_run");
      if (kind === "new-risk") breaker.risks.push("tag_risk");
      if (kind === "unknown-incoming")
        input.playerView.own.gripOrHq.find(
          (c) => c.definitionId === breaker.cardId,
        )!.known = false;
      const candidate = installAssessment(input).candidates.find(
        (c) => c.card?.definitionId === 259,
      )!;
      expect(candidate.protectedRole).toBe(true);
      expect(candidate.acceptable).toBe(false);
    },
  );

  it("retains the Stealth liability when actual Stealth credits would be lost", () => {
    const input = nativeInput();
    const breaker = input.ownDeckCapabilities!.runner!.breakerInventory.find(
      (b) => b.cardId === 248,
    )!;
    expect(breakerPreparationHasCurrentLiability(input, breaker)).toBe(false);
    input.playerView.own.rig!.push({
      instanceId: "stealth-source",
      known: true,
      type: "program",
      subtypes: ["stealth"],
      counterDisplays: [
        {
          id: "credits",
          amount: 2,
          displayKind: "restricted_pool",
          label: "Credits",
          ariaLabel: "2 Credits",
          creditPool: {
            kind: "restricted_credit",
            uses: ["using_icebreaker_during_run_non_noisy"],
          },
        },
      ],
    });
    expect(breakerPreparationHasCurrentLiability(input, breaker)).toBe(true);
  });

  it("keeps other risk and generic side-effect penalties blocking preparation", () => {
    const input = nativeInput();
    const breaker = input.ownDeckCapabilities!.runner!.breakerInventory.find(
      (b) => b.cardId === 248,
    )!;
    expect(
      breakerPreparationHasCurrentLiability(input, {
        ...breaker,
        risks: ["tag_risk"],
      }),
    ).toBe(true);
    expect(
      breakerPreparationHasCurrentLiability(input, {
        ...breaker,
        risks: ["side_effect_penalty"],
      }),
    ).toBe(true);
  });
});
