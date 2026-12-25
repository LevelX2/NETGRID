import { afterEach, describe, expect, it } from "vitest";
import type { GameState } from "@netgrid/shared";
import harmfulNonEtrBreakJson from "../../../../../data/scenarios/ai-decision-checkpoints/cp-5285-140-harmful-non-etr-break.json";
import { publicInstallationOf } from "../../../../engine/src/game/state/public-installation";
import { removeFromAllZones } from "../../../../engine/src/game/state/zone-mutation";
import { resetResidentPlanPortfolioMemory } from "../../plans/resident-plan-portfolio-memory";
import { selectAiDecisionSideForState } from "../../runtime/ai-decision-input";
import { encounterRunRemainderEffectAssessment } from "../../runtime/runner-run-remainder-effect-assessment";
import {
  currentEncounteredIceCard,
  currentEncounterUnbrokenSubroutineIndexes,
  currentRunRemainingIce,
} from "../../runtime/current-encounter";
import { currentRunFuturePathAssessment } from "../../runtime/runner-future-path-assessment";
import { creditsToBreakVisibleSubroutinesWithBreaker } from "../../visible-run-analysis";
import { evaluateRunnerRunTargets } from "../../runner-run-target-evaluation";
import {
  nativeCheckpointPosition,
  checkpointInput,
  currentNativeDecision,
  applyNativeDecision,
  expectNativeReplay,
} from "./native-checkpoint-position.test-support";

afterEach(resetResidentPlanPortfolioMemory);
function start() {
  const p = nativeCheckpointPosition(harmfulNonEtrBreakJson);
  const selected = currentNativeDecision(p.input);
  expect(selected.action).toMatchObject({
    type: "start_run",
    source: "basic_action",
    costs: [{ clicks: 1 }],
    payload: { serverId: "r1" },
  });
  expect(selected.root).toMatchObject({
    moduleId: "runner.contest_remote",
    target: { kind: "server", id: "r1" },
  });
  expect(selected.executor?.instanceId).toBe(selected.root!.instanceId);
  const state = applyNativeDecision(p.state, "runner", selected.decision);
  return { ...p, selected, running: state };
}
function encounter() {
  const p = start();
  const input = checkpointInput(p.running, p.checkpoint);
  expect(input.playerView.run?.phase).toBe("encounter_ice");
  const effectIndexes = currentEncounteredIceCard(
    input,
  )!.effectiveRunQuote!.subroutines.flatMap((s, i) =>
    s.type === "set_next_encounter_unless_fully_break_damage" ? [i] : [],
  );
  expect(effectIndexes.length).toBeGreaterThan(0);
  const assessment = encounterRunRemainderEffectAssessment(input);
  expect(assessment.deferredFullBreakSubroutineIndexes).toEqual(effectIndexes);
  expect(assessment.mustBreak).toBe(false);
  return { ...p, input, effectIndexes };
}
function cheaperCurrentSource(
  state: GameState,
  checkpoint: Parameters<typeof checkpointInput>[1],
) {
  const run = state.run!;
  if (run.position?.kind !== "ice") throw Error("Missing current encounter");
  const server = state.corp.servers.find((s) => s.id === run.attackedServerId)!;
  const currentId = run.encounteredIceId!;
  const current = state.cardInstances[currentId]!;
  const nextId = server.ice[run.position.iceIndex - 1]!;
  const donor = state.corp.servers.find(
    (s) =>
      s.id !== server.id &&
      s.ice.some(
        (id) =>
          state.cardInstances[id]!.definitionId === current.definitionId &&
          state.cardInstances[id]!.rezzed,
      ),
  )!;
  const replacementId = donor.ice.find(
    (id) =>
      state.cardInstances[id]!.definitionId === current.definitionId &&
      state.cardInstances[id]!.rezzed,
  )!;
  expect(replacementId).toBeDefined();
  const donorIndex = donor.ice.indexOf(replacementId);
  removeFromAllZones(state, nextId);
  removeFromAllZones(state, replacementId);
  server.ice.unshift(replacementId);
  donor.ice.splice(donorIndex, 0, nextId);
  state.cardInstances[replacementId]!.zone = {
    side: "corp",
    zone: "serverIce",
    serverId: server.id,
  };
  state.cardInstances[nextId]!.zone = {
    side: "corp",
    zone: "serverIce",
    serverId: donor.id,
  };
  run.position = {
    kind: "ice",
    serverId: server.id,
    iceIndex: server.ice.indexOf(currentId),
  };
  // Declared physical strength control, quoted by the Engine. The inner
  // source has no further encounter target and may otherwise be passed.
  current.strengthModifier -= currentEncounteredIceCard(
    checkpointInput(state, checkpoint),
  )!.effectiveRunQuote!.effectiveStrength;
}

describe("match 5285 runner harmful non-ETR break decision checkpoint", () => {
  it("keeps terminal remote contest ownership with a payable full-break continuation", () => {
    const p = encounter();
    const target = evaluateRunnerRunTargets({
      input: checkpointInput(p.state, p.checkpoint),
    }).find((t) => t.actionId === p.selected.action.actionId)!;
    expect(target).toMatchObject({
      targetServerId: "r1",
      pathPassability: "reachable",
      pathCost: 10,
      creditsAfterRun: 14,
      recommendation: "run_now",
    });
    expect(target.evidence).toContain("visible_break_cost:10");
    expect(p.running.run?.attackedServerId).toBe(
      p.selected.action.payload?.serverId,
    );
  });

  it("executes the currently quoted route and preserves the hand and run owner through actual access", () => {
    const p = start();
    const quote = evaluateRunnerRunTargets({ input: p.input }).find(
      (t) => t.actionId === p.selected.action.actionId,
    )!;
    expect(quote).toBeDefined();
    expect(quote.pathCost).toBeGreaterThan(0);
    const server = p.input.playerView.servers.find(
      (s) => s.id === p.selected.action.payload?.serverId,
    )!;
    const fullBreakTarget = server.ice[0]!;
    const requiredIndexes = fullBreakTarget.effectiveRunQuote!.subroutines.map(
      (_, i) => i,
    );
    const originalGrip = [...p.state.runner.grip];
    let state = p.running;
    let creditsSpent = 0;
    let reachedAccess = false;
    const broken = new Set<number>();
    for (let step = 0; step < 24 && !reachedAccess; step++) {
      expect(selectAiDecisionSideForState(state).side).toBe("runner");
      const input = checkpointInput(state, p.checkpoint);
      if (
        broken.size > 0 &&
        state.run?.encounteredIceId === fullBreakTarget.instanceId
      ) {
        expect([...currentEncounterUnbrokenSubroutineIndexes(input)]).toEqual(
          requiredIndexes.filter((i) => !broken.has(i)),
        );
        const incomplete = structuredClone(input);
        for (const action of incomplete.legalActions)
          if (action.payload?.encounterContinue === true)
            delete action.encounterSubroutineIds;
        expect(() =>
          currentEncounterUnbrokenSubroutineIndexes(incomplete),
        ).toThrow("missing_action_semantics");
      }
      const next = currentNativeDecision(input);
      if (next.plan.lane === "plan") {
        expect(next.root?.instanceId).toBe(p.selected.root!.instanceId);
        expect(next.executor?.moduleId).toBe("runner.convert_run_window");
        expect(next.executor?.parentInstanceId).toBe(
          p.selected.root!.instanceId,
        );
        expect(
          next.portfolio!.turnPlanExecutionLease?.currentBinding.actionId,
        ).toBe(next.action.actionId);
        const commitment = next.portfolio!.turnPlanCommitment!;
        const cursor = commitment.cursor;
        const node =
          commitment.phases[cursor.phaseIndex]!.nodes[cursor.nodeIndex]!;
        expect(next.portfolio!.turnPlanExecutionLease?.routeKey).toBe(
          node.invocation.routeKey,
        );
      }
      creditsSpent += next.action.costs.reduce(
        (sum, cost) => sum + (cost.credits ?? 0),
        0,
      );
      if (next.action.type === "break_subroutine") {
        expect(next.action.payload?.iceId).toBe(fullBreakTarget.instanceId);
        broken.add(Number(next.action.payload?.subroutineIndex));
      }
      const before = state;
      state = applyNativeDecision(state, "runner", next.decision);
      expect(state.stateVersion).toBeGreaterThan(before.stateVersion);
      expect(state.runner.grip).toEqual(originalGrip);
      expect(state.winner).toBeNull();
      reachedAccess = next.action.type === "access_card";
    }
    expect(reachedAccess).toBe(true);
    expect([...broken].sort((a, b) => a - b)).toEqual(requiredIndexes);
    expect(creditsSpent).toBe(quote.pathCost);
    expect(state.runner.credits).toBe(quote.creditsAfterRun);
    expectNativeReplay(p.state, state);
  });

  it.each([
    "known",
    "unknown",
    "missing_quote",
    "unaffordable",
    "source_cheaper",
    "breaking_prohibited",
  ] as const)("revalidates the complete live continuation: %s", (kind) => {
    const p = encounter();
    let input = p.input;
    if (kind === "missing_quote") {
      input = structuredClone(input);
      delete currentRunRemainingIce(input).at(-1)!.effectiveRunQuote;
      expect(() => encounterRunRemainderEffectAssessment(input)).toThrow(
        "missing its authoritative effective run quote",
      );
      return;
    }
    const state = structuredClone(p.running);
    if (kind === "unknown") {
      const next = currentRunRemainingIce(p.input).at(-1)!;
      const position = state.run!.position;
      if (position?.kind !== "ice") throw Error("Missing current encounter");
      const fort = state.corp.servers.find(s => s.id === position.serverId)!;
      const nextId = fort.ice.slice(0, position.iceIndex).find(
        id => publicInstallationOf(state, id) === next.instanceId,
      );
      if (!nextId) throw Error("Missing native remaining ICE binding");
      expect(state.cardInstances[nextId]!.definitionId).toBe(next.definitionId);
      Object.assign(state.cardInstances[nextId]!, {
        rezzed: false,
        faceup: false,
      });
    }
    if (kind === "unaffordable") state.runner.credits = 0;
    if (kind === "source_cheaper") cheaperCurrentSource(state, p.checkpoint);
    if (kind === "breaking_prohibited")
      state.run!.nextEncounterNoBreakSubroutines = true;
    input = checkpointInput(state, p.checkpoint);
    if (kind === "unknown")
      expect(currentRunRemainingIce(input).at(-1)!.known).toBe(false);
    if (kind === "unaffordable")
      expect(input.playerView.own.rig?.map((c) => c.instanceId)).toEqual(
        p.input.playerView.own.rig?.map((c) => c.instanceId),
      );
    const assessment = encounterRunRemainderEffectAssessment(input);
    expect(assessment.deferredFullBreakSubroutineIndexes).toEqual(
      kind === "known" ? p.effectIndexes : [],
    );
    if (kind === "known") expect(assessment.mustBreak).toBe(false);
    if (kind === "source_cheaper") {
      const path = currentRunFuturePathAssessment(input);
      expect(path.blocked).toBe(false);
      const currentBreak = input.legalActions.find(
        (a) => a.type === "break_subroutine",
      )!;
      expect(currentBreak).toBeDefined();
      const next = currentRunRemainingIce(input).at(-1)!;
      const quote = next.effectiveRunQuote!;
      const fullBreakCosts = (input.playerView.own.rig ?? []).flatMap(
        (breaker) => {
          const fullBreak = creditsToBreakVisibleSubroutinesWithBreaker(
            breaker,
            { ...next, strength: quote.effectiveStrength },
            quote.subroutines,
            breaker.strength,
            quote.breakSubroutineAdditionalCostPerSubroutine ?? 0,
          );
          return fullBreak ? [fullBreak.cost] : [];
        },
      );
      expect(fullBreakCosts.length).toBeGreaterThan(0);
      const futureFullBreakCost = Math.min(...fullBreakCosts);
      expect(futureFullBreakCost).toBeLessThanOrEqual(
        input.playerView.own.credits,
      );
      expect(
        currentBreak.costs.reduce((sum, c) => sum + (c.credits ?? 0), 0),
      ).toBeLessThan(futureFullBreakCost);
      expect(assessment.mustBreak).toBe(true);
    }
  });
});
