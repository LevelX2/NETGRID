import assert from "node:assert/strict";
import { afterEach, expect, it } from "vitest";
import { getLegalActions, getPlayerView, hashGameState } from "@netgrid/engine";
import type { PlayerAction } from "@netgrid/shared";
import {
  exportAiRuntimeCheckpoint,
  restoreAiRuntimeCheckpoint,
} from "../../evaluation/decision-checkpoints/runtime-checkpoint";
import { releaseAiMatchRuntime } from "../../runtime/match-runtime-memory";
import {
  chooseSearchAction,
  nativeSearchStep,
  releaseSearchFixtures,
  searchChoiceIds,
  searchPosition,
} from "./meta-592-search.test-support";

afterEach(releaseSearchFixtures);

it("uses the bound four-card Remote floor with an empty Stack and a legal competing R&D Run (SP-757)", () => {
  const state = searchPosition("heap");
  const selected = chooseSearchAction(state);
  expect(selected.input.playerView.own.gripOrHq).toHaveLength(5);
  expect(selected.input.playerView.own.stackOrRdCount).toBe(0);
  expect(
    selected.input.legalActions.some(
      (a) => a.type === "start_run" && a.payload?.serverId === "rd",
    ),
  ).toBe(true);
  const run = selected.input.legalActions.find(
    (a) => a.type === "start_run" && a.payload?.serverId === "r3",
  );
  assert.ok(run);
  expect(selected.action.type).toBe("play_event");
  expect(state.cardInstances[selected.action.source]!.definitionId).toBe(322);
  const portfolio = selected.portfolio!;
  const executor = portfolio.instances.find(
    (p) => p.instanceId === portfolio.executorInstanceId,
  )!;
  const root = portfolio.instances.find(
    (p) => p.instanceId === portfolio.rootForegroundInstanceId,
  )!;
  const gap = (executor.moduleState as any).gap;
  expect(executor.moduleId).toBe("runner.rig_and_coverage");
  expect(executor.parentInstanceId).toBe(root.instanceId);
  expect(root.openNeedIds).toContain(executor.parentNeedId);
  expect(root.target).toMatchObject({ kind: "server", id: "r3" });
  expect(gap.targetRunActionId).toBe(run.actionId);
  expect(gap.priorityClass).toBe("P2");
  expect(gap.directSearchActionIds).toContain(selected.action.actionId);
  nativeSearchStep(state, selected.action, selected.decision.selectedChoices);
});

it.each([false, true])(
  "carries the native Heap search into the same Remote Run and access, restored=%s",
  (restore) => {
    const hashes: string[] = [];
    for (let repeat = 0; repeat < 2; repeat++) {
      const initial = searchPosition("heap");
      let state = initial;
      const targetAgenda = state.corp.servers.find((s) => s.id === "r3")!
        .root[0]!;
      const turn = state.turnSerial;
      const commands: PlayerAction[] = [];
      let sourceChosen = false;
      let targetChosen = false;
      let targetRunStarted = false;
      let rentUsed = false;
      const first = chooseSearchAction(state);
      expect(first.action.type).toBe("play_event");
      expect(state.cardInstances[first.action.source]!.definitionId).toBe(322);
      const root = first.portfolio!.rootForegroundInstanceId;
      if (restore) {
        assert.ok(first.input.ownDeckSnapshot);
        const checkpoint = exportAiRuntimeCheckpoint(
          first.input,
          first.input.ownDeckSnapshot.deckSnapshotId,
        );
        releaseAiMatchRuntime(state.matchId);
        restoreAiRuntimeCheckpoint(
          first.input,
          first.input.ownDeckSnapshot.deckSnapshotId,
          checkpoint,
          { preserveLiveCommitment: true },
        );
      }
      for (
        let guard = 0;
        guard < 48 &&
        !(state.runner.scoreArea.includes(targetAgenda) && !state.run);
        guard++
      ) {
        expect(state.turnSerial).toBe(turn);
        const side = getLegalActions(state, "runner").length
          ? "runner"
          : "corp";
        const selected = chooseSearchAction(state, side);
        if (commands.length === 0)
          expect(selected.action.actionId).toBe(first.action.actionId);
        if (side === "runner" && !targetChosen)
          expect(selected.portfolio?.rootForegroundInstanceId).toBe(root);
        const choice = selected.input.playerView.pendingChoice;
        if (
          choice?.source.startsWith(
            "p3_38.stack_or_trash_program_install_source:",
          )
        ) {
          expect(selected.decision.selectedChoices?.selectedOptionIds).toEqual([
            "source_heap",
          ]);
          sourceChosen = true;
        } else if (choice?.source.startsWith("p3_38.")) {
          const option = choice.options.find(
            (o) => o.id === searchChoiceIds(selected.decision)[0],
          );
          expect(option?.card?.definitionId).toBe(35);
          targetChosen = true;
        }
        if (selected.action.type === "start_run") {
          expect(sourceChosen && targetChosen).toBe(true);
          expect(selected.action.payload?.serverId).toBe("r3");
          expect(state.runner.grip).toHaveLength(4);
          targetRunStarted = true;
        }
        if (state.cardInstances[selected.action.source]?.definitionId === 35)
          rentUsed = true;
        const applied = nativeSearchStep(
          state,
          selected.action,
          selected.decision.selectedChoices,
        );
        state = applied.state;
        commands.push(applied.command);
      }
      expect(sourceChosen && targetChosen && targetRunStarted && rentUsed).toBe(
        true,
      );
      expect(state.runner.scoreArea).toContain(targetAgenda);
      expect(state.run).toBeUndefined();
      expect(getPlayerView(state, "runner").own.agendaPoints).toBeGreaterThan(
        getPlayerView(initial, "runner").own.agendaPoints,
      );
      let replayed = initial;
      for (const command of commands) {
        const action = getLegalActions(replayed, command.side).find(
          (a) => a.actionId === command.actionId,
        );
        assert.ok(action);
        replayed = nativeSearchStep(
          replayed,
          action,
          command.selectedChoices,
        ).state;
      }
      expect(hashGameState(replayed)).toBe(hashGameState(state));
      hashes.push(hashGameState(state));
    }
    expect(hashes[0]).toBe(hashes[1]);
  },
);

it("rejects the temporary search after a real installation leaves too little hand and no draw", () => {
  let state = searchPosition("heap");
  const positive = chooseSearchAction(state);
  expect(state.cardInstances[positive.action.source]!.definitionId).toBe(322);
  const chiba = state.runner.grip.find(
    (id) => state.cardInstances[id]!.definitionId === 191,
  )!;
  const install = getLegalActions(state, "runner").find(
    (a) => a.type === "install_card" && a.source === chiba,
  );
  assert.ok(install);
  state = nativeSearchStep(state, install).state;
  const handControl = structuredClone(state);
  releaseAiMatchRuntime(state.matchId);
  const selected = chooseSearchAction(state);
  expect(selected.input.playerView.own.gripOrHq).toHaveLength(4);
  expect(selected.input.playerView.own.stackOrRdCount).toBe(0);
  const search = selected.input.legalActions.find(
    (a) =>
      a.type === "play_event" &&
      state.cardInstances[a.source]?.definitionId === 322,
  );
  assert.ok(search, "The rejected search must remain legal and payable");
  expect(selected.action.actionId).not.toBe(search.actionId);
  const gaps = selected
    .portfolio!.instances.filter(
      (p) => p.moduleId === "runner.rig_and_coverage",
    )
    .map((p) => (p.moduleState as any).gap);
  const run = selected.input.legalActions.find(
    (a) => a.type === "start_run" && a.payload?.serverId === "r3",
  );
  assert.ok(run);
  const gap = gaps.find((g) => g.targetRunActionId === run.actionId);
  assert.ok(gap, "The bound Remote need must still exist");
  expect(gap.directSearchActionIds).not.toContain(search.actionId);
  expect(
    gap.recoveryEvidenceCodes?.some((code: string) =>
      code.endsWith("search_run_and_hand_preparation_do_not_fit"),
    ),
  ).toBe(true);
  nativeSearchStep(state, selected.action, selected.decision.selectedChoices);
  // Isolate the hand floor from the action already spent on installation.
  // This is an authored comparison, not a draw from the empty Stack.
  const filler = handControl.runner.heap.find(
    (id) => handControl.cardInstances[id]!.definitionId === 320,
  );
  assert.ok(filler);
  handControl.runner.heap = handControl.runner.heap.filter(
    (id) => id !== filler,
  );
  handControl.runner.grip.push(filler);
  handControl.cardInstances[filler]!.zone = { side: "runner", zone: "grip" };
  expect(handControl.runner.clicks).toBe(state.runner.clicks);
  expect(handControl.runner.credits).toBe(state.runner.credits);
  expect(handControl.runner.rig).toEqual(state.runner.rig);
  expect(handControl.runner.stack).toHaveLength(0);
  releaseAiMatchRuntime(handControl.matchId);
  const admitted = chooseSearchAction(handControl);
  expect(handControl.runner.grip).toHaveLength(5);
  expect(handControl.cardInstances[admitted.action.source]!.definitionId).toBe(
    322,
  );
  nativeSearchStep(
    handControl,
    admitted.action,
    admitted.decision.selectedChoices,
  );
});
