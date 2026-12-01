import { readFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { afterEach, expect, it } from "vitest";
import type { GameState } from "@netgrid/shared";
import type { AiDecisionInputWithDeckCapabilities } from "../../runtime/ai-decision-input";
import {
  applyAction,
  getPlayerView,
  hashState,
  replayEvents,
  validateGameState,
} from "@netgrid/engine";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import { buildAiDecisionInputDto } from "../../input-dto";
import { restoreAiRuntimeCheckpoint } from "../../evaluation/decision-checkpoints/runtime-checkpoint";
import { resetResidentPlanPortfolioMemory } from "../../plans/resident-plan-portfolio-memory";

afterEach(resetResidentPlanPortfolioMemory);

it("resolves the original second scored ICE installation with finite strength stock in the public rig", () => {
  const saved = JSON.parse(
    readFileSync(
      new URL("./fixtures/scored-install-faultline.json", import.meta.url),
      "utf8",
    ),
  );
  expect(Object.values(saved.validation).every(Boolean)).toBe(true);
  const state = saved.state as GameState;
  expect(hashState(state)).toBe(saved.source.stateHash);
  const input: AiDecisionInputWithDeckCapabilities = {
    ...saved.input,
    ...buildAiDecisionInputDto(saved.input),
  };
  const immutableInputHash = () =>
    createHash("sha256")
      .update(
        JSON.stringify({
          playerView: input.playerView,
          legalActions: input.legalActions,
        }),
      )
      .digest("hex");
  const before = immutableInputHash();
  expect(input.playerView.opponent).not.toHaveProperty("gripOrHq");
  expect(input.playerView.opponent.rig).toEqual(
    expect.arrayContaining([expect.objectContaining({ definitionId: 666 })]),
  );
  restoreAiRuntimeCheckpoint(
    input,
    input.ownDeckSnapshot!.deckSnapshotId,
    saved.runtime,
    { preserveLiveCommitment: true },
  );
  const decision = chooseAiAction(input);
  const plan = decision.decisionDebug?.planFirstDecision;
  const executor = plan?.selectedPlan?.instanceId;
  expect(typeof executor).toBe("string");
  expect(decision).toMatchObject({
    actionId: "cn",
    fallbackUsed: false,
    timeoutUsed: false,
    selectedChoices: {
      choiceId: "score_ice_install_228_2",
      selectedOptionIds: ["install_1"],
    },
  });
  expect(plan).toMatchObject({
    selectedPlan: { moduleId: "corp.defend_servers" },
    route: {
      planInstanceId: executor,
      stepId: executor + ":allocate",
      actionId: "cn",
      stateVersion: 228,
    },
  });
  expect(immutableInputHash()).toBe(before);
  expect(hashState(state)).toBe(saved.source.stateHash);
  const choices = decision.selectedChoices!;
  const option = input.playerView.pendingChoice!.options.find(
    (o) => o.id === (choices.selectedOptionIds as string[])[0],
  )!;
  const result = applyAction(state, {
    matchId: state.matchId,
    side: "corp",
    actionId: decision.actionId!,
    clientKnownStateVersion: state.stateVersion,
    selectedChoices: choices,
  });
  expect(result.ok).toBe(true);
  if (!result.ok) throw Error(JSON.stringify(result.error));
  expect(validateGameState(result.state).ok).toBe(true);
  const target = getPlayerView(result.state, "corp").servers.find(
    (s) => s.id === option.metadata!.targetServerId,
  );
  expect(target?.ice).toEqual(
    expect.arrayContaining([
      expect.objectContaining({ instanceId: option.value }),
    ]),
  );
  const replay = replayEvents(
    state,
    result.state.eventLog.filter(
      (e) => e.stateVersionAfter > state.stateVersion,
    ),
  );
  expect(replay.ok).toBe(true);
  expect(replay.actualFinalStateHash).toBe(hashState(result.state));
});
