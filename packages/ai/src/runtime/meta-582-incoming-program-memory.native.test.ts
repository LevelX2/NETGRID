import { assertReplayFacts } from "../test-fixtures/compact-input.test-support";
import { currentOffer } from "../test-fixtures/current-offer.test-support";
import { readFileSync } from "node:fs";
import { beforeEach, describe, expect, it } from "vitest";
import {
  applyAction,
  getPlayerView,
  hashGameState,
} from "../../../engine/src/index";
import { chooseAiAction } from "../ai-runtime-public-entrypoints";
import { buildAiDecisionInputDto } from "../input-dto";
import { restoreAiRuntimeCheckpoint } from "../evaluation/decision-checkpoints/runtime-checkpoint";
import {
  resetResidentPlanPortfolioMemory,
  restoreResidentPlanPortfolioMemorySnapshot,
} from "../plans/resident-plan-portfolio-memory";
import { buildPlanningStateIdentity } from "../plans/turn-planning-contracts";

const positions = [
  [7, 280],
  [19, 186],
] as const;

function installedDuplicate(input: Parameters<typeof chooseAiAction>[0]) {
  const options = input.playerView.pendingChoice!.options.filter(
    (option) => option.card?.definitionId === 35,
  );
  expect(options).toHaveLength(1);
  const duplicate = options[0]!;
  expect(input.playerView.own.rig).toContainEqual(
    expect.objectContaining({ instanceId: duplicate.value, definitionId: 35 }),
  );
  return duplicate;
}

function fixture(game: number, decision: number) {
  return JSON.parse(
    readFileSync(
      new URL(
        `./test-fixtures/meta582-g${game}-d${decision}-memory.json`,
        import.meta.url,
      ),
      "utf8",
    ),
  );
}

beforeEach(resetResidentPlanPortfolioMemory);

describe("pairing 582 incoming identical program preserves recurring economy", () => {
  it.each(positions)(
    "G%i D%i replaces the installed duplicate",
    (g, d) => {
      const f = fixture(g, d),
        cp = f.checkpoint;
      assertReplayFacts(cp.validation);
      expect(hashGameState(f.state)).toBe(cp.stateHash);
      cp.input.planningStateIdentity = buildPlanningStateIdentity(cp.input);
      restoreAiRuntimeCheckpoint(
        cp.input,
        cp.input.ownDeckSnapshot.deckSnapshotId,
        cp.runtime,
      );
      restoreResidentPlanPortfolioMemorySnapshot(
        cp.input,
        cp.runtime.residentPlanPortfolio,
      );
      const before = JSON.stringify(cp.input),
        selected = chooseAiAction(cp.input);
      expect(selected.fallbackUsed).toBe(false);
      expect(selected.timeoutUsed).toBe(false);
      const duplicate = installedDuplicate(cp.input);
      expect(selected.actionId).toBe(currentOffer(cp.input, "resolve_choice").actionId);
      expect(selected.selectedChoices).toEqual({
        choiceId: cp.input.playerView.pendingChoice.choiceId,
        selectedOptionIds: [duplicate.id],
      });
      expect(
        selected.decisionDebug!.planFirstDecision!.executionOrigin,
      ).toMatchObject({
        rootPlanInstanceId: "rules",
        leafPlanInstanceId: "rules.window_resolution",
        side: "runner",
        stateVersion: cp.stateVersion,
        windowKind: "mandatory_choice",
        windowId: `runner_action.main:${cp.stateVersion}`,
      });
      expect(JSON.stringify(cp.input)).toBe(before);
      if (!selected.actionId || !selected.selectedChoices)
        throw new Error("Expected the direct native memory choice.");
      const command = {
        matchId: f.state.matchId,
        side: "runner" as const,
        actionId: selected.actionId,
        clientKnownStateVersion: f.state.stateVersion,
        selectedChoices: selected.selectedChoices,
      };
      const applied = applyAction(f.state, command);
      expect(applied.ok).toBe(true);
      if (!applied.ok) throw new Error("Native memory action rejected");
      const view = getPlayerView(applied.state, "runner");
      const rig = view.own.rig;
      if (!rig) throw new Error("Native Runner rig projection missing.");
      expect(rig.some((c) => c.instanceId === duplicate.value)).toBe(false);
      const supports = cp.input.playerView.own.rig.filter((c: any) =>
        [
          223,
          247,
          283,
        ].includes(c.definitionId),
      );
      for (const card of supports)
        expect(rig.some((c) => c.instanceId === card.instanceId)).toBe(true);
      expect(
        rig.some((c) => c.definitionId === 35),
      ).toBe(true);
      expect(view.own.memoryUsed).toBeLessThanOrEqual(view.own.memoryLimit!);
      const replay = applyAction(f.state, command);
      expect(replay.ok && hashGameState(replay.state)).toBe(
        hashGameState(applied.state),
      );
    },
  );

  it.each(positions)(
    "retains G%i D%i choices through the shared DTO",
    (g, d) => {
      const cp = fixture(g, d).checkpoint;
      cp.input = { ...cp.input, ...buildAiDecisionInputDto(cp.input) };
      cp.input.planningStateIdentity = buildPlanningStateIdentity(cp.input);
      restoreAiRuntimeCheckpoint(
        cp.input,
        cp.input.ownDeckSnapshot.deckSnapshotId,
        cp.runtime,
      );
      restoreResidentPlanPortfolioMemorySnapshot(
        cp.input,
        cp.runtime.residentPlanPortfolio,
      );
      expect(chooseAiAction(cp.input).selectedChoices).toEqual({
        choiceId: cp.input.playerView.pendingChoice.choiceId,
        selectedOptionIds: [installedDuplicate(cp.input).id],
      });
    },
  );

  it.each([false, true])(
    "keeps a useful second breaker when duplicate economy is cheaper to lose DTO=%s",
    (dto) => {
      const f = fixture(23, 296),
        cp = f.checkpoint;
      if (dto) cp.input = { ...cp.input, ...buildAiDecisionInputDto(cp.input) };
      cp.input.planningStateIdentity = buildPlanningStateIdentity(cp.input);
      restoreAiRuntimeCheckpoint(
        cp.input,
        cp.input.ownDeckSnapshot.deckSnapshotId,
        cp.runtime,
      );
      restoreResidentPlanPortfolioMemorySnapshot(
        cp.input,
        cp.runtime.residentPlanPortfolio,
      );
      const selected = chooseAiAction(cp.input);
      // This state already has two Vewy copies, Cloak and Invisibility. Keeping
      // two consumable breakers still preserves six recurring credits.
      const options = cp.input.playerView.pendingChoice.options.filter(
        (option: { card?: { definitionId?: number } }) => option.card?.definitionId === 283,
      );
      expect(options).toHaveLength(2);
      const selectedIds = selected.selectedChoices?.selectedOptionIds;
      if (!Array.isArray(selectedIds)) throw new Error("Missing replacement selection");
      expect(selectedIds).toHaveLength(1);
      const removed = options.find((option: { id: string }) => option.id === selectedIds[0]);
      expect(removed).toBeDefined();
      expect(selected.selectedChoices?.choiceId).toBe(cp.input.playerView.pendingChoice.choiceId);
      if (!selected.actionId || !selected.selectedChoices)
        throw new Error("Expected the direct native memory choice.");
      const result = applyAction(f.state, {
        matchId: f.state.matchId,
        side: "runner",
        actionId: selected.actionId,
        clientKnownStateVersion: f.state.stateVersion,
        selectedChoices: selected.selectedChoices,
      });
      expect(result.ok).toBe(true);
      if (!result.ok) throw new Error("Native counterexample rejected");
      const view = getPlayerView(result.state, "runner");
      const rig = view.own.rig;
      if (!rig) throw new Error("Native Runner rig projection missing.");
      expect(
        rig.filter((c) => c.definitionId === 35),
      ).toHaveLength(2);
      expect(rig.some((c) => c.instanceId === removed.value)).toBe(false);
      expect(rig.filter((c) => c.definitionId === 283)).toHaveLength(1);
      expect(rig.some((c) => c.definitionId === 223)).toBe(true);
      expect(
        rig.some((c) => c.definitionId === 247),
      ).toBe(true);
    },
  );
});
