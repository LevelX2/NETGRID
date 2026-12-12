import { expectCurrentPlanBinding } from "../../test-fixtures/current-plan-binding.test-support";
import { readFileSync } from "node:fs";
import { expect, it } from "vitest";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import { evaluateRunnerRunTargets } from "../../runner-run-target-evaluation";
import type { AiDecisionInputWithDeckCapabilities } from "../../runtime/ai-decision-input";
import { corpVoluntaryDrawLeavesUnsafeMandatoryHorizon } from "../../runtime/corp-draw-admission";
import { buildActionSemanticCandidates } from "../../action-semantic-candidate";
import { corpDrawHorizonPreservationSignals } from "../../corp/hand-management/hand-draw-horizon";
import {
  assessKnownRezzedIcePath,
  runnerRunPathCreditBudgetWithVisiblePools,
  runnerKnownPathAssessmentIsCostNoAccess,
} from "../../visible-run-analysis";
import {
  restoreAiRuntimeCheckpoint,
  type AiRuntimeCheckpointV1,
} from "./runtime-checkpoint";

function restoredInput(name: string) {
  const { input, runtime } = JSON.parse(
    readFileSync(
      new URL(
        `../../../../../data/scenarios/ai-decision-checkpoints/cp-meta-434-r4-${name}.json`,
        import.meta.url,
      ),
      "utf8",
    ),
  ) as {
    input: AiDecisionInputWithDeckCapabilities;
    runtime: AiRuntimeCheckpointV1;
  };
  restoreAiRuntimeCheckpoint(
    input,
    input.ownDeckSnapshot!.deckSnapshotId,
    runtime,
  );
  return input;
}

it("classifies an unaffordable next-ICE lock break as funding rather than missing coverage", () => {
  const input = restoredInput("g31-d346");
  const rig = input.playerView.own.rig;
  if (!rig) throw Error("checkpoint must include the installed breaker");
  const server = input.playerView.servers.find((s) => s.id === "r1")!;
  const assessment = assessKnownRezzedIcePath(
    server.ice,
    rig,
    runnerRunPathCreditBudgetWithVisiblePools(10, rig),
    server.root,
  );
  expect(runnerKnownPathAssessmentIsCostNoAccess(assessment)).toBe(true);
  expect(assessment.knownPathBlockedByMissingCoverage).not.toBe(true);
  const funded = assessKnownRezzedIcePath(
    server.ice,
    rig,
    runnerRunPathCreditBudgetWithVisiblePools(22, rig),
    server.root,
  );
  expect(funded).toMatchObject({
    canReachAccess: true,
    visibleBreakCost: 20,
    creditsAfterPath: 2,
  });
});

it.each([true, false])(
  "binds the sufficient bank payout to the contest parent with an unsafe loan available: %s",
  (loanAvailable) => {
    const input = restoredInput("g31-d346");
    const loanIds = new Set(
      input.playerView.own.gripOrHq
        .filter((c) => c.definitionId === 380)
        .map((c) => c.instanceId),
    );
    const loans = input.legalActions.filter(
      (a) =>
        a.type === "install_card" &&
        a.source !== undefined &&
        loanIds.has(a.source),
    );
    expect(loans.length).toBeGreaterThan(0);
    if (!loanAvailable)
      input.legalActions = input.legalActions.filter((a) => !loans.includes(a));
    expect(input.legalActions.some((a) => loans.includes(a))).toBe(
      loanAvailable,
    );
    const result = chooseAiAction(input);
    const { root, executor, action, portfolio } = expectCurrentPlanBinding(
      input,
      result,
      {
        root: "runner.contest_remote",
        target: { kind: "server", id: "r1" },
        executor: "runner.credit_bank",
      },
    );
    const broker = input.playerView.own.rig!.find(
      (c) => c.instanceId === action.source,
    )!;
    expect(broker).toMatchObject({ definitionId: 366, counters: { bit: 12 } });
    expect(action).toMatchObject({
      type: "activated_card_ability",
      costs: [{ clicks: 1 }],
      payload: {
        cardId: broker.instanceId,
        hostedCreditTakeMode: "all",
        hostedCreditTakeAmount: 12,
        gainCreditsAmount: 12,
      },
    });
    expect(executor).toMatchObject({
      parentInstanceId: root.instanceId,
      target: { kind: "bank", id: broker.instanceId },
    });
    expect(
      portfolio.instances
        .filter(
          (p) =>
            p.parentNeedId === "run-support:remote:r1" &&
            p.moduleId === "runner.credit_bank",
        )
        .map((p) => p.instanceId),
    ).toEqual([executor.instanceId]);
    if (loanAvailable) {
      const target = evaluateRunnerRunTargets({ input }).find(
        (candidate) =>
          candidate.targetServerId === "r1" &&
          candidate.runActionProjection.sourceKind === "basic_action",
      )!;
      expect(target.pathCost).toBe(12);
      const funded = structuredClone(input);
      funded.playerView.own.credits += 12;
      const wholePath = evaluateRunnerRunTargets({ input: funded }).find(
        (candidate) => candidate.actionId === target.actionId,
      )!;
      // The full budget also pays Neural Blade's previously omitted damage
      // break. Loan still fails its ten-credit exit reserve; bank owns support.
      expect(wholePath).toMatchObject({ pathCost: 20, creditsAfterRun: 2 });
    }
  },
);

it("replenishes empty R&D through the Engine-quoted shuffle and draw route", () => {
  const input = restoredInput("g34-d436");
  const action = input.legalActions.find(
    (a) => a.payload?.abilityId === "hq_archives_shuffle_draw",
  )!;
  expect(action).toMatchObject({
    costs: [{ clicks: 1 }],
    payload: {
      corpZoneTransitionProjectionActionId: action.actionId,
      corpZoneTransitionProjectionKind: "shuffle_hq_archives_into_rd_then_draw",
      drawCardsAmount: 5,
    },
  });
  expect(chooseAiAction(input)).toMatchObject({
    actionId: action.actionId,
    fallbackUsed: false,
    decisionDebug: {
      planFirstDecision: {
        route: {
          actionId: action.actionId,
          stateVersion: input.playerView.stateVersion,
        },
      },
    },
  });
});

it.each([
  "safe_deck",
  "insufficient_replenishment",
  "unknown_quote",
  "hand_overflow",
  "stale_action",
  "wrong_timing",
] as const)(
  "does not certify draw-horizon preservation with %s",
  (boundary) => {
    const input = restoredInput("g34-d436");
    const action = input.legalActions.find(
      (offer) => offer.payload?.abilityId === "hq_archives_shuffle_draw",
    )!;
    const candidates = () =>
      buildActionSemanticCandidates({ legalActions: [action] });
    expect(
      corpDrawHorizonPreservationSignals(input, candidates(), 0),
    ).toMatchObject([{ priorityClass: "P2" }]);
    if (boundary === "safe_deck") input.playerView.own.stackOrRdCount = 3;
    if (boundary === "insufficient_replenishment") {
      input.playerView.corpMandatoryBaseDrawQuote!.baseCount = 2;
      input.playerView.corpMandatoryGrossDrawCount = 2;
      action.payload!.corpZoneTransitionProjectionArchivesCardsRecycledBeforeDrawCount = 0;
      action.payload!.corpZoneTransitionProjectionNetRdDelta = 1;
      action.payload!.corpZoneTransitionProjectionMandatoryBaseDrawCountAfter = 2;
      action.payload!.corpZoneTransitionProjectionMandatoryGrossDrawCountAfter = 2;
    }
    if (boundary === "unknown_quote")
      delete action.payload!.corpZoneTransitionProjectionNetRdDelta;
    if (boundary === "hand_overflow") input.playerView.own.maxHandSize = 4;
    if (boundary === "stale_action") action.expiresAtStateVersion -= 1;
    if (boundary === "wrong_timing") action.timingPoint = "game.checkpoint";
    expect(
      corpDrawHorizonPreservationSignals(input, candidates(), 0),
    ).toHaveLength(0);
  },
);

it("retains missing coverage when the required breaker really is absent", () => {
  const input = restoredInput("g31-d346");
  const server = input.playerView.servers.find((s) => s.id === "r1")!;
  const assessment = assessKnownRezzedIcePath(server.ice, [], 100, server.root);
  expect(assessment.knownPathBlockedByMissingCoverage).toBe(true);
  expect(runnerKnownPathAssessmentIsCostNoAccess(assessment)).toBe(false);
});

it.each([4, 6])(
  "retains the funding cause when both source and future breaks exceed %i credits",
  (credits) => {
    const input = restoredInput("g31-d346");
    const server = input.playerView.servers.find((s) => s.id === "r1")!;
    const rig = input.playerView.own.rig;
    if (!rig) throw Error("checkpoint must include the installed breaker");
    const assessment = assessKnownRezzedIcePath(
      server.ice,
      rig,
      runnerRunPathCreditBudgetWithVisiblePools(credits, rig),
      server.root,
    );
    expect(runnerKnownPathAssessmentIsCostNoAccess(assessment)).toBe(true);
    expect(assessment.knownPathBlockedByMissingCoverage).not.toBe(true);
  },
);

it.each([
  [0, -25, false],
  [0, -2, true],
  [3, 1, true],
  [4, 1, false],
  [0, 0, true],
] as const)(
  "checks the signed deck change from %i with consumption %i",
  (before, consumption, unsafe) => {
    expect(
      corpVoluntaryDrawLeavesUnsafeMandatoryHorizon({
        remainingDeckCardsBeforeDraw: before,
        netDeckConsumption: consumption,
        terminalNeedBeforeMandatoryDraw: false,
      }),
    ).toBe(unsafe);
  },
);

it("uses the paid-for break to preserve the bound hand floor despite an unaffordable access path", () => {
  const input = restoredInput("g39-d94");
  const action = input.legalActions.find(
    (a) => a.type === "break_subroutine" && a.payload?.subroutineIndex === 0,
  )!;
  const {
    root,
    executor,
    action: chosen,
    plan,
  } = expectCurrentPlanBinding(input, chooseAiAction(input), {
    root: "runner.pressure_central",
    target: { kind: "server", id: "hq" },
    executor: "runner.convert_run_window",
  });
  const run = input.playerView.run!;
  expect(run.attackedServerId).toBe("hq");
  expect(executor).toMatchObject({
    parentInstanceId: root.instanceId,
    target: { kind: "window", id: "run:" + run.runId },
  });
  expect(plan).toMatchObject({
    selectedStep: { parentInstanceId: root.instanceId },
    route: { capabilityId: "convert_active_run_window" },
  });
  expect(chosen.actionId).toBe(action.actionId);
  const ice = run.encounteredIce!;
  expect(ice.definitionId).toBe(470);
  expect(chosen).toMatchObject({
    type: "break_subroutine",
    costs: [{ credits: 2 }],
    payload: {
      iceId: ice.instanceId,
      breakerId: chosen.source,
      subroutineIndex: 0,
    },
  });
});

it("does not waive the future-path guard for a damage break above the hand floor", () => {
  const input = restoredInput("g39-d94");
  input.playerView.own.gripOrHq.push({
    ...input.playerView.own.gripOrHq[0]!,
    instanceId: "hand-floor-boundary",
  });
  const action = input.legalActions.find((a) => a.type === "continue_run")!;
  expect(chooseAiAction(input)).toMatchObject({
    actionId: action.actionId,
    fallbackUsed: false,
  });
});
