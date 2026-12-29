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
  keepOnlyCorpHqCards,
} from "../../test-fixtures/mechanic-smoke-fixtures";
import {
  hiddenTwin,
  playerOutput,
} from "../../test-fixtures/hidden-information-twin";
import {
  finishLook,
  startRunnerWithLooks,
  virusLookStart,
} from "../../test-fixtures/turn-start-continuations";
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
  it("completes Boardwalk and Deep Thought in sequence without a second HQ sample", () => {
    const before = virusLookStart(4, 3);
    const hq = startRunnerWithLooks(before);
    expect(hq.pendingChoice?.runnerPrivateLookOrigin?.sourceDefinitionId).toBe(
      220,
    );
    const selected = hq
      .pendingChoice!.options.filter((o) => o.selectable === false)
      .map((o) => o.value);
    expect(new Set(selected).size).toBe(2);
    expect(hq.randomCounter).toBe(before.randomCounter + 2);
    const missing = structuredClone(hq);
    const origin = missing.pendingChoice!.runnerPrivateLookOrigin!;
    if (origin.kind !== "definition") throw Error("missing_definition_look");
    delete origin.remainingVirusLookSources;
    expect(hashState(missing)).not.toBe(hashState(hq));
    const rd = finishLook(hq);
    expect(rd.pendingChoice?.runnerPrivateLookOrigin?.sourceDefinitionId).toBe(
      229,
    );
    expect(rd.pendingChoice?.options[0]?.value).toBe(before.corp.rd[0]);
    const end = finishLook(rd);
    expect(end.pendingChoice).toBeUndefined();
    expect(end.randomDrawRecords).toEqual(hq.randomDrawRecords);
    expect(rd.eventLog.at(-1)?.publicPayload).toMatchObject({
      sourceDefinitionId: 220,
      privateLookZone: "hq",
      privateLookCount: 2,
      resolvedEffects: [
        expect.objectContaining({
          kind: "private_look_started",
          sourceDefinitionId: 229,
          amount: 1,
          serverId: "rd",
        }),
      ],
    });
    expect(end.eventLog.at(-1)?.publicPayload).toMatchObject({
      sourceDefinitionId: 229,
      privateLookZone: "rd",
      privateLookCount: 1,
    });
    expect(end.corp.hq).toEqual(before.corp.hq);
    expect(end.corp.rd).toEqual(before.corp.rd);
    expect(end.runner.clicks).toBe(hq.runner.clicks);
    expect(validateGameState(end)).toEqual({ ok: true, errors: [] });
    for (const from of [before, hq, rd]) {
      const replay = replayEvents(
        JSON.parse(JSON.stringify(from)),
        JSON.parse(JSON.stringify(end.eventLog.slice(from.eventLog.length))),
      );
      expect(replay.ok).toBe(true);
      expect(hashState(replay.state)).toBe(hashState(end));
    }
  });

  it("reveals Deep Thought only to the Runner after Boardwalk", () => {
    const state = virusLookStart();
    const first = state.corp.rd[0]!;
    const other = state.corp.rd.find(
      (id) =>
        state.cardInstances[id]!.definitionId !==
        state.cardInstances[first]!.definitionId,
    )!;
    const twin = hiddenTwin(state, first, other);
    const [hq, alternate] = [
      startRunnerWithLooks(state),
      startRunnerWithLooks(twin),
    ];
    expect(playerOutput(hq, "runner")).toEqual(
      playerOutput(alternate, "runner"),
    );
    const [rd, altRd] = [finishLook(hq), finishLook(alternate)];
    expect(getPlayerView(rd, "runner").pendingChoice).not.toEqual(
      getPlayerView(altRd, "runner").pendingChoice,
    );
    for (const [left, right] of [
      [hq, alternate],
      [rd, altRd],
      [finishLook(rd), finishLook(altRd)],
    ] as const) {
      const view = playerOutput(left, "corp");
      expect(view.view.pendingChoice).toBeUndefined();
      expect(view).toEqual(playerOutput(right, "corp"));
    }
  });

  it("skips an empty HQ or R&D and never reopens a completed virus look", () => {
    const emptyHq = virusLookStart();
    keepOnlyCorpHqCards(emptyHq, []);
    const onlyRd = startRunnerWithLooks(emptyHq);
    expect(onlyRd.randomCounter).toBe(emptyHq.randomCounter);
    expect(
      onlyRd.pendingChoice?.runnerPrivateLookOrigin?.sourceDefinitionId,
    ).toBe(229);
    expect(finishLook(onlyRd).pendingChoice).toBeUndefined();
    const emptyRd = virusLookStart();
    for (const id of emptyRd.corp.rd.splice(0)) {
      emptyRd.corp.hq.push(id);
      emptyRd.cardInstances[id]!.zone = { side: "corp", zone: "hq" };
    }
    const onlyHq = startRunnerWithLooks(emptyRd);
    expect(
      onlyHq.pendingChoice?.runnerPrivateLookOrigin?.sourceDefinitionId,
    ).toBe(220);
    expect(finishLook(onlyHq).pendingChoice).toBeUndefined();
    expect(
      startRunnerWithLooks(virusLookStart(1, 2)).pendingChoice,
    ).toBeUndefined();
  });

  it("caps Boardwalk at the HQ size and rejects a different top card after the second look opens", () => {
    const before = virusLookStart(6, 3);
    keepOnlyCorpHqCards(before, [before.corp.hq[0]!]);
    const hq = startRunnerWithLooks(before);
    expect(hq.randomCounter).toBe(before.randomCounter + 1);
    expect(
      hq.pendingChoice?.options.filter((o) => o.selectable === false),
    ).toHaveLength(1);
    const rd = finishLook(hq);
    [rd.corp.rd[0], rd.corp.rd[1]] = [rd.corp.rd[1]!, rd.corp.rd[0]!];
    rejectUnchanged(rd);
  });

  it("rejects a stale Boardwalk card before continuing to Deep Thought", () => {
    const hq = startRunnerWithLooks(virusLookStart());
    keepOnlyCorpHqCards(hq, []);
    rejectUnchanged(hq);
  });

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
