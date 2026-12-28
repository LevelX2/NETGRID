import { expect, it } from "vitest";
import {
  getLegalActions,
  getPlayerView,
} from "../../../packages/engine/src/index";
import {
  toCorpTurnFromRunnerMain,
  toRunnerTurnFromCorpMain,
} from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import {
  apply,
  assertReplay,
  BANK,
  choose,
  HQ_LOOK,
  JAYNE,
  jayneFixture,
  offer,
  prevent,
  RUN,
  startMeatDamage,
  successfulHq,
  throughAccess,
} from "./fixture";

it("banks Jayne's lawful self-sacrifice immediately, keeps it after a different action, and only spends it on a real subsidiary fort", () => {
  const f = jayneFixture();
  const paid = apply(
    f.state,
    offer(f.state, "runner", (a) => a.payload?.runnerAbility === BANK),
  );
  expect(paid.runner.heap).toContain(f.jayne);
  expect(paid.runner.clicks).toBe(f.state.runner.clicks);
  expect(paid.runnerTurnFlags?.restrictedRunGrants).toMatchObject([
    {
      sourceCardId: f.jayne,
      target: { kind: "subsidiary_fort" },
      effect: { kind: "no_access_trash", paidResourceDefinitionId: JAYNE },
    },
  ]);
  const later = apply(
    paid,
    offer(paid, "runner", (a) => a.type === "gain_credit"),
  );
  const actions = getLegalActions(later, "runner");
  expect(
    actions
      .filter((a) => a.payload?.resourceSacrificeStoredGrant === true)
      .map((a) => a.payload?.serverId),
  ).toEqual(["r1"]);
  expect(actions.some((a) => a.type === "end_turn")).toBe(false);
  const started = apply(
    later,
    offer(
      later,
      "runner",
      (a) => a.payload?.resourceSacrificeStoredGrant === true,
    ),
  );
  expect(started.run?.runnerActionOrdinal).toBe(
    (later.runnerTurnFlags?.runnerActionOrdinal ?? 0) + 1,
  );
  expect(started.run?.accessedCardTrashProhibitedBy).toBe(JAYNE);
  expect(started.runner.clicks).toBe(later.runner.clicks);
  expect(started.runnerTurnFlags?.restrictedRunGrants).toBeUndefined();
  const accessing = throughAccess(started, true);
  expect(accessing.run?.accessedCardId).toBe(f.remoteCard);
  expect(getLegalActions(accessing, "runner").map(({ type }) => type)).toEqual([
    "decline_trash",
  ]);
  const finished = throughAccess(accessing);
  expect(finished.corp.servers.find((s) => s.id === "r1")?.root).toContain(
    f.remoteCard,
  );
  expect(finished.corp.archives).not.toContain(f.remoteCard);
  assertReplay(f.state, finished);

  // The next ordinary access has no restriction.
  const plain = apply(
    finished,
    offer(
      finished,
      "runner",
      (a) =>
        a.type === "start_run" &&
        a.source === "basic_action" &&
        a.payload?.serverId === "r1",
    ),
  );
  expect(
    getLegalActions(throughAccess(plain, true), "runner").some(
      (a) => a.type === "trash_accessed_card",
    ),
  ).toBe(true);
});

it("retains normal agenda stealing when paying another installed resource and limits each copy to once per turn", () => {
  const f = jayneFixture({ kind: "agenda", otherResource: true });
  const started = apply(
    f.state,
    offer(
      f.state,
      "runner",
      (a) =>
        a.payload?.runnerAbility === RUN &&
        a.payload.targetCardId === f.sacrificed,
    ),
  );
  expect(started.runner.heap).toContain(f.sacrificed);
  expect(started.runner.rig.resources).toContain(f.jayne);
  const accessing = throughAccess(started, true);
  const stolen = apply(
    accessing,
    offer(accessing, "runner", (a) => a.type === "steal_agenda"),
  );
  expect(stolen.runner.scoreArea).toContain(f.remoteCard);
  expect(
    getLegalActions(stolen, "runner").some(
      (a) =>
        a.payload?.runnerAbility === BANK || a.payload?.runnerAbility === RUN,
    ),
  ).toBe(false);
  assertReplay(f.state, stolen);
});

it("requires a real successful HQ run in the current turn and inspects every stored card privately at the exact printed price", () => {
  const f = jayneFixture();
  expect(
    getLegalActions(f.state, "runner").some(
      (a) => a.payload?.cardImplementationAbilityKey === HQ_LOOK,
    ),
  ).toBe(false);
  const won = successfulHq(f.state);
  const look = offer(
    won,
    "runner",
    (a) => a.payload?.cardImplementationAbilityKey === HQ_LOOK,
  );
  expect(look.costs).toEqual([{ clicks: 1, credits: 2 }]);
  const opened = apply(won, look);
  expect(opened.runner.clicks).toBe(won.runner.clicks - 1);
  expect(opened.runner.credits).toBe(won.runner.credits - 2);
  expect(getPlayerView(opened, "corp").pendingChoice).toBeUndefined();
  const nativeInspections = opened.pendingChoice!.options.filter((o) => o.selectable === false);
  expect(nativeInspections.map((o) => o.value).sort()).toEqual([...f.hq].sort());
  const runnerChoice = getPlayerView(opened, "runner").pendingChoice!;
  const shown = runnerChoice.options.filter((o) => o.selectable === false);
  expect(shown.map((o) => [o.value, o.card?.instanceId, o.card?.known, o.card?.definitionId])).toEqual(
    nativeInspections.map((o, index) => {
      const slot = `inspection-${index + 1}`;
      return [slot, slot, true, opened.cardInstances[String(o.value)]!.definitionId];
    }),
  );
  for (const id of f.hq) expect(JSON.stringify(runnerChoice)).not.toContain(id);
  expect(opened.corp.hq).toEqual(won.corp.hq);
  const done = choose(opened, "done");
  const privateEvent = getPlayerView(done, "runner").publicEvents.at(-1)!;
  const otherEvent = getPlayerView(done, "corp").publicEvents.at(-1)!;
  const knownHq = privateEvent.publicPayload.knownHqDefinitionIds;
  expect(Array.isArray(knownHq) ? knownHq.slice().sort() : knownHq).toEqual(
    won.corp.hq.map((id) => won.cardInstances[id]!.definitionId).sort(),
  );
  expect(otherEvent.publicPayload.knownHqDefinitionIds).toBeUndefined();
  expect(JSON.stringify(otherEvent.publicPayload)).not.toContain(
    "knownPrivateLookDefinitionIds",
  );
  expect(done.eventLog.at(-1)?.publicPayload).not.toHaveProperty(
    "knownHqDefinitionIds",
  );
  expect(done.eventLog.at(-1)?.publicPayload).not.toHaveProperty(
    "knownPrivateLookDefinitionIdsCsv",
  );
  assertReplay(f.state, done);
  const next = toRunnerTurnFromCorpMain(toCorpTurnFromRunnerMain(done));
  expect(
    getLegalActions(next, "runner").some(
      (a) => a.payload?.cardImplementationAbilityKey === HQ_LOOK,
    ),
  ).toBe(false);
});

it.each([1, 4])(
  "may prevent %s of four actual meat damage by trashing Jayne",
  (amount) => {
    const f = jayneFixture();
    const { corp, pending } = startMeatDamage(f.state);
    const done = prevent(pending, f.jayne, 0, amount);
    expect(done.runner.heap).toContain(f.jayne);
    expect(done.runner.grip).toHaveLength(
      corp.runner.grip.length - (4 - amount),
    );
    expect(done.winner).toBeNull();
    assertReplay(corp, done);
  },
);

it("offers the non-click preparation in a real own-turn run but never for borrowed Runner priority in a Corp turn", () => {
  const f = jayneFixture();
  const during = apply(
    f.state,
    offer(
      f.state,
      "runner",
      (a) =>
        a.type === "start_run" &&
        a.source === "basic_action" &&
        a.payload?.serverId === "rd",
    ),
  );
  let state = during;
  for (
    let i = 0;
    i < 10 &&
    state.run &&
    !getLegalActions(state, "runner").some(
      (a) => a.payload?.runnerAbility === BANK,
    );
    i++
  ) {
    state = apply(
      state,
      offer(
        state,
        state.activeSide,
        (a) => a.type === "continue_run" || a.type === "decline_rez",
      ),
    );
  }
  expect(state.run).toBeDefined();
  const bank = offer(state, "runner", (a) => a.payload?.runnerAbility === BANK);
  const opponentTurn = structuredClone(state);
  opponentTurn.runnerTurnRunHistory.current = null;
  expect(
    getLegalActions(opponentTurn, "runner").some(
      (a) => a.payload?.runnerAbility === BANK,
    ),
  ).toBe(false);
  const paid = apply(state, bank);
  expect(paid.runner.heap).toContain(f.jayne);
  expect(paid.run?.runId).toBe(state.run?.runId);
  assertReplay(f.state, paid);
});
