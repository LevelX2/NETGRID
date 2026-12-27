import { currentStoredAiInputs } from "./stored-ai-input.test-support";
import {
  currentSearchPreparationCompanion,
  currentRunnerMainBoardCompanion,
  bindCurrentRunnerPreparationQuotes,
  bindCurrentRunnerMainComponentQuotes,
} from "./search-preparation-quote.test-support";
import { readFileSync } from "node:fs";
import { getPlayerView } from "@netgrid/engine";
import { afterEach, describe, expect, it } from "vitest";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import { AI_HINTS_BY_CARD } from "../../ai-hints";
import { projectRunnerRunActions } from "../../actions/run-action-projection";
import { buildDeckCapabilityProfileFromInput } from "../../deck-capabilities";
import { evaluateRunnerOpeningHand } from "../../deck-opening-hand";
import { evaluateRunnerRunTargets } from "../../runner-run-target-evaluation";
import { resetResidentPlanPortfolioMemory } from "../../plans/resident-plan-portfolio-memory";
import type { AiDecisionInputWithDeckCapabilities } from "../../runtime/ai-decision-input";
import { evaluateRunnerHandDevelopment } from "../../runner/hand-development/hand-development-evaluation";
import {
  persistentEngineProfileForCard,
  persistentFunctionalProfileForCard,
  signalsForCard,
} from "../../runner/hand-development/runner-persistent-install-evaluation";
import {
  restoreAiRuntimeCheckpoint,
  type AiRuntimeCheckpointV1,
} from "./runtime-checkpoint";

type Capture = {
  schemaVersion: string;
  provenance: string;
  actor: string;
  stateVersion: number;
  input: AiDecisionInputWithDeckCapabilities;
  runtime: AiRuntimeCheckpointV1;
  validation: Record<string, boolean>;
  currentSearchPreparationQuoteEvidence?: {
    assumptions: string[];
    modelStateHash: string;
  };
};

afterEach(resetResidentPlanPortfolioMemory);

function capture(decision: number, preserveLiveCommitment = true) {
  const saved = currentStoredAiInputs(
    JSON.parse(
      readFileSync(
        new URL(`./fixtures/match-8b16-d${decision}.json`, import.meta.url),
        "utf8",
      ),
    ),
  ) as Capture;
  expect(saved.schemaVersion).toBe("netgrid-ai-decision-checkpoint-replay-v1");
  expect(saved.provenance).toBe(
    "reconstructed_from_persisted_decision_sources",
  );
  expect(saved.actor).toBe("runner");
  expect(Object.values(saved.validation)).toEqual(Array(9).fill(true));
  expect(saved.input.matchId).toBe("match_8b16da2cabe9c885");
  expect(saved.input.playerView.stateVersion).toBe(saved.stateVersion);
  if (
    saved.input.playerView.timingPoint === "runner_action.main" &&
    !saved.input.playerView.run &&
    !saved.input.playerView.pendingChoice
  ) {
    // These historical inputs predate Ariadne's free, self-trashing search.
    // Preserve the recorded position as a declared component fixture, but bind
    // this changed capability and its visible source to the current Engine.
    // This is not a replay of the original hidden state or card revision.
    const model = currentRunnerMainBoardCompanion(saved.input);
    const currentRig = getPlayerView(model.state, "runner").own.rig!;
    for (const source of saved.input.playerView.own.rig!.filter(
      (card) => card.definitionId === 661,
    )) {
      const offers = model.actions.filter(
        (action) =>
          action.source === source.instanceId &&
          action.type === "activated_card_ability" &&
          action.payload?.cardImplementationAbilityKey ===
            "search_nonbreaker_program_to_grip",
      );
      expect(offers).toHaveLength(1);
      const current = offers[0]!;
      expect(current.costs).toEqual([]);
      expect(current.payload).toMatchObject({
        cardImplementationTrashSourceCost: true,
        cardImplementationEffectKind: "search_stack_to_grip",
        cardImplementationSearchFilter: "non_icebreaker_program",
      });
      const old = saved.input.legalActions.find(
        (action) =>
          action.source === source.instanceId &&
          action.payload?.cardImplementationAbilityKey ===
            "search_nonbreaker_program_to_grip",
      );
      expect(old).toBeDefined();
      expect(current.abilityRef).toEqual(old!.abilityRef);
      saved.input.legalActions = saved.input.legalActions.map((action) =>
        action === old ? current : action,
      );
      Object.assign(
        source,
        currentRig.find((card) => card.instanceId === source.instanceId)!,
      );
    }
    saved.input.playerView.legalActions = saved.input.legalActions;
  }
  if (decision === 103 || decision === 104) {
    const source = saved.input.legalActions.find(
      (a) => a.runnerProgramSearchPreparationQuote,
    );
    expect(source).toBeDefined();
    const current = currentSearchPreparationCompanion(saved.input, source!);
    expect(current.quote).toMatchObject({
      sourceCardInstanceId: source!.source,
      stateVersion: saved.input.playerView.stateVersion,
    });
    saved.input.legalActions = saved.input.legalActions.map((a) =>
      a === source ? current.action : a,
    );
    expect(saved.currentSearchPreparationQuoteEvidence?.assumptions).toEqual(
      current.assumptions,
    );
  }
  if (
    saved.input.playerView.timingPoint === "runner_action.main" &&
    !saved.input.playerView.run &&
    !saved.input.playerView.pendingChoice
  )
    saved.input = bindCurrentRunnerPreparationQuotes(saved.input);
  if (!saved.input.playerView.run && !saved.input.playerView.pendingChoice)
    bindCurrentRunnerMainComponentQuotes(saved.input);
  const deckId = saved.input.ownDeckSnapshot?.deckSnapshotId;
  if (!deckId) throw Error("Missing captured deck binding");
  resetResidentPlanPortfolioMemory();
  restoreAiRuntimeCheckpoint(saved.input, deckId, saved.runtime, {
    preserveLiveCommitment,
  });
  return saved.input;
}

function choose(input: AiDecisionInputWithDeckCapabilities) {
  const before = JSON.stringify(input);
  const decision = chooseAiAction(input);
  expect(decision.fallbackUsed || decision.timeoutUsed).toBe(false);
  const selected = input.legalActions.find(
    (a) => a.actionId === decision.actionId,
  );
  expect(selected?.expiresAtStateVersion).toBe(input.playerView.stateVersion);
  const plan = decision.decisionDebug?.planFirstDecision;
  expect(plan?.route?.actionId).toBe(decision.actionId);
  expect(plan?.route?.stateVersion).toBe(input.playerView.stateVersion);
  expect(plan?.selectedStep?.planInstanceId).toBe(plan?.leafExecutorInstanceId);
  expect(JSON.stringify(input)).toBe(before);
  return { decision, selected: selected!, plan: plan! };
}

function remoteRoute(input: AiDecisionInputWithDeckCapabilities) {
  const starts = input.legalActions.filter(
    (a) =>
      a.type === "start_run" &&
      a.source === "basic_action" &&
      a.payload?.serverId === "r1",
  );
  expect(starts).toHaveLength(1);
  const [start] = starts;
  expect(start).toMatchObject({
    costs: [{ clicks: 1 }],
    expiresAtStateVersion: input.playerView.stateVersion,
  });
  const target = evaluateRunnerRunTargets({ input }).find(
    (t) => t.actionId === start!.actionId,
  )!;
  expect(target.targetServerId).toBe("r1");
  return target;
}

describe("match 8b16 Runner income, funding and development", () => {
  it("recognizes the first repeatable income source independently of maintenance support", () => {
    const input = capture(50);
    const income = input.playerView.own.gripOrHq.find(
      (c) => c.definitionId === 651,
    )!;
    const profile = persistentEngineProfileForCard(income);
    expect(profile.repeatable).toBe(true);
    expect(profile.incomePerClick).toBe(2);
    expect(profile.outputCapabilities).toEqual(["credits"]);
    for (const id of [710, 712, 677]) {
      const card = input.playerView.own.rig!.find(
        (c) => c.definitionId === id,
      )!;
      const installed = persistentFunctionalProfileForCard(
        card,
        signalsForCard(card, []).text,
      );
      expect(installed.functionalCoverage).not.toContain("action_economy");
      expect(installed.functionalCoverage).not.toContain("economy_engine");
    }
  });

  it("does not invest again when the same ordinary income is already installed", () => {
    const input = capture(50);
    const income = input.playerView.own.gripOrHq.find(
      (c) => c.definitionId === 651,
    )!;
    input.playerView.own.rig!.push({
      ...income,
      instanceId: "installed-front-money",
    });
    const evaluation = evaluateRunnerHandDevelopment({
      input,
      deckCapabilities: buildDeckCapabilityProfileFromInput(input),
      ...(input.ownRunnerStrategicIntent
        ? { strategicIntent: input.ownRunnerStrategicIntent }
        : {}),
    }).find((e) => e.cardInstanceId === income.instanceId)!;
    expect(
      evaluation.persistentInstallEvaluation?.engineAssessment,
    ).toMatchObject({
      kind: "repeatable_income_engine",
      readiness: "already_satisfied",
      alreadySatisfied: true,
    });
  });

  it("keeps the ready income investment classified while taking funded R&D access at D47", () => {
    const input = capture(47, false);
    const income = evaluateRunnerHandDevelopment({ input }).find(
      (e) => e.definitionId === 651,
    )!;
    expect(income.persistentInstallEvaluation?.engineAssessment).toMatchObject({
      kind: "repeatable_income_engine",
      readiness: "ready_now",
      repeatable: true,
    });
    const { selected, plan } = choose(input);
    expect(selected).toMatchObject({
      type: "start_run",
      source: "basic_action",
      costs: [{ clicks: 1 }],
      payload: { serverId: "rd" },
    });
    expect(plan.selectedPlan?.moduleId).toBe("runner.pressure_central");
    expect(
      evaluateRunnerRunTargets({ input }).find(
        (t) => t.actionId === selected.actionId,
      ),
    ).toMatchObject({
      pathCost: 1,
      routeQuote: { reachability: "guaranteed_access", fundingGap: 0 },
      fundingNeed: { reason: "none" },
    });
  });

  it("uses the funded remote opportunity on the final action instead of an unrelated income reserve at D50", () => {
    const input = capture(50, false);
    expect(input.playerView.own.clicks).toBe(1);
    const { selected, plan } = choose(input);
    expect(selected).toMatchObject({
      type: "start_run",
      source: "basic_action",
      costs: [{ clicks: 1 }],
      payload: { serverId: "r2" },
    });
    expect(plan.selectedPlan?.moduleId).toBe("runner.contest_remote");
    expect(
      evaluateRunnerRunTargets({ input }).find(
        (t) => t.actionId === selected.actionId,
      ),
    ).toMatchObject({
      pathCost: 0,
      routeQuote: { reachability: "guaranteed_access", fundingGap: 0 },
      fundingNeed: { reason: "none" },
    });
  });

  it("preserves the complete payable breaker route as a funding gap at D104", () => {
    const input = capture(104);
    expect(
      input.ownDeckCapabilities?.runner?.breakerCoverageMatrix.wall.installed,
    ).toBe(true);
    const target = remoteRoute(input);
    expect(target.pathPassability).toBe("blocked_unpayable");
    expect(target.missingCoverage).toBeUndefined();
    expect(target.pathCost).toBe(8);
    expect(target.routeQuote?.fundingGap).toBe(1);
    const funded = structuredClone(input);
    funded.playerView.own.credits += 1;
    const after = remoteRoute(funded);
    expect(after.routeQuote?.fundingGap).toBe(0);
    expect(after.pathPassability).toBe("reachable");
    expect(after.pathCost).toBe(8);
  });

  it("does not delegate the credit shortfall to an identical second Wallbreaker", () => {
    const input = capture(104);
    const own = input.playerView.own;
    const installed = own.rig!.filter((card) => card.definitionId === 710);
    const copies = own.gripOrHq.filter((card) => card.definitionId === 710);
    expect(installed).toHaveLength(1);
    expect(copies).toHaveLength(1);
    const duplicate = copies[0]!.instanceId;
    expect(duplicate).not.toBe(installed[0]!.instanceId);
    expect(input.legalActions).toContainEqual(
      expect.objectContaining({
        type: "install_card",
        source: duplicate,
        costs: [{ clicks: 1, credits: 3 }],
      }),
    );
    const { selected, plan } = choose(input);
    expect(selected.source).not.toBe(duplicate);
    expect(plan.selectedPlan?.moduleId).not.toBe("runner.rig_and_coverage");
  });

  it("funds the same existing breaker route even before the run-credit installation at D103", () => {
    const input = capture(103);
    const target = remoteRoute(input);
    expect(target.pathPassability).toBe("blocked_unpayable");
    expect(target.routeQuote?.fundingGap).toBe(1);
    const { selected } = choose(input);
    expect(selected).toMatchObject({
      type: "gain_credit",
      source: "basic_action",
      costs: [{ clicks: 1 }],
      payload: { gainCreditsAmount: 1 },
    });
    input.playerView.own.credits += 1;
    const funded = remoteRoute(input);
    expect(funded.pathPassability).toBe("reachable");
    expect(funded.pathCost).toBe(target.pathCost);
    expect(funded.routeQuote?.fundingGap).toBe(0);
  });

  it("still reports genuinely absent Wall coverage", () => {
    const input = capture(104);
    input.playerView.own.rig = input.playerView.own.rig!.filter(
      (c) => c.definitionId !== 710,
    );
    input.playerView.own.credits = 20;
    const target = remoteRoute(input);
    expect(target.pathPassability).toBe("blocked_missing_coverage");
    expect(target.missingCoverage).toContain("wall");
  });

  it("counts the actual memory and draw-install setup in the original opening", () => {
    const opening = evaluateRunnerOpeningHand(capture(1));
    expect(opening.evidence).not.toContain("opening_setup:0");
    expect(opening.decision).toBe("keep");
  });

  it("retains the conditional maintenance run and central multiaccess facts", () => {
    expect(AI_HINTS_BY_CARD.get(694)?.effects).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          kind: "future_run_effect",
          amount: 1,
          timing: "after_normal_maintenance",
          target: "first_normal_maintenance_immediate_click_free_run",
        }),
      ]),
    );
    expect(AI_HINTS_BY_CARD.get(694)?.conditions).toContainEqual({
      kind: "requires_normal_maintenance_completed",
    });
    expect(AI_HINTS_BY_CARD.get(692)?.effects).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          kind: "multiaccess",
          amount: 2,
          scope: "hq",
        }),
        expect.objectContaining({
          kind: "multiaccess",
          amount: 2,
          scope: "rnd",
        }),
      ]),
    );
    expect(AI_HINTS_BY_CARD.get(692)?.conditions).toContainEqual({
      kind: "requires_runner_overloaded_before_run_success",
    });
  });

  it("rebuilds the deck without a damage-prevention breaker or central-only remote tools", () => {
    const input = capture(50);
    const capabilities = buildDeckCapabilityProfileFromInput(input).runner!;
    expect(capabilities.breakerInventory.map((b) => b.cardId)).not.toContain(
      676,
    );
    expect(capabilities.breakerInventory.map((b) => b.cardId)).toEqual(
      expect.arrayContaining([710, 711, 712]),
    );
    expect(capabilities.attackPlanProfile.remoteContestToolsKnown).toBe(0);
    for (const id of [692, 701])
      expect(
        AI_HINTS_BY_CARD.get(id)
          ?.effects?.filter(
            (e) => e.kind === "future_run_effect" && e.target === "make_run",
          )
          .map((e) => e.scope),
      ).toEqual(["hq", "rnd"]);
  });

  it("keeps conditional extra access separate from currently available run payoff", () => {
    const input = capture(50);
    const projections = projectRunnerRunActions({ input }).filter(
      (p) => p.sourceCardId === 692,
    );
    expect(projections).toHaveLength(2);
    expect(projections.map((p) => p.targetServerId).sort()).toEqual([
      "hq",
      "rd",
    ]);
    for (const p of projections)
      expect(p.conditionalAccessBonus).toMatchObject({
        kind: "runner_overloaded_before_success",
        amount: 2,
      });
    const targets = evaluateRunnerRunTargets({ input }).filter((t) =>
      projections.some((p) => p.actionId === t.actionId),
    );
    expect(targets).toHaveLength(2);
    for (const target of targets) {
      expect(target.multiaccessAvailable).toBe(false);
      expect(target.evidence).toContain(
        `run_action_payoff:${target.targetKind}:conditional_access_bonus_requires_overload_before_success:2`,
      );
    }
  });

  it.each([58, 73])(
    "keeps dynamic Mule routines and a bound legal run executor at D%i",
    (n) => {
      const input = capture(n);
      expect(
        input.playerView.run?.encounteredIce?.effectiveRunQuote?.subroutines.map(
          (s) => s.type,
        ),
      ).toEqual([
        "trash_installed_program",
        "runner_lose_credits",
        "end_the_run",
      ]);
      expect(input.legalActions).toEqual(
        expect.arrayContaining([
          expect.objectContaining({
            type: "break_subroutine",
            costs: [{ credits: 1 }],
            payload: expect.objectContaining({
              subroutineIndex: 2,
              targetIceDefinitionId: 691,
            }),
          }),
        ]),
      );
      const { plan } = choose(input);
      expect(plan.selectedPlan?.moduleId).toBe("runner.convert_run_window");
      expect(plan.selectedStep?.parentInstanceId).toBe(plan.rootPlanInstanceId);
    },
  );
});
