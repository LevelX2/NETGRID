import { expect, it } from "vitest";
import {
  assertCardSpecContract,
  type CardSpec,
} from "../../../../cards/src/index";
import { getPublicCardView } from "../../../../cards/src/server/index";
import { cardSpec } from "../../../../cards/src/specs/maintenance-window/mw_c48_cross-coupling.card-spec";
import {
  applyAction,
  getLegalActions,
  getPlayerView,
  hashState,
  replayEvents,
  validateGameState,
} from "../../index";
import { removeFromAllZones } from "../../game/state/zone-mutation";
import {
  main,
  start,
  swap,
  choose,
  install,
  fort,
  offer,
  apply,
  finishStoppedRun,
} from "../../../../../tests/maintenance-window/cross-coupling/fixture";

function replay(
  initial: ReturnType<typeof main>["state"],
  state: typeof initial,
) {
  const result = replayEvents(
    initial,
    state.eventLog.slice(initial.eventLog.length),
  );
  expect(result.ok).toBe(true);
  expect(result.actualFinalStateHash).toBe(hashState(state));
}

it("registers the approved bilingual nonunique Rare upgrade with its reserved IDs and exact Studio reference", () => {
  expect(cardSpec.identity).toMatchObject({
    cardDefinitionId: 709,
    title: "Cross Coupling",
    side: "corp",
    cardType: "upgrade",
  });
  expect(cardSpec.engine.characteristics.numeric).toMatchObject({
    rezCost: 4,
    trashCost: 3,
  });
  expect(cardSpec.engine.characteristics.subtypes).toEqual(["control_system"]);
  expect((cardSpec as CardSpec).engine.unique).toBeUndefined();
  expect(cardSpec.printings[0]).toMatchObject({
    printingId: "maintenance_window_mw-c48",
    collectorNumber: "MW-C48",
    rarity: "rare",
  });
  expect(cardSpec.rules.references[0]!.reference).toBe(
    "studio:card:f7597447-4637-43d4-9248-9b1f676b4197-idea-71fa015a-44f6-4061-9d31-d0528679c924:c8d33dd94709ad58b707e13ce7fafedae2d6e5e8aa40f1d7b318b8da5e7dc8e5",
  );
  expect(getPublicCardView(709)?.localizations?.de?.title).toBe(
    "Kreuzkupplung",
  );
  expect(() => assertCardSpecContract(cardSpec)).not.toThrow();
  for (const change of [
    { timing: "pass_last_ice_on_this_fort" },
    { target: "rezzed_ice_on_other_own_fort" },
    { costs: [{ kind: "credit", amount: -1 }] },
  ]) {
    const invalid = structuredClone(cardSpec);
    Object.assign(invalid.engine.fortRunWindows[0]!, change);
    expect(() => assertCardSpecContract(invalid)).toThrow();
  }
});

it("atomically swaps exact inner positions for the last credit, preserving instances, other layers, markers and replay", () => {
  const setup = main({ local: [622, 491, 655], other: [658, 491] });
  const incoming = setup.otherIds[0]!,
    outgoing = setup.localIds[0]!;
  setup.state.cardInstances[incoming]!.maintenance = true;
  setup.state.cardInstances[incoming]!.counters = { strain: 2, power: 1 };
  setup.state.cardInstances[outgoing]!.counters = { strain: 1 };
  // Hidden neighbouring ICE must not be published by the pair selection.
  const hidden = setup.otherIds[1]!;
  Object.assign(setup.state.cardInstances[hidden]!, {
    rezzed: false,
    faceup: false,
  });
  setup.state.corp.credits = 1;
  const f = start(setup);
  expect(f.state.run!.approachedIceId).toBeUndefined();
  expect(getLegalActions(f.state, "runner")).toEqual([]);
  expect(getPlayerView(f.state, "runner").pendingChoice).toBeUndefined();
  const snapshots = [incoming, outgoing].map((id) =>
    structuredClone(f.state.cardInstances[id]),
  );
  let state = choose(f.state, swap(f.state, undefined, incoming, outgoing).id);
  expect(state.corp.credits).toBe(0);
  expect(fort(state, f.targetId).ice).toEqual([
    incoming,
    ...f.localIds.slice(1),
  ]);
  expect(fort(state, f.originId).ice).toEqual([outgoing, hidden]);
  expect(state.run!.approachedIceId).toBe(f.localIds.at(-1));
  for (const [i, id, serverId] of [
    [0, incoming, f.targetId],
    [1, outgoing, f.originId],
  ] as const) {
    expect(state.cardInstances[id]).toEqual({
      ...snapshots[i],
      zone: { side: "corp", zone: "serverIce", serverId },
    });
  }
  expect(state.run!.runStartIceMoveWindow).toBeUndefined();
  expect(validateGameState(state)).toEqual({ ok: true, errors: [] });
  const payload = state.eventLog.at(-1)!.publicPayload;
  expect(payload).toMatchObject({
    sourceDefinitionId: 709,
    movedIceCount: 2,
    creditCost: 1,
    sourceIceIndex: 0,
    targetIceIndex: 0,
  });
  expect(payload).not.toHaveProperty("installedCardId");
  expect(payload).not.toHaveProperty("rezzedCardId");
  expect(JSON.stringify(payload)).not.toContain(hidden);
  for (const side of ["corp", "runner"] as const) {
    expect(
      getPlayerView(state, side).publicEvents.at(-1)!.publicPayload,
    ).toMatchObject({ exchangedDefinitionId: 622 });
  }
  state = finishStoppedRun(state);
  expect(fort(state, f.targetId).ice[0]).toBe(incoming);
  replay(f.initial, state);
  // Source loss does not own or undo already paid permanent geometry.
  for (const id of f.sourceIds) {
    removeFromAllZones(state, id);
    state.corp.archives.push(id);
    state.cardInstances[id]!.zone = { side: "corp", zone: "archives" };
  }
  expect(fort(state, f.targetId).ice[0]).toBe(incoming);
  expect(fort(state, f.originId).ice[0]).toBe(outgoing);
});

it("quotes only the copies still available after a swap removes the movement budget", () => {
  const setup = main({ copies: 2 });
  const yard = install(setup.state, 652, setup.targetId);
  yard.state.corp.credits = 2;
  const f = start({ ...setup, state: yard.state });
  const paid = choose(f.state, swap(f.state, f.sourceIds[1]).id);
  expect(paid.corp.credits).toBe(1);
  const closed = choose(paid, "pass");
  const first = { kind: "swap", sourceDefinitionId: 709, sourceRootPosition: 0, creditCost: 1 };
  const second = { ...first, sourceRootPosition: 1 };
  const move = { kind: "move", sourceDefinitionId: 652, sourceRootPosition: 2, creditCost: 2 };
  for (const side of ["corp", "runner"] as const) {
    const [opening, payment, pass] = getPlayerView(closed, side).publicEvents.slice(-3);
    for (const event of [opening!, payment!, pass!]) {
      expect(event.publicPayload).not.toHaveProperty("runStartIceSwapSourceDefinitionIds");
      expect(event.publicPayload).not.toHaveProperty("runStartIceSwapTargetServerLabel");
      expect(event.publicPayload).not.toHaveProperty("sourceServerLabel");
      expect(event.publicPayload).not.toHaveProperty("targetServerLabel");
    }
    expect(opening!.publicPayload.runStartIceMovement?.sources).toEqual([first, second, move]);
    expect(payment!.publicPayload.runStartIceMovement).toEqual({
      serverId: f.targetId, runId: f.state.run!.runId,
      payment: { originServerId: f.originId, sourceRootPosition: 1, sourceDefinitionId: 709, creditCost: 1 },
      sources: [first],
    });
    expect(pass!.publicPayload.runStartIceMovement?.sources).toEqual([first]);
    expect(pass!.publicPayload.runStartIceSwapDecision).toBe("declined");
    expect(pass!.publicPayload).not.toHaveProperty("runStartIceMoveDecision");
  }
  replay(f.initial, closed);
});

it("resolves each active copy once, rebinds the changed pair, and permits another run in the same turn", () => {
  const f = start(main({ copies: 2 }));
  const credits = f.state.corp.credits;
  let state = choose(f.state, swap(f.state, f.sourceIds[0]).id);
  const binding = { serverId: f.targetId, runId: f.state.run!.runId };
  const source = (sourceRootPosition: number) => ({
    kind: "swap", sourceDefinitionId: 709, sourceRootPosition, creditCost: 1,
  });
  for (const side of ["corp", "runner"] as const) {
    const [offered, paid] = getPlayerView(state, side).publicEvents.slice(-2);
    expect(offered!.publicPayload.runStartIceMovement).toEqual({
      ...binding, sources: [source(0), source(1)],
    });
    expect(paid!.publicPayload.runStartIceMovement).toEqual({
      ...binding, payment: { originServerId: f.originId, sourceRootPosition: 0, sourceDefinitionId: 709, creditCost: 1 },
      sources: [source(1)],
    });
  }
  expect(state.run!.approachedIceId).toBeUndefined();
  expect(
    state
      .pendingChoice!.options.filter((o) => o.id !== "pass")
      .every((o) => o.metadata!.sourceCardInstanceId === f.sourceIds[1]),
  ).toBe(true);
  const back = swap(state, f.sourceIds[1], f.localIds[0], f.otherIds[0]);
  state = choose(state, back.id);
  expect(fort(state, f.targetId).ice).toEqual(f.localIds);
  expect(fort(state, f.originId).ice).toEqual(f.otherIds);
  expect(state.corp.credits).toBe(credits - 2);
  expect(state.pendingChoice).toBeUndefined();
  state = finishStoppedRun(state);
  state = apply(
    state,
    offer(
      state,
      "runner",
      (a) => a.type === "start_run" && a.payload?.serverId === f.targetId,
    ),
  );
  state = choose(state, swap(state, f.sourceIds[0]).id);
  state = choose(state, "pass");
  expect(state.corp.credits).toBe(credits - 3);
  replay(f.initial, state);
});

it.each(["before", "after"])(
  "combines the swap with ordinary run-start reordering %s it",
  (order) => {
    const f = start(main({ local: [622, 655], herman: true }));
    let state = f.state;
    if (order === "after")
      state = choose(
        state,
        swap(state, undefined, f.otherIds[0], f.localIds[0]).id,
      );
    state = choose(state, `herman_${f.hermanId}`);
    const reordered = [...fort(state, f.targetId).ice].reverse();
    state = choose(state, ...reordered.map((id) => `card_${id}`));
    if (order === "before")
      state = choose(
        state,
        swap(state, undefined, f.otherIds[0], f.localIds[0]).id,
      );
    if (state.pendingChoice) state = choose(state, "pass");
    expect(state.run!.approachedIceId).toBe(f.otherIds[0]);
    expect(fort(state, f.targetId).ice).toEqual([f.localIds[1], f.otherIds[0]]);
    replay(f.initial, state);
  },
);

it("recomputes local strength after the swap without removing strain", () => {
  const f = start(main({ local: [79, 491, 655] }));
  const outgoing = f.localIds[0]!;
  const card = (s: typeof f.state) =>
    getPlayerView(s, "corp")
      .servers.flatMap((x) => x.ice)
      .find((c) => c.instanceId === outgoing)!;
  const before = card(f.state).strength!;
  const state = choose(
    f.state,
    swap(f.state, undefined, undefined, outgoing).id,
  );
  expect(card(state).strength).toBe(before - 2);
  replay(f.initial, state);
});

it.each([
  "source derezzed",
  "no local ICE",
  "no other ICE",
  "local derezzed",
  "other derezzed",
  "zero credits",
])("offers no payable pair for %s", (condition) => {
  const f = main({
    local: condition === "no local ICE" ? [] : [622],
    other: condition === "no other ICE" ? [] : [491],
  });
  if (condition === "source derezzed")
    f.state.cardInstances[f.sourceIds[0]!]!.rezzed = false;
  if (condition === "local derezzed")
    f.state.cardInstances[f.localIds[0]!]!.rezzed = false;
  if (condition === "other derezzed")
    f.state.cardInstances[f.otherIds[0]!]!.rezzed = false;
  if (condition === "zero credits") f.state.corp.credits = 0;
  const begun = start(f);
  expect(
    begun.state.pendingChoice?.options.some(
      (o) =>
        o.metadata?.optionKind === "swap_rezzed_ice_between_forts_at_run_start",
    ) ?? false,
  ).toBe(false);
  expect(begun.state.corp.credits).toBe(begun.initial.corp.credits);
});

it.each([
  "wrong side",
  "stale version",
  "same fort",
  "source inactive",
  "local derezzed",
  "other derezzed",
  "positions changed",
  "credits changed",
  "foreign option",
])("rejects %s without any payment or partial swap", (drift) => {
  const f = start(main({ local: [622, 655] }));
  const option = swap(f.state);
  const action = offer(f.state, "corp", (a) => a.type === "resolve_choice");
  if (drift === "same fort") {
    fort(f.state, f.originId).ice = [];
    fort(f.state, f.targetId).ice.push(f.otherIds[0]!);
    f.state.cardInstances[f.otherIds[0]!]!.zone = {
      side: "corp",
      zone: "serverIce",
      serverId: fort(f.state, f.targetId).id,
    };
  }
  if (drift === "source inactive")
    f.state.cardInstances[f.sourceIds[0]!]!.rezzed = false;
  if (drift === "local derezzed")
    f.state.cardInstances[f.localIds[0]!]!.rezzed = false;
  if (drift === "other derezzed")
    f.state.cardInstances[f.otherIds[0]!]!.rezzed = false;
  if (drift === "positions changed") fort(f.state, f.targetId).ice.reverse();
  if (drift === "credits changed") f.state.corp.credits = 0;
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
});

it("declines for free and cannot trigger a source first rezzed after the event", () => {
  const setup = main({ copies: 2 });
  setup.state.cardInstances[setup.sourceIds[1]!]!.rezzed = false;
  const f = start(setup);
  expect(
    f.state
      .pendingChoice!.options.filter((o) => o.id !== "pass")
      .every((o) => o.metadata?.sourceCardInstanceId === setup.sourceIds[0]),
  ).toBe(true);
  const declined = choose(f.state, "pass");
  expect(declined.eventLog.at(-1)!.publicPayload.runStartIceMovement).toEqual({
    serverId: f.targetId, runId: f.state.run!.runId,
    sources: [{ kind: "swap", sourceDefinitionId: 709, sourceRootPosition: 0, creditCost: 1 }],
  });
  expect(declined.corp.credits).toBe(f.state.corp.credits);
  expect(fort(declined, f.targetId).ice).toEqual(f.localIds);
  expect(declined.run?.runStartIceMoveWindow).toBeUndefined();
  replay(f.initial, declined);
});
