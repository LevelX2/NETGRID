import { expect, it } from "vitest";
import {
  applyAction,
  getLegalActions,
  getPlayerView,
  hashState,
  replayEvents,
  validateGameState,
} from "../../../packages/engine/src/index";
import { buildMatchPlayerOffer } from "../../../packages/engine/src/game/player-offer";
import { toRunnerTurnFromCorpMain } from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import { apply, handCard, main, movement, offer, window } from "./fixture";

it("pays exactly two credits and maintenance, moves the same rezzed ICE innermost and freshly removes Boreas' outer bonus", () => {
  const f = window();
  expect(f.state.timingPoint).toBe("run.jack_out_window");
  expect(f.state.run!.position.kind).toBe("server");
  const action = movement(f.state);
  const quote = JSON.parse(
    String(action.payload!.corpPostPassIceMoveQuoteJson),
  );
  expect(quote.movedIce.effectiveRunQuote.effectiveStrength).toBe(1);
  expect(quote.originIceBeforeIds).toEqual([f.iceId]);
  expect(quote.originIceAfterIds).toEqual([]);
  expect(action.costs).toEqual([
    { credits: 2 },
    { maintenanceSourceCardId: f.sourceId },
  ]);
  const credits = f.state.corp.credits;
  const before = f.state.cardInstances[f.iceId]!;
  const state = apply(f.state, action);
  expect(state.corp.credits).toBe(credits - 2);
  expect(state.cardInstances[f.sourceId]!.maintenance).toBe(true);
  expect(
    state.corp.servers.find((s) => s.id === f.originId)!.ice,
  ).not.toContain(f.iceId);
  expect(state.corp.servers.find((s) => s.id === f.targetId)!.ice).toEqual([
    f.iceId,
    f.passedId,
  ]);
  expect(state.cardInstances[f.iceId]).toEqual({
    ...before,
    zone: { side: "corp", zone: "serverIce", serverId: f.targetId },
  });
  expect(state.run!.position).toEqual({
    kind: "ice",
    serverId: f.targetId,
    iceIndex: 0,
  });
  expect(state.run!.approachedIceId).toBe(f.iceId);
  expect(state.run!.successful).toBe(false);
  expect(state.timingPoint).toBe("run.jack_out_window");
  expect(
    getLegalActions(state, "runner").some((a) => a.type === "jack_out"),
  ).toBe(true);
  const ice = getPlayerView(state, "runner").servers.find(
    (s) => s.id === f.targetId,
  )!.ice[0]!;
  expect(ice.strength).toBe(1);
  expect(validateGameState(state)).toEqual({ ok: true, errors: [] });
  const replay = replayEvents(
    f.initial,
    state.eventLog.slice(f.initial.eventLog.length),
  );
  expect(replay.ok).toBe(true);
  if (!replay.ok) throw Error(JSON.stringify(replay));
  expect(hashState(replay.state)).toBe(hashState(state));
});

it("quotes repeatedly without changing the live board, resources, hosts or state hash", () => {
  const f = window();
  const before = hashState(f.state);
  const action = movement(f.state);
  for (let i = 0; i < 3; i++) expect(movement(f.state)).toEqual(action);
  expect(hashState(f.state)).toBe(before);
});

it.each([
  "source maintenance",
  "source derezzed",
  "ice derezzed",
  "ice maintenance",
  "one credit",
  "reserved credits",
  "wrong fort",
  "already successful",
])("does not offer movement with %s", (condition) => {
  const f = window();
  if (condition === "source maintenance")
    f.state.cardInstances[f.sourceId]!.maintenance = true;
  if (condition === "source derezzed")
    f.state.cardInstances[f.sourceId]!.rezzed = false;
  if (condition === "ice derezzed")
    f.state.cardInstances[f.iceId]!.rezzed = false;
  // Deliberately adversarial future ICE-maintenance state; no illegal maintenance action is invented.
  if (condition === "ice maintenance")
    f.state.cardInstances[f.iceId]!.maintenance = true;
  if (condition === "one credit") f.state.corp.credits = 1;
  if (condition === "reserved credits") {
    f.state.corp.credits = 2;
    f.state.corpTemporaryInstallRezCredits = {
      sourceCardInstanceId: f.sourceId,
      sourceDefinitionId: 652,
      remaining: 2,
      usableFor: "corp_install_or_rez",
      returnUnusedAtTurnEnd: true,
    };
  }
  if (condition === "wrong fort") f.state.run!.attackedServerId = f.originId;
  if (condition === "already successful") f.state.run!.successful = true;
  const before = hashState(f.state);
  expect(
    getLegalActions(f.state, "corp").some(
      (a) =>
        a.payload?.fortRunWindowAbility ===
        "move_rezzed_ice_from_other_fort_to_innermost",
    ),
  ).toBe(false);
  expect(hashState(f.state)).toBe(before);
});

it.each([
  "actor",
  "version",
  "source maintenance",
  "target derezzed",
  "target removed",
])(
  "rejects an old real offer after %s drift without paying anything",
  (drift) => {
    const f = window();
    const action = movement(f.state);
    if (drift === "source maintenance")
      f.state.cardInstances[f.sourceId]!.maintenance = true;
    if (drift === "target derezzed")
      f.state.cardInstances[f.iceId]!.rezzed = false;
    if (drift === "target removed") {
      f.state.corp.servers.find((s) => s.id === f.originId)!.ice = [];
      f.state.corp.hq.push(f.iceId);
      f.state.cardInstances[f.iceId]!.zone = { side: "corp", zone: "hq" };
      f.state.cardInstances[f.iceId]!.rezzed = false;
      f.state.cardInstances[f.iceId]!.faceup = false;
    }
    const before = hashState(f.state);
    const result = applyAction(f.state, {
      matchId: f.state.matchId,
      side: drift === "actor" ? "runner" : "corp",
      actionId: action.actionId,
      clientKnownStateVersion:
        f.state.stateVersion + (drift === "version" ? 1 : 0),
    });
    expect(result.ok).toBe(false);
    expect(hashState(f.state)).toBe(before);
  },
);

it("does not trigger on run start at an empty fort or after only an outer ICE", () => {
  const empty = main();
  empty.state.corp.servers.find((s) => s.id === empty.targetId)!.ice = [];
  empty.state.corp.hq.push(empty.passedId);
  empty.state.cardInstances[empty.passedId]!.zone = {
    side: "corp",
    zone: "hq",
  };
  let state = toRunnerTurnFromCorpMain(empty.state);
  state = apply(
    state,
    offer(
      state,
      "runner",
      (a) => a.type === "start_run" && a.payload?.serverId === empty.targetId,
    ),
  );
  expect(
    getLegalActions(state, "corp").some(
      (a) =>
        a.payload?.fortRunWindowAbility ===
        "move_rezzed_ice_from_other_fort_to_innermost",
    ),
  ).toBe(false);
  const f = window();
  f.state.run!.position = { kind: "ice", serverId: f.targetId, iceIndex: 0 };
  expect(
    getLegalActions(f.state, "corp").some(
      (a) =>
        a.payload?.fortRunWindowAbility ===
        "move_rezzed_ice_from_other_fort_to_innermost",
    ),
  ).toBe(false);
});

it("allows voluntarily passing the window without payment or shutting down", () => {
  const f = window(),
    credits = f.state.corp.credits;
  const state = apply(
    f.state,
    offer(
      f.state,
      "corp",
      (a) => a.type === "decline_rez" && a.payload?.runFortPassPass === true,
    ),
  );
  expect(state.corp.credits).toBe(credits);
  expect(state.cardInstances[f.sourceId]!.maintenance).toBeUndefined();
  expect(state.corp.servers.find((s) => s.id === f.originId)!.ice).toContain(
    f.iceId,
  );
  expect(getLegalActions(state, "corp")).toEqual([]);
  expect(
    getLegalActions(state, "runner").some((a) => a.type === "jack_out"),
  ).toBe(true);
});

it("continues through the normal movement and encounter owner without replaying passed layers", () => {
  const f = window();
  let state = apply(f.state, movement(f.state));
  state = apply(
    state,
    offer(state, "runner", (a) => a.type === "continue_run"),
  );
  expect(state.timingPoint).toBe("run.encounter_ice");
  expect(state.run!.encounteredIceId).toBe(f.iceId);
  expect(state.run!.position).toEqual({
    kind: "ice",
    serverId: f.targetId,
    iceIndex: 0,
  });
  expect(validateGameState(state)).toEqual({ ok: true, errors: [] });
});

it("keeps a pre-existing valid host graph, public counters, rez and card identity during relocation", () => {
  const f = window({ breaker: true });
  const program = f.state.runner.rig.programs[0]!;
  // Controlled existing host graph, not a claim that Jackhammer has an ICE-hosting action.
  f.state.cardInstances[program]!.hostedOn = f.iceId;
  f.state.cardInstances[f.iceId]!.counters = { power: 2 };
  expect(validateGameState(f.state)).toEqual({ ok: true, errors: [] });
  const state = apply(f.state, movement(f.state));
  expect(state.cardInstances[program]!.hostedOn).toBe(f.iceId);
  expect(state.cardInstances[f.iceId]!.counters).toEqual({ power: 2 });
  expect(state.cardInstances[f.iceId]!.rezzed).toBe(true);
  expect(state.runner.rig.programs).toContain(program);
  expect(validateGameState(state)).toEqual({ ok: true, errors: [] });
});

it("hides the private quote from player offers and public events and preserves replay through a real jack-out", () => {
  const f = window();
  const actor = getPlayerView(f.state, "corp");
  expect(JSON.stringify(actor.legalActions)).toContain(
    "corpPostPassIceMoveQuoteJson",
  );
  expect(JSON.stringify(buildMatchPlayerOffer(actor))).not.toContain(
    "corpPostPassIceMoveQuoteJson",
  );
  expect(JSON.stringify(getPlayerView(f.state, "runner"))).not.toContain(
    "corpPostPassIceMoveQuoteJson",
  );
  let state = apply(f.state, movement(f.state));
  expect(JSON.stringify(state.eventLog.at(-1)!.publicPayload)).not.toContain(
    "corpPostPassIceMoveQuoteJson",
  );
  state = apply(
    state,
    offer(state, "runner", (a) => a.type === "jack_out"),
  );
  expect(state.run).toBeUndefined();
  const replay = replayEvents(
    f.initial,
    state.eventLog.slice(f.initial.eventLog.length),
  );
  expect(replay.ok).toBe(true);
  if (!replay.ok) throw Error(JSON.stringify(replay));
  expect(hashState(replay.state)).toBe(hashState(state));
});

it("repairs only in its own later main phase for one action and three credits and restores the passive discount", () => {
  const f = window();
  let state = apply(f.state, movement(f.state));
  expect(
    getLegalActions(state, "corp").some((a) => a.type === "repair_card"),
  ).toBe(false);
  state = apply(
    state,
    offer(state, "runner", (a) => a.type === "jack_out"),
  );
  expect(
    getLegalActions(state, "corp").some((a) => a.type === "repair_card"),
  ).toBe(false);
  state = apply(
    state,
    offer(state, "runner", (a) => a.type === "end_turn"),
  );
  state = apply(
    state,
    offer(state, "corp", (a) => a.type === "mandatory_draw"),
  );
  const cardId = handCard(state, 491);
  const cost = (s: typeof state) =>
    offer(
      s,
      "corp",
      (a) =>
        a.type === "install_card" &&
        a.source === cardId &&
        a.payload?.serverId === f.targetId,
    ).costs.reduce((n, c) => n + (c.credits ?? 0), 0);
  expect(cost(state)).toBe(2);
  const credits = state.corp.credits,
    clicks = state.corp.clicks;
  state = apply(
    state,
    offer(
      state,
      "corp",
      (a) => a.type === "repair_card" && a.source === f.sourceId,
    ),
  );
  expect(state.corp.credits).toBe(credits - 3);
  expect(state.corp.clicks).toBe(clicks - 1);
  expect(state.cardInstances[f.sourceId]!.maintenance).toBeUndefined();
  expect(cost(state)).toBe(1);
});

it("keeps installed uniqueness while in maintenance and does not allow another copy to install", () => {
  const f = main();
  const secondId = handCard(f.state, 652);
  expect(
    getLegalActions(f.state, "corp").some(
      (a) => a.type === "install_card" && a.source === secondId,
    ),
  ).toBe(false);
  f.state.cardInstances[f.sourceId]!.maintenance = true;
  expect(
    getLegalActions(f.state, "corp").some(
      (a) => a.type === "install_card" && a.source === secondId,
    ),
  ).toBe(false);
  expect(validateGameState(f.state)).toEqual({ ok: true, errors: [] });
});

it("reduces real local ICE installation by one down to zero", () => {
  const f = main();
  const id = handCard(f.state, 491);
  const local = getLegalActions(f.state, "corp").find(
    (a) =>
      a.type === "install_card" &&
      a.source === id &&
      a.payload?.serverId === f.targetId,
  )!;
  const other = getLegalActions(f.state, "corp").find(
    (a) =>
      a.type === "install_card" &&
      a.source === id &&
      a.payload?.serverId === f.originId,
  )!;
  expect(local.costs.reduce((n, c) => n + (c.credits ?? 0), 0)).toBe(0);
  expect(other.costs.reduce((n, c) => n + (c.credits ?? 0), 0)).toBe(1);
  const after = apply(f.state, local);
  expect(after.corp.credits).toBe(f.state.corp.credits);
  expect(after.corp.clicks).toBe(f.state.corp.clicks - 1);
});
