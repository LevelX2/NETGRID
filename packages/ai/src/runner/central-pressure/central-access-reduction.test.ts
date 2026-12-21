import { reconstructBeliefState } from "../../belief-state";
import { createGameAfterSetup } from "@netgrid/engine";
import { DEMO_DECKS } from "@netgrid/shared";
import {
  moveCorpCardToHq,
  moveRunnerCardToGrip,
} from "../../../../engine/src/test-fixtures/mechanic-smoke-fixtures";
import { afterEach, expect, it } from "vitest";
import type { AiDecisionInput } from "@netgrid/shared";
import snapshots from "../../test-fixtures/runner-hq-0141ab70.json";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import { evaluateRunnerRunTargets } from "../../runner-run-target-evaluation";
import { resetResidentPlanPortfolioMemory } from "../../plans/resident-plan-portfolio-memory";
import {
  corpDeck,
  toRunnerTurnFromCorpMain,
  runnerPosition,
  run,
  apply,
  offer,
  assertReplay,
  finishRun,
} from "../../../../../tests/maintenance-window/one-at-a-time/fixture";
import { nativeInput } from "../../../../../tests/maintenance-window/final-support/fixture";
import { evaluateKnownCentralAccessPayoff } from "../../known-central-access-payoff";

afterEach(resetResidentPlanPortfolioMemory);
// Runner-only inputs rebuilt from the VPS journal immediately before both repeats.
const inputs = snapshots as unknown as AiDecisionInput[];
it.each([154, 175])(
  "does not spend the whole pool to skip the HQ card at v%i",
  (version) => {
    const input = structuredClone(
      inputs.find((i) => i.playerView.stateVersion === version)!,
    );
    const target = evaluateRunnerRunTargets({ input }).find(
      (t) => t.targetServerId === "hq",
    )!;
    const decision = chooseAiAction(input);
    const plan = decision.decisionDebug?.planFirstDecision;
    expect(target.pathCost).toBe(4);
    expect(target.hqAccess).toMatchObject({
      accessDepth: 0,
      informationChance: 0,
    });
    expect(target.knownAccessState).toBe("known_no_current_payoff");
    expect(decision.actionId).not.toBe(target.actionId);
    expect(plan?.dispositions).toContainEqual(
      expect.objectContaining({
        actionId: target.actionId,
        ownerModuleId: "runner.pressure_central",
      }),
    );
    expect(plan?.selectedPlan).toBeDefined();
    expect(plan?.route).toMatchObject({
      actionId: decision.actionId,
      stateVersion: version,
      stepId: plan?.selectedStep.stepId,
      planInstanceId: plan?.selectedPlan?.instanceId,
    });
    expect(plan?.selectedStep?.planInstanceId).toBe(
      plan?.selectedPlan?.instanceId,
    );
    expect(decision).toMatchObject({ fallbackUsed: false, timeoutUsed: false });
  },
);

it.each(["hq", "rd"] as const)(
  "prices the installed target separately from the skipped %s access",
  (server) => {
    const f = runnerPosition(server, 0, 0, true);
    f.state.runner.credits = 3;
    const input = nativeInput(f.state, "runner");
    const target = evaluateRunnerRunTargets({ input }).find(
      (t) =>
        t.targetServerId === server &&
        t.runActionProjection.sourceKind === "basic_action",
    )!;
    expect(target.accessPayoff).toBe("trash_affordable");
    expect(target.accessFacts.trashBudget).toBe(3);
    // Controlled entry into the access window. The AI owns the actual trash decision.
    let state = run(f);
    state = apply(
      state,
      offer(state, "runner", (a) => a.type === "access_card"),
    );
    const choice = chooseAiAction(nativeInput(state, "runner"));
    const action = offer(
      state,
      "runner",
      (a) => a.actionId === choice.actionId,
    );
    expect(action.type).toBe("trash_accessed_card");
    state = finishRun(apply(state, action));
    expect(state.runner.credits).toBe(0);
    expect(state.corp.archives).toContain(f.roots[0]);
    assertReplay(f.state, state);
  },
);
it("retains a real second R&D slot and skips the first", () => {
  const f = runnerPosition("rd", 0, 1, true);
  f.state.runner.credits = 0;
  const input = nativeInput(f.state, "runner");
  expect(input.playerView.own.runnerRdAccessBonus).toBe(1);
  expect(
    evaluateKnownCentralAccessPayoff(input, "rd").knownNoCurrentPayoff,
  ).toBe(false);
  const belief = reconstructBeliefState(input);
  for (const sequence of [
    [588, 596],
    [596, 588],
  ]) {
    const memory = {
      ...belief.runnerOpponentModel!.rndTopFreshness,
      knownToRunner: true,
      freshness: "stale_known_same_top" as const,
      knownSequenceDefinitionIds: sequence,
      knownTopDefinitionId: sequence[0]!,
      knownTopIsAgenda: sequence[0] === 588,
    };
    const payoff = evaluateKnownCentralAccessPayoff(input, "rd", {
      ...belief,
      runnerOpponentModel: {
        ...belief.runnerOpponentModel!,
        rndTopFreshness: memory,
      },
      rndTopFreshness: memory,
    });
    expect(payoff.payoff === "agenda").toBe(sequence[1] === 588);
  }
  const start = run(f);
  const state = apply(
    start,
    offer(start, "runner", (a) => a.type === "access_card"),
  );
  expect(
    state.run?.breach?.queue
      .filter((c) => c.zone === "rd")
      .map((c) => c.status),
  ).toEqual(["skipped", "pending"]);
  assertReplay(f.state, state);
});
it.each([2, 3])(
  "prices HQ removal with %i pool credits after ICE",
  (creditsAfterPath) => {
    const input = structuredClone(inputs[0]!);
    const payoff = evaluateKnownCentralAccessPayoff(input, "hq", undefined, {
      creditsAfterPath,
      visibleBreakCost: 4,
      economyReserve: 2,
      minimumCreditFloor: 0,
    });
    expect(payoff.payoff).toBe(
      creditsAfterPath < 3 ? "known_low_value" : "trash_affordable",
    );
    expect(payoff.hqAccess?.accessDepth).toBe(0);
  },
);
it("keeps the agenda chance for one remaining random HQ access", () => {
  const input = structuredClone(inputs[0]!);
  const payoff = evaluateKnownCentralAccessPayoff(input, "hq", undefined, {
    baseAccessDepth: 2,
    creditsAfterPath: 0,
    visibleBreakCost: 4,
    economyReserve: 2,
    minimumCreditFloor: 0,
  });
  expect(payoff.hqAccess?.accessDepth).toBe(1);
  expect(payoff.payoff).toBe("agenda");
});
it("does not infer an active reduction from a hidden or inactive root", () => {
  for (const card of [
    { instanceId: "ct9", known: false },
    {
      ...inputs[0]!.playerView.servers.find((s) => s.id === "hq")!.root[0]!,
      maintenance: true as const,
    },
  ]) {
    const input = structuredClone(inputs[0]!);
    input.playerView.servers.find((s) => s.id === "hq")!.root = [card];
    expect(evaluateKnownCentralAccessPayoff(input, "hq").payoff).toBe("agenda");
  }
});
it("keeps the offered credit replacement when ordinary HQ access is lost", () => {
  let state = createGameAfterSetup({
    seed: "access-replacement",
    corpDeck,
    runnerDeck: {
      ...DEMO_DECKS.demo_runner_001,
      cards: [...DEMO_DECKS.demo_runner_001.cards, { id: 681, quantity: 1 }],
    },
  });
  state = apply(
    state,
    offer(state, "corp", (a) => a.type === "mandatory_draw"),
  );
  const root = moveCorpCardToHq(state, 131);
  state = apply(
    state,
    offer(
      state,
      "corp",
      (a) =>
        a.type === "install_card" &&
        a.source === root &&
        a.payload?.serverId === "hq",
    ),
  );
  state = apply(
    state,
    offer(state, "corp", (a) => a.type === "rez_card" && a.source === root),
  );
  state = toRunnerTurnFromCorpMain(state);
  moveRunnerCardToGrip(state, 681);
  state.runner.credits = 1;
  const targets = evaluateRunnerRunTargets({
    input: nativeInput(state, "runner"),
  }).filter((t) => t.targetServerId === "hq");
  expect(
    targets.find((t) => t.runActionProjection.sourceKind === "basic_action")
      ?.knownAccessState,
  ).toBe("known_no_current_payoff");
  expect(
    targets.find(
      (t) =>
        t.runActionProjection.accessReplacement ===
        "optional_runner_gain_credits",
    )?.accessPayoff,
  ).toBe("access_bonus");
});
