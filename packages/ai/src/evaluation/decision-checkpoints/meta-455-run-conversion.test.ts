import { readCompactReplay } from "../../test-fixtures/compact-input.test-support";
import { expectCurrentPlanBinding } from "../../test-fixtures/current-plan-binding.test-support";
import { bindSyntheticAgendaStealQuotes } from "../../agenda-steal-quotes.test-support";
import { expect, it } from "vitest";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import { resetResidentPlanPortfolioMemory } from "../../plans/resident-plan-portfolio-memory";
import type { AiDecisionInputWithDeckCapabilities } from "../../runtime/ai-decision-input";
import { evaluateRunnerRunTargets } from "../../runner-run-target-evaluation";
import {
  restoreAiRuntimeCheckpoint,
  type AiRuntimeCheckpointV1,
} from "./runtime-checkpoint";

const derezCheckpoint = readCompactReplay(
  new URL(
    "../../../../../data/scenarios/ai-decision-checkpoints/cp-meta-455-r2-g3-d148.json",
    import.meta.url,
  ),
);
const preparationCheckpoint = readCompactReplay(
  new URL(
    "../../../../../data/scenarios/ai-decision-checkpoints/cp-meta-455-r2-g13-d104.json",
    import.meta.url,
  ),
);
const admittedPreparationCheckpoint = readCompactReplay(
  new URL(
    "../../../../../data/scenarios/ai-decision-checkpoints/cp-meta-455-r2-g13-d102.json",
    import.meta.url,
  ),
);

function advancedRemote(input: AiDecisionInputWithDeckCapabilities) {
  const servers = input.playerView.servers.filter((s) =>
    s.root.some((c) => c.advancementCounters === 2),
  );
  expect(servers).toHaveLength(1);
  return servers[0]!.id;
}

function decide(checkpoint: unknown, credits?: number, clicks?: number) {
  const { input, runtime } = structuredClone(checkpoint) as {
    input: AiDecisionInputWithDeckCapabilities;
    runtime: AiRuntimeCheckpointV1;
  };
  if (!input.playerView.run) {
    // Explicit ordinary companions preserve the reserve/preparation boundary.
    // Native last-chance contests spend speculative buffers instead.
    input.playerView.opponent.agendaPoints = 0;
    bindSyntheticAgendaStealQuotes(input, "rd", 0, {});
    bindSyntheticAgendaStealQuotes(input, advancedRemote(input), 0, {});
  }
  if (credits !== undefined) input.playerView.own.credits = credits;
  if (clicks !== undefined) input.playerView.own.clicks = clicks;
  resetResidentPlanPortfolioMemory();
  restoreAiRuntimeCheckpoint(
    input,
    input.ownDeckSnapshot!.deckSnapshotId,
    runtime,
  );
  return { input, decision: chooseAiAction(input) };
}

function expectPreparation(
  { input, decision }: ReturnType<typeof decide>,
  subtype: "wall" | "code_gate",
) {
  const tools = input.playerView.own.rig!.filter((c) => c.definitionId === 150);
  expect(tools).toHaveLength(1);
  const { root, executor, plan, action } = expectCurrentPlanBinding(
    input,
    decision,
    {
      root:
        subtype === "wall"
          ? "runner.pressure_central"
          : "runner.contest_remote",
      target: {
        kind: "server",
        id: subtype === "wall" ? "rd" : advancedRemote(input),
      },
      executor: "runner.rig_and_coverage",
    },
  );
  expect(executor).toMatchObject({
    parentInstanceId: root.instanceId,
    target: { kind: "capability", id: "breaker_" + subtype },
  });
  expect(plan.route).toMatchObject({
    capabilityId: "prepare_breaker_" + subtype,
  });
  expect(action).toMatchObject({
    type: "trigger_ability",
    source: tools[0]!.instanceId,
    costs: [{ clicks: 1, credits: 1 }],
    payload: {
      runnerAbility: "change_icebreaker_subtype",
      selectedSubtype: subtype,
    },
  });
}

function expectFunding(
  { input, decision }: ReturnType<typeof decide>,
  remote: boolean,
) {
  const { root, executor, plan, action } = expectCurrentPlanBinding(
    input,
    decision,
    {
      root: remote ? "runner.contest_remote" : "runner.economy",
      target: remote
        ? { kind: "server", id: advancedRemote(input) }
        : { kind: "capability", id: "runner-portfolio-credit-reserve" },
      executor: "runner.economy",
    },
  );
  if (remote) expect(executor.parentInstanceId).toBe(root.instanceId);
  else expect(executor.instanceId).toBe(root.instanceId);
  expect(plan.route).toMatchObject({
    capabilityId: "gain_general_liquid_credits",
  });
  expect(action).toMatchObject({
    type: "gain_credit",
    source: "basic_action",
    costs: [{ clicks: 1 }],
    payload: { gainCreditsAmount: 1 },
  });
}

it("retains admitted R&D preparation when the remote funding prefix no longer fits", () => {
  const result = decide(admittedPreparationCheckpoint, 3, 2);
  expect(result.input.playerView.own.credits).toBe(3);
  expectPreparation(result, "wall");
});

it("funds the urgent remote while its two-credit prefix and run still fit", () => {
  const { input, decision } = decide(admittedPreparationCheckpoint);
  expect(input.playerView.own.clicks).toBe(4);
  expectFunding({ input, decision }, true);
  const remote = advancedRemote(input);
  const run = input.legalActions.find(
    (a) =>
      a.type === "start_run" &&
      a.source === "basic_action" &&
      a.payload?.serverId === remote,
  )!;
  expect(
    evaluateRunnerRunTargets({ input }).find(
      (target) =>
        target.actionId === run.actionId && target.targetServerId === remote,
    )?.prerunReserveQuote,
  ).toMatchObject({ status: "blocked", creditGap: 2 });
});

it("continues the actual paid HQ access instead of derezzing a zero-rez-cost passed ICE", () => {
  const { input, decision } = decide(derezCheckpoint);
  expect(input.playerView.run).toMatchObject({
    attackedServerId: "hq",
    phase: "movement",
    position: { kind: "server" },
  });
  const ice = input.playerView.servers.find((s) => s.id === "hq")!.ice;
  expect(ice).toHaveLength(1);
  expect(ice[0]).toMatchObject({ rezzed: true, rezCost: 0 });
  expect(input.legalActions).toContainEqual(
    expect.objectContaining({
      type: "trigger_ability",
      payload: expect.objectContaining({
        abilityId: "derez_fully_broken_passed_ice_and_end_run",
        targetIceId: ice[0]!.instanceId,
        paymentAmount: 0,
      }),
    }),
  );
  const { root, executor, plan, action } = expectCurrentPlanBinding(
    input,
    decision,
    {
      root: "runner.pressure_central",
      target: { kind: "server", id: "hq" },
      executor: "runner.convert_run_window",
    },
  );
  expect(executor).toMatchObject({
    parentInstanceId: root.instanceId,
    target: { kind: "window", id: "run:" + input.playerView.run!.runId },
  });
  expect(plan.route).toMatchObject({
    capabilityId: "convert_active_run_window",
  });
  expect(action).toMatchObject({
    type: "continue_run",
    source: "game_rule",
    costs: [],
  });
});

it.each([5, 6])(
  "admits the mode preparation exactly when its current reserve is funded: %i credits",
  (credits) => {
    // Controlled funding contrast, not another historical game state.
    const { input, decision } = decide(preparationCheckpoint, credits);
    const serverId = advancedRemote(input);
    const remote = evaluateRunnerRunTargets({ input }).find(
      (t) => t.targetServerId === serverId,
    )!;
    expect(remote.pathCost).toBe(3);
    const prepare = input.legalActions.find(
      (a) =>
        a.payload?.runnerAbility === "change_icebreaker_subtype" &&
        a.payload.selectedSubtype === "code_gate",
    )!;
    expect(prepare.expiresAtStateVersion).toBe(input.playerView.stateVersion);
    if (credits === 5) {
      expect(remote.prerunReserveQuote?.status).toBe("blocked");
      expect(remote.prerunReserveQuote?.creditGap).toBeGreaterThan(0);
      expect(decision.actionId).not.toBe(prepare.actionId);
    } else {
      expect(remote.prerunReserveQuote?.status).toBe("satisfied");
      expect(remote.prerunReserveQuote?.creditGap).toBe(0);
      expect(decision.actionId).toBe(prepare.actionId);
      expectPreparation({ input, decision }, "code_gate");
    }
    expect(decision.fallbackUsed).toBe(false);
  },
);

it("does not undo a prepared R&D mode for a remote whose reserve is still unfunded", () => {
  const { input, decision } = decide(preparationCheckpoint);
  expect(
    input.playerView.own.rig!.find((c) => c.definitionId === 150)
      ?.selectedSubtype,
  ).toBe("wall");
  expect(input.playerView.own.credits).toBe(3);
  expectFunding({ input, decision }, false);
});
