import { expect, it } from "vitest";
import {
  applyAction,
  getLegalActions,
  getPlayerView,
  hashState,
} from "../../../packages/engine/src/index";
import { CARD_DEFINITIONS } from "../../../packages/engine/src/card-definitions";
import {
  fixture,
  start,
  reachWindow,
  look,
  choose,
  apply,
  offer,
  assertReplay,
  addRunnerCard,
  definitionId,
} from "./fixture";
import type { GameState } from "../../../packages/shared/src/index";

function iceOnArchives(state: GameState) {
  const id = state.corp.rd.find(
    (id) =>
      CARD_DEFINITIONS.find(
        (d) => d.id === state.cardInstances[id]!.definitionId,
      )?.type === "ice",
  )!;
  expect(id).toBeDefined();
  state.corp.rd = state.corp.rd.filter((c) => c !== id);
  state.corp.servers.find((s) => s.id === "archives")!.ice.push(id);
  state.cardInstances[id]!.zone = {
    side: "corp",
    zone: "serverIce",
    serverId: "archives",
  };
  state.cardInstances[id]!.faceup = false;
  state.cardInstances[id]!.rezzed = false;
  return id;
}

it("binds the private snapshot to the Runner, current choice and done; excludes installed HQ cards and all extra accesses", () => {
  let state = reachWindow(start(fixture(2)));
  state.run!.accessCount = 5;
  const root = "hq_root";
  state.corp.servers.find((s) => s.id === "hq")!.root.push(root);
  state.cardInstances[root] = {
    instanceId: root,
    definitionId: definitionId("Red Herrings"),
    owner: "corp",
    controller: "corp",
    faceup: false,
    rezzed: false,
    advancementCounters: 0,
    strengthModifier: 0,
    zone: { side: "corp", zone: "serverRoot", serverId: "hq" },
  };
  const before = structuredClone(state),
    hq = [...state.corp.hq];
  const action = offer(state, "runner", (a) => a.source === "walls_0");
  expect(
    applyAction(state, {
      matchId: state.matchId,
      side: "corp",
      actionId: action.actionId,
      clientKnownStateVersion: state.stateVersion,
    }).ok,
  ).toBe(false);
  state = look(state);
  const choice = state.pendingChoice!;
  const response = offer(state, "runner", (a) => a.type === "resolve_choice");
  const snapshot = hashState(state);
  for (const [choiceId, selectedOptionIds] of [
    [choice.choiceId, [choice.options.find((o) => o.selectable === false)!.id]],
    ["wrong_choice", ["done"]],
    [choice.choiceId, ["done", "done"]],
  ] as const) {
    expect(
      applyAction(state, {
        matchId: state.matchId,
        side: "runner",
        actionId: response.actionId,
        clientKnownStateVersion: state.stateVersion,
        selectedChoices: {
          choiceId,
          selectedOptionIds: [...selectedOptionIds],
        },
      }).ok,
    ).toBe(false);
    expect(hashState(state)).toBe(snapshot);
  }
  expect(choice.options.filter((o) => o.selectable === false).map((o) => o.value)).toEqual(hq);
  const review = getPlayerView(structuredClone(state), "runner").pendingChoice!;
  expect(review.options.filter((o) => o.card).map((o) => [o.value, o.card!.instanceId, o.card!.known, o.card!.definitionId, o.selectable])).toEqual(
    hq.map((id, index) => {
      const slot = `inspection-${index + 1}`;
      return [slot, slot, true, state.cardInstances[id]!.definitionId, false];
    }),
  );
  for (const id of hq) expect(JSON.stringify(review)).not.toContain(id);
  expect(
    getPlayerView(structuredClone(state), "corp").pendingChoice,
  ).toBeUndefined();
  expect(
    getLegalActions(state, "runner").some((a) => a.source === "walls_1"),
  ).toBe(false);
  state = choose(state, "done");
  expect(state.run).toBeUndefined();
  expect(state.corp.hq).toEqual(hq);
  const publicEvents = state.eventLog
    .slice(before.eventLog.length)
    .map((e) => e.publicPayload);
  expect(JSON.stringify(publicEvents)).not.toMatch(
    /knownPrivateLookDefinitionIds|knownHqDefinitionIds/,
  );
  const corpEvents = JSON.stringify(getPlayerView(state, "corp").publicEvents);
  expect(corpEvents).not.toContain("knownHqDefinitionIds");
  expect(state.cardInstances[root]!.faceup).toBe(false);
  assertReplay(before, state);
});

it("preserves successful-run triggers exactly once and never offers the replacement on a jacked-out run", () => {
  let state = fixture();
  addRunnerCard(state, 687, "troublemaker");
  state = apply(
    state,
    offer(
      state,
      "runner",
      (a) => a.type === "install_card" && a.source === "troublemaker",
    ),
  );
  iceOnArchives(state);
  const before = structuredClone(state);
  state = reachWindow(start(state));
  expect(state.purgeableRunnerVirusCounters?.corp?.chaos).toBe(
    (before.purgeableRunnerVirusCounters?.corp?.chaos ?? 0) + 1,
  );
  state = choose(look(state), "done");
  expect(state.purgeableRunnerVirusCounters?.corp?.chaos).toBe(
    (before.purgeableRunnerVirusCounters?.corp?.chaos ?? 0) + 1,
  );
  expect(state.runnerTurnFlags?.successfulHqRunThisTurn).toBe(false);
  assertReplay(before, state);
  state = start(state);
  const actions = getLegalActions(state, state.activeSide);
  if (!actions.some((a) => a.type === "jack_out"))
    state = apply(
      state,
      offer(state, state.activeSide, (a) => a.type === "decline_rez"),
    );
  state = apply(
    state,
    offer(state, "runner", (a) => a.type === "jack_out"),
  );
  expect(state.run).toBeUndefined();
  expect(
    getLegalActions(state, "runner").some((a) => a.source === "walls_0"),
  ).toBe(false);
  expect(state.purgeableRunnerVirusCounters?.corp?.chaos).toBe(
    (before.purgeableRunnerVirusCounters?.corp?.chaos ?? 0) + 1,
  );
});

it("uses the successful fort identity, so Shredder Uplink Protocol retains its HQ accesses", () => {
  let state = fixture();
  addRunnerCard(state, 274, "shredder");
  state = apply(
    state,
    offer(
      state,
      "runner",
      (a) => a.type === "install_card" && a.source === "shredder",
    ),
  );
  const before = structuredClone(state);
  state = apply(
    state,
    offer(
      state,
      "runner",
      (a) => a.type === "activated_card_ability" && a.source === "shredder",
    ),
  );
  state = reachWindow(state);
  expect(state.run?.attackedServerId).toBe("archives");
  expect(state.run?.successfulRunServerOverride).toBe("hq");
  expect(state.run?.breach?.serverId).toBe("hq");
  expect(
    getLegalActions(state, "runner").some((a) => a.source === "walls_0"),
  ).toBe(false);
  assertReplay(before, state);
});
