import { describe, expect, it } from "vitest";
import type { GameState } from "@netgrid/shared";
import {
  applyAction,
  getLegalActions,
  getPlayerView,
  hashState,
  replayEvents,
  validateGameState,
} from "../../index";
import {
  apply,
  applyChoices,
  moveRunnerCardCopyToGrip,
} from "../../test-fixtures/mechanic-smoke-fixtures";
import { stackInspectionFixture } from "../../test-fixtures/stack-inspection";
import { removeFromAllZones } from "../state/zone-mutation";
import { buildMatchPlayerOffer } from "../player-offer";
import { settlePublicInstallations } from "../state/public-installation";

function installed(definition = 395) {
  let { state } = stackInspectionFixture("private-look-source", [
    definition,
    definition,
  ]);
  state.runner.credits = 40;
  const sourceId = moveRunnerCardCopyToGrip(state, definition);
  state = apply(
    state,
    "runner",
    (a) => a.type === "install_card" && a.source === sourceId,
  );
  return { state, sourceId };
}
function open(definition = 395) {
  const fixture = installed(definition);
  const initial = structuredClone(fixture.state);
  const start = initial.eventLog.length;
  const state = apply(
    initial,
    "runner",
    (a) => a.type === "activated_card_ability" && a.source === fixture.sourceId,
  );
  return { state, sourceId: fixture.sourceId, initial, start };
}
function done(state: GameState) {
  const action = getLegalActions(state, "runner").find(
    (a) => a.type === "resolve_choice",
  );
  if (!action) throw Error("fixture_private_look_done_missing");
  return applyAction(state, {
    matchId: state.matchId,
    side: "runner",
    actionId: action.actionId,
    clientKnownStateVersion: state.stateVersion,
    selectedChoices: {
      choiceId: state.pendingChoice!.choiceId,
      selectedOptionIds: ["done"],
    },
    idempotencyKey: `private-look-${state.stateVersion}`,
  });
}
function rejectUnchanged(state: GameState) {
  const snapshot = structuredClone(state);
  const result = done(state);
  expect(result.ok).toBe(false);
  expect(state).toEqual(snapshot);
  expect(hashState(state)).toBe(hashState(snapshot));
  expect(state.pendingChoice).toBeDefined();
}
describe("native private-look source authority", () => {
  it("keeps installed source authority private and replays both opening and pending snapshots", () => {
    const { state, sourceId, initial, start } = open();
    expect(state.runner.clicks).toBe(initial.runner.clicks - 1);
    expect(state.pendingChoice?.runnerPrivateLookOrigin).toMatchObject({
      kind: "installed",
      sourceCardId: sourceId,
      installation: state.cardInstances[sourceId]!.publicInstallation,
    });
    for (const side of ["runner", "corp"] as const) {
      const view = getPlayerView(state, side);
      expect(JSON.stringify(view)).not.toContain("runnerPrivateLookOrigin");
      expect(JSON.stringify(buildMatchPlayerOffer(view))).not.toContain(
        "runnerPrivateLookOrigin",
      );
    }
    expect(getPlayerView(state, "corp").pendingChoice).toBeUndefined();
    const pending = structuredClone(state);
    const end = applyChoices(state, "runner", ["done"]);
    expect(end.pendingChoice).toBeUndefined();
    expect(validateGameState(end).ok).toBe(true);
    for (const [snapshot, events] of [
      [initial, end.eventLog.slice(start)],
      [pending, end.eventLog.slice(pending.eventLog.length)],
    ] as const) {
      const replay = replayEvents(snapshot, events);
      expect(replay.ok).toBe(true);
      expect(hashState(replay.state)).toBe(hashState(end));
    }
  });
  it("keeps opponent views and numbered offers identical for different privately inspected R&D cards", () => {
    const { state, sourceId } = installed();
    const other = structuredClone(state);
    const differentIndex = other.corp.rd.findIndex(
      (id) =>
        other.cardInstances[id]!.definitionId !==
        other.cardInstances[other.corp.rd[0]!]!.definitionId,
    );
    expect(differentIndex).toBeGreaterThan(0);
    [other.corp.rd[0], other.corp.rd[differentIndex]] = [
      other.corp.rd[differentIndex]!,
      other.corp.rd[0]!,
    ];
    const inspect = (s: GameState) =>
      apply(
        s,
        "runner",
        (a) => a.type === "activated_card_ability" && a.source === sourceId,
      );
    const first = getPlayerView(inspect(state), "corp");
    const second = getPlayerView(inspect(other), "corp");
    expect(first).toEqual(second);
    expect(buildMatchPlayerOffer(first)).toEqual(buildMatchPlayerOffer(second));
  });
  it.each(["heap", "missing", "reinstalled", "other_copy"] as const)(
    "rejects an installed source that is %s without consuming the choice",
    (mode) => {
      const { state, sourceId } = open();
      removeFromAllZones(state, sourceId);
      state.runner.heap.push(sourceId);
      state.cardInstances[sourceId]!.zone = { side: "runner", zone: "heap" };
      if (mode === "missing") delete state.cardInstances[sourceId];
      if (mode === "reinstalled") {
        removeFromAllZones(state, sourceId);
        state.runner.rig.resources.push(sourceId);
        state.cardInstances[sourceId]!.zone = { side: "runner", zone: "rig" };
        settlePublicInstallations(state);
      }
      if (mode === "other_copy") {
        const other = moveRunnerCardCopyToGrip(state, 395);
        removeFromAllZones(state, other);
        state.runner.rig.resources.push(other);
        state.cardInstances[other]!.zone = { side: "runner", zone: "rig" };
        settlePublicInstallations(state);
      }
      rejectUnchanged(state);
    },
  );
  it.each(["missing", "version", "instance", "definition"] as const)(
    "rejects %s continuation binding",
    (mode) => {
      const { state } = open();
      const origin = state.pendingChoice!.runnerPrivateLookOrigin!;
      if (mode === "missing")
        delete state.pendingChoice!.runnerPrivateLookOrigin;
      if (mode === "version") origin.openedAtStateVersion++;
      if (mode === "definition") origin.sourceDefinitionId = 54;
      if (mode === "instance" && origin.kind !== "definition")
        origin.sourceCardId = state.runner.identity;
      rejectUnchanged(state);
    },
  );
  it.each([
    { definition: 54, credits: 3 },
    { definition: 50, credits: 2 },
  ])(
    "retains the actual self-trash cost of $definition across snapshot replay",
    ({ definition, credits }) => {
      const { state, sourceId, initial, start } = open(definition);
      expect(state.runner.credits).toBe(initial.runner.credits - credits);
      expect(state.runner.heap).toContain(sourceId);
      expect(state.runner.rig.resources).not.toContain(sourceId);
      expect(state.pendingChoice?.runnerPrivateLookOrigin).toMatchObject({
        kind: "paid_source_trash",
        sourceCardId: sourceId,
        sourceDefinitionId: definition,
        paidByActionId: expect.any(String),
        sourceAbilityId: expect.any(Number),
      });
      const pending = structuredClone(state);
      const end = applyChoices(state, "runner", ["done"]);
      expect(end.pendingChoice).toBeUndefined();
      for (const [snapshot, events] of [
        [initial, end.eventLog.slice(start)],
        [pending, end.eventLog.slice(pending.eventLog.length)],
      ] as const) {
        const replay = replayEvents(snapshot, events);
        expect(replay.ok).toBe(true);
        expect(hashState(replay.state)).toBe(hashState(end));
      }
      const moved = structuredClone(state);
      removeFromAllZones(moved, sourceId);
      moved.runner.grip.push(sourceId);
      moved.cardInstances[sourceId]!.zone = { side: "runner", zone: "grip" };
      rejectUnchanged(moved);
    },
  );
  it.each([
    { definition: 220, counters: { boardwalk: 4 } },
    { definition: 229, counters: { thought: 3 } },
  ])(
    "completes definition-scoped shared-virus look $definition without requiring a live installed copy",
    ({ definition, counters }) => {
      let { state } = stackInspectionFixture("private-look-virus", [
        definition,
      ]);
      state.purgeableRunnerVirusCounters = { corp: counters };
      state.corp.maxHandSize = 100;
      state = apply(state, "runner", (a) => a.type === "end_turn");
      state = apply(state, "corp", (a) => a.type === "mandatory_draw");
      const initial = structuredClone(state);
      const start = state.eventLog.length;
      state = apply(state, "corp", (a) => a.type === "end_turn");
      expect(state.pendingChoice?.runnerPrivateLookOrigin).toMatchObject({
        kind: "definition",
        sourceDefinitionId: definition,
      });
      const end = applyChoices(state, "runner", ["done"]);
      expect(end.pendingChoice).toBeUndefined();
      const replay = replayEvents(initial, end.eventLog.slice(start));
      expect(replay.ok).toBe(true);
      expect(hashState(replay.state)).toBe(hashState(end));
    },
  );
});
