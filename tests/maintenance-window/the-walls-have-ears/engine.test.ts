import { expect, it } from "vitest";
import {
  applyAction,
  getLegalActions,
  getPlayerView,
} from "../../../packages/engine/src/index";
import { CARD_DEFINITIONS } from "../../../packages/engine/src/card-definitions";
import { cardSpec } from "../../../packages/cards/src/specs/maintenance-window/mw_r38_the-walls-have-ears.card-spec";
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

it("registers the approved printing and enforces the printed installation threshold", () => {
  expect(cardSpec.identity.cardDefinitionId).toBe(698);
  expect(cardSpec.printings[0]).toMatchObject({
    printingId: "maintenance_window_mw-r38",
    collectorNumber: "MW-R38",
    rarity: "rare",
  });
  let state = fixture(0);
  addRunnerCard(state, 698, "walls_0");
  const price = cardSpec.engine.characteristics.numeric.installCost;
  state.runner.credits = price - 1;
  expect(
    getLegalActions(state, "runner").some(
      (a) => a.type === "install_card" && a.source === "walls_0",
    ),
  ).toBe(false);
  state.runner.credits = price;
  state = apply(
    state,
    offer(
      state,
      "runner",
      (a) => a.type === "install_card" && a.source === "walls_0",
    ),
  );
  expect(state.runner.credits).toBe(0);
});

it("replaces every Archives access before reveal with a private current-HQ snapshot and replays", () => {
  let state = fixture(2);
  const hidden = state.corp.rd.splice(0, 3);
  for (const id of hidden) {
    state.corp.archives.push(id);
    state.cardInstances[id]!.zone = { side: "corp", zone: "archives" };
    state.cardInstances[id]!.faceup = false;
  }
  const root = "archives_root";
  state.cardInstances[root] = {
    instanceId: root,
    definitionId: definitionId("Red Herrings"),
    owner: "corp",
    controller: "corp",
    zone: { side: "corp", zone: "serverRoot", serverId: "archives" },
    faceup: false,
    rezzed: false,
    advancementCounters: 0,
    strengthModifier: 0,
  };
  state.corp.servers.find((s) => s.id === "archives")!.root.push(root);
  const before = structuredClone(state);
  state = reachWindow(start(state));
  expect(state.run?.breach).toBeUndefined();
  expect(hidden.map((id) => state.cardInstances[id]!.faceup)).toEqual([
    false,
    false,
    false,
  ]);
  const hq = [...state.corp.hq],
    bank = state.runner.credits;
  state = look(state, "walls_1");
  expect(state.run?.successful).toBe(true);
  expect(state.run?.breach).toBeUndefined();
  const runner = getPlayerView(state, "runner"),
    corp = getPlayerView(state, "corp");
  expect(state.pendingChoice?.options.filter((o) => o.selectable === false).map((o) => o.value)).toEqual(hq);
  const review = runner.pendingChoice!;
  expect(review.options.filter((o) => o.card).map((o) => [o.value, o.card!.instanceId, o.card!.known, o.card!.definitionId, o.selectable])).toEqual(
    hq.map((id, index) => {
      const slot = `inspection-${index + 1}`;
      return [slot, slot, true, state.cardInstances[id]!.definitionId, false];
    }),
  );
  for (const id of [...hq, ...hidden, root]) expect(JSON.stringify(review)).not.toContain(id);
  expect(corp.pendingChoice).toBeUndefined();
  expect(state.eventLog.at(-1)?.publicPayload).toMatchObject({
    accessReplacement: "private_look",
    privateLookZone: "hq",
    privateLookCount: hq.length,
  });
  const publicJson = JSON.stringify(
    state.eventLog.slice(before.eventLog.length).map((e) => e.publicPayload),
  );
  for (const id of [...hq, ...hidden, root])
    expect(publicJson).not.toContain('"' + id + '"');
  state = choose(state, "done");
  expect(state.run).toBeUndefined();
  expect(state.pendingChoice).toBeUndefined();
  expect(state.corp.hq).toEqual(hq);
  expect(state.runner.credits).toBe(
    bank +
      cardSpec.engine.abilities[0]!.effects.find(
        (effect) => effect.kind === "gain_credits",
      )!.amount,
  );
  expect(state.runner.rig.resources).toEqual(
    expect.arrayContaining(["walls_0", "walls_1"]),
  );
  expect(hidden.map((id) => state.cardInstances[id]!.faceup)).toEqual([
    false,
    false,
    false,
  ]);
  expect(state.cardInstances[root]!.faceup).toBe(false);
  for (const id of hq)
    expect(
      JSON.stringify(getPlayerView(state, "runner").opponent),
    ).not.toContain(id);
  expect(state.runnerTurnFlags?.successfulHqRunThisTurn).toBe(false);
  assertReplay(before, state);
  state = reachWindow(start(state));
  expect(
    getLegalActions(state, "runner")
      .filter((a) => a.type === "activated_card_ability")
      .map((a) => a.source)
      .sort(),
  ).toEqual(["walls_0", "walls_1"]);
});

it("allows empty HQ and Archives, and declining consumes no source or credits", () => {
  let state = fixture();
  for (const id of state.corp.hq) {
    state.corp.rd.push(id);
    state.cardInstances[id]!.zone = { side: "corp", zone: "rd" };
  }
  state.corp.hq = [];
  const before = structuredClone(state);
  state = look(reachWindow(start(state)));
  expect(state.pendingChoice).toBeUndefined();
  expect(state.run).toBeUndefined();
  expect(state.eventLog.at(-1)?.publicPayload).toMatchObject({
    accessReplacement: "private_look",
    privateLookCount: 0,
  });
  assertReplay(before, state);
  state = reachWindow(start(state));
  const bank = state.runner.credits;
  state = apply(
    state,
    offer(
      state,
      "runner",
      (a) => a.payload?.hiddenRunnerResourceAccessStartContinue === true,
    ),
  );
  expect(state.run).toBeUndefined();
  expect(state.runner.credits).toBe(bank);
  expect(state.runner.rig.resources).toContain("walls_0");
});

it("does not offer the replacement on HQ/R&D, after declining or on a stale action", () => {
  for (const server of ["hq", "rd"] as const) {
    const state = reachWindow(start(fixture(), server));
    expect(
      getLegalActions(state, "runner").some((a) => a.source === "walls_0"),
    ).toBe(false);
  }
  let state = fixture();
  const agendaId = state.corp.rd.find(
    (id) =>
      CARD_DEFINITIONS.find(
        (d) => d.id === state.cardInstances[id]!.definitionId,
      )?.type === "agenda",
  )!;
  expect(agendaId).toBeDefined();
  state.corp.rd = state.corp.rd.filter((id) => id !== agendaId);
  state.corp.archives.push(agendaId);
  state.cardInstances[agendaId]!.zone = { side: "corp", zone: "archives" };
  state.cardInstances[agendaId]!.faceup = false;
  state = reachWindow(start(state));
  const replacement = offer(state, "runner", (a) => a.source === "walls_0");
  const oldVersion = state.stateVersion;
  state = apply(
    state,
    offer(state, "runner", (a) => a.type === "continue_run"),
  );
  expect(
    getLegalActions(state, "runner").some((a) => a.source === "walls_0"),
  ).toBe(false);
  const stale = applyAction(state, {
    matchId: state.matchId,
    side: "runner",
    actionId: replacement.actionId,
    clientKnownStateVersion: oldVersion,
  });
  expect(stale.ok).toBe(false);
  expect(state.run?.breach).toBeDefined();
});
