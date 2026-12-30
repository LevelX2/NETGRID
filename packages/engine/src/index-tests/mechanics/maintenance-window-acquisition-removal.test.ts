import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { readRevealedSearchInstallReceipt } from "@netgrid/shared";
import * as registry from "../../card-implementations/registry";
import { publicInstallationOf } from "../../game/state/public-installation";
import { cardSpec as friends } from "../../../../cards/src/specs/maintenance-window/mw_c30_forced-divestment.card-spec";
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
  putCorpIceOnServer,
  putCorpIceCopyOnServer,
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
  it("pays only the trash cost before searching; reveals one nonbreaker, then shuffles", () => {
    const f = install(fixture(), 661),
      before = structuredClone(f.state);
    const target = f.state.runner.stack.find(
      (id) => f.state.cardInstances[id]!.definitionId === 223,
    )!;
    const opened = use(f.state, f.id);
    expect(JSON.stringify(getPlayerView(opened, "corp"))).not.toContain(target);
    expect(opened.runner.heap).toContain(f.id);
    expect(opened.runner.credits).toBe(before.runner.credits);
    expect(opened.runner.clicks).toBe(before.runner.clicks);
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
    for (const side of ["runner", "corp"] as const) {
      const a = getPlayerView(opened, side).publicEvents.at(-1)!;
      const b = getPlayerView(after, side).publicEvents.at(-1)!;
      const origin = a.publicPayload.chronicleParts?.find(p => p.receipt.kind === "revealedSearchInstall");
      const result = b.publicPayload.chronicleParts?.find(p => p.receipt.kind === "revealedSearchInstall");
      expect(origin && readRevealedSearchInstallReceipt(a, origin)).toMatchObject({ phase: "opened", searchOnly: true, played: false, paidCredits: 0, sourceTrashed: true });
      expect(result && readRevealedSearchInstallReceipt(b, result)).toMatchObject({ phase: "searched", foundDefinitionIds: [223] });
      expect(result?.status).toBe("completed");
    }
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
      const e = getPlayerView(after, "corp").publicEvents.at(-1)!;
      const part = e.publicPayload.chronicleParts?.find(p => p.receipt.kind === "revealedSearchInstall");
      expect(part && readRevealedSearchInstallReceipt(e, part)).toMatchObject({ phase: "searched", foundDefinitionIds: [] });
      expect(part?.status).toBe("completed");
      replay(before, after);
    },
  );
  it("rejects a breaker choice, accepts zero credits and clicks and stale source actions", () => {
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
    expect(activation(poor, f.id)).toBeDefined();
    expect(submit(poor, action).ok).toBe(true);
    const noClicks = structuredClone(f.state);
    noClicks.runner.clicks = 0;
    expect(activation(noClicks, f.id)).toBeDefined();
    expect(submit(opened, action).ok).toBe(false);
  });
});
describe("Afterimage real removal cost and face-up Heap recovery", () => {
  it("removes source directly, clears MU, and recovers exactly one face-up program", () => {
    const f = install(fixture(), 662),
      target = putInHeap(f.state, 223),
      hidden = putInHeap(f.state, 35, false),
      before = structuredClone(f.state);
    const actions = getLegalActions(f.state, "runner").filter(
      (a) => a.source === f.id && a.type === "activated_card_ability",
    );
    expect(actions.map((x) => x.payload?.targetCardId)).toEqual([target]);
    expect(actions.some((a) => a.payload?.targetCardId === hidden)).toBe(false);
    const after = use(f.state, f.id);
    expect(after.cardInstances[f.id]!.zone.zone).toBe("removed_from_game");
    expect(after.runner.heap).not.toContain(f.id);
    expect(after.runner.rig.programs).toContain(target);
    expect(after.runner.grip).not.toContain(target);
    expect(after.runner.credits).toBe(
      before.runner.credits - Number(actions[0]!.payload!.installCostPaid),
    );
    expect(after.runner.clicks).toBe(before.runner.clicks - 1);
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
      after = use(state, source);
    expect(after.runner.rig.programs).toContain(target);
    expect(after.cardInstances[source]!.hostedOn).toBeUndefined();
    expect(after.runner.rig.programs).toContain(host.id);
    expect(after.runner.memoryUsed).toBe(before.runner.memoryUsed + 1);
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
    expect(opened.runner.rig.programs).toContain(other);
  });
  it("uses the freed MU and the exact printed discount", () => {
    const f = install(fixture(), 662);
    const target = putInHeap(f.state, 662);
    f.state.runner.memoryLimit = f.state.runner.memoryUsed;
    f.state.runner.credits = 0;
    const before = structuredClone(f.state);
    const after = use(f.state, f.id);
    expect(after.runner.rig.programs).toContain(target);
    expect(after.runner.memoryUsed).toBe(before.runner.memoryUsed);
    expect(after.runner.credits).toBe(0);
    replay(before, after);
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
describe("generic resource removal gated by the previous Runner turn", () => {
  const operationId = friends.identity.cardDefinitionId;
  const price = friends.engine.characteristics.playCost.credits;
  // The published operation now offers a choice between inspecting the Grip
  // and trashing an open contact or cyberpunk. Its native tests live in
  // wartungsfenster-we-know-your-friends.test.ts. Exercise the independent
  // run threshold, prevention and concealed-target protocol here.
  beforeEach(() => {
    const original = registry.cardImplementationForDefinitionId;
    vi.spyOn(registry, "cardImplementationForDefinitionId").mockImplementation(
      (id) => {
        const rule = original(id);
        if (id !== operationId || !rule) return rule;
        return {
          ...rule,
          corpUtility: {
            kind: "trash_runner_resources",
            minimumRunsLastTurn: 3,
            min: 1,
            max: 1,
            selectionOrdering: "unordered",
            visibility: "public",
          },
        };
      },
    );
  });
  afterEach(() => vi.restoreAllMocks());
  function board(runs = 3, resources = [48]) {
    let state = fixture();
    for (const definition of resources)
      state = install(state, definition).state;
    state.runnerTurnFlags!.runAttemptsLastTurn = runs;
    state.activeSide = "corp";
    state.phase = "corp_action_phase";
    state.timingPoint = "corp_action.main";
    const source = moveCorpCardToHq(state, operationId);
    return { state, source };
  }
  function operation(state: GameState, source: string) {
    return getLegalActions(state, "corp").find(
      (a) => a.type === "play_operation" && a.source === source,
    );
  }
  it.each([3, 4])(
    "plays without tags after %i begun runs and pays the printed price to trash one chosen resource",
    (runs) => {
      const f = board(runs),
        before = structuredClone(f.state);
      before.corp.credits = price;
      expect(before.runner.tags).toBe(0);
      const result = submit(before, operation(before, f.source)!);
      if (!result.ok) throw new Error(result.error.message);
      const opened = result.state;
      expect(opened.corp.credits).toBe(0);
      expect(opened.corp.clicks).toBe(before.corp.clicks - 1);
      expect(opened.pendingChoice).toMatchObject({
        minSelections: 1,
        maxSelections: 1,
        side: "corp",
      });
      const target = before.runner.rig.resources[0]!;
      const selected = opened.pendingChoice!.options.find(
        (o) => o.value === target,
      );
      expect(selected).toBeDefined();
      const after = applyChoices(opened, "corp", [selected!.id]);
      expect(after.runner.heap).toContain(target);
      expect(after.runner.rig.resources).toHaveLength(0);
      replay(before, after);
    },
  );
  it.each([48, 191])(
    "preserves trash prevention and visibility for resource %i",
    (resourceDefinitionId) => {
      const f = board(3, [resourceDefinitionId, 211]);
      let state = f.state;
      const source = f.source,
        before = structuredClone(state),
        target = state.runner.rig.resources[0]!;
      const played = submit(state, operation(state, source)!);
      if (!played.ok) throw new Error(played.error.message);
      const binding =
        played.state.pendingRunnerInstalledMultiTrash!.eligibleTargets.find(
          (entry) => entry.cardInstanceId === target,
        )!;
      const concealed = resourceDefinitionId === 191;
      const slot = played.state.runner.rig.resources.indexOf(target);
      expect(slot).toBeGreaterThanOrEqual(0);
      const reference = concealed
        ? `s${slot.toString(36)}`
        : publicInstallationOf(played.state, target);
      expect(binding.choiceValue).toBe(concealed ? reference : target);
      expect(reference).not.toBe(target);
      const option = getPlayerView(
        played.state,
        "corp",
      ).pendingChoice!.options.find(
        (entry) => entry.value === reference,
      )!;
      expect(option.id).toBe(`target_${reference}`);
      state = applyChoices(played.state, "corp", [option.id]);
      expect(
        state.eventModificationWindow?.candidates.some((c) =>
          c.preventedTrashTargetIds?.includes(target),
        ),
      ).toBe(true);
      if (resourceDefinitionId === 191) {
        expect(JSON.stringify(getPlayerView(state, "corp"))).not.toContain(
          target,
        );
        expect(JSON.stringify(getPlayerView(state, "corp"))).not.toContain(
          "Chiba Bank Account",
        );
      }
      const candidate = state.eventModificationWindow!.candidates.find((c) =>
        c.preventedTrashTargetIds?.includes(target),
      )!;
      state = applyChoices(state, "runner", [candidate.candidateId]);
      if (state.pendingChoice?.side === "runner") {
        const option = state.pendingChoice.options.find(
          (o) => o.id === target,
        )!;
        state = applyChoices(state, "runner", [option.id]);
      }
      expect(state.runner.rig.resources).toContain(target);
      expect(state.runner.heap).not.toContain(target);
      if (resourceDefinitionId === 191) {
        expect(state.cardInstances[target]!.faceup).toBe(false);
        expect(JSON.stringify(getPlayerView(state, "corp"))).not.toContain(
          "Chiba Bank Account",
        );
      }
      replay(before, state);
    },
  );
  it.each([0, 1, 2])(
    "does not play after %i runs even with four resources or three current-turn runs",
    (runs) => {
      const f = board(runs, [48, 647, 651, 58]);
      f.state.runnerTurnFlags!.runAttemptsThisTurn = 3;
      expect(operation(f.state, f.source)).toBeUndefined();
    },
  );
  it("rejects stale run conditions, insufficient credits and a missing resource without mutation", () => {
    const f = board(),
      action = operation(f.state, f.source)!;
    f.state.runnerTurnFlags!.runAttemptsLastTurn = 2;
    const before = hashState(f.state);
    expect(operation(f.state, f.source)).toBeUndefined();
    expect(submit(f.state, action).ok).toBe(false);
    expect(hashState(f.state)).toBe(before);
    const poor = board();
    poor.state.corp.credits = price - 1;
    expect(operation(poor.state, poor.source)).toBeUndefined();
    const empty = board(3, []);
    expect(operation(empty.state, empty.source)).toBeUndefined();
  });
  it("offers a concealed resource by its public slot, revealing its identity only after trash", () => {
    const f = board(3, [191]),
      target = f.state.runner.rig.resources[0]!,
      before = structuredClone(f.state);
    expect(before.cardInstances[target]!.faceup).toBe(false);
    const result = submit(before, operation(before, f.source)!);
    if (!result.ok) throw new Error(result.error.message);
    const opened = result.state,
      view = getPlayerView(opened, "corp"),
      [option] = view.pendingChoice!.options;
    expect(option).toMatchObject({ label: "Verdeckte Runner-Ressource" });
    expect(option!.value).not.toBe(target);
    expect(JSON.stringify(view)).not.toContain(target);
    expect(JSON.stringify(view)).not.toContain("Chiba Bank Account");
    const after = applyChoices(opened, "corp", [option!.id]);
    expect(after.runner.heap).toContain(target);
    expect(after.cardInstances[target]!.faceup).toBe(true);
    expect(JSON.stringify(getPlayerView(after, "corp"))).toContain(
      "Chiba Bank Account",
    );
    replay(before, after);
  });
  it("requires exactly one current installed target and rejects an invalid or stale target atomically", () => {
    const f = board(),
      played = submit(f.state, operation(f.state, f.source)!);
    if (!played.ok) throw new Error(played.error.message);
    const opened = played.state,
      action = getLegalActions(opened, "corp").find(
        (a) => a.type === "resolve_choice",
      )!,
      option = opened.pendingChoice!.options[0]!,
      target = f.state.runner.rig.resources[0]!;
    expect(submit(opened, action, []).ok).toBe(false);
    expect(submit(opened, action, ["unbound-resource"]).ok).toBe(false);
    opened.runner.rig.resources = [];
    opened.runner.heap.push(target);
    opened.cardInstances[target]!.zone = { side: "runner", zone: "heap" };
    const before = hashState(opened);
    expect(submit(opened, action, [option.id]).ok).toBe(false);
    expect(hashState(opened)).toBe(before);
  });
  it("keeps three begun and aborted runs through the next Runner start, then replaces them at that turn's end", () => {
    let state = apply(fixture("corp"), "corp", (a) => a.type === "end_turn");
    state = install(state, 48).state;
    putCorpIceOnServer(state, "archives", 99);
    putCorpIceCopyOnServer(state, "archives", 99);
    const source = moveCorpCardToHq(state, operationId),
      before = structuredClone(state);
    for (let count = 0; count < 3; count += 1) {
      state = apply(
        state,
        "runner",
        (a) => a.type === "start_run" && a.payload?.serverId === "archives",
      );
      for (let step = 0; state.run && step < 20; step += 1) {
        const actions = [
          ...getLegalActions(state, "runner"),
          ...getLegalActions(state, "corp"),
        ];
        const action =
          actions.find((a) => a.type === "jack_out") ??
          actions.find(
            (a) => a.type === "continue_run" || a.type === "decline_rez",
          );
        if (!action)
          throw new Error(`Missing run continuation at ${state.timingPoint}`);
        const result = submit(state, action);
        if (!result.ok) throw new Error(result.error.message);
        state = result.state;
      }
      expect(state.run).toBeUndefined();
    }
    expect(state.runnerTurnFlags!.runAttemptsThisTurn).toBe(3);
    expect(state.runnerTurnFlags!.successfulRunThisTurn).toBe(false);
    state = apply(state, "runner", (a) => a.type === "end_turn");
    expect(state.runnerTurnFlags!.runAttemptsLastTurn).toBe(3);
    state = apply(state, "corp", (a) => a.type === "mandatory_draw");
    expect(operation(state, source)).toBeDefined();
    state = apply(state, "corp", (a) => a.type === "end_turn");
    if (state.pendingChoice?.source === "discard_phase") {
      const choice = state.pendingChoice;
      state = applyChoices(
        state,
        "corp",
        choice.options
          .slice(0, choice.minSelections)
          .map((option) => option.id),
      );
    }
    expect(state.runnerTurnFlags!.runAttemptsLastTurn).toBe(3);
    expect(state.runnerTurnFlags!.runAttemptsThisTurn).toBe(0);
    state = apply(state, "runner", (a) => a.type === "end_turn");
    expect(state.runnerTurnFlags!.runAttemptsLastTurn).toBe(0);
    state = apply(state, "corp", (a) => a.type === "mandatory_draw");
    expect(operation(state, source)).toBeUndefined();
    replay(before, state);
  });
});
