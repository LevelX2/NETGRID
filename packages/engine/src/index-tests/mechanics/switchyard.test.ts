import { expect, it } from "vitest";
import {
  applyAction,
  getLegalActions,
  getPlayerView,
  hashState,
  replayEvents,
  validateGameState,
} from "../../index";
import { movementIntoEncounter } from "../../../../../tests/fixtures/chronicle-run-start-movement";
import { moveRunnerCardToGrip } from "../../test-fixtures/mechanic-smoke-fixtures";
import {
  apply,
  choose,
  finishStoppedRun,
  handCard,
  install,
  main,
  movement,
  offer,
  start,
} from "../../../../../tests/maintenance-window/switchyard/fixture";

const server = (state: ReturnType<typeof main>["state"], id: string) =>
  state.corp.servers.find((s) => s.id === id)!;
function replay(
  initial: ReturnType<typeof main>["state"],
  state: typeof initial,
) {
  const result = replayEvents(
    initial,
    state.eventLog.slice(initial.eventLog.length),
  );
  expect(result.ok).toBe(true);
  if (!result.ok) throw Error(JSON.stringify(result));
  expect(hashState(result.state)).toBe(hashState(state));
}

it("moves to an initially ICE-less fort for exactly two credits before its first approach, permanently and with deterministic replay", () => {
  const f = start(main());
  expect(f.state.pendingChoice?.side).toBe("corp");
  expect(f.state.run!.approachedIceId).toBeUndefined();
  expect(f.state.run!.successful).toBe(false);
  expect(getLegalActions(f.state, "runner")).toEqual([]);
  const credits = f.state.corp.credits;
  const before = structuredClone(f.state.cardInstances[f.iceId]);
  let state = choose(f.state, movement(f.state).id);
  expect(state.corp.credits).toBe(credits - 2);
  expect(server(state, f.originId).ice).toEqual([]);
  expect(server(state, f.targetId).ice).toEqual([f.iceId]);
  expect(state.cardInstances[f.iceId]).toEqual({
    ...before,
    zone: { side: "corp", zone: "serverIce", serverId: f.targetId },
  });
  expect(state.cardInstances[f.sourceId]!.maintenance).toBeUndefined();
  expect(state.run!.approachedIceId).toBe(f.iceId);
  expect(state.run!.runStartIceMoveWindow).toBeUndefined();
  expect(validateGameState(state)).toEqual({ ok: true, errors: [] });
  state = finishStoppedRun(state);
  expect(server(state, f.targetId).ice).toEqual([f.iceId]);
  expect(state.corp.servers.find((s) => s.id === f.originId)).toBeUndefined();
  replay(f.initial, state);
});

it("an installed replacement leaves only its one paid run-start opportunity", () => {
  const setup = main({ localIce: [655], donors: [622, 491] });
  const previous = setup.sourceId;
  const replacement = install(setup.state, 652, setup.targetId);
  setup.state = replacement.state;
  setup.sourceId = replacement.id;
  setup.sourceIds = [replacement.id];
  expect(server(setup.state, setup.targetId).root).not.toContain(previous);
  expect(setup.state.corp.archives).toContain(previous);
  const f = start(setup);
  const credits = f.state.corp.credits;
  let state = choose(
    f.state,
    movement(f.state, f.sourceIds[0], f.iceIds[0]).id,
  );
  const remaining =
    state.pendingChoice?.options.filter((o) => o.id.startsWith("ice_move_")) ??
    [];
  expect(remaining).toHaveLength(0);
  expect(server(state, f.targetId).ice).toEqual([
    ...f.localIceIds,
    f.iceIds[0],
  ]);
  expect(state.corp.credits).toBe(credits - 2);
  expect(state.pendingChoice).toBeUndefined();
  expect(state.run!.approachedIceId).toBe(f.iceIds[0]);
  for (const id of f.sourceIds)
    expect(state.cardInstances[id]!.maintenance).toBeUndefined();
  replay(f.initial, state);
});

it("can move the same ICE back for another two credits at a later run in the same turn", () => {
  const f = main();
  const back = install(f.state, 652, f.originId);
  f.state = back.state;
  expect(f.state.cardInstances[back.id]!.rezzed).toBe(true);
  const begun = start(f);
  const credits = begun.state.corp.credits;
  let state = choose(begun.state, movement(begun.state).id);
  state = finishStoppedRun(state);
  state = apply(
    state,
    offer(
      state,
      "runner",
      (a) => a.type === "start_run" && a.payload?.serverId === f.originId,
    ),
  );
  state = choose(state, movement(state, back.id, f.iceId).id);
  expect(state.corp.credits).toBe(credits - 4);
  expect(server(state, f.originId).ice).toEqual([f.iceId]);
  expect(server(state, f.targetId).ice).toEqual([]);
  expect(state.cardInstances[f.iceId]!.rezzed).toBe(true);
  replay(begun.initial, state);
});

it("retains the same legal choice and state hash after JSON metadata properties are reordered", () => {
  const f = start(main());
  const option = movement(f.state);
  const restored = structuredClone(f.state);
  const recorded = restored.pendingChoice!.options.find(
    (o) => o.id === option.id,
  )!;
  recorded.metadata = Object.fromEntries(
    Object.entries(recorded.metadata!).reverse(),
  );
  expect(hashState(restored)).toBe(hashState(f.state));
  expect(hashState(choose(restored, option.id))).toBe(
    hashState(choose(f.state, option.id)),
  );
});

it.each([
  ["move", 93, false, 4], ["move", 93, true, 6], ["move", 703, false, undefined],
  ["swap", 93, false, 2], ["swap", 93, true, 6], ["swap", 703, false, undefined],
] as const)("keeps the paid %s source separate from ICE %i (passed %s)", (kind, ice, pass, die) => {
  const { initial, state, after, target } = movementIntoEncounter(kind, ice, pass);
  const result = replayEvents(initial, after.eventLog.slice(initial.eventLog.length));
  expect(result.ok).toBe(true);
  expect(result.actualFinalStateHash).toBe(hashState(after));
  expect(after.cardInstances[target]!.rezzed).toBe(!pass);
  for (const side of ["corp", "runner"] as const) {
    const events = getPlayerView(after, side).publicEvents.slice(-2);
    expect(getPlayerView(result.state, side).publicEvents.slice(-2)).toEqual(events);
    const payload = events[1]!.publicPayload;
    expect(payload.sourceDefinitionId).toBe(ice);
    if (ice === 93) {
      expect(payload.amounts).toMatchObject({ dieRoll: die });
      expect(payload.encounterStrengthRoll).toEqual({
        sourceDefinitionId: ice, roll: die, runId: state.run!.runId,
        outcome: pass ? { kind: "derezzed_and_passed" } : { kind: "strength", amount: die },
      });
    } else {
      expect(payload.encounterAugmentationSourceDefinitionId).toBe(ice);
      expect(payload.encounterStrengthRoll).toBeUndefined();
    }
    expect(payload.runStartIceMovement).toEqual({
      serverId: state.run!.attackedServerId,
      runId: state.run!.runId,
      payment: {
        sourceRootPosition: 0, originServerId: "hq",
        sourceDefinitionId: kind === "move" ? 652 : 709, creditCost: kind === "move" ? 2 : 1,
      },
    });
  }
});

it("publishes only the chosen donor, its two positions and the cost of the available source", () => {
  const setup = main({ localIce: [491, 655] });
  const second = install(setup.state, 622, setup.originId);
  Object.assign(second.state.cardInstances[second.id]!, { rezzed: true, faceup: true });
  const f = start({ ...setup, state: second.state });
  const after = choose(f.state, movement(f.state, f.sourceId, second.id).id);
  const binding = { serverId: f.targetId, runId: f.state.run!.runId };
  const entry = { kind: "move", sourceDefinitionId: 652, sourceRootPosition: 0, creditCost: 2 };
  for (const side of ["corp", "runner"] as const) {
    const [opening, result] = getPlayerView(after, side).publicEvents.slice(-2);
    expect(opening!.publicPayload.runStartIceMovement).toEqual({ ...binding, sources: [entry] });
    expect(result!.publicPayload).toMatchObject({
      sourceDefinitionId: 652, targetDefinitionId: 622, sourceIceIndex: 1, targetIceIndex: 2,
      creditCost: 2, movedIceCount: 1,
    });
    expect(result!.publicPayload.runStartIceMovement).toEqual({
      ...binding, payment: { originServerId: f.originId, sourceRootPosition: 0, sourceDefinitionId: 652, creditCost: 2 },
    });
    for (const id of [second.id, f.iceId, f.sourceId, ...f.localIceIds])
      expect(JSON.stringify([opening!.publicPayload, result!.publicPayload])).not.toContain(id);
  }
  expect(after.corp.credits).toBe(f.state.corp.credits - 2);
  expect(server(after, f.targetId).ice).toEqual([...f.localIceIds, second.id]);
  replay(f.initial, after);
});

it.each(["no credits", "no donor"])("does not claim a declined move with %s in another open window", condition => {
  const setup = main({ herman: true, localIce: [491, 655], donors: condition === "no donor" ? [] : [622] });
  const f = start(setup, state => { if (condition === "no credits") state.corp.credits = 1; });
  expect(f.state.pendingChoice?.options.some(o => o.id.startsWith("herman_"))).toBe(true);
  expect(f.state.pendingChoice?.options.some(o => o.id.startsWith("ice_move_"))).toBe(false);
  const after = choose(f.state, "pass");
  for (const event of after.eventLog.slice(-2)) {
    expect(event.publicPayload).not.toHaveProperty("runStartIceMoveDecision");
    expect(event.publicPayload).not.toHaveProperty("runStartIceMovement");
  }
  replay(f.initial, after);
});

it("declines the optional trigger without payment or a post-pass movement opportunity", () => {
  const f = start(main());
  const credits = f.state.corp.credits;
  const state = choose(f.state, "pass");
  expect(state.corp.credits).toBe(credits);
  expect(state.eventLog.at(-1)!.publicPayload).toMatchObject({
    runStartIceMoveDecision: "declined",
    runStartIceMovement: {
      serverId: f.targetId, runId: f.state.run!.runId,
      sources: [{ kind: "move", sourceDefinitionId: 652, sourceRootPosition: 0, creditCost: 2 }],
    },
  });
  expect(server(state, f.originId).ice).toEqual([f.iceId]);
  expect(state.run!.runStartIceMoveWindow).toBeUndefined();
  expect(
    getLegalActions(state, "corp").some(
      (a) =>
        a.payload?.fortRunWindowAbility ===
        "move_rezzed_ice_from_other_fort_to_innermost",
    ),
  ).toBe(false);
  replay(f.initial, state);
});

it.each([
  "source derezzed",
  "donor derezzed",
  "no donor",
  "one credit",
  "reserved credits",
])("offers no payable movement for %s", (condition) => {
  const f = main({ donors: condition === "no donor" ? [] : [622] });
  if (condition === "source derezzed")
    f.state.cardInstances[f.sourceId]!.rezzed = false;
  if (condition === "donor derezzed")
    f.state.cardInstances[f.iceId]!.rezzed = false;
  if (condition === "one credit") f.state.corp.credits = 1;
  const begun = start(f, (initial) => {
    if (condition !== "reserved credits") return;
    initial.corp.credits = 2;
    initial.corpTemporaryInstallRezCredits = {
      sourceCardInstanceId: f.sourceId,
      sourceDefinitionId: 652,
      remaining: 2,
      usableFor: "corp_install_or_rez",
      returnUnusedAtTurnEnd: true,
    };
  });
  const credits = begun.initial.corp.credits;
  expect(
    begun.state.pendingChoice?.options.some((o) =>
      o.id.startsWith("ice_move_"),
    ) ?? false,
  ).toBe(false);
  expect(begun.state.corp.credits).toBe(credits);
});

it.each([
  "wrong side",
  "stale version",
  "foreign option",
  "credits drift",
  "donor derezzed",
  "donor moved",
  "donor moved elsewhere",
])(
  "rejects a real current choice after %s without partial payment or movement",
  (drift) => {
    const f = start(main());
    const option = movement(f.state);
    const action = offer(f.state, "corp", (a) => a.type === "resolve_choice");
    if (drift === "credits drift") f.state.corp.credits = 1;
    if (drift === "donor derezzed")
      f.state.cardInstances[f.iceId]!.rezzed = false;
    if (drift === "donor moved") {
      server(f.state, f.originId).ice = [];
      server(f.state, f.targetId).ice.push(f.iceId);
      f.state.cardInstances[f.iceId]!.zone = {
        side: "corp",
        zone: "serverIce",
        serverId: server(f.state, f.targetId).id,
      };
    }
    if (drift === "donor moved elsewhere") {
      server(f.state, f.originId).ice = [];
      server(f.state, "hq").ice.push(f.iceId);
      f.state.cardInstances[f.iceId]!.zone = {
        side: "corp",
        zone: "serverIce",
        serverId: "hq",
      };
    }
    const before = hashState(f.state);
    const result = applyAction(f.state, {
      matchId: f.state.matchId,
      side: drift === "wrong side" ? "runner" : "corp",
      actionId: action.actionId,
      clientKnownStateVersion:
        f.state.stateVersion + (drift === "stale version" ? 1 : 0),
      selectedChoices: {
        choiceId: f.state.pendingChoice!.choiceId,
        selectedOptionIds: [drift === "foreign option" ? "foreign" : option.id],
      },
    });
    expect(result.ok).toBe(false);
    expect(hashState(f.state)).toBe(before);
  },
);

it("retains maintenance, counters, hosts and the exact installed ICE instance without repairing it", () => {
  const f = main({ localIce: [491], donors: [658] });
  f.state.cardInstances[f.iceId]!.maintenance = true;
  f.state.cardInstances[f.iceId]!.counters = { power: 2 };
  // Controlled valid pre-existing host graph; no hosting ability is claimed here.
  const hostChild = handCard(f.state, 491);
  f.state.cardInstances[hostChild]!.hostedOn = f.iceId;
  const begun = start(f);
  const before = structuredClone(begun.state.cardInstances[f.iceId]);
  const state = choose(begun.state, movement(begun.state).id);
  expect(state.cardInstances[f.iceId]).toEqual({
    ...before,
    zone: { side: "corp", zone: "serverIce", serverId: f.targetId },
  });
  expect(state.cardInstances[hostChild]!.hostedOn).toBe(f.iceId);
  expect(state.cardInstances[f.iceId]!.maintenance).toBe(true);
  expect(validateGameState(state)).toEqual({ ok: true, errors: [] });
  replay(begun.initial, state);
});

it.each(["before", "after"])(
  "allows Herman Revista %s the move and starts with the resulting outermost ICE",
  (order) => {
    const f = start(main({ localIce: [491, 655], herman: true }));
    let state = f.state;
    if (order === "after") state = choose(state, movement(state).id);
    state = choose(state, `herman_${f.hermanId}`);
    const ids = [...server(state, f.targetId).ice].reverse();
    state = choose(state, ...ids.map((id) => `card_${id}`));
    if (order === "before") state = choose(state, movement(state).id);
    // After the final move the ordinary start utility window can still be closed normally.
    if (state.pendingChoice) state = choose(state, "pass");
    const expected = order === "before" ? [...ids, f.iceId] : ids;
    expect(server(state, f.targetId).ice).toEqual(expected);
    expect(state.run!.approachedIceId).toBe(expected.at(-1));
    replay(f.initial, state);
  },
);

it("Inside Job bypasses the new first defender and retains a delayed run-end derez binding without an extra rez or installation", () => {
  const f = main({ localIce: [491] });
  let initial = start(f).initial;
  initial.runner.credits = 20;
  const eventId = moveRunnerCardToGrip(initial, 306);
  // Controlled existing delayed binding is inserted before resolving the start choice.
  let state = apply(
    initial,
    offer(
      initial,
      "runner",
      (a) =>
        a.type === "play_event" &&
        a.source === eventId &&
        a.payload?.serverId === f.targetId,
    ),
  );
  state.run!.temporaryDiscountedRezzedIceIds = [f.iceId];
  const beforeMove = structuredClone(state);
  state = choose(state, movement(state).id);
  expect(state.run!.temporaryDiscountedRezzedIceIds).toEqual([f.iceId]);
  expect(state.run!.lastPassedIceId).toBe(f.iceId);
  expect(state.run!.encounteredIceId).toBeUndefined();
  expect(state.run!.phase).toBe("movement");
  state = apply(
    state,
    offer(state, "runner", (a) => a.type === "jack_out"),
  );
  expect(state.cardInstances[f.iceId]!.rezzed).toBe(false);
  expect(server(state, f.targetId).ice).toContain(f.iceId);
  const payload = state.eventLog[beforeMove.eventLog.length]!.publicPayload;
  expect(payload).not.toHaveProperty("installedCardId");
  expect(payload).not.toHaveProperty("rezzedCardId");
  replay(beforeMove, state);
});

it("recomputes positional strength and dynamic subroutines from the new board on both forts", () => {
  const f = main({ localIce: [655, 79, 89] });
  for (const id of f.localIceIds) {
    f.state.cardInstances[id]!.rezzed = true;
    f.state.cardInstances[id]!.faceup = true;
  }
  const card = (state: typeof f.state, id: string) =>
    getPlayerView(state, "corp")
      .servers.flatMap((s) => s.ice)
      .find((c) => c.instanceId === id)!;
  const before = f.localIceIds.map((id) => card(f.state, id));
  const begun = start(f);
  const state = choose(begun.state, movement(begun.state).id);
  expect(card(state, f.localIceIds[0]!).strength).toBe(
    before[0]!.strength! + 1,
  );
  expect(card(state, f.localIceIds[1]!).strength).toBe(
    before[1]!.strength! + 1,
  );
  expect(
    card(state, f.localIceIds[2]!).effectiveRunQuote!.subroutines.length,
  ).toBe(before[2]!.effectiveRunQuote!.subroutines.length + 1);
  expect(card(state, f.iceId).strength).toBe(
    card(begun.state, f.iceId).strength,
  );
  replay(begun.initial, state);
});

it("does not grant a local installation discount, repair action, or hidden donor identities", () => {
  const f = main({ localIce: [491], donors: [622, 491] });
  const id = handCard(f.state, 491);
  const action = offer(
    f.state,
    "corp",
    (a) =>
      a.type === "install_card" &&
      a.source === id &&
      a.payload?.serverId === f.targetId,
  );
  expect(action.costs.reduce((sum, c) => sum + (c.credits ?? 0), 0)).toBe(1);
  expect(
    getLegalActions(f.state, "corp").some(
      (a) => a.type === "repair_card" && a.source === f.sourceId,
    ),
  ).toBe(false);
  const hidden = f.iceIds[1]!;
  f.state.cardInstances[hidden]!.rezzed = false;
  f.state.cardInstances[hidden]!.faceup = false;
  const begun = start(f);
  const view = getPlayerView(begun.state, "runner");
  expect(view.pendingChoice).toBeUndefined();
  expect(JSON.stringify(begun.state.pendingChoice)).not.toContain(hidden);
  const state = choose(begun.state, movement(begun.state).id);
  expect(JSON.stringify(state.eventLog.at(-1)!.publicPayload)).not.toContain(
    hidden,
  );
  replay(begun.initial, state);
});
