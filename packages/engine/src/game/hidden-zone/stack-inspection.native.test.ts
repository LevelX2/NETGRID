import { describe, expect, it } from "vitest";
import { cardSpec as pico } from "../../../../cards/src/specs/maintenance-window/mw_r67_pico-t-5-component-tester.card-spec";
import { cardSpec as look } from "../../../../cards/src/specs/maintenance-window/mw_r49_look-what-turned-up.card-spec";
import { cardCounter, setCardCounter } from "../state/turn-flags-counters";
import {
  applyAction,
  getLegalActions,
  getPlayerView,
  hashState,
  replayEvents,
} from "../../index";
import {
  apply,
  applyChoice,
  applyChoices,
  moveRunnerCardCopyToGrip,
  toRunnerTurn,
} from "../../test-fixtures/mechanic-smoke-fixtures";
import {
  stackInspectionFixture,
  inspectedStack,
} from "../../test-fixtures/stack-inspection";
import { removeFromAllZones } from "../state/zone-mutation";

const installCost = pico.engine.characteristics.numeric.installCost;
const inspectionCount = pico.engine.lifecycle.on_install[0]!.count;
describe("installation stack inspection", () => {
  it("allows no hit and triggers again on reinstallation of the same instance", () => {
    let { state, sourceId } = stackInspectionFixture(
      "reinstallation-inspection",
    );
    const credits = state.runner.credits;
    for (let installation = 0; installation < 2; installation++) {
      if (installation) {
        removeFromAllZones(state, sourceId);
        state.runner.grip.push(sourceId);
        state.cardInstances[sourceId]!.zone = { side: "runner", zone: "grip" };
      }
      inspectedStack(state, [591, 591, 227, 381, 719]);
      state = apply(
        state,
        "runner",
        (a) => a.type === "install_card" && a.source === sourceId,
      );
      expect(state.pendingChoice!.maxSelections).toBe(0);
      state = applyChoices(state, "runner", []);
      state = applyChoices(
        state,
        "runner",
        state.pendingChoice!.options.map((o) => o.id as string),
      );
    }
    expect(
      state.runner.rig.hardware.filter((id) => id === sourceId),
    ).toHaveLength(1);
    expect(state.runner.credits).toBe(credits - 2 * installCost);
  });

  it.each(["paid", "turn_start"] as const)(
    "opens and completes the lifecycle after %s Shell Traders installation",
    (mode) => {
      let { state, sourceId } = stackInspectionFixture(
        "delayed-inspection",
        [388],
      );
      const shell = moveRunnerCardCopyToGrip(state, 388);
      state = apply(
        state,
        "runner",
        (a) => a.type === "install_card" && a.source === shell,
      );
      inspectedStack(state, [591, 602, 227, 1236, 381]);
      state = apply(
        state,
        "runner",
        (a) =>
          a.type === "trigger_ability" &&
          a.payload?.delayedInstallAbility === "set_aside_from_grip" &&
          a.payload.targetCardId === sourceId,
      );
      expect(state.pendingChoice).toBeUndefined();
      expect(state.runner.rig.hardware).not.toContain(sourceId);
      expect(cardCounter(state, sourceId, "shell")).toBe(installCost);
      // Exercise the final removal separately. A zero-cost Pico starts
      // with no Shell counters, so there is no removal in that state.
      setCardCounter(state, sourceId, "shell", 1);
      const beforeRemoval = state.runner.credits;
      if (mode === "paid")
        state = apply(
          state,
          "runner",
          (a) =>
            a.type === "trigger_ability" &&
            a.payload?.delayedInstallAbility === "remove_shell_counter" &&
            a.payload.targetCardId === sourceId,
        );
      else {
        state = apply(state, "runner", (a) => a.type === "end_turn");
        state = toRunnerTurn(state);
        if (state.pendingChoice?.source.startsWith("runner_start.order:"))
          state = applyChoice(
            state,
            "runner",
            String(state.pendingChoice.options[0]!.id),
          );
      }
      expect(state.runner.credits).toBe(
        beforeRemoval - (mode === "paid" ? 1 : 0),
      );
      expect(cardCounter(state, sourceId, "shell")).toBe(0);
      expect(state.runner.rig.hardware).toContain(sourceId);
      expect(state.pendingChoice?.source).toContain(
        "look_top_stack_take_matching",
      );
      state = applyChoices(state, "runner", []);
      state = applyChoices(
        state,
        "runner",
        state.pendingChoice!.options.map((o) => o.id as string),
      );
      expect(state.pendingChoice).toBeUndefined();
      expect(
        getLegalActions(state, "runner").some((a) => a.type === "draw_card"),
      ).toBe(true);
    },
  );

  it("takes any hardware, privately orders the remainder and replays without a draw or shuffle", () => {
    let { state, sourceId } = stackInspectionFixture();
    const top = inspectedStack(state, [591, 602, 227, 1236, 381]);
    const rest = state.runner.stack.slice(inspectionCount);
    const initial = structuredClone(state);
    const eventStart = state.eventLog.length;
    const random = state.randomCounter;
    state = apply(
      state,
      "runner",
      (a) => a.type === "install_card" && a.source === sourceId,
    );
    expect(state.runner.rig.hardware).toContain(sourceId);
    expect(state.runner.credits).toBe(initial.runner.credits - installCost);
    expect(state.pendingChoice).toMatchObject({
      minSelections: 0,
      maxSelections: 1,
    });
    expect(getPlayerView(state, "corp").pendingChoice).toBeUndefined();
    expect(
      state
        .pendingChoice!.options.filter((o) => o.selectable !== false)
        .map((o) => o.value),
    ).toEqual([top[1], top[3]]);
    const picked = state.pendingChoice!.options.find(
      (o) => o.value === top[1],
    )!;
    const beforeGrip = [...state.runner.grip];
    state = applyChoices(state, "runner", [picked.id]);
    expect([...state.runner.grip].sort()).toEqual(
      [...beforeGrip, top[1]!].sort(),
    );
    expect(state.cardInstances[top[1]!]!.zone).toEqual({
      side: "runner",
      zone: "grip",
    });
    expect(getPlayerView(state, "corp").pendingChoice).toBeUndefined();
    expect(state.pendingChoice?.deckTopOrderPresentation).toMatchObject({
      placement: "bottom",
    });
    const ordered = top
      .slice(0, inspectionCount)
      .filter((id) => id !== top[1])
      .reverse();
    state = applyChoices(
      state,
      "runner",
      ordered.map(
        (id) =>
          state.pendingChoice!.options.find((option) => option.value === id)!
            .id,
      ),
    );
    expect(state.runner.stack).toEqual([...rest, ...ordered]);
    expect(state.randomCounter).toBe(random);
    expect(state.pendingChoice).toBeUndefined();
    const events = state.eventLog.slice(eventStart);
    expect(
      events.some(
        (e) =>
          e.publicPayload.actionType === "draw_card" ||
          e.publicPayload.shufflePerformed === true,
      ),
    ).toBe(false);
    expect(events[1]!.publicPayload.publicRevealDefinitionIds).toBe("602");
    const corpView = getPlayerView(state, "corp");
    for (const id of ordered) {
      expect(JSON.stringify(events.map((e) => e.publicPayload))).not.toContain(
        id,
      );
      expect(JSON.stringify(corpView)).not.toContain(id);
    }
    const replay = replayEvents(initial, events);
    expect(replay.ok).toBe(true);
    expect(hashState(replay.state)).toBe(hashState(state));
  });

  it.each([0, 1, 2, 4])(
    "handles %s cards, including no hardware and voluntary decline",
    (length) => {
      let { state, sourceId } = stackInspectionFixture(`short-${length}`);
      inspectedStack(state, [602, 591, 227, 381]);
      for (const id of state.runner.stack.slice(length)) {
        removeFromAllZones(state, id);
        state.runner.heap.push(id);
        state.cardInstances[id]!.zone = { side: "runner", zone: "heap" };
      }
      const before = [...state.runner.stack];
      state = apply(
        state,
        "runner",
        (a) => a.type === "install_card" && a.source === sourceId,
      );
      if (length) {
        state = applyChoices(state, "runner", []);
        if (state.pendingChoice)
          state = applyChoices(
            state,
            "runner",
            [...before].reverse().map((id) => `card_${id}`),
          );
      }
      expect(state.pendingChoice).toBeUndefined();
      expect(state.runner.stack).toEqual([...before].reverse());
      expect(state.runner.rig.hardware).toContain(sourceId);
    },
  );

  it("rejects foreign, duplicate, stale and wrong-side choices without mutation", () => {
    let { state, sourceId } = stackInspectionFixture("invalid-inspection");
    inspectedStack(state, [602, 591, 227, 1236, 381]);
    state = apply(
      state,
      "runner",
      (a) => a.type === "install_card" && a.source === sourceId,
    );
    const action = getLegalActions(state, "runner")[0]!;
    const invocation = {
      matchId: state.matchId,
      side: "runner" as const,
      actionId: action.actionId,
      clientKnownStateVersion: state.stateVersion,
      selectedChoices: {
        choiceId: state.pendingChoice!.choiceId,
        selectedOptionIds: [`card_${sourceId}`],
      },
    };
    const before = hashState(state);
    expect(applyAction(state, invocation).ok).toBe(false);
    expect(applyAction(state, { ...invocation, side: "corp" }).ok).toBe(false);
    expect(
      applyAction(state, {
        ...invocation,
        clientKnownStateVersion: state.stateVersion - 1,
      }).ok,
    ).toBe(false);
    expect(hashState(state)).toBe(before);
    state = applyChoices(state, "runner", []);
    const orderAction = getLegalActions(state, "runner")[0]!;
    const ids = state.pendingChoice!.options.map((o) => o.id);
    const beforeOrder = hashState(state);
    expect(
      applyAction(state, {
        ...invocation,
        actionId: orderAction.actionId,
        clientKnownStateVersion: state.stateVersion,
        selectedChoices: {
          choiceId: state.pendingChoice!.choiceId,
          selectedOptionIds: ids.map(() => ids[0]!),
        },
      }).ok,
    ).toBe(false);
    expect(hashState(state)).toBe(beforeOrder);
    const ordered = state.pendingChoice!.options.map((o) => o.value).reverse();
    const inspected = new Set(ordered);
    const remainder = state.runner.stack.filter((id) => !inspected.has(id));
    state = applyChoices(state, "runner", [...ids].reverse());
    expect(state.runner.stack).toEqual([...remainder, ...ordered]);
    expect(state.pendingChoice).toBeUndefined();
  });

  it("opens the same lifecycle after an event installation at the normal price", () => {
    let { state, sourceId } = stackInspectionFixture("event-inspection");
    const credits = state.runner.credits;
    inspectedStack(state, [591, 591, 602, 227, 381, 1236, 591]);
    const eventId = state.runner.stack.find(
      (id) => state.cardInstances[id]!.definitionId === 719,
    )!;
    removeFromAllZones(state, eventId);
    state.runner.grip.push(eventId);
    state.cardInstances[eventId]!.zone = { side: "runner", zone: "grip" };
    state = apply(
      state,
      "runner",
      (a) => a.type === "play_event" && a.source === eventId,
    );
    const choice = state.pendingChoice!;
    const option = choice.options.find((o) => o.value === sourceId);
    expect(option).toBeDefined();
    state = applyChoices(state, "runner", [option!.id]);
    expect(state.runner.rig.hardware).toContain(sourceId);
    expect(state.pendingChoice?.source).toContain(
      "look_top_stack_take_matching",
    );
    state = applyChoices(state, "runner", []);
    if (state.pendingChoice)
      state = applyChoices(
        state,
        "runner",
        state.pendingChoice.options.map((o) => o.id),
      );
    expect(state.pendingChoice).toBeUndefined();
    expect(state.runner.credits).toBe(
      credits - look.engine.characteristics.playCost.credits - installCost,
    );
  });
});
