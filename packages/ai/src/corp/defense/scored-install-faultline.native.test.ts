import { removeFromAllZones } from "../../../../engine/src/game/state/zone-mutation";
import { scoredIceInstallFacts } from "./scored-ice-install";
import { scoredIceInstallProtection } from "./scored-ice-install-protection";
import { createHash } from "node:crypto";
import { afterEach, expect, it } from "vitest";
import type { DeckDefinition, GameState, LegalAction } from "@netgrid/shared";
import {
  applyAction,
  createGameAfterSetup,
  getLegalActions,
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

it.each([
  [642, 1],
  [659, 2],
])(
  "installs only beneficial current ICE with finite strength stock and restored commitment: second=%i",
  (secondIce, installedCount) => {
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
      .withCorpCardInHq(secondIce)
      .withRunnerProgramInstalled(629)
      .withRunnerProgramInstalled(630)
      .withRunnerProgramInstalled(631)
      .withRunnerProgramInstalled(666);
    if (secondIce === 659) {
      const extra = Object.values(state.cardInstances).find(
        (c) =>
          c.owner === "corp" &&
          c.definitionId === secondIce &&
          !state.corp.hq.includes(c.instanceId),
      );
      if (!extra) throw Error("Missing declared second physical ICE copy");
      removeFromAllZones(state, extra.instanceId);
      state.corp.hq.push(extra.instanceId);
      state.cardInstances[extra.instanceId] = {
        ...extra,
        zone: { side: "corp", zone: "hq" },
        faceup: false,
        rezzed: false,
      };
    }
    state.runner.memoryUsed = 4;
    expect(validateGameState(state).ok).toBe(true);
    const availableIce = [...state.corp.hq];
    expect(availableIce).toHaveLength(2);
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
        expect.arrayContaining([
          expect.objectContaining({ definitionId: 666 }),
        ]),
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
    const installedIce = new Set<string>();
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
      const resolve = input.legalActions.find(
        (a) => a.type === "resolve_choice",
      )!;
      const selectedIds = decision.selectedChoices?.selectedOptionIds;
      if (!Array.isArray(selectedIds))
        throw Error("Missing native allocation selection");
      if (selectedIds.length === 0) {
        const facts = scoredIceInstallFacts(input, resolve, pending);
        expect(facts.options.length).toBeGreaterThan(0);
        for (const option of facts.options) {
          if (option.serverId === "new_remote") continue;
          const route = scoredIceInstallProtection(
            input,
            facts.source.instanceId,
            option,
          );
          expect(route).toMatchObject({
            knowledge: "known",
            effect: "no_progress",
          });
          if (route.knowledge !== "known")
            throw Error("Missing native protection projection");
          expect(route.after.minimumSatisfyingProtection).toBeUndefined();
        }
        state = apply(state, resolve, decision.selectedChoices);
        continue;
      }
      expect(decision).toMatchObject({
        actionId: resolve.actionId,
        fallbackUsed: false,
        timeoutUsed: false,
        selectedChoices: {
          choiceId: pending.choiceId,
          selectedOptionIds: [expect.any(String)],
        },
      });
      expect(plan).toMatchObject({
        selectedPlan: { moduleId: "corp.defend_servers" },
        route: {
          planInstanceId: executor,
          stepId: plan!.selectedStep!.stepId,
          actionId: resolve.actionId,
          stateVersion: state.stateVersion,
        },
      });
      expect(immutableHash()).toBe(inputHash);
      expect(hashState(state)).toBe(stateHash);
      const option = pending.options.find(
        (o) =>
          o.id === (decision.selectedChoices!.selectedOptionIds as string[])[0],
      )!;
      const serverId = option.metadata!.targetServerId as string;
      if (typeof option.value !== "string") throw Error("No bound physical ICE");
      const iceId = option.value;
      expect(availableIce).toContain(iceId);
      expect(state.corp.hq).toContain(iceId);
      expect(installedIce.has(iceId)).toBe(false);
      installedIce.add(iceId);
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
      expect(state.corp.servers.find((s) => s.id === serverId)!.ice).toContain(iceId);
      expect(state.corp.hq).not.toContain(iceId);
    }
    expect(installedServers.size).toBe(installedCount);
    expect(installedIce.size).toBe(installedCount);
    const unselectedIce = availableIce.filter((id) => !installedIce.has(id));
    expect([...state.corp.hq].sort()).toEqual([...unselectedIce].sort());
    if (installedCount === 1)
      expect(state.cardInstances[unselectedIce[0]!]!.definitionId).toBe(secondIce);
    expect(state.pendingChoice).toBeUndefined();
    expect(hashState(before)).toBe(initialHash);
    const replay = replayEvents(
      before,
      state.eventLog.filter((e) => e.stateVersionAfter > before.stateVersion),
    );
    expect(replay.ok).toBe(true);
    expect(replay.actualFinalStateHash).toBe(hashState(state));
  },
);
