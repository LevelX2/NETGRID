import { afterEach, expect, it } from "vitest";
import { fixture, install, moveRunnerCardCopyToGrip, apply } from "./fixture";
import { buildAiDecisionInput } from "../../../packages/ai/src/runtime/ai-decision-input";
import { chooseRunnerAction } from "../../../packages/ai/src/index";
import { resetResidentPlanPortfolioMemory } from "../../../packages/ai/src/plans/resident-plan-portfolio-memory";
import { runnerProgramSwapDevelopments } from "../../../packages/ai/src/runner/hand-development/program-swap-development";
import {
  currentRunnerProgramSwapFacts,
  validateRunnerProgramSwapQuote,
} from "../../../packages/ai/src/actions/runner-program-swap-facts";
import {
  applyAction,
  getLegalActions,
  hashState,
  replayEvents,
  validateGameState,
} from "../../../packages/engine/src/index";
import type { GameState } from "../../../packages/shared/src/index";
import { buildActionSemanticCandidates } from "../../../packages/ai/src/action-semantic-candidate";
import { buildActionCardSemanticProfilesByDefinitionId } from "../../../packages/ai/src/actions/action-card-semantic-profiles";
import { visibleSourceDefinitionsByInstanceId } from "../../../packages/ai/src/runtime/visible-source-definitions";
import { boundCurrentStepProjection } from "../../../packages/ai/src/plans/turn-projection";

afterEach(resetResidentPlanPortfolioMemory);
export function inputFor(state: GameState) {
  const counts = new Map<number, number>();
  for (const [id, c] of Object.entries(state.cardInstances))
    if (c.owner === "runner" && id !== state.runner.identity)
      counts.set(c.definitionId, (counts.get(c.definitionId) ?? 0) + 1);
  return buildAiDecisionInput(state, "runner", {
    difficulty: "hard",
    ownDeckSnapshot: {
      deckSnapshotId: "normal-module-swap-runner",
      side: "runner",
      cards: [...counts].map(([cardId, quantity]) => ({ cardId, quantity })),
    },
  });
}

function prepared() {
  const f = fixture(257, 266, "Simple Sentry ICE");
  // Both ordinary trash candidates are valuable: the draw engine and the last wall breaker.
  f.state = install(f.state, moveRunnerCardCopyToGrip(f.state, 143));
  f.state = install(f.state, moveRunnerCardCopyToGrip(f.state, 647));
  // Controlled current rez status on the actual normally installed ICE instance.
  f.state.cardInstances[f.ice]!.rezzed = true;
  f.state.cardInstances[f.ice]!.faceup = true;
  for (const id of f.state.runner.grip.filter(
    (id) => id !== f.event && id !== f.target,
  )) {
    f.state.runner.stack.push(id);
    f.state.cardInstances[id]!.zone = { side: "runner", zone: "stack" };
    f.state.cardInstances[id]!.faceup = false;
  }
  f.state.runner.grip = [f.event, f.target];
  f.state.runner.credits = 8;
  f.state.runner.clicks = 3;
  expect(validateGameState(f.state).ok).toBe(true);
  return f;
}

it("keeps the two exact Engine-bound programs through the real DTO and existing Coverage plan/step/route/executor", () => {
  const f = prepared();
  const input = inputFor(f.state);
  const action = input.legalActions.find(
    (a) =>
      a.source === f.event &&
      a.payload?.targetCardId === f.returned &&
      a.payload?.secondTargetCardId === f.target &&
      a.payload?.runnerProgramTrashBeforeInstall !== true &&
      Number(a.payload?.runnerInstallPaymentHostedCredits ?? 0) === 0,
  )!;
  expect(action).toBeDefined();
  expect(
    currentRunnerProgramSwapFacts(input, action)?.quote.programCardId,
  ).toBe(f.target);
  expect(
    runnerProgramSwapDevelopments(input).find((s) =>
      s.actionIds.includes(action.actionId),
    ),
  ).toMatchObject({
    affordableOrSupportable: true,
    evidenceCode: "runner_program_swap_prepares_known_funded_path",
  });
  const decision = (() => {
    try {
      return chooseRunnerAction(input);
    } catch (e) {
      if (e && typeof e === "object" && "context" in e)
        throw Error(JSON.stringify(e.context));
      throw e;
    }
  })();
  expect(
    decision.decisionDebug?.planFirstDecision?.selectedPlan?.moduleId,
    JSON.stringify(decision.decisionDebug?.planFirstDecision),
  ).toBe("runner.rig_and_coverage");
  const chosen = input.legalActions.find(
    (a) => a.actionId === decision.actionId,
  )!;
  expect(chosen.runnerProgramSwapQuote).toBeDefined();
  expect(chosen.payload?.secondTargetCardId).toBe(f.target);
  expect(decision.fallbackUsed).toBe(false);
  expect(decision.timeoutUsed).toBe(false);
  const pf = decision.decisionDebug!.planFirstDecision!;
  expect(pf.selectedPlan?.moduleId).toBe("runner.rig_and_coverage");
  expect(pf.route).toMatchObject({
    actionId: chosen.actionId,
    stateVersion: f.state.stateVersion,
  });
  expect(pf.executionOrigin?.leafPlanInstanceId).toBe(
    pf.leafExecutorInstanceId,
  );
  const swapHeads = pf.turnPlanning!.heads.filter(
    (h) =>
      input.legalActions.find((a) => a.actionId === h.actionId)
        ?.runnerProgramSwapQuote && h.moduleId === "runner.rig_and_coverage",
  );
  expect(swapHeads.length).toBeGreaterThan(1);
  expect(new Set(swapHeads.map((h) => h.invocationKey)).size).toBe(
    swapHeads.length,
  );
  const initial = structuredClone(f.state);
  const result = applyAction(f.state, {
    matchId: f.state.matchId,
    side: "runner",
    actionId: decision.actionId!,
    clientKnownStateVersion: f.state.stateVersion,
    ...(decision.selectedChoices
      ? { selectedChoices: decision.selectedChoices }
      : {}),
  });
  expect(result.ok).toBe(true);
  expect(result.state.runner.rig.programs).toContain(f.target);
  expect(result.state.runner.grip).toContain(
    String(chosen.payload?.targetCardId),
  );
  const replay = replayEvents(
    initial,
    result.state.eventLog.slice(initial.eventLog.length),
  );
  expect(replay.ok).toBe(true);
  expect(replay.actualFinalStateHash).toBe(hashState(result.state));
  const next = chooseRunnerAction(inputFor(result.state));
  const run = getLegalActions(result.state, "runner").find(
    (a) => a.actionId === next.actionId,
  )!;
  expect(run.type).toBe("start_run");
  expect(["runner.pressure_central", "runner.contest_remote"]).toContain(
    next.decisionDebug?.planFirstDecision?.selectedPlan?.moduleId,
  );
  const running = apply(
    result.state,
    "runner",
    (a) => a.actionId === run.actionId,
  );
  expect(running.run).toBeDefined();
  expect(running.runnerTurnFlags?.runAttemptsThisGame).toBe(
    (result.state.runnerTurnFlags?.runAttemptsThisGame ?? 0) + 1,
  );
});

it("rejects missing, shifted, contradictory or extra quote fields before making a strategic decision", () => {
  const f = prepared();
  const input = inputFor(f.state);
  const offered = input.legalActions.find((a) => a.runnerProgramSwapQuote)!;
  for (const mode of [
    "missing",
    "version",
    "source",
    "target",
    "extra",
    "cost",
  ] as const) {
    const a = structuredClone(offered);
    if (mode === "missing") delete a.runnerProgramSwapQuote;
    if (mode === "version") a.runnerProgramSwapQuote!.stateVersion++;
    if (mode === "source") a.runnerProgramSwapQuote!.sourceCardId = f.returned;
    if (mode === "target") a.payload!.secondTargetCardId = f.returned;
    if (mode === "extra")
      Object.assign(a.runnerProgramSwapQuote!, { invented: 1 });
    if (mode === "cost") a.costs[0]!.returnProgramToGripCardId = f.target;
    expect(() => validateRunnerProgramSwapQuote(a), mode).toThrow();
  }
});

it("binds both hand movements and the returned program to the actual current Step projection", () => {
  const f = prepared(),
    input = inputFor(f.state);
  const action = input.legalActions.find(
    (a) =>
      a.runnerProgramSwapQuote &&
      a.payload?.runnerProgramTrashBeforeInstall !== true,
  )!;
  const candidates = buildActionSemanticCandidates({
    legalActions: input.legalActions,
    observerSide: "runner",
    stateVersion: input.playerView.stateVersion,
    visibleSourceDefinitionsByInstanceId: visibleSourceDefinitionsByInstanceId(
      input.playerView,
    ),
    cardSemanticProfilesByDefinitionId:
      buildActionCardSemanticProfilesByDefinitionId(),
  });
  const candidate = candidates.find((c) => c.actionId === action.actionId)!;
  const projection = boundCurrentStepProjection(input, candidate);
  expect(projection?.boundaryKind).toBe("engine_continuation");
  expect(projection?.knownZoneMoves).toHaveLength(3);
  expect(
    projection?.knownZoneMoves?.map(({ instanceId, fromZoneId, toZoneId }) => ({
      instanceId,
      fromZoneId,
      toZoneId,
    })),
  ).toEqual(
    expect.arrayContaining([
      {
        instanceId: f.event,
        fromZoneId: "own_hand",
        toZoneId: "projected_committed",
      },
      {
        instanceId: f.target,
        fromZoneId: "own_hand",
        toZoneId: "projected_committed",
      },
      {
        instanceId: action.payload!.targetCardId,
        fromZoneId: "own_rig",
        toZoneId: "own_hand",
      },
    ]),
  );
  const shifted = structuredClone(action);
  shifted.abilityRef!.sourceCardInstanceId = f.returned;
  expect(currentRunnerProgramSwapFacts(input, shifted)).toBeUndefined();
});

it("does not spend the event where the target can already be installed normally without returning a program", () => {
  const f = fixture(226, 266, "Simple Sentry ICE");
  f.state.cardInstances[f.ice]!.rezzed = true;
  f.state.cardInstances[f.ice]!.faceup = true;
  const input = inputFor(f.state);
  const signals = runnerProgramSwapDevelopments(input);
  expect(signals.length).toBeGreaterThan(0);
  expect(signals.every((s) => !s.affordableOrSupportable && s.value < 0)).toBe(
    true,
  );
  const decision = chooseRunnerAction(input);
  expect(
    input.legalActions.find((a) => a.actionId === decision.actionId)
      ?.runnerProgramSwapQuote,
  ).toBeUndefined();
});

it("does not change its bound swap decision when only hidden Corp card identities change", () => {
  const f = prepared();
  const input = inputFor(f.state);
  const first = chooseRunnerAction(input);
  resetResidentPlanPortfolioMemory();
  const hidden = structuredClone(f.state);
  const ids = [...hidden.corp.hq, ...hidden.corp.rd];
  const a = ids[0]!;
  const b = ids.find(
    (id) =>
      hidden.cardInstances[id]!.definitionId !==
      hidden.cardInstances[a]!.definitionId,
  )!;
  expect(b).toBeDefined();
  const original = hidden.cardInstances[a]!.definitionId;
  hidden.cardInstances[a]!.definitionId = hidden.cardInstances[b]!.definitionId;
  hidden.cardInstances[b]!.definitionId = original;
  expect(validateGameState(hidden).ok).toBe(true);
  const changed = inputFor(hidden);
  expect(changed.legalActions).toEqual(input.legalActions);
  expect(chooseRunnerAction(changed).actionId).toBe(first.actionId);
});
