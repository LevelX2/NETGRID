import { describe, expect, it } from "vitest";
import {
  fixture,
  install,
  activation,
  submit,
  putInHeap,
} from "../../../../../tests/cards/acquisition-removal/fixture";
import {
  apply,
  applyChoices,
  moveCorpCardToHq,
  moveRunnerCardCopyToGrip,
} from "../../test-fixtures/mechanic-smoke-fixtures";
import {
  getLegalActions,
  getPlayerView,
  hashState,
  replayEvents,
  validateGameState,
} from "../../index";
import type { GameState } from "@netgrid/shared";
function replay(before: GameState, after: GameState) {
  expect(
    replayEvents(before, after.eventLog.slice(before.eventLog.length)),
  ).toMatchObject({ ok: true, actualFinalStateHash: hashState(after) });
  expect(validateGameState(after)).toEqual({ ok: true, errors: [] });
}
function choose(state: GameState, id: string) {
  const option = state.pendingChoice!.options.find((o) => o.value === id)!;
  return applyChoices(state, "runner", [option.id]);
}
function use(state: GameState, id: string) {
  const action = activation(state, id);
  expect(action).toBeDefined();
  const result = submit(state, action!);
  if (!result.ok) throw new Error(result.error.message);
  return result.state;
}
describe("Tool Index normal Stack search", () => {
  it("pays action, credit and trash before searching; reveals one nonbreaker, then shuffles", () => {
    const f = install(fixture(), 661),
      before = structuredClone(f.state);
    const target = f.state.runner.stack.find(
      (id) => f.state.cardInstances[id]!.definitionId === 223,
    )!;
    const opened = use(f.state, f.id);
    expect(JSON.stringify(getPlayerView(opened, "corp"))).not.toContain(target);
    expect(opened.runner.heap).toContain(f.id);
    expect(opened.runner.credits).toBe(before.runner.credits - 1);
    expect(opened.runner.clicks).toBe(before.runner.clicks - 1);
    expect(opened.runner.memoryUsed).toBe(before.runner.memoryUsed - 1);
    expect(opened.pendingChoice).toMatchObject({
      minSelections: 0,
      maxSelections: 1,
      cardSearchPresentation: { selectableFilter: "non_icebreaker_program" },
    });
    expect(
      opened
        .pendingChoice!.options.filter((o) => o.selectable !== false)
        .some(
          (o) => f.state.cardInstances[String(o.value)]?.definitionId === 35,
        ),
    ).toBe(false);
    const after = choose(opened, target);
    expect(after.runner.grip).toContain(target);
    expect(after.runner.rig.programs).not.toContain(target);
    expect(after.randomCounter).toBeGreaterThan(before.randomCounter);
    replay(before, after);
    const publicText = JSON.stringify(getPlayerView(after, "corp"));
    expect(publicText).toContain("223");
  });
  it.each(["decline", "no_match", "empty"])(
    "still shuffles and consumes costs with %s",
    (mode) => {
      const f = install(fixture(), 661);
      if (mode !== "decline")
        for (const id of [...f.state.runner.stack])
          if (
            mode === "empty" ||
            f.state.cardInstances[id]!.definitionId !== 35
          ) {
            f.state.runner.stack = f.state.runner.stack.filter((x) => x !== id);
            f.state.runner.heap.push(id);
            f.state.cardInstances[id] = {
              ...f.state.cardInstances[id]!,
              zone: { side: "runner", zone: "heap" },
              faceup: true,
            };
          }
      const before = structuredClone(f.state),
        opened = use(f.state, f.id),
        after = applyChoices(opened, "runner", []);
      expect(after.runner.grip).toEqual(before.runner.grip);
      expect(after.runner.heap).toContain(f.id);
      expect(after.eventLog.at(-1)?.publicPayload).toMatchObject({
        selectedCount: 0,
        shufflePerformed: true,
      });
      replay(before, after);
    },
  );
  it("rejects a breaker choice, insufficient costs and stale source actions", () => {
    const f = install(fixture(), 661),
      action = activation(f.state, f.id)!;
    const opened = use(f.state, f.id),
      breaker = opened.pendingChoice!.options.find(
        (o) => f.state.cardInstances[String(o.value)]?.definitionId === 35,
      )!;
    expect(
      submit(
        opened,
        getLegalActions(opened, "runner").find(
          (a) => a.type === "resolve_choice",
        )!,
        [breaker.id],
      ).ok,
    ).toBe(false);
    const poor = structuredClone(f.state);
    poor.runner.credits = 0;
    expect(activation(poor, f.id)).toBeUndefined();
    expect(submit(poor, action).ok).toBe(false);
    const noClicks = structuredClone(f.state);
    noClicks.runner.clicks = 0;
    expect(activation(noClicks, f.id)).toBeUndefined();
    expect(submit(opened, action).ok).toBe(false);
  });
});
describe("Afterimage real removal cost and face-up Heap recovery", () => {
  it("removes source directly, clears MU, and recovers exactly one face-up program", () => {
    const f = install(fixture(), 662),
      target = putInHeap(f.state, 223),
      hidden = putInHeap(f.state, 35, false),
      before = structuredClone(f.state);
    expect(
      activation(f.state, f.id)!.payload?.cardImplementationSearchTargetIds,
    ).toContain(target);
    expect(
      activation(f.state, f.id)!.payload?.cardImplementationSearchTargetIds,
    ).not.toContain(hidden);
    const opened = use(f.state, f.id);
    expect(opened.cardInstances[f.id]!.zone).toMatchObject({
      side: "special",
      zone: "removed_from_game",
    });
    expect(opened.runner.heap).not.toContain(f.id);
    expect(opened.runner.memoryUsed).toBe(before.runner.memoryUsed - 1);
    expect(opened.runner.credits).toBe(before.runner.credits - 1);
    expect(opened.runner.clicks).toBe(before.runner.clicks - 1);
    expect(
      opened.pendingChoice!.options.some(
        (o) => o.value === hidden && o.selectable !== false,
      ),
    ).toBe(false);
    const after = choose(opened, target);
    expect(after.runner.grip).toContain(target);
    expect(after.runner.rig.programs).not.toContain(target);
    replay(before, after);
  });
  it("removes a normally daemon-hosted source without leaving a host binding or charging hosted MU twice", () => {
    const host = install(fixture(), 245),
      source = moveRunnerCardCopyToGrip(host.state, 662);
    const state = apply(
      host.state,
      "runner",
      (a) =>
        a.type === "install_card" &&
        a.payload?.cardId === source &&
        a.payload?.hostOnCardId === host.id,
    );
    const target = putInHeap(state, 223),
      before = structuredClone(state),
      after = choose(use(state, source), target);
    expect(after.cardInstances[source]!.hostedOn).toBeUndefined();
    expect(after.runner.rig.programs).toContain(host.id);
    expect(after.runner.memoryUsed).toBe(before.runner.memoryUsed);
    expect(after.runner.heap).not.toContain(source);
    replay(before, after);
  });
  it("cannot activate with only face-down or nonprogram targets, cannot decline, but can recover another copy", () => {
    const f = install(fixture(), 662);
    putInHeap(f.state, 35, false);
    putInHeap(f.state, 48);
    expect(activation(f.state, f.id)).toBeUndefined();
    const other = putInHeap(f.state, 662),
      opened = use(f.state, f.id);
    expect(submit(opened, getLegalActions(opened, "runner")[0]!, []).ok).toBe(
      false,
    );
    expect(choose(opened, other).runner.grip).toContain(other);
  });
  it("rejects a target that turned face-down during its exact pending choice without mutating the state", () => {
    const f = install(fixture(), 662),
      target = putInHeap(f.state, 223),
      opened = use(f.state, f.id),
      option = opened.pendingChoice!.options.find((o) => o.value === target)!;
    opened.cardInstances[target]!.faceup = false;
    const before = hashState(opened),
      choice = getLegalActions(opened, "runner").find(
        (a) => a.type === "resolve_choice",
      )!;
    expect(submit(opened, choice, [option.id]).ok).toBe(false);
    expect(hashState(opened)).toBe(before);
  });
  it("revalidates face-up state, sources and side; main phase excludes run windows", () => {
    const f = install(fixture(), 662),
      target = putInHeap(f.state, 223),
      action = activation(f.state, f.id)!;
    const hidden = structuredClone(f.state);
    hidden.cardInstances[target]!.faceup = false;
    expect(submit(hidden, action).ok).toBe(false);
    const wrong = structuredClone(f.state);
    wrong.cardInstances[f.id]!.controller = "corp";
    expect(submit(wrong, action).ok).toBe(false);
    const run = apply(f.state, "runner", (a) => a.type === "start_run");
    expect(activation(run, f.id)).toBeUndefined();
  });
});
describe("Forced Divestment face-up board condition", () => {
  function board(count = 4) {
    let state = fixture();
    for (const definition of [48, 647, 651, 58].slice(0, count))
      state = install(state, definition).state;
    state.activeSide = "corp";
    state.phase = "corp_action_phase";
    state.timingPoint = "corp_action.main";
    const source = moveCorpCardToHq(state, 663);
    return { state, source };
  }
  function operation(state: GameState, source: string) {
    return getLegalActions(state, "corp").find(
      (a) => a.type === "play_operation" && a.source === source,
    );
  }
  it("plays without tags at four face-up resources; pays normal costs and trashes one chosen resource", () => {
    const f = board(),
      before = structuredClone(f.state);
    expect(before.runner.tags).toBe(0);
    const result = submit(before, operation(before, f.source)!);
    if (!result.ok) throw new Error(result.error.message);
    const opened = result.state;
    expect(opened.corp.credits).toBe(before.corp.credits - 3);
    expect(opened.corp.clicks).toBe(before.corp.clicks - 1);
    expect(opened.pendingChoice).toMatchObject({
      minSelections: 1,
      maxSelections: 1,
      side: "corp",
    });
    const target = before.runner.rig.resources[0]!;
    const after = applyChoices(opened, "corp", [`target_${target}`]);
    expect(after.runner.heap).toContain(target);
    expect(after.runner.rig.resources).toHaveLength(3);
    replay(before, after);
  });
  it("preserves the normal resource-trash prevention response", () => {
    let state = fixture();
    for (const id of [48, 647, 651, 58, 211]) state = install(state, id).state;
    state.activeSide = "corp";
    state.phase = "corp_action_phase";
    state.timingPoint = "corp_action.main";
    const source = moveCorpCardToHq(state, 663),
      before = structuredClone(state),
      target = state.runner.rig.resources[0]!;
    const played = submit(state, operation(state, source)!);
    if (!played.ok) throw new Error(played.error.message);
    state = applyChoices(played.state, "corp", [`target_${target}`]);
    expect(
      state.eventModificationWindow?.candidates.some((c) =>
        c.preventedTrashTargetIds?.includes(target),
      ),
    ).toBe(true);
    const candidate = state.eventModificationWindow!.candidates.find((c) =>
      c.preventedTrashTargetIds?.includes(target),
    )!;
    state = applyChoices(state, "runner", [candidate.candidateId]);
    if (state.pendingChoice?.side === "runner") {
      const option = state.pendingChoice.options.find((o) => o.id === target)!;
      state = applyChoices(state, "runner", [option.id]);
    }
    expect(state.runner.rig.resources).toContain(target);
    expect(state.runner.heap).not.toContain(target);
    replay(before, state);
  });
  it("does not count concealed resources, rejects stale conditions and insufficient credits", () => {
    const three = board(3);
    expect(operation(three.state, three.source)).toBeUndefined();
    const f = board(),
      action = operation(f.state, f.source)!;
    f.state.cardInstances[f.state.runner.rig.resources[0]!]!.faceup = false;
    expect(operation(f.state, f.source)).toBeUndefined();
    expect(submit(f.state, action).ok).toBe(false);
    const poor = board();
    poor.state.corp.credits = 2;
    expect(operation(poor.state, poor.source)).toBeUndefined();
  });
});
