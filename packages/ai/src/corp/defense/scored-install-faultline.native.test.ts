import { createHash } from "node:crypto";
import { afterEach, expect, it } from "vitest";
import type { DeckDefinition, GameState, LegalAction } from "@netgrid/shared";
import {
  applyAction,
  createGameAfterSetup,
  getLegalActions,
  getPlayerView,
  hashState,
  replayEvents,
  validateGameState,
} from "@netgrid/engine";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import { buildAiDecisionInputDto } from "../../input-dto";
import { buildAiDecisionInput } from "../../runtime/ai-decision-input";
import {
  exportAiRuntimeCheckpoint,
  restoreAiRuntimeCheckpoint,
} from "../../evaluation/decision-checkpoints/runtime-checkpoint";
import { RealEngineFixtureBuilder } from "../../evaluation/real-engine-fixture-builder";
import { releaseAiMatchRuntime } from "../../runtime/match-runtime-memory";
import type { AiDeckStrategyDeckSnapshot } from "../../deck-strategy-snapshot";
import decks from "../../runner/hand-development/fixtures/wartungsfenster-test-decks.json";

const matchId = "native-current-scored-install-faultline";
afterEach(() => releaseAiMatchRuntime(matchId));

function apply(
  state: GameState,
  action: LegalAction,
  selectedChoices?: Record<string, unknown>,
) {
  const result = applyAction(state, {
    matchId: state.matchId,
    side: action.side,
    actionId: action.actionId,
    clientKnownStateVersion: state.stateVersion,
    ...(selectedChoices ? { selectedChoices } : {}),
  });
  expect(result.ok).toBe(true);
  if (!result.ok) throw Error(JSON.stringify(result.error));
  expect(validateGameState(result.state).ok).toBe(true);
  return result.state;
}

it("installs for current agenda exposure and retains the remaining Sibyl after live restoration", () => {
  let state = createGameAfterSetup({
    matchId,
    seed: matchId,
    runnerDeck: decks.decks.runner as DeckDefinition,
    corpDeck: decks.decks.corp as DeckDefinition,
  });
  state = apply(
    state,
    getLegalActions(state, "corp").find((a) => a.type === "mandatory_draw")!,
  );
  RealEngineFixtureBuilder.forState(state)
    .withCorpCredits(20)
    .withRunnerCredits(20)
    .withCorpHqSize(0)
    .withCorpRemoteRoot("r1", 638)
    .withCorpRemoteRoot("r2", 646)
    .withCorpRemoteRoot("r3", 667, 4)
    .withCorpCardInHq(659)
    .withCorpCardInHq(642)
    .withRunnerProgramInstalled(629)
    .withRunnerProgramInstalled(630)
    .withRunnerProgramInstalled(631)
    .withRunnerProgramInstalled(666);
  state.runner.memoryUsed = 4;
  expect(validateGameState(state).ok).toBe(true);
  const before = structuredClone(state),
    initialHash = hashState(state);
  const inputFor = (current: GameState) => {
    const input = buildAiDecisionInput(current, "corp", {
      difficulty: "hard",
      ownDeckSnapshot: decks.snapshots.corp as AiDeckStrategyDeckSnapshot,
    });
    Object.assign(input, buildAiDecisionInputDto(input));
    expect(input.playerView.opponent).not.toHaveProperty("gripOrHq");
    expect(input.playerView.opponent.rig).toEqual(
      expect.arrayContaining([expect.objectContaining({ definitionId: 666 })]),
    );
    return input;
  };
  const scoreInput = inputFor(state),
    score = chooseAiAction(scoreInput);
  const scoreAction = scoreInput.legalActions.find(
    (a) => a.actionId === score.actionId,
  )!;
  expect(scoreAction.type).toBe("score_agenda");
  expect(score).toMatchObject({ fallbackUsed: false, timeoutUsed: false });
  let runtime = exportAiRuntimeCheckpoint(
    scoreInput,
    scoreInput.ownDeckSnapshot!.deckSnapshotId,
  );
  state = apply(state, scoreAction, score.selectedChoices);
  const installedServers = new Set<string>();
  for (const remaining of [2, 1]) {
    const input = inputFor(state),
      pending = input.playerView.pendingChoice!;
    expect(pending.choiceId).toBe(
      `score_ice_install_${state.stateVersion}_${remaining}`,
    );
    const immutableHash = () =>
      createHash("sha256")
        .update(
          JSON.stringify({
            playerView: input.playerView,
            legalActions: input.legalActions,
          }),
        )
        .digest("hex");
    const inputHash = immutableHash(),
      stateHash = hashState(state);
    releaseAiMatchRuntime(matchId);
    restoreAiRuntimeCheckpoint(
      input,
      input.ownDeckSnapshot!.deckSnapshotId,
      runtime,
      { preserveLiveCommitment: true },
    );
    const decision = chooseAiAction(input),
      plan = decision.decisionDebug?.planFirstDecision;
    const executor = plan?.selectedPlan?.instanceId;
    expect(typeof executor).toBe("string");
    expect(
      decision,
      JSON.stringify({
        remaining,
        selectedChoices: decision.selectedChoices,
        hand: input.playerView.own.gripOrHq.map((c) => c.title),
        plan: plan?.selectedPlan,
      }),
    ).toMatchObject({
      actionId: input.legalActions.find((a) => a.type === "resolve_choice")!
        .actionId,
      fallbackUsed: false,
      timeoutUsed: false,
      selectedChoices: {
        choiceId: pending.choiceId,
        selectedOptionIds: remaining === 2 ? [expect.any(String)] : [],
      },
    });
    expect(plan).toMatchObject({
      selectedPlan: { moduleId: "corp.defend_servers" },
      route: {
        planInstanceId: executor,
        stepId: plan!.selectedStep!.stepId,
        actionId: input.legalActions.find((a) => a.type === "resolve_choice")!
          .actionId,
        stateVersion: state.stateVersion,
      },
    });
    expect(immutableHash()).toBe(inputHash);
    expect(hashState(state)).toBe(stateHash);
    if (remaining === 1) {
      expect(input.playerView.own.gripOrHq.map((c) => c.title)).toEqual([
        "Sibyl",
      ]);
      expect(plan?.selectedPlan?.evidenceCodes).toContain(
        "corp_scored_ice_install_declines_without_current_agenda_exposure",
      );
      state = apply(
        state,
        input.legalActions.find((a) => a.actionId === decision.actionId)!,
        decision.selectedChoices,
      );
      continue;
    }
    const option = pending.options.find(
      (o) =>
        o.id === (decision.selectedChoices!.selectedOptionIds as string[])[0],
    )!;
    const serverId = option.metadata!.targetServerId as string;
    expect(installedServers.has(serverId)).toBe(false);
    installedServers.add(serverId);
    runtime = exportAiRuntimeCheckpoint(
      input,
      input.ownDeckSnapshot!.deckSnapshotId,
    );
    state = apply(
      state,
      input.legalActions.find((a) => a.actionId === decision.actionId)!,
      decision.selectedChoices,
    );
    expect(
      getPlayerView(state, "corp").servers.find((s) => s.id === serverId)?.ice,
    ).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ instanceId: option.value }),
      ]),
    );
  }
  expect(installedServers.size).toBe(1);
  expect(getPlayerView(state, "corp").own.gripOrHq.map((c) => c.title)).toEqual(
    ["Sibyl"],
  );
  expect(state.pendingChoice).toBeUndefined();
  expect(hashState(before)).toBe(initialHash);
  const replay = replayEvents(
    before,
    state.eventLog.filter((e) => e.stateVersionAfter > before.stateVersion),
  );
  expect(replay.ok).toBe(true);
  expect(replay.actualFinalStateHash).toBe(hashState(state));
});
