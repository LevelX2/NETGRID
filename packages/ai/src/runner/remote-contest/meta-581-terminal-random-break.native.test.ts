import { readFileSync } from "node:fs";
import { afterEach, expect, it } from "vitest";
import { applyAction, hashGameState, validateGameState } from "@netgrid/engine";
import type { GameState, RandomDrawRecord } from "@netgrid/shared";
import { isRemoteServerId } from "@netgrid/shared";
import { createRandomDraw } from "../../../../engine/src/game/state/draw-random";
import { removeFromAllZones } from "../../../../engine/src/game/state/zone-mutation";
import { publicInstallationOf } from "../../../../engine/src/game/state/public-installation";
import { RealEngineFixtureBuilder } from "../../evaluation/real-engine-fixture-builder";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import { buildActionSemanticCandidates } from "../../action-semantic-candidate";
import {
  restoreAiRuntimeCheckpoint,
  type AiRuntimeCheckpointV1,
} from "../../evaluation/decision-checkpoints/runtime-checkpoint";
import {
  resetResidentPlanPortfolioMemory,
  residentPlanPortfolioSnapshot,
} from "../../plans/resident-plan-portfolio-memory";
import {
  buildAiDecisionInput,
  type AiDecisionInputWithDeckCapabilities,
} from "../../runtime/ai-decision-input";
import { evaluateRunnerRunTargets } from "../../runner-run-target-evaluation";
import { terminalRandomBreakRescueForRun } from "./remote-contest-random-break-rescue";

function fixture() {
  return JSON.parse(
    readFileSync(
      new URL(
        "../../runtime/test-fixtures/meta581-r4-g34-d408-terminal.json",
        import.meta.url,
      ),
      "utf8",
    ),
  ) as {
    state: GameState;
    runner: {
      input: AiDecisionInputWithDeckCapabilities;
      runtime: AiRuntimeCheckpointV1;
    };
  };
}
function position(modify?: (state: GameState) => void, seed?: string) {
  const f = fixture();
  if (seed !== undefined) f.state.seed = seed;
  modify?.(f.state);
  const validation = validateGameState(f.state);
  if (!validation.ok) throw Error(JSON.stringify(validation.errors));
  const input = current(f, f.state);
  restoreAiRuntimeCheckpoint(
    input,
    input.ownDeckSnapshot!.deckSnapshotId,
    f.runner.runtime,
  );
  return { f, input };
}
function current(f: ReturnType<typeof fixture>, state: GameState) {
  return buildAiDecisionInput(state, "runner", {
    difficulty: f.runner.input.difficulty,
    profileId: f.runner.input.profileId,
    ownDeckSnapshot: f.runner.input.ownDeckSnapshot!,
  });
}
function evaluation(input: AiDecisionInputWithDeckCapabilities) {
  const server = input.playerView.servers.find(
    (s) => isRemoteServerId(s.id) && s.root.length > 0,
  )!;
  expect(server).toBeDefined();
  return evaluateRunnerRunTargets({
    input,
    actionCandidates: buildActionSemanticCandidates(input),
    deckCapabilities: input.ownDeckCapabilities!,
    strategicIntent: input.ownRunnerStrategicIntent!,
  }).find((e) => e.targetServerId === server.id)!;
}

afterEach(resetResidentPlanPortfolioMemory);
function play(seed?: string) {
  resetResidentPlanPortfolioMemory();
  const { f, input: first } = position(undefined, seed);
  const rescue = terminalRandomBreakRescueForRun(first, evaluation(first))!;
  expect(rescue).toBeDefined();
  let state = f.state;
  const nativeTargets = state.corp.servers.find((s) => s.id === rescue.serverId)!.ice.filter(
    (id) => publicInstallationOf(state, id) === rescue.targetIceInstanceId,
  );
  expect(nativeTargets).toHaveLength(1);
  const nativeTarget = nativeTargets[0]!;
  const initial = structuredClone(state);
  let rootId: string | undefined, draw: RandomDrawRecord | undefined;
  const steps: {
    type: string;
    after: string;
    command: Parameters<typeof applyAction>[1];
  }[] = [];
  for (let n = 0; n < 18 && !state.winner; n++) {
    const input = n === 0 ? first : current(f, state);
    const unchanged = JSON.stringify(input),
      decision = chooseAiAction(input);
    expect(JSON.stringify(input)).toBe(unchanged);
    expect(decision.fallbackUsed || decision.timeoutUsed).toBe(false);
    const action = input.legalActions.find(
      (a) => a.actionId === decision.actionId,
    )!;
    expect(action).toBeDefined();
    const plan = decision.decisionDebug!.planFirstDecision!;
    if (n === 0) {
      expect(action).toMatchObject({
        type: "start_run",
        payload: { serverId: rescue.serverId },
      });
      rootId = plan.rootPlanInstanceId;
      expect(
        residentPlanPortfolioSnapshot(input)!.instances.find(
          (p) => p.instanceId === rootId,
        )?.moduleId,
      ).toBe("runner.contest_remote");
    }
    if (action.type === "break_subroutine") {
      const target = input.playerView.servers
        .find((s) => s.id === rescue.serverId)!
        .ice.find((c) => c.instanceId === rescue.targetIceInstanceId)!;
      const stopIndex = target.effectiveRunQuote!.subroutines.findIndex(
        (s) => s.id === rescue.targetSubroutineId,
      );
      expect(stopIndex).toBeGreaterThanOrEqual(0);
      expect(target.effectiveRunQuote!.subroutines[stopIndex]!.type).toBe(
        "end_the_run",
      );
      expect(action.source).toBe(rescue.breakerInstanceId);
      expect(action.payload?.subroutineIndex).toBe(stopIndex);
      expect(state.run?.encounteredIceId).toBe(nativeTarget);
      expect(publicInstallationOf(state, nativeTarget)).toBe(rescue.targetIceInstanceId);
      expect(action.payload?.iceId).toBe(rescue.targetIceInstanceId);
      expect(plan.rootPlanInstanceId).toBe(rootId);
      expect(plan.assessmentEvidenceCodes).toContain(
        "plan_action_assessment_evidence:runner_bound_terminal_random_break_last_chance",
      );
    }
    const command = {
      matchId: state.matchId,
      side: "runner" as const,
      actionId: action.actionId,
      clientKnownStateVersion: state.stateVersion,
      ...(decision.selectedChoices
        ? { selectedChoices: decision.selectedChoices }
        : {}),
    };
    const result = applyAction(state, command);
    if (!result.ok) throw Error(result.error.message);
    if (action.type === "break_subroutine") {
      const dice = result.state.randomDrawRecords
        .slice(state.randomDrawRecords.length)
        .filter((r) => r.purpose[0] === 20);
      expect(dice).toHaveLength(1);
      draw = dice[0]!;
      const roll = Math.floor(draw.value * 6) + 1;
      expect(result.event.publicPayload).toMatchObject({
        randomBreakOutcomeRoll: roll,
        randomBreakOutcomeSuccess: roll >= 4,
        randomBreakOutcomeDamageAmount: roll >= 4 ? 0 : roll,
      });
    }
    state = result.state;
    steps.push({ type: action.type, after: hashGameState(state), command });
  }
  expect(draw).toBeDefined();
  expect(steps.filter((s) => s.type === "break_subroutine")).toHaveLength(1);
  const success = Math.floor(draw!.value * 6) + 1 >= 4;
  expect(state.winner).toBe(success ? "runner" : "corp");
  let replay = initial;
  for (const step of steps) {
    const result = applyAction(replay, step.command);
    if (!result.ok) throw Error(result.error.message);
    replay = result.state;
    expect(hashGameState(replay)).toBe(step.after);
  }
  expect(hashGameState(replay)).toBe(hashGameState(state));
  return { winner: state.winner, draw: draw!, success };
}

it("attempts the bound last chance under the original seed and follows the current deterministic die", () => {
  play();
}, 30000);
it("covers real success and backfire with two Engine-bound dice controls", () => {
  const probe = play();
  for (const success of [false, true]) {
    let seed: string | undefined;
    for (let n = 0; n < 128; n++) {
      const candidate = `terminal-break-native-control-${n}`;
      const draw = createRandomDraw(
        candidate,
        probe.draw.purpose,
        probe.draw.counter,
        "engine",
      );
      if (Math.floor(draw.value * 6) + 1 >= 4 === success) {
        seed = candidate;
        break;
      }
    }
    if (seed === undefined)
      throw Error(
        "No current deterministic seed for the requested native dice branch",
      );
    const result = play(seed);
    expect(result.success).toBe(success);
    expect(result.draw.value).toBe(
      createRandomDraw(seed, probe.draw.purpose, probe.draw.counter, "engine")
        .value,
    );
  }
}, 30000);

it.each([
  "nonterminal",
  "stack",
  "hand",
  "tag",
  "unknown-ice",
  "positive-damage",
  "two-stops",
  "unfunded",
  "stale-action",
  "stable-answer",
  "alternative-recovery-action",
  "missing-rig-fact",
] as const)("does not admit a last-chance override for %s", (kind) => {
  const positive = position(),
    baseline = evaluation(positive.input);
  const proof = terminalRandomBreakRescueForRun(positive.input, baseline)!;
  expect(proof).toBeDefined();
  const { f, input } = position((state) => {
    if (kind === "nonterminal") {
      state.corpBonusAgendaPoints = 0;
      for (const id of [...state.corp.scoreArea]) {
        removeFromAllZones(state, id);
        Object.assign(state.cardInstances[id]!, {
          zone: { side: "corp", zone: "archives" },
          faceup: true,
          rezzed: false,
        });
        state.corp.archives.push(id);
      }
    }
    if (kind === "stack" || kind === "hand") {
      const id = state.runner.heap.find(
        (id) => state.cardInstances[id]!.owner === "runner",
      )!;
      expect(id).toBeDefined();
      removeFromAllZones(state, id);
      state.cardInstances[id]!.zone = {
        side: "runner",
        zone: kind === "stack" ? "stack" : "grip",
      };
      state.cardInstances[id]!.faceup = false;
      state.runner[kind === "stack" ? "stack" : "grip"].push(id);
    }
    if (kind === "tag") state.runner.tags = 1;
    if (kind === "unfunded") state.runner.credits = 0;
    if (kind === "alternative-recovery-action")
      RealEngineFixtureBuilder.forState(state).withRunnerResourceInstalled(377);
  });
  const e = evaluation(input);
  const ice = input.playerView.servers
    .find((s) => s.id === proof.serverId)!
    .ice.find((c) => c.instanceId === proof.targetIceInstanceId)!;
  // Deliberate consumer-fact invalidations start from a valid native proof.
  if (kind === "missing-rig-fact") delete input.playerView.own.rig;
  if (kind === "unknown-ice") ice.known = false;
  if (kind === "positive-damage")
    ice.effectiveRunQuote!.subroutines.find(
      (s) => s.type === "do_damage",
    )!.amount = 1;
  if (kind === "two-stops")
    ice.effectiveRunQuote!.subroutines.push({
      ...ice.effectiveRunQuote!.subroutines.find(
        (s) => s.type === "end_the_run",
      )!,
      id: "second_stop",
    });
  if (kind === "stale-action")
    input.legalActions.find((a) => a.actionId === e.actionId)!
      .expiresAtStateVersion++;
  if (kind === "stable-answer")
    e.randomBreakOrDamageRiskAssessment!.stableCoverageAvailable = true;
  if (kind === "alternative-recovery-action") {
    const bbs = input.playerView.own.rig!.find((c) => c.definitionId === 377)!;
    const recovery = input.legalActions.find(
      (a) => a.source === bbs.instanceId,
    )!;
    expect(recovery).toBeDefined();
    const applied = applyAction(f.state, {
      matchId: f.state.matchId,
      side: "runner",
      actionId: recovery.actionId,
      clientKnownStateVersion: f.state.stateVersion,
    });
    if (!applied.ok) throw Error(applied.error.message);
    expect(applied.state.runner.grip).toHaveLength(1);
    expect(applied.state.runner.heap).toHaveLength(
      f.state.runner.heap.length - 1,
    );
  }
  expect(terminalRandomBreakRescueForRun(input, e)).toBeUndefined();
});
