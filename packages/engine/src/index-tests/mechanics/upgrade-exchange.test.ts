import { expect, it } from "vitest";
import { cardSpec as exchange } from "../../../../cards/src/specs/maintenance-window/mw_c63_replacement-by-parts-list.card-spec";
import { cardSpec as researchBunker } from "../../../../cards/src/specs/proteus/onr_proteus_072_research-bunker.card-spec";
import { quoteCorpRezCost } from "../../game/payment/corp-rez-cost";
import {
  putCorpIceOnServer,
  putCorpIceCopyOnServer,
} from "../../test-fixtures/mechanic-smoke-fixtures";
import {
  applyAction,
  getLegalActions,
  getPlayerView,
  hashState,
  validateGameState,
} from "../../index";
import {
  fixture,
  operation,
  apply,
  choose,
  assertReplay,
  offered,
} from "../../../../../tests/maintenance-window/replacement-by-parts-list/fixture";
import {
  cleanupEmptyRemotes,
  removeFromAllZones,
} from "../../game/state/zone-mutation";

const operationCost = exchange.engine.characteristics.playCost.credits;
const regionCost = researchBunker.engine.characteristics.numeric.rezCost;
const totalCost = operationCost + regionCost;
it("exchanges the last card without replacing its fort; ordinary upgrades stay unrezzed, privately searches and replays", () => {
  const f = fixture();
  const before = structuredClone(f.state);
  let state = apply(before, operation(before, f.source, f.predecessor));
  expect(state.corp.credits).toBe(before.corp.credits - operationCost);
  expect(state.corp.clicks).toBe(before.corp.clicks - 1);
  expect(getPlayerView(state, "runner").pendingChoice).toBeUndefined();
  expect(
    getPlayerView(state, "corp").pendingChoice?.options.find(
      (o) => o.value === f.targets[0],
    )?.card?.definitionId,
  ).toBe(672);
  expect(JSON.stringify(state.eventLog.at(-1)!.publicPayload)).not.toContain(
    f.targets[0]!,
  );
  const target = f.targets[0]!;
  expect(state.corp.rd).toContain(target);
  expect(state.corp.servers.find((s) => s.id === f.server)?.root).toEqual([f.predecessor]);
  const resolving = offered(state, "corp", (a) => a.type === "resolve_choice");
  const option = state.pendingChoice!.options.find((o) => o.value === target)!;
  const beforeForeign = hashState(state);
  const foreign = applyAction(state, {
    matchId: state.matchId,
    side: "runner",
    actionId: resolving.actionId,
    clientKnownStateVersion: state.stateVersion,
    selectedChoices: { choiceId: state.pendingChoice!.choiceId, selectedOptionIds: [option.id] },
  });
  expect(foreign.ok).toBe(false);
  expect(hashState(state)).toBe(beforeForeign);
  state = choose(state, target);
  expect(state.corp.servers.find((s) => s.id === f.server)?.root).toEqual([
    f.targets[0],
  ]);
  expect(state.corp.archives).toContain(f.predecessor);
  expect(state.corp.rd).not.toContain(target);
  expect(state.cardInstances[target]?.zone).toEqual({ side: "corp", zone: "serverRoot", serverId: f.server });
  expect(state.cardInstances[f.predecessor]?.zone).toEqual({ side: "corp", zone: "archives" });
  expect(state.cardInstances[f.targets[0]!]!.rezzed).toBe(false);
  expect(state.cardInstances[f.targets[0]!]!.selectedSubtype).toBeUndefined();
  expect(
    getPlayerView(state, "runner").servers.find((s) => s.id === f.server)!
      .root[0],
  ).toMatchObject({
    known: true,
    definitionId: 672,
    rezzed: false,
  });
  expect(state.pendingChoice).toBeUndefined();
  expect(state.corpUpgradeExchange).toBeUndefined();
  expect(state.corp.credits).toBe(before.corp.credits - operationCost);
  expect(state.eventLog.at(-1)!.publicPayload).toMatchObject({
    upgradeExchangeStatus: "complete",
    upgradeExchangeReplacementDefinitionId: 672,
    upgradeExchangeCreditsPaid: 0,
  });
  expect(validateGameState(state)).toEqual({ ok: true, errors: [] });
  assertReplay(before, state);
  const control = structuredClone(before);
  removeFromAllZones(control, f.predecessor);
  cleanupEmptyRemotes(control);
  expect(control.corp.servers.some((s) => s.id === f.server)).toBe(false);
});

it.each([totalCost - 1, totalCost])(
  "quotes and pays mandatory region rez after the operation with %s starting credits",
  (credits) => {
    const f = fixture(652, [130]);
    f.state.corp.credits = credits;
    const before = structuredClone(f.state);
    let state = apply(before, operation(before, f.source, f.predecessor));
    const affordable = credits >= totalCost;
    expect(state.corp.credits).toBe(credits - operationCost);
    expect(
      state.pendingChoice!.options.some((o) => o.value === f.targets[0]),
    ).toBe(affordable);
    state = choose(state, affordable ? f.targets[0] : undefined);
    expect(state.corp.archives.includes(f.predecessor)).toBe(affordable);
    expect(state.cardInstances[f.targets[0]!]!.rezzed).toBe(affordable);
    expect(state.corp.credits).toBe(
      credits - operationCost - (affordable ? regionCost : 0),
    );
    assertReplay(before, state);
  },
);

it("allows overload, rejects unrezzed and subtypeless predecessors, excludes same names and unrelated types", () => {
  const f = fixture(700, [626, 700]);
  f.state.cardInstances[f.predecessor]!.maintenance = true;
  const state = apply(f.state, operation(f.state, f.source, f.predecessor));
  expect(
    state.pendingChoice!.options.some((o) => o.value === f.targets[0]),
  ).toBe(true);
  expect(
    state.pendingChoice!.options.some((o) => o.value === f.targets[1]),
  ).toBe(false);
  const declined = choose(state);
  expect(declined.corp.servers.find((s) => s.id === f.server)?.root).toContain(
    f.predecessor,
  );
  expect(declined.randomCounter).toBeGreaterThan(state.randomCounter);
  f.state.cardInstances[f.predecessor]!.rezzed = false;
  expect(
    getLegalActions(f.state, "corp").some(
      (a) => a.source === f.source && a.type === "play_operation",
    ),
  ).toBe(false);
  const noSubtype = fixture(578);
  expect(
    getLegalActions(noSubtype.state, "corp").some(
      (a) => a.source === noSubtype.source && a.type === "play_operation",
    ),
  ).toBe(false);
});

it("rejects stale/foreign/repeated choices and revalidates affordability without partial mutation", () => {
  const f = fixture(652, [130]);
  const state = apply(f.state, operation(f.state, f.source, f.predecessor));
  const a = offered(state, "corp", (a) => a.type === "resolve_choice"),
    c = state.pendingChoice!;
  for (const [ids, priceDrift] of [
    [["missing"], false],
    [[f.targets[0], f.targets[0]], false],
    [[f.targets[0]], true],
  ] as const) {
    const current = structuredClone(state);
    if (priceDrift) current.corp.credits = 0;
    const hash = hashState(current);
    const result = applyAction(current, {
      matchId: current.matchId,
      side: "corp",
      actionId: a.actionId,
      clientKnownStateVersion: current.stateVersion,
      selectedChoices: {
        choiceId: c.choiceId,
        selectedOptionIds: [...ids] as string[],
      },
    });
    expect(result.ok).toBe(false);
    expect(hashState(current)).toBe(hash);
  }
  const done = choose(state, f.targets[0]);
  expect(
    applyAction(done, {
      matchId: done.matchId,
      side: "corp",
      actionId: a.actionId,
      clientKnownStateVersion: state.stateVersion,
      selectedChoices: {
        choiceId: c.choiceId,
        selectedOptionIds: [f.targets[0]!],
      },
    }).ok,
  ).toBe(false);
});

it("keeps the predecessor and shuffles when no differently named compatible replacement exists", () => {
  const f = fixture(624, [624]);
  const opened = apply(f.state, operation(f.state, f.source, f.predecessor));
  expect(opened.pendingChoice!.options).toEqual([]);
  const done = choose(opened);
  expect(done.corp.servers.find((s) => s.id === f.server)!.root).toEqual([
    f.predecessor,
  ]);
  expect(done.corp.credits).toBe(f.state.corp.credits - operationCost);
  expect(done.randomCounter).toBeGreaterThan(opened.randomCounter);
  assertReplay(f.state, done);
});

it("removes the predecessor's local rez discount through the real leave owner, preserving other forts", () => {
  const f = fixture(672, [624]);
  f.state.cardInstances[f.predecessor]!.selectedSubtype = "wall";
  const local = putCorpIceOnServer(f.state, f.server, 635);
  const remote = putCorpIceCopyOnServer(f.state, f.server, 635);
  removeFromAllZones(f.state, remote);
  f.state.corp.servers.find((s) => s.id === "hq")!.ice.push(remote);
  f.state.cardInstances[remote]!.zone = {
    side: "corp",
    zone: "serverIce",
    serverId: "hq",
  };
  const localBefore = quoteCorpRezCost(f.state, local).finalCredits;
  const remoteBefore = quoteCorpRezCost(f.state, remote).finalCredits;
  const done = choose(
    apply(f.state, operation(f.state, f.source, f.predecessor)),
    f.targets[0],
  );
  expect(quoteCorpRezCost(done, local).finalCredits).toBe(localBefore + 2);
  expect(quoteCorpRezCost(done, remote).finalCredits).toBe(remoteBefore);
  expect(done.corp.servers.find((s) => s.id === f.server)!.ice).toEqual([
    local,
  ]);
  assertReplay(f.state, done);
});
