import { classicFormatProfile, createDeckSnapshot } from "@netgrid/decks";
import { applyAction, getLegalActions, hashState } from "@netgrid/engine";
import { expect, it } from "vitest";
import { RUNTIME_CARDS } from "../ai-hints";
import {
  simulateAiGame,
  type CorpStrategyBatch,
  type CorpStrategyExperiment,
} from "../simulation";
import type { AiSimulationAppliedActionCapture } from "./ai-simulation-config";
import { standardSnapshot } from "./rd-express.test-support";

function deck(id: string) {
  const d = standardSnapshot(id);
  const profile = classicFormatProfile("unlimited");
  return createDeckSnapshot(
    {
      ...d,
      deckId: d.sourceDeckId,
      createdAt: "2026-12-13",
      updatedAt: "2026-12-13",
    },
    { profile, cardsById: RUNTIME_CARDS, requireAiSupported: true },
    { rulesBaselineId: profile.rulesBaselineIds[0]! },
  );
}

const seed = "2e5cc3f3b27d56eadd01e3f9d191f83c";
const index = 22;
const decks = {
  corp: deck("standard_corp_rent_to_own_war_engine"),
  runner: deck("standard_classic_runner_prep_economy_pressure_2026_07_01"),
};
type Goal = "defense" | "score" | "economy";

function run(goal?: Goal | "neutral") {
  let batch: CorpStrategyBatch | undefined;
  const applied = new Map<number, AiSimulationAppliedActionCapture>();
  let rated = 0;
  const experiment: CorpStrategyExperiment | undefined = goal
    ? {
        mode: "evaluate",
        scope: "midgame",
        actionIndex: index,
        evaluate(input) {
          rated++;
          expect(
            input.alternatives.map((option) => option.role).sort(),
          ).toEqual(["defense", "economy", "score"]);
          return input.alternatives.map((option) =>
            Number(option.role === goal),
          );
        },
      }
    : undefined;
  const game = simulateAiGame({
    replayPolicy: "always",
    seed,
    simulationRngSeed: seed + ":sim-rng",
    matchId: "corp-strategic-choice-test",
    maxActions: index + 2,
    corpDifficulty: "hard",
    runnerDifficulty: "hard",
    rulesFormatId: "unlimited",
    deckSnapshots: decks,
    ...(experiment ? { corpStrategyExperiment: experiment } : {}),
    corpStrategyCapture: (b) => {
      if (batch) throw Error("duplicate capture");
      batch = b;
    },
    diagnosticAppliedActionCapture: (entry) => {
      if (entry.actionIndex === index || entry.actionIndex === index + 1) {
        expect(applied.has(entry.actionIndex)).toBe(false);
        applied.set(entry.actionIndex, entry);
      }
    },
  });
  expect(rated).toBe(goal ? 1 : 0);
  expect(game.errors).toEqual([]);
  expect(game.replayOk).toBe(true);
  expect(game.actionSequence).toHaveLength(index + 2);
  if (!batch) throw Error("missing confirmed capture");
  const first = applied.get(index);
  const next = applied.get(index + 1);
  if (!first || !next) throw Error("missing native applied action");
  return { batch, game, first, next };
}

function binding(entry: AiSimulationAppliedActionCapture) {
  const {
    stateBefore,
    stateAfter,
    side,
    legalAction,
    decision,
    input,
    application,
  } = entry;
  expect(side).toBe("corp");
  expect(input.playerView.stateVersion).toBe(stateBefore.stateVersion);
  expect(legalAction.expiresAtStateVersion).toBe(stateBefore.stateVersion);
  expect(stateAfter.stateVersion).toBe(stateBefore.stateVersion + 1);
  const offered = getLegalActions(stateBefore, side).find(
    (a) => a.actionId === legalAction.actionId,
  );
  expect(offered).toMatchObject({
    type: legalAction.type,
    source: legalAction.source,
    expiresAtStateVersion: stateBefore.stateVersion,
    costs: legalAction.costs,
  });
  expect(offered?.payload?.serverId).toBe(legalAction.payload?.serverId);
  expect(
    input.legalActions.some((a) => a.actionId === legalAction.actionId),
  ).toBe(true);
  const plan = decision.decisionDebug?.planFirstDecision;
  if (!plan) throw Error("missing Plan-first receipt");
  expect(plan.stateVersion).toBe(stateBefore.stateVersion);
  expect(plan.executionOrigin.stateVersion).toBe(stateBefore.stateVersion);
  expect(plan.executionOrigin.leafPlanInstanceId).toBe(
    plan.leafExecutorInstanceId,
  );
  expect(plan.executionOrigin.rootPlanInstanceId).toBe(plan.rootPlanInstanceId);
  if (application.kind === "direct") {
    expect(decision.actionId).toBe(legalAction.actionId);
    expect(application.command.actionId).toBe(legalAction.actionId);
    expect(application.command.clientKnownStateVersion).toBe(
      stateBefore.stateVersion,
    );
    const replay = applyAction(stateBefore, application.command);
    if (!replay.ok) throw Error(`native command replay: ${replay.error.code}`);
    expect(hashState(replay.state)).toBe(hashState(stateAfter));
  }
  if (plan.lane === "engine_window") {
    expect(plan.engineWindowAction?.actionId).toBe(legalAction.actionId);
    return plan;
  }
  expect(plan.selectedPlan?.instanceId).toBe(plan.leafExecutorInstanceId);
  expect(plan.selectedStep.planInstanceId).toBe(plan.leafExecutorInstanceId);
  expect(plan.route).toMatchObject({
    planInstanceId: plan.leafExecutorInstanceId,
    stepId: plan.selectedStep.stepId,
    actionId: legalAction.actionId,
    stateVersion: stateBefore.stateVersion,
    purpose: expect.any(String),
  });
  return plan;
}

it("checks the native following click for each midgame plan and the neutral control", () => {
  const reference = run();
  const neutral = run("neutral");
  expect(neutral.game.actionSequence).toEqual(reference.game.actionSequence);
  const equivalent = (applied: AiSimulationAppliedActionCapture) => {
    const plan = binding(applied);
    return {
      origin: plan.executionOrigin,
      step: plan.selectedStep,
      route: plan.route,
      engineWindowAction: plan.engineWindowAction,
    };
  };
  expect(equivalent(neutral.next)).toEqual(equivalent(reference.next));
  const distinct = new Set<string>();
  for (const goal of ["defense", "score", "economy"] as const) {
    const branch = run(goal);
    expect(branch.game.actionSequence.slice(0, index)).toEqual(
      reference.game.actionSequence.slice(0, index),
    );
    expect(hashState(branch.first.stateBefore)).toBe(
      hashState(reference.first.stateBefore),
    );
    expect(hashState(branch.first.stateAfter)).toBe(
      hashState(branch.next.stateBefore),
    );
    expect(branch.game.actionSequence.at(-1)?.stateHashAfter).toBe(
      hashState(branch.next.stateAfter),
    );
    const choice = branch.batch.windows.find((w) => w.index === index)?.domain
      ?.search.strategicChoice;
    if (!choice) throw Error("missing exact strategic choice");
    const chosen = choice.bindings[choice.selected]!;
    expect(choice.options[choice.selected]?.role).toBe(goal);
    expect(chosen.action).toBe(branch.first.legalAction.actionId);
    const head = binding(branch.first);
    const next = binding(branch.next);
    distinct.add(chosen.action);
    expect(choice.version).toBe(branch.first.stateBefore.stateVersion);
    expect(chosen.root).toBe(head.rootPlanInstanceId);
    expect(chosen.plan).toBe(head.leafExecutorInstanceId);
    expect(head.route?.purpose).toBeTruthy();
    expect(branch.first.stateBefore.corp.clicks).toBe(2);
    expect(branch.next.stateBefore.corp.clicks).toBe(1);

    // Check continuation evidence, not a predetermined new move. A fresh
    // legal selection from another plan can be valid after a changed state.
    if (next.leafExecutorInstanceId === head.leafExecutorInstanceId) {
      expect(next.selectedPlan?.dedupeKey).toBe(head.selectedPlan?.dedupeKey);
      expect(
        next.portfolio.find((plan) => plan.instanceId === chosen.plan)
          ?.executionState,
      ).toBe("executor");
      if (goal === "score") {
        expect(branch.next.legalAction.source).toBe(
          branch.first.legalAction.source,
        );
        expect(next.route?.target).toEqual(head.route?.target);
      }
    } else {
      expect(
        next.portfolio.find((plan) => plan.instanceId === chosen.plan)
          ?.executionState,
      ).not.toBe("executor");
    }
  }
  expect(distinct.size).toBe(3);
}, 120000);
