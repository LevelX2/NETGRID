import { planningCardFactsByDefinitionId } from "@netgrid/cards/planning";
import { afterEach, expect, it } from "vitest";
import { hashState, replayEvents, validateGameState } from "@netgrid/engine";
import { buildEngineDeck } from "@netgrid/decks";
import { RealEngineFixtureBuilder } from "../evaluation/real-engine-fixture-builder";
import { nativeStep } from "../evaluation/decision-checkpoints/terminal-score-horizon.native.test-support";
import {
  buildAiDecisionInput,
  type AiDecisionInputWithDeckCapabilities,
} from "../runtime/ai-decision-input";
import { chooseAiAction } from "../ai-runtime-public-entrypoints";
import { simulateAiGame } from "../simulation";
import { standardSnapshot } from "./rd-express.test-support";
import type { AiSimulationAppliedActionCapture } from "./ai-simulation-config";
import { resetResidentPlanPortfolioMemory } from "../plans/resident-plan-portfolio-memory";

afterEach(() => resetResidentPlanPortfolioMemory());

function play(n: number, from: number, through: number) {
  const runner = standardSnapshot("standard_runner_trq07_a5_1");
  const corp = standardSnapshot("standard_corp_trq16_a6_1");
  const steps: AiSimulationAppliedActionCapture[] = [];
  const result = simulateAiGame({
    replayPolicy: "always",
    seed: "panzer-1213-" + n,
    runnerControllerMode: "current_candidate",
    corpControllerMode: "current_candidate",
    runnerDeck: buildEngineDeck(runner),
    corpDeck: buildEngineDeck(corp),
    runnerDeckMetadata: runner.publicMetadata,
    corpDeckMetadata: corp.publicMetadata,
    maxActions: through + 1,
    diagnosticAppliedActionCapture(c) {
      if (c.side === "runner" && c.input.playerView.stateVersion >= from)
        steps.push(c);
    },
  });
  expect(result.errors).toEqual([]);
  expect(result.replayOk).toBe(true);
  return steps;
}
function assertRoute({
  input,
  decision,
  legalAction,
}: Pick<
  AiSimulationAppliedActionCapture,
  "input" | "decision" | "legalAction"
>) {
  const plan = decision.decisionDebug!.planFirstDecision!;
  expect(decision).toMatchObject({
    actionId: legalAction.actionId,
    timeoutUsed: false,
    fallbackUsed: false,
  });
  expect(plan.selectedStep!.planInstanceId).toBe(plan.leafExecutorInstanceId);
  expect(plan.route).toMatchObject({
    planInstanceId: plan.leafExecutorInstanceId,
    stepId: plan.selectedStep!.stepId,
    actionId: legalAction.actionId,
    stateVersion: input.playerView.stateVersion,
  });
  return plan;
}

it.each([
  [5, 26, 287],
  [6, 103, 224],
] as const)(
  "does not count the same program twice to open a bundle (seed %i)",
  (n, version, definition) => {
    const steps = play(n, version, version + 4);
    const first = steps[0]!;
    const { input, legalAction } = first;
    const event = input.legalActions.find(
      (a) =>
        a.type === "play_event" &&
        a.payload?.actionCapacityRestriction === "program_install_only",
    )!;
    expect(event).toBeDefined();
    const copies = input.playerView.own.gripOrHq.filter(
      (c) => c.definitionId === definition,
    );
    expect(copies).toHaveLength(2);
    for (const copy of copies)
      expect(
        input.legalActions.some(
          (a) => a.type === "install_card" && a.source === copy.instanceId,
        ),
      ).toBe(true);
    expect(legalAction.actionId).not.toBe(event.actionId);
    const plan = assertRoute(first);
    expect(first.stateAfter.runner.grip).toContain(event.source);
    if (n === 5) {
      expect(plan.selectedPlan?.moduleId).toBe("runner.develop_board_and_hand");
      expect(legalAction.type).toBe("install_card");
      expect(copies.map((c) => c.instanceId)).toContain(legalAction.source);
      expect(first.stateAfter.runner.rig.programs).toContain(
        legalAction.source,
      );
    } else {
      expect(plan.selectedPlan?.moduleId).toBe("runner.economy");
      expect(legalAction.type).toBe("gain_credit");
      expect(steps[1]!.legalAction.type).toBe("start_run");
      expect(assertRoute(steps[1]!).selectedPlan?.moduleId).toBe(
        "runner.pressure_central",
      );
    }
  },
);

it("installs two distinct programs and closes rather than consuming another copy", () => {
  const steps = play(25, 25, 30);
  const sequence = steps.slice(0, 4);
  expect(sequence.map((s) => s.legalAction.type)).toEqual([
    "play_event",
    "install_card",
    "install_card",
    "stop_restricted_action_sequence",
  ]);
  const plans = sequence.map(assertRoute);
  for (const plan of plans)
    expect(plan.selectedPlan?.moduleId).toBe("runner.develop_board_and_hand");
  expect(new Set(plans.map((p) => p.leafExecutorInstanceId)).size).toBe(1);
  const installed = sequence
    .slice(1, 3)
    .map(
      (s) =>
        s.input.playerView.own.gripOrHq.find(
          (c) => c.instanceId === s.legalAction.source,
        )!.definitionId,
    );
  expect(installed).toEqual([157, 287]);
  const stop = sequence[3]!;
  const extra = stop.input.playerView.own.gripOrHq.find(
    (c) => c.definitionId === 287,
  )!;
  expect(
    stop.input.legalActions.some(
      (a) => a.type === "install_card" && a.source === extra.instanceId,
    ),
  ).toBe(true);
  expect(stop.stateAfter.runner.grip).toContain(extra.instanceId);
  expect(stop.stateAfter.runner.credits).toBe(3);
  expect(stop.stateAfter.runner.clicks).toBe(
    sequence[0]!.stateBefore.runner.clicks - 1,
  );
  expect(
    steps[4]!.input.legalActions.some((a) => a.type === "gain_credit"),
  ).toBe(true);
});

it("assigns the breaker install to Coverage only outside the program grant", () => {
  const opening = play(25, 25, 25)[0]!;
  const template: AiDecisionInputWithDeckCapabilities = opening.input;
  const decide = (state: typeof opening.stateBefore) => {
    const input = buildAiDecisionInput(state, "runner", {
      difficulty: template.difficulty,
      ownDeckSnapshot: template.ownDeckSnapshot!,
    });
    const decision = chooseAiAction(input);
    const legalAction = input.legalActions.find(
      (a) => a.actionId === decision.actionId,
    )!;
    const plan = assertRoute({ input, decision, legalAction });
    return { input, decision, legalAction, plan };
  };
  // Same affordable Wizard's Book and unrevealed ICE in both windows.
  const offerBreaker = (state: typeof opening.stateBefore) => {
    RealEngineFixtureBuilder.forState(state)
      .withRunnerCardInGrip(285)
      .withRunnerCredits(10)
      .withCorpIceOnServer("hq", 73);
    expect(validateGameState(state).ok).toBe(true);
    return state;
  };
  const bookDispositions = ({ input, plan }: ReturnType<typeof decide>) => {
    const book = input.playerView.own.gripOrHq.find(
      (c) => c.definitionId === 285,
    )!;
    const install = input.legalActions.find(
      (a) => a.type === "install_card" && a.source === book.instanceId,
    )!;
    expect(install).toBeDefined();
    return plan.dispositions.filter((d) => d.actionId === install.actionId);
  };
  resetResidentPlanPortfolioMemory();
  const ordinary = decide(offerBreaker(structuredClone(opening.stateBefore)));
  expect(bookDispositions(ordinary)).toMatchObject([
    {
      ownerModuleId: "runner.rig_and_coverage",
      evidenceCode:
        "runner_coverage_install_deferred_for_current_preparation_phase",
    },
  ]);

  resetResidentPlanPortfolioMemory();
  const entry = decide(opening.stateBefore);
  expect(entry.legalAction.type).toBe("play_event");
  const start = offerBreaker(
    nativeStep(
      opening.stateBefore,
      entry.legalAction,
      entry.decision.selectedChoices,
    ),
  );
  let state = start;
  for (const type of [
    "install_card",
    "install_card",
    "stop_restricted_action_sequence",
  ]) {
    const step = decide(state);
    expect(step.legalAction.type).toBe(type);
    expect(step.plan.selectedPlan?.moduleId).toBe(
      "runner.develop_board_and_hand",
    );
    expect(step.plan.leafExecutorInstanceId).toBe(
      entry.plan.leafExecutorInstanceId,
    );
    expect(bookDispositions(step)).toMatchObject([
      {
        ownerModuleId: "runner.develop_board_and_hand",
        evidenceCode:
          "runner_restricted_program_sequence_action_not_next_committed_target",
      },
    ]);
    state = nativeStep(state, step.legalAction, step.decision.selectedChoices);
  }
  expect(
    replayEvents(start, state.eventLog.slice(start.eventLog.length)),
  ).toMatchObject({ ok: true, actualFinalStateHash: hashState(state) });
});

it("assigns an unused defense install only to Development during the committed sequence", () => {
  const start = play(25, 25, 25)[0]!;
  resetResidentPlanPortfolioMemory();
  // Controlled variation of the real hand. Joan of Arc is legal in both windows.
  let state = start.stateBefore;
  RealEngineFixtureBuilder.forState(state).withRunnerCardInGrip(250);
  const template: AiDecisionInputWithDeckCapabilities = start.input;
  let executor: string | undefined;
  for (const type of [
    "play_event",
    "install_card",
    "install_card",
    "stop_restricted_action_sequence",
  ]) {
    const input = buildAiDecisionInput(state, "runner", {
      difficulty: template.difficulty,
      ownDeckSnapshot: template.ownDeckSnapshot!,
    });
    const card = input.playerView.own.gripOrHq.find(
      (c) => c.definitionId === 250,
    )!;
    const alternative = input.legalActions.find(
      (a) =>
        a.type === "install_card" &&
        a.source === card.instanceId &&
        a.payload?.runnerProgramTrashBeforeInstall !== true,
    )!;
    expect(alternative).toBeDefined();
    const decision = chooseAiAction(input);
    const legalAction = input.legalActions.find(
      (a) => a.actionId === decision.actionId,
    )!;
    expect(legalAction.type).toBe(type);
    const plan = assertRoute({ input, decision, legalAction });
    expect(plan.selectedPlan?.moduleId).toBe("runner.develop_board_and_hand");
    if (type === "play_event") executor = plan.leafExecutorInstanceId;
    expect(plan.leafExecutorInstanceId).toBe(executor);
    const rejected = plan.dispositions.filter(
      (d) => d.actionId === alternative.actionId,
    );
    expect(rejected).toHaveLength(1);
    expect(rejected[0]).toMatchObject(
      type === "play_event"
        ? {
            ownerModuleId: "runner.defense_and_recovery",
            evidenceCode:
              "runner_defense_support_install_deferred_no_current_need_or_constraint",
          }
        : {
            ownerModuleId: "runner.develop_board_and_hand",
            evidenceCode:
              "runner_restricted_program_sequence_action_not_next_committed_target",
          },
    );
    state = nativeStep(state, legalAction, decision.selectedChoices);
    expect(state.runner.grip).toContain(card.instanceId);
  }
  expect(state.runner.clicks).toBe(2);
  expect(
    state.runner.rig.programs.map(
      (id) => state.cardInstances[id]!.definitionId,
    ),
  ).toEqual([157, 287]);
});

it.each(["duplicate", "last legal MU"] as const)(
  "does not revoke the exact restricted install for %s",
  (variation) => {
    const opening = play(25, 25, 30);
    resetResidentPlanPortfolioMemory();
    const template: AiDecisionInputWithDeckCapabilities = opening[0]!.input;
    let state = opening[0]!.stateBefore;
    const decide = () => {
      const input = buildAiDecisionInput(state, "runner", {
        difficulty: template.difficulty,
        ownDeckSnapshot: template.ownDeckSnapshot!,
      });
      const decision = chooseAiAction(input);
      const legalAction = input.legalActions.find(
        (action) => action.actionId === decision.actionId,
      )!;
      return { input, decision, legalAction };
    };
    const entry = decide();
    expect(entry.legalAction.type).toBe("play_event");
    const executor = assertRoute(entry).leafExecutorInstanceId;
    state = nativeStep(
      state,
      entry.legalAction,
      entry.decision.selectedChoices,
    );
    const first = decide();
    expect(first.legalAction.type).toBe("install_card");
    state = nativeStep(
      state,
      first.legalAction,
      first.decision.selectedChoices,
    );
    const target = opening[2]!.legalAction.source;
    const targetCard = state.cardInstances[target]!;
    const memoryCost =
      planningCardFactsByDefinitionId(targetCard.definitionId)?.memoryCost ?? 0;
    if (variation === "duplicate") {
      const spare = state.runner.grip.find(
        (id) =>
          id !== target &&
          state.cardInstances[id]?.definitionId === targetCard.definitionId,
      )!;
      expect(spare).toBeDefined();
      state.runner.grip = state.runner.grip.filter((id) => id !== spare);
      state.runner.rig.programs.push(spare);
      state.runner.memoryUsed += memoryCost;
      state.cardInstances[spare] = {
        ...state.cardInstances[spare]!,
        zone: { side: "runner", zone: "rig" },
        faceup: true,
        rezzed: true,
      };
    } else {
      expect(memoryCost).toBeGreaterThan(0);
      // Controlled current-position change after a feasible preflight.
      state.runner.memoryLimit = state.runner.memoryUsed + memoryCost;
    }
    const next = decide();
    expect(next.legalAction).toMatchObject({
      type: "install_card",
      source: target,
    });
    expect(assertRoute(next).leafExecutorInstanceId).toBe(executor);
    state = nativeStep(state, next.legalAction, next.decision.selectedChoices);
    const stop = decide();
    expect(stop.legalAction.type).toBe("stop_restricted_action_sequence");
    expect(assertRoute(stop).leafExecutorInstanceId).toBe(executor);
  },
);
