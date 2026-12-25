import {
  applyAction,
  getLegalActions,
  hashState,
  replayEvents,
} from "@netgrid/engine";
import type { GameState, LegalAction, Side } from "@netgrid/shared";
import { expect, it } from "vitest";
import {
  finishQuotaTurn,
  netPsychosis,
  netPsychosisFixture,
  playNetPsychosis,
} from "../../../../../tests/cards/net-psychosis/fixture";
import { removeFromAllZones } from "../../../../engine/src/game/state/zone-mutation";
import { buildAiDecisionInput } from "../../runtime/ai-decision-input";
import { buildActionSemanticCandidates } from "../../action-semantic-candidate";
import { runnerCoveredRunQuotaRemovalActionIds } from "../../runner/defense-recovery/run-quota-removal";
import { finishRun } from "../../../../../tests/cards/microtech-license/fixture";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";

function nativeChoice(state: GameState, side: Side) {
  const input = buildAiDecisionInput(state, side, {
    difficulty: "hard",
    decisionId: `${state.matchId}:${state.stateVersion}:net-psychosis`,
    ownDeckSnapshot: {
      deckSnapshotId: `net-psychosis-${side}`,
      side,
      cards: [{ cardId: side === "corp" ? netPsychosis : 259, quantity: 1 }],
    },
  });
  const decision = chooseAiAction(input);
  expect(decision).toMatchObject({ fallbackUsed: false, timeoutUsed: false });
  const action = input.legalActions.find(
    (a) => a.actionId === decision.actionId,
  )!;
  expect(action).toBeDefined();
  const alternate = decision.decisionDebug?.actionAlternatives?.find(
    (o) => !o.selected && !o.excluded,
  );
  return {
    action,
    decision,
    input,
    alternative: input.legalActions.find(
      (a) => a.actionId === alternate?.actionId,
    ),
  };
}
function execute(state: GameState, choice: LegalAction) {
  const result = applyAction(state, {
    matchId: state.matchId,
    side: choice.side,
    actionId: choice.actionId,
    clientKnownStateVersion: state.stateVersion,
    idempotencyKey: `net-psychosis:${state.stateVersion}:${choice.actionId}`,
  });
  if (!result.ok) throw Error(result.error.message);
  return result.state;
}
function verifyReplay(state: GameState, end: GameState) {
  expect(
    replayEvents(state, end.eventLog.slice(state.eventLog.length))
      .actualFinalStateHash,
  ).toBe(hashState(end));
}
function emptyRunnerPile(state: GameState, ids: readonly string[]) {
  for (const id of ids.slice()) {
    removeFromAllZones(state, id);
    state.runner.heap.push(id);
    Object.assign(state.cardInstances[id]!, {
      faceup: true,
      zone: { side: "runner", zone: "heap" },
    });
  }
}

it("commits the free Corp operation to add pressure without claiming an immediate kill", () => {
  const f = netPsychosisFixture({
    copies: 1,
    programs: 0,
    seed: "net-psychosis-corp",
  });
  emptyRunnerPile(f.state, f.state.runner.grip.slice(1));
  const native = nativeChoice(f.state, "corp");
  expect(native.action).toMatchObject({
    type: "play_operation",
    source: f.sources[0],
    costs: [{ clicks: 1, credits: 0 }],
  });
  const played = execute(f.state, native.action);
  expect(played.winner).toBeNull();
  expect(played.runnerRunQuota?.markers).toBe(1);
  expect(played.corp.credits).toBe(0);
  const alternate = execute(f.state, native.alternative!);
  expect(alternate.runnerRunQuota).toBeUndefined();
  const hit = finishQuotaTurn(finishQuotaTurn(played, "corp"), "runner");
  const noHit = finishQuotaTurn(finishQuotaTurn(alternate, "corp"), "runner");
  expect(hit.runner.grip).toHaveLength(0);
  expect(noHit.runner.grip).toHaveLength(1);
  verifyReplay(f.state, hit);
  verifyReplay(f.state, noHit);
});

it("trashes a program only as a real surviving last-action conversion; the alternative flatlines", () => {
  const f = netPsychosisFixture({ copies: 1, seed: "net-psychosis-runner" });
  const runner = finishQuotaTurn(
    playNetPsychosis(f.state, f.sources[0]!),
    "corp",
  );
  emptyRunnerPile(runner, runner.runner.grip);
  emptyRunnerPile(runner, runner.runner.stack);
  runner.runner.tags = 0;
  runner.runner.clicks = 1;
  runner.runnerTurnFlags!.runLockActionsPending = 1;
  const native = nativeChoice(runner, "runner");
  expect(native.action.payload?.runnerAbility).toBe("remove_runner_run_quota");
  expect(native.input.playerView.own.runnerRunQuota).toMatchObject({
    markers: 1,
    runsThisTurn: 0,
  });
  const saved = execute(runner, native.action);
  expect(saved.runner.heap).toContain(native.action.source);
  const live = finishQuotaTurn(saved, "runner");
  expect(live.winner).toBeNull();
  expect(live.runnerRunQuota).toBeUndefined();
  const alt =
    native.alternative ??
    getLegalActions(runner, "runner").find((a) => a.type === "gain_credit")!;
  const wasted =
    alt.type === "end_turn"
      ? execute(runner, alt)
      : finishQuotaTurn(execute(runner, alt), "runner");
  if (alt.payload?.runnerAbility === "remove_runner_run_quota") {
    expect(wasted.winner).toBeNull();
    const wrong = getLegalActions(runner, "runner").find(
      (a) => a.type === "gain_credit",
    )!;
    expect(finishQuotaTurn(execute(runner, wrong), "runner").winner).toBe(
      "corp",
    );
  } else {
    expect(wasted.winner).toBe("corp");
  }
  verifyReplay(runner, live);
  verifyReplay(runner, wasted);
});

it.each([
  [1, 2],
  [2, 0],
  [4, 0],
])(
  "keeps a program with %i clicks and %i tags when the quota is nonlethal and an ordinary route is legal",
  (clicks, tags) => {
    const f = netPsychosisFixture({
      copies: 1,
      seed: `net-psychosis-buffered-${clicks}-${tags}`,
    });
    const runner = finishQuotaTurn(
      playNetPsychosis(f.state, f.sources[0]!),
      "corp",
    );
    runner.runner.tags = tags;
    runner.runner.credits = 0;
    runner.runner.clicks = clicks;
    expect(runner.runner.grip.length).toBeGreaterThan(0);
    const native = nativeChoice(runner, "runner");
    const removal = native.input.legalActions.find(
      (a) => a.payload?.runnerAbility === "remove_runner_run_quota",
    );
    expect(removal).toBeDefined();
    if (!removal) throw new Error("expected bound quota-removal offer");
    expect(native.input.legalActions.some((a) => a.type === "draw_card")).toBe(
      true,
    );
    expect(runnerCoveredRunQuotaRemovalActionIds(native.input)).toContain(
      removal.actionId,
    );
    expect(native.action.actionId).not.toBe(removal.actionId);
    const continued = execute(runner, native.action);
    expect(continued.runner.rig.programs).toContain(removal.source);
    expect(continued.winner).toBeNull();
    verifyReplay(runner, continued);
    expect(
      runnerCoveredRunQuotaRemovalActionIds({
        ...native.input,
        legalActions: native.input.legalActions.map((action) =>
          action.actionId === removal.actionId
            ? {
                ...action,
                expiresAtStateVersion: action.expiresAtStateVersion - 1,
              }
            : action,
        ),
      }),
    ).not.toContain(removal.actionId);
  },
);

it("keeps programs with an empty Grip after a native run has met the current quota", () => {
  const f = netPsychosisFixture({ copies: 1, seed: "net-psychosis-quota-met" });
  let state = finishQuotaTurn(playNetPsychosis(f.state, f.sources[0]!), "corp");
  state.runner.tags = 0;
  state = finishRun(state, "hq");
  expect(state.runnerTurnFlags?.runAttemptsThisTurn).toBe(1);
  emptyRunnerPile(state, state.runner.grip);
  expect(state.runner.grip).toHaveLength(0);
  const native = nativeChoice(state, "runner");
  expect(native.input.playerView.own.runnerRunQuota).toMatchObject({
    markers: 1,
    runsThisTurn: 1,
  });
  const removals = native.input.legalActions.filter(
    (a) => a.payload?.runnerAbility === "remove_runner_run_quota",
  );
  expect(removals.length).toBeGreaterThan(0);
  for (const action of removals) {
    expect(runnerCoveredRunQuotaRemovalActionIds(native.input)).toContain(
      action.actionId,
    );
    expect(native.action.actionId).not.toBe(action.actionId);
  }
  const after = execute(state, native.action);
  expect([...after.runner.rig.programs].sort()).toEqual([...state.runner.rig.programs].sort());
  expect(after.winner).toBeNull();
  verifyReplay(state, after);
  // The actual Engine deadline confirms zero quota damage despite zero Grip.
  const ended = finishQuotaTurn(state, "runner");
  expect(ended.winner).toBeNull();
  expect([...ended.runner.rig.programs].sort()).toEqual([...state.runner.rig.programs].sort());
  verifyReplay(state, ended);
});

it("uses a guaranteed Defense draw instead of sacrificing a program to an unmet last-click quota", () => {
  const f = netPsychosisFixture({
    copies: 1,
    seed: "net-psychosis-quota-draw",
  });
  const state = finishQuotaTurn(
    playNetPsychosis(f.state, f.sources[0]!),
    "corp",
  );
  state.runner.tags = 0;
  state.runner.clicks = 1;
  emptyRunnerPile(state, state.runner.grip);
  expect(state.runner.stack.length).toBeGreaterThan(0);
  const native = nativeChoice(state, "runner");
  expect(native.input.playerView.own.runnerRunQuota).toMatchObject({
    markers: 1,
    runsThisTurn: 0,
  });
  expect(native.action.type).toBe("draw_card");
  const [draw] = buildActionSemanticCandidates({
    legalActions: [native.action],
    observerSide: "runner",
    stateVersion: state.stateVersion,
  });
  const removals = native.input.legalActions.filter(
    (a) => a.payload?.runnerAbility === "remove_runner_run_quota",
  );
  expect([...runnerCoveredRunQuotaRemovalActionIds(native.input, [draw!])].sort()).toEqual(
    removals.map((a) => a.actionId).sort(),
  );
  // Deliberate validation mutations of the native quote: a stale, unknown,
  // ineffective or currently unaffordable route is no survival certificate.
  for (const candidate of [
    { ...draw!, stateVersion: state.stateVersion - 1 },
    {
      ...draw!,
      costProfile: {
        ...draw!.costProfile,
        creditCost: state.runner.credits + 1,
      },
    },
    {
      ...draw!,
      costProfile: {
        ...draw!.costProfile,
        additionalCosts: ["unmodeled_program_sacrifice"],
      },
    },
    {
      ...draw!,
      economyProjection: {
        ...draw!.economyProjection!,
        reliability: "unknown" as const,
      },
    },
    {
      ...draw!,
      economyProjection: { ...draw!.economyProjection!, netHandDelta: 0 },
    },
  ])
    expect(
      runnerCoveredRunQuotaRemovalActionIds(native.input, [candidate]),
    ).toEqual([]);
  expect(
    native.decision.decisionDebug?.planFirstDecision?.selectedPlan?.moduleId,
  ).toBe("runner.defense_and_recovery");
  const after = execute(state, native.action);
  expect(after.runner.grip).toHaveLength(1);
  expect([...after.runner.rig.programs].sort()).toEqual([...state.runner.rig.programs].sort());
  const survived = finishQuotaTurn(after, "runner");
  expect(survived.runner.grip).toHaveLength(0);
  expect(survived.winner).toBeNull();
  const wasted = finishQuotaTurn(state, "runner");
  expect(wasted.winner).toBe("corp");
  verifyReplay(state, survived);
  verifyReplay(state, wasted);
});
