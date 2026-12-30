import { expect, it } from "vitest";
import {
  applyAction,
  getLegalActions,
  getPlayerView,
} from "../../../packages/engine/src/index";
import { addRezzedCorpRootForTest } from "../../../packages/engine/src/test-fixtures/index-test-helpers";
import { moveCorpCardToHq } from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import { afterPassingLastIceWindowContext } from "../../../packages/engine/src/game/run/windows/after-passing-last-ice-window";
import { RandomPurposeCode } from "../../../packages/shared/src/index";
import {
  apply,
  approach,
  assertReplay,
  choose,
  deusExMachina,
  nextEncounter,
  offer,
  settleEncounter,
} from "./fixture";

const rollsFrom = (
  state: ReturnType<typeof deusExMachina>["state"],
  cursor: number,
) =>
  state.randomDrawRecords
    .slice(cursor)
    .filter(
      (record) =>
        record.purpose[0] === RandomPurposeCode.PaidRezEncounterRunEndDie,
    )
    .map((record) => Math.floor(record.value * 6) + 1);

it("binds legal Rez choices to each actual amount and cannot buy one counter or reuse a stale choice", () => {
  const under = deusExMachina({ credits: 1 });
  const denied = approach(under.state, under.ice);
  expect(
    getLegalActions(denied, "corp").filter((a) => a.type === "rez_ice"),
  ).toEqual([]);
  const exact = deusExMachina({ credits: 2 });
  const ready = approach(exact.state, exact.ice);
  const offers = getLegalActions(ready, "corp").filter(
    (a) => a.type === "rez_ice",
  );
  expect(
    offers.map((a) => [a.payload?.variableRezValue, a.costs[0]?.credits]),
  ).toEqual([[2, 2]]);
  const rejected = applyAction(denied, {
    matchId: denied.matchId,
    side: "corp",
    clientKnownStateVersion: denied.stateVersion,
    actionId: offers[0]!.actionId,
  });
  expect(rejected.ok).toBe(false);
  expect(denied.corp.credits).toBe(1);
  expect(denied.cardInstances[under.ice]?.counters?.deus).toBeUndefined();
  expect(
    getPlayerView(denied, "runner").servers.find((s) => s.id === "hq")!.ice[0]
      ?.definitionId,
  ).toBeUndefined();
  const after = apply(ready, offers[0]!);
  expect(after.corp.credits).toBe(0);
  expect(after.cardInstances[exact.ice]?.variableIceState).toMatchObject({
    family: "x_counters",
    value: 2,
  });
  expect(rollsFrom(after, ready.randomCounter)).toHaveLength(2);
  assertReplay(exact.state, after);
});

// Purpose IDs on main are stable; use a fixed seed reproducing the original
// non-stopping die followed by the stopping die under the new purpose 79.
it.each([{ seed: "cm-c019-main-v2-0", rolls: [6, 2] }])(
  "rolls paid X before the Runner can break and decays the reserve once per encounter ($seed)",
  ({ seed, rolls: expected }) => {
    const f = deusExMachina({ credits: 2, seed });
    const ready = approach(f.state, f.ice);
    const rezzed = apply(
      ready,
      offer(ready, "corp", (a) => a.type === "rez_ice"),
    );
    const rolls = rollsFrom(rezzed, ready.randomCounter);
    expect(rolls).toEqual(expected);
    expect(rezzed.run).toBeUndefined(); // The second die (2) stops before the paid subroutine.
    const first = settleEncounter(rezzed);
    expect(first.cardInstances[f.ice]?.counters?.deus).toBe(1);
    expect(first.corp.archives).not.toContain(f.ice);
    const secondStarted = nextEncounter(first, f.ice);
    expect(rollsFrom(secondStarted, first.randomCounter)).toHaveLength(2);
    const second = settleEncounter(secondStarted);
    expect(second.cardInstances[f.ice]?.counters?.deus).toBeUndefined();
    expect(second.corp.archives).not.toContain(f.ice);
    const third = settleEncounter(nextEncounter(second, f.ice));
    expect(rollsFrom(third, second.randomCounter)).toHaveLength(2);
    expect(third.corp.archives).toContain(f.ice);
    expect(third.corp.servers.find((s) => s.id === "hq")?.ice).not.toContain(
      f.ice,
    );
    const end = getPlayerView(third, "corp").publicEvents.find(
      (e) => e.publicPayload.counterReserveDecayTrashed === true,
    );
    expect(end?.publicPayload.counterReserveDecayDefinitionId).toBe(1019);
    assertReplay(f.state, third);
  },
);

it("keeps the actual last passage after mandatory Deus Ex Machina removal", () => {
  const f = deusExMachina({ credits: 3, seed: "cm-c019-clear-3" });
  const ready = approach(f.state, f.ice);
  let state = apply(
    ready,
    offer(
      ready,
      "corp",
      (a) => a.type === "rez_ice" && a.payload?.variableRezValue === 2,
    ),
  );
  for (let i = 0; i < 5 && !state.pendingChoice; i++)
    state = apply(
      state,
      offer(state, state.activeSide, (a) => a.type === "continue_run"),
    );
  expect(state.pendingChoice?.source).toBe("printed_subroutine.corp_paid_run");
  // Start at the final response of an encounter with an exhausted reserve.
  delete state.cardInstances[f.ice]!.counters!.deus;
  const passed = choose(state, "decline");
  expect(passed.corp.archives).toContain(f.ice);
  expect(passed.run?.lastIcePassage?.iceId).toBe(f.ice);
  expect(afterPassingLastIceWindowContext(passed)?.passedIceId).toBe(f.ice);
  const stale = structuredClone(passed);
  stale.run!.lastIcePassage!.innermostServerId = "rd";
  expect(afterPassingLastIceWindowContext(stale)).toBeUndefined();
  const noPass = structuredClone(passed);
  delete noPass.run!.lastIcePassage;
  expect(afterPassingLastIceWindowContext(noPass)).toBeUndefined();
  assertReplay(state, passed);
});

it("only pays for the separate printed subroutine if the Corp chooses to stop a surviving run", () => {
  const f = deusExMachina({ credits: 3, seed: "cm-c019-clear-3" });
  const ready = approach(f.state, f.ice);
  let state = apply(
    ready,
    offer(
      ready,
      "corp",
      (a) => a.type === "rez_ice" && a.payload?.variableRezValue === 2,
    ),
  );
  expect(rollsFrom(state, ready.randomCounter).every((die) => die >= 3)).toBe(
    true,
  );
  for (let i = 0; i < 5 && !state.pendingChoice; i++)
    state = apply(
      state,
      offer(state, state.activeSide, (a) => a.type === "continue_run"),
    );
  expect(state.pendingChoice?.source).toBe("printed_subroutine.corp_paid_run");
  expect(state.corp.credits).toBe(1);
  const paid = choose(state, "pay");
  expect(paid.corp.credits).toBe(0);
  expect(paid.run).toBeUndefined();
  expect(paid.cardInstances[f.ice]?.counters?.deus).toBe(1);
  const declined = choose(state, "decline");
  expect(declined.corp.credits).toBe(1);
  expect(declined.run?.phase).toBe("movement");
  expect(declined.cardInstances[f.ice]?.counters?.deus).toBe(1);
  assertReplay(f.state, paid);
  assertReplay(f.state, declined);
});

it("Dr. Dreff's unrezzed encounter neither buys a reserve nor rolls, but still honors the paid subroutine and one rule trash", () => {
  const f = deusExMachina({ credits: 1 });
  const ice = moveCorpCardToHq(f.state, 1019);
  addRezzedCorpRootForTest(f.state, 570, "hq", "deus-dreff");
  const approached = apply(
    f.state,
    offer(
      f.state,
      "runner",
      (a) => a.type === "start_run" && a.payload?.serverId === "hq",
    ),
  );
  expect(approached.pendingChoice?.source).toMatch(/^p3_54.delayed_success/);
  const started = choose(approached, `ice_${ice}`);
  expect(started.run?.encounteredIceId).toBe(ice);
  expect(started.cardInstances[ice]?.rezzed).toBe(false);
  expect(started.cardInstances[ice]?.variableIceState).toBeUndefined();
  expect(started.randomCounter).toBe(approached.randomCounter);
  expect(started.corp.credits).toBe(1);
  const choice = apply(
    started,
    offer(started, "runner", (a) => a.type === "continue_run"),
  );
  const ended = choose(choice, "pay");
  expect(ended.corp.archives.filter((id) => id === ice)).toHaveLength(1);
  expect(ended.specialZones?.setAside).not.toContain(ice);
  expect(ended.corp.credits).toBe(0);
  expect(ended.run).toBeUndefined();
  expect(
    getPlayerView(ended, "runner").publicEvents.some(
      (e) =>
        e.publicPayload.counterReserveEncounterDefinitionId === 1019 &&
        e.publicPayload.counterReserveDiceCount === 0,
    ),
  ).toBe(true);
  assertReplay(f.state, ended);
});
