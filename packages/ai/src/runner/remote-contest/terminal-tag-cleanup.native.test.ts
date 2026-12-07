import { readFileSync } from "node:fs";
import { afterEach, expect, it } from "vitest";
import {
  applyAction,
  getPlayerView,
  hashState,
  replayEvents,
  validateGameState,
} from "@netgrid/engine";
import type { GameState } from "@netgrid/shared";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import {
  buildAiDecisionInput,
  selectAiDecisionSideForState,
  type AiDecisionInputWithDeckCapabilities,
} from "../../runtime/ai-decision-input";
import { evaluateRunnerRunTargets } from "../../runner-run-target-evaluation";
import {
  residentPlanPortfolioSnapshot,
  resetResidentPlanPortfolioMemory,
} from "../../plans/resident-plan-portfolio-memory";
import { restoreAiRuntimeCheckpoint } from "../../evaluation/decision-checkpoints/runtime-checkpoint";
import { actionCreditCost } from "../../runtime/action-cost";
import { runnerTerminalRemoteContestIsDirectlyMandatory } from "./remote-contest-admission";

const load = () =>
  JSON.parse(
    readFileSync(
      new URL("./test-fixtures/terminal-tag-cleanup.json", import.meta.url),
      "utf8",
    ),
  );
afterEach(resetResidentPlanPortfolioMemory);
function nativeInput(modify?: (state: GameState) => void) {
  const f = load();
  modify?.(f.state);
  const validation = validateGameState(f.state);
  if (!validation.ok) throw Error(JSON.stringify(validation.errors));
  const input = buildAiDecisionInput(f.state, "runner", {
    ownDeckSnapshot: f.deckSnapshots.runner,
    difficulty: f.checkpoint.input.difficulty,
    profileId: f.checkpoint.input.profileId,
  });
  restoreAiRuntimeCheckpoint(
    input,
    input.ownDeckSnapshot!.deckSnapshotId,
    f.checkpoint.runtime,
  );
  return { f, input };
}
function targetFor(input: AiDecisionInputWithDeckCapabilities) {
  const target = evaluateRunnerRunTargets({ input }).find(
    (t) => t.targetKind === "remote" && t.scoreThreat,
  )!;
  expect(target).toBeDefined();
  return target;
}
function expectContestOwner(
  input: AiDecisionInputWithDeckCapabilities,
  decision: ReturnType<typeof chooseAiAction>,
) {
  const target = targetFor(input);
  const action = input.legalActions.find(
    (a) => a.actionId === decision.actionId,
  )!;
  expect(action).toMatchObject({
    type: "start_run",
    payload: { serverId: target.targetServerId },
  });
  const plan = decision.decisionDebug!.planFirstDecision!;
  const portfolio = residentPlanPortfolioSnapshot(input)!;
  expect(
    portfolio.instances.find((p) => p.instanceId === plan.rootPlanInstanceId)
      ?.moduleId,
  ).toBe("runner.contest_remote");
  expect(plan.leafExecutorInstanceId).toBe(portfolio.executorInstanceId);
  expect(plan.route).toMatchObject({
    actionId: action.actionId,
    stateVersion: input.playerView.stateVersion,
  });
}

it("replaces the fulfilled coverage need with the currently executable terminal contest", () => {
  const { input } = nativeInput();
  const before = JSON.stringify(input),
    decision = chooseAiAction(input);
  expect(JSON.stringify(input)).toBe(before);
  expect(decision.fallbackUsed || decision.timeoutUsed).toBe(false);
  expectContestOwner(input, decision);
});

it("steals Tycho and clears the fixed tag through normal choices in the whole native turn", () => {
  const { f, input: first } = nativeInput();
  let state: GameState = f.state;
  const initial = structuredClone(state),
    target = targetFor(first);
  const agenda = getPlayerView(initial, "corp")
    .servers.find((s) => s.id === target.targetServerId)!
    .root.find((c) => c.type === "agenda")!;
  expect(agenda).toBeDefined();
  const initialPoints = getPlayerView(initial, "runner").own.agendaPoints;
  const actions: string[] = [];
  let cleanupCredits = 0;
  for (
    let n = 0;
    n < 60 && state.turnSerial === initial.turnSerial && !state.winner;
    n++
  ) {
    const { side } = selectAiDecisionSideForState(state);
    if (!side) throw Error(`Missing native actor at ${state.timingPoint}`);
    const input =
      n === 0
        ? first
        : buildAiDecisionInput(state, side, {
            difficulty: "hard",
            eventTail: state.eventLog,
            ownDeckSnapshot: f.deckSnapshots[side],
          });
    const decision = chooseAiAction(input);
    expect(decision.fallbackUsed || decision.timeoutUsed).toBe(false);
    if (n === 0) expectContestOwner(first, decision);
    const action = input.legalActions.find(
      (a) => a.actionId === decision.actionId,
    )!;
    expect(action).toBeDefined();
    actions.push(action.type);
    if (action.type === "remove_tag")
      cleanupCredits += actionCreditCost(action);
    const result = applyAction(state, {
      matchId: state.matchId,
      side,
      actionId: action.actionId,
      clientKnownStateVersion: state.stateVersion,
      ...(decision.selectedChoices
        ? { selectedChoices: decision.selectedChoices }
        : {}),
    });
    if (!result.ok) throw Error(result.error.message);
    state = result.state;
    if (
      state.runner.scoreArea.includes(agenda.instanceId) &&
      state.runner.tags === 0 &&
      !state.run &&
      !state.pendingChoice
    )
      break;
  }
  expect(actions[0]).toBe("start_run");
  expect(actions).toContain("steal_agenda");
  expect(actions).toContain("remove_tag");
  expect(state.runner.scoreArea).toContain(agenda.instanceId);
  expect(state.runner.tags).toBe(0);
  expect(getPlayerView(state, "runner").own.agendaPoints).toBe(
    initialPoints + agenda.agendaPoints!,
  );
  expect(state.runner.credits).toBe(
    initial.runner.credits - target.routeQuote!.knownCost - cleanupCredits,
  );
  const replay = replayEvents(
    initial,
    state.eventLog.slice(initial.eventLog.length),
  );
  if (!replay.ok) throw Error("Replay failed");
  expect(hashState(replay.state)).toBe(hashState(state));
});

it("admits the fully financed fixed tag cleanup from the native quote", () => {
  const { input } = nativeInput(),
    target = targetFor(input);
  expect(target.routeQuote).toMatchObject({
    reachability: "guaranteed_access",
    fundingGap: 0,
    unknownIceCount: 0,
  });
  expect(target.visibleIceRunHazards).toEqual(
    expect.arrayContaining([
      expect.objectContaining({
        kind: "trace_tag",
        expectedTags: 1,
        unavoidable: true,
      }),
    ]),
  );
  expect(runnerTerminalRemoteContestIsDirectlyMandatory(input, target)).toBe(
    true,
  );
});

it.each([
  "last_click",
  "insufficient_cash",
  "lost_click",
  "unknown_ice",
  "persistent_counter",
  "damage",
  "access_damage",
  "unknown_tag_amount",
] as const)("keeps %s outside the fixed tag cleanup admission", (kind) => {
  const positive = nativeInput(),
    baseline = targetFor(positive.input);
  expect(
    runnerTerminalRemoteContestIsDirectlyMandatory(positive.input, baseline),
  ).toBe(true);
  const { input } = nativeInput((state) => {
    if (kind === "last_click") state.runner.clicks = 1;
    if (kind === "insufficient_cash")
      state.runner.credits = baseline.routeQuote!.knownCost;
  });
  const target = targetFor(input);
  if (kind === "insufficient_cash")
    expect(target.routeQuote!.knownCost).toBeLessThanOrEqual(
      input.playerView.own.credits,
    );
  // The remaining variants deliberately invalidate specific current quote facts.
  const tag = target.visibleIceRunHazards!.find((h) => h.kind === "trace_tag")!;
  if (kind === "lost_click") target.futureClicksLost = 1;
  if (kind === "unknown_ice") target.routeQuote!.unknownIceCount = 1;
  if (kind === "persistent_counter") tag.kind = "trace_tag_counter";
  if (kind === "damage") tag.kind = "trace_damage";
  if (kind === "access_damage")
    target.routeQuote!.effects.push({
      kind: "net_damage",
      timing: "on_access",
      amount: 1,
      preventsAccess: false,
      canEndGameBeforeAccess: false,
      evidence: [],
    } as never);
  if (kind === "unknown_tag_amount") delete tag.expectedTags;
  expect(runnerTerminalRemoteContestIsDirectlyMandatory(input, target)).toBe(
    false,
  );
});
