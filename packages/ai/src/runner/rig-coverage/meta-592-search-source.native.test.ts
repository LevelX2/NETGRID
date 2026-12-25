import assert from "node:assert/strict";
import { afterEach, expect, it } from "vitest";
import { getPlayerView, hashGameState } from "@netgrid/engine";
import type { PlayerAction } from "@netgrid/shared";
import {
  exportAiRuntimeCheckpoint,
  restoreAiRuntimeCheckpoint,
} from "../../evaluation/decision-checkpoints/runtime-checkpoint";
import { releaseAiMatchRuntime } from "../../runtime/match-runtime-memory";
import { runnerCoverageSearchSourceChoiceBinding } from "./coverage-bindings";
import { RealEngineFixtureBuilder } from "../../evaluation/real-engine-fixture-builder";
import {
  chooseSearchAction,
  nativeSearchStep,
  releaseSearchFixtures,
  searchChoiceIds,
  searchInput,
  searchPosition,
} from "./meta-592-search.test-support";

function preparedSourceChoice(credits = 59, restore = false) {
  const initial = searchPosition("stack", credits);
  let selected = chooseSearchAction(initial);
  expect(selected.action.type).toBe("play_event");
  expect(initial.cardInstances[selected.action.source]!.definitionId).toBe(322);
  const portfolio = selected.portfolio;
  assert.ok(portfolio);
  const executor = portfolio.instances.find(
    (instance) => instance.instanceId === portfolio.executorInstanceId,
  );
  const root = portfolio.instances.find(
    (instance) => instance.instanceId === portfolio.rootForegroundInstanceId,
  );
  expect(executor?.moduleId).toBe("runner.rig_and_coverage");
  expect(root?.target).toMatchObject({ kind: "server", id: "r3" });
  expect(executor?.parentInstanceId).toBe(root?.instanceId);
  expect(root?.openNeedIds).toContain(executor?.parentNeedId);
  if (restore) {
    assert.ok(selected.input.ownDeckSnapshot);
    const checkpoint = exportAiRuntimeCheckpoint(
      selected.input,
      selected.input.ownDeckSnapshot.deckSnapshotId,
    );
    releaseAiMatchRuntime(initial.matchId);
    restoreAiRuntimeCheckpoint(
      selected.input,
      selected.input.ownDeckSnapshot.deckSnapshotId,
      checkpoint,
      { preserveLiveCommitment: true },
    );
    const resumed = chooseSearchAction(initial);
    expect(resumed.action.actionId).toBe(selected.action.actionId);
    expect(resumed.portfolio?.rootForegroundInstanceId).toBe(root?.instanceId);
    expect(resumed.portfolio?.executorInstanceId).toBe(executor?.instanceId);
    selected = resumed;
  }
  let applied = nativeSearchStep(
    initial,
    selected.action,
    selected.decision.selectedChoices,
  );
  const prefixCommands = [applied.command];
  // The actual search first passes through its exclusive payment window.
  // Keep the freshly selected coverage parent through those native steps.
  for (
    let guard = 0;
    guard < 8 &&
    !applied.state.pendingChoice?.source.startsWith(
      "p3_38.stack_or_trash_program_install_source:",
    );
    guard++
  ) {
    expect(applied.state.runnerCostPenaltySupportWindow).toBeDefined();
    selected = chooseSearchAction(applied.state);
    expect(selected.portfolio?.rootForegroundInstanceId).toBe(root!.instanceId);
    expect(selected.portfolio?.executorInstanceId).toBe(executor!.instanceId);
    applied = nativeSearchStep(
      applied.state,
      selected.action,
      selected.decision.selectedChoices,
    );
    prefixCommands.push(applied.command);
  }
  expect(applied.state.pendingChoice?.source).toMatch(
    /^p3_38\.stack_or_trash_program_install_source:/,
  );
  const input = searchInput(applied.state);
  const heapOption = input.playerView.pendingChoice!.options.find(
    (option) => option.id === "source_heap" && option.value === "heap",
  );
  assert.ok(heapOption, "The competing Heap source must actually be offered");
  expect(heapOption.selectable).not.toBe(false);
  const choice = input.playerView.pendingChoice!;
  const resolve = input.legalActions.find(
    (action) =>
      action.type === "resolve_choice" &&
      action.choiceRequirements?.some((req) => req.choiceId === choice.choiceId),
  )!;
  expect(resolve.choiceRequirements!.find((req) => req.choiceId === choice.choiceId)!.optionIds).toContain(
    heapOption.id,
  );
  const binding = runnerCoverageSearchSourceChoiceBinding(
    input,
    selected.portfolio,
  );
  expect(binding).toMatchObject({
    actionId: resolve.actionId,
    optionId: "source_stack",
    origin: {
      rootPlanInstanceId: root!.instanceId,
      leafPlanInstanceId: executor!.instanceId,
      stateVersion: applied.state.stateVersion,
    },
  });
  return {
    initial,
    state: applied.state,
    prefixCommands,
    input,
    portfolio: selected.portfolio!,
    root: root!.instanceId,
    executor: executor!.instanceId,
  };
}

afterEach(releaseSearchFixtures);
it.each([
  { credits: 59, restore: false },
  { credits: 62, restore: true },
])(
  "keeps the Stack-bound answer despite a competing Heap program: %j",
  ({ credits, restore }) => {
    const hashes: string[] = [];
    for (let repeat = 0; repeat < 2; repeat++) {
      const prepared = preparedSourceChoice(credits, restore);
      let state = prepared.state;
      const commands: PlayerAction[] = [...prepared.prefixCommands];
      expect(
        state.runner.heap.some(
          (id) => state.cardInstances[id]!.definitionId === 223,
        ),
      ).toBe(true);
      expect(
        state.runner.heap.some(
          (id) => state.cardInstances[id]!.definitionId === 35,
        ),
      ).toBe(false);
      for (const stage of ["source", "target"] as const) {
        const selected = chooseSearchAction(state);
        expect(selected.portfolio?.rootForegroundInstanceId).toBe(
          prepared.root,
        );
        expect(selected.portfolio?.executorInstanceId).toBe(prepared.executor);
        if (stage === "source") {
          expect(selected.decision.selectedChoices?.selectedOptionIds).toEqual([
            "source_stack",
          ]);
        } else {
          const option = selected.input.playerView.pendingChoice!.options.find(
            (candidate) =>
              candidate.id === searchChoiceIds(selected.decision)[0],
          );
          expect(option?.card?.definitionId).toBe(35);
        }
        const applied = nativeSearchStep(
          state,
          selected.action,
          selected.decision.selectedChoices,
        );
        state = applied.state;
        commands.push(applied.command);
      }
      const view = getPlayerView(state, "runner");
      expect(view.own.rig?.some((card) => card.definitionId === 35)).toBe(true);
      expect(view.own.rig?.some((card) => card.definitionId === 223)).toBe(
        false,
      );
      let replayed = prepared.initial;
      for (const command of commands) {
        const selectedAction = searchInput(replayed).legalActions.find(
          (a) => a.actionId === command.actionId,
        );
        assert.ok(selectedAction);
        replayed = nativeSearchStep(
          replayed,
          selectedAction,
          command.selectedChoices,
        ).state;
      }
      expect(hashGameState(replayed)).toBe(hashGameState(state));
      hashes.push(hashGameState(state));
    }
    expect(hashes[0]).toBe(hashes[1]);
  },
);

it.each([
  "wrong_source",
  "stale_choice",
  "wrong_action",
  "wrong_option_value",
  "unselectable_stack",
  "missing_target",
  "duplicate_binding",
  "missing_state",
  "missing_search_action",
  "missing_search_version",
  "invalid_search_version",
  "wrong_root",
  "unavailable_heap_target",
])(
  "rejects a broken current source binding after its positive control: %s",
  (variant) => {
    const prepared = preparedSourceChoice();
    const input = structuredClone(prepared.input);
    const portfolio = structuredClone(prepared.portfolio);
    const executor = portfolio.instances.find(
      (instance) => instance.instanceId === portfolio.executorInstanceId,
    )!;
    const state = executor.moduleState as any;
    const choice = input.playerView.pendingChoice!;
    const binding = state.gap.directSearchChoiceBindings.find(
      (candidate: any) => candidate.actionId === state.selectedSearchActionId,
    );
    expect(
      runnerCoverageSearchSourceChoiceBinding(input, portfolio)?.optionId,
    ).toBe("source_stack");
    if (variant === "wrong_source") choice.sourceCardInstanceId = "other";
    if (variant === "stale_choice") choice.stateVersion--;
    if (variant === "wrong_action")
      input.legalActions.find(
        (action) =>
          action.type === "resolve_choice" &&
          action.choiceRequirements?.some((req) => req.choiceId === choice.choiceId),
      )!.choiceRequirements!.find((req) => req.choiceId === choice.choiceId)!.choiceId = "other";
    if (variant === "wrong_option_value")
      choice.options.find((option) => option.id === "source_stack")!.value =
        "heap";
    if (variant === "unselectable_stack")
      choice.options.find(
        (option) => option.id === "source_stack",
      )!.selectable = false;
    if (variant === "missing_target") delete binding.targetDefinitionId;
    if (variant === "duplicate_binding")
      state.gap.directSearchChoiceBindings.push(structuredClone(binding));
    if (variant === "missing_state") delete executor.moduleState;
    if (variant === "missing_search_action")
      delete state.selectedSearchActionId;
    if (variant === "missing_search_version")
      delete state.selectedSearchStateVersion;
    if (variant === "invalid_search_version")
      state.selectedSearchStateVersion = Number.NaN;
    if (variant === "wrong_root") portfolio.rootForegroundInstanceId = "other";
    if (variant === "unavailable_heap_target")
      binding.targetCardInstanceId = "absent-program";
    expect(() =>
      runnerCoverageSearchSourceChoiceBinding(input, portfolio),
    ).toThrow(/invalid_support_graph/);
  },
);

it.each([
  { credits: 9, lane: "plan" },
  { credits: 59, lane: "engine_window" },
])(
  "binds the executed search through optional payment in the $lane lane",
  ({ credits, lane }) => {
    const initial = searchPosition("stack", credits);
    RealEngineFixtureBuilder.forState(initial).withRunnerResourceInstalled(191);
    const opening = chooseSearchAction(initial);
    expect(opening.action.type).toBe("play_event");
    expect(initial.cardInstances[opening.action.source]!.definitionId).toBe(
      322,
    );
    const root = opening.portfolio!.rootForegroundInstanceId;
    const executor = opening.portfolio!.executorInstanceId;
    const opened = nativeSearchStep(initial, opening.action);
    const commands = [opened.command];
    let state = opened.state;
    expect(state.runnerCostPenaltySupportWindow).toBeDefined();
    const ready = chooseSearchAction(state);
    expect(
      ready.input.legalActions.some(
        (action) =>
          action.payload?.costPenaltySupportOriginalActionId ===
          opening.action.actionId,
      ),
    ).toBe(true);
    expect(ready.action.payload?.runnerCostPenaltySupportContinuation).toBe(
      true,
    );
    expect(ready.decision.decisionDebug?.planFirstDecision?.lane).toBe(lane);
    if (lane === "plan") {
      expect(
        ready.decision.decisionDebug?.planFirstDecision?.route,
      ).toMatchObject({
        actionId: ready.action.actionId,
        stateVersion: state.stateVersion,
      });
    }
    expect(ready.portfolio!.executorInstanceId).toBe(executor);
    const executionVersion = state.stateVersion;
    const resumed = nativeSearchStep(state, ready.action);
    commands.push(resumed.command);
    state = resumed.state;
    expect(state.pendingChoice?.source).toMatch(
      /^p3_38\.stack_or_trash_program_install_source:/,
    );
    expect(state.stateVersion).toBe(executionVersion + 1);
    expect(
      runnerCoverageSearchSourceChoiceBinding(
        searchInput(state),
        ready.portfolio,
      )?.optionId,
    ).toBe("source_stack");
    for (const stage of ["source", "target"] as const) {
      const selected = chooseSearchAction(state);
      expect(selected.portfolio!.rootForegroundInstanceId).toBe(root);
      expect(selected.portfolio!.executorInstanceId).toBe(executor);
      if (stage === "source") {
        expect(searchChoiceIds(selected.decision)).toEqual(["source_stack"]);
      } else {
        const option = selected.input.playerView.pendingChoice!.options.find(
          (candidate) => candidate.id === searchChoiceIds(selected.decision)[0],
        );
        expect(option?.card?.definitionId).toBe(35);
      }
      const applied = nativeSearchStep(
        state,
        selected.action,
        selected.decision.selectedChoices,
      );
      commands.push(applied.command);
      state = applied.state;
    }
    expect(
      getPlayerView(state, "runner").own.rig?.some(
        (card) => card.definitionId === 35,
      ),
    ).toBe(true);
    let replayed = initial;
    for (const command of commands) {
      const action = searchInput(replayed).legalActions.find(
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
  },
);
