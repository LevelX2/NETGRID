import { afterEach, expect, it, vi } from "vitest";
import { readCorpStoredAccessLimitQuote } from "../../../packages/shared/src/index";
import {
  applyAction,
  getLegalActions,
  getPlayerView,
} from "../../../packages/engine/src/index";
import * as registry from "../../../packages/engine/src/card-implementations/registry";
import { remainingStoredAccessCount } from "../../../packages/engine/src/game/access/stored-access-limit";
import { moveCorpCardToHq } from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import {
  runnerPosition,
  prepared,
  run,
  apply,
  offer,
  toRunnerTurnFromCorpMain,
  finishRun,
  assertReplay,
} from "./fixture";
afterEach(() => vi.restoreAllMocks());

it("limits installations per fort including unrezzed copies and quotes the actual price", () => {
  const f = prepared("rd", 1, false);
  const state = f.state;
  const id = [...state.corp.rd, ...state.corp.hq].find(
    (i) => state.cardInstances[i]!.definitionId === 1234,
  )!;
  state.corp.rd = state.corp.rd.filter((i) => i !== id);
  if (!state.corp.hq.includes(id)) state.corp.hq.push(id);
  state.cardInstances[id]!.zone = { side: "corp", zone: "hq" };
  const offers = getLegalActions(state, "corp").filter(
    (a) => a.type === "install_card" && a.source === id,
  );
  expect(offers.map((a) => a.payload?.serverId).sort()).toEqual([
    "hq",
    "new_remote",
  ]);
  const rz = offer(
    state,
    "corp",
    (a) => a.type === "rez_card" && a.source === f.sources[0],
  );
  const q = JSON.parse(String(rz.payload?.corpStoredAccessLimitQuoteJson));
  expect(readCorpStoredAccessLimitQuote(q)).toMatchObject({
    complete: true,
    currentCredits: 3,
    protectedUpgrades: state.corp.servers
      .find((s) => s.id === "rd")!
      .root.filter((id) => id !== f.sources[0]).length,
  });
  expect(
    readCorpStoredAccessLimitQuote({ ...q, protectedUpgrades: -1 }),
  ).toBeUndefined();
  expect(
    applyAction(state, {
      matchId: state.matchId,
      side: "corp",
      actionId: rz.actionId,
      clientKnownStateVersion: state.stateVersion - 1,
    }).ok,
  ).toBe(false);
  expect(apply(state, rz).corp.credits).toBe(state.corp.credits - 3);
  const initial = prepared("rd", 1, false);
  const inactive = run({
    ...initial,
    state: toRunnerTurnFromCorpMain(initial.state),
  });
  expect(inactive.run?.storedAccessLimits).toBeUndefined();
  expect(
    inactive.run?.breach?.queue
      .filter((e) => e.zone === "remote_root")
      .map((e) => e.cardInstanceId)
      .sort(),
  ).toEqual(
    [...initial.state.corp.servers.find((s) => s.id === "rd")!.root].sort(),
  );
});
it.each(["hq", "rd"] as const)(
  "blocks Simon in %s, survives trash for the run, then releases him",
  (server) => {
    const f = runnerPosition(server, 1, 2, true);
    const start = structuredClone(f.state);
    let state = run(f, "prep");
    expect(state.pendingChoice).toBeUndefined();
    expect(state.run?.breach?.queue.map((e) => e.zone)).toEqual([
      "remote_root",
      server,
    ]);
    expect(state.run?.breach?.queue[0]?.cardInstanceId).toBe(f.sources[0]);
    state = apply(
      state,
      offer(state, "runner", (a) => a.type === "access_card"),
    );
    const credits = state.runner.credits;
    state = apply(
      state,
      offer(state, "runner", (a) => a.type === "trash_accessed_card"),
    );
    expect(state.runner.credits).toBe(credits - 2);
    expect(state.cardInstances[f.sources[0]!]!.zone.zone).toBe("archives");
    state = finishRun(state);
    const events = getPlayerView(state, "runner").publicEvents.slice(
      getPlayerView(start, "runner").publicEvents.length,
    );
    expect(
      events
        .filter((e) => e.publicPayload.actionType === "access_card")
        .map((e) => e.publicPayload.currentAccessGroup),
    ).toEqual(["installed_upgrades", "server_cards"]);
    const second = run({ ...f, state });
    expect(second.run?.breach?.queue[0]?.cardInstanceId).toBe(f.roots[0]);
    expect(second.run?.storedAccessLimits).toBeUndefined();
    assertReplay(start, finishRun(second));
  },
);
it("shields installed upgrades only, even when the top stored card is itself an upgrade", () => {
  const f = runnerPosition("rd");
  const second = f.state.corp.hq
    .concat(f.state.corp.rd)
    .find((i) => f.state.cardInstances[i]!.definitionId === 1234)!;
  f.state.corp.hq = f.state.corp.hq.filter((i) => i !== second);
  f.state.corp.rd = [second, ...f.state.corp.rd.filter((i) => i !== second)];
  f.state.cardInstances[second]!.zone = { side: "corp", zone: "rd" };
  expect(run(f).run?.breach?.queue.map((e) => e.cardInstanceId)).toEqual([
    ...f.sources,
    second,
  ]);
});
it("protects a remote's other upgrade while allowing the agenda and the source", () => {
  const f = prepared("rd", 0);
  let state = f.state;
  const agenda = moveCorpCardToHq(state, 588);
  const source = moveCorpCardToHq(state, 1234);
  const other = moveCorpCardToHq(state, 700);
  const initial = structuredClone(state);
  for (const id of [agenda, other, source]) {
    const install = offer(
      state,
      "corp",
      (a) =>
        a.type === "install_card" &&
        a.source === id &&
        a.payload?.serverId === (id === agenda ? "new_remote" : "r1"),
    );
    if (id === source)
      expect(
        JSON.parse(String(install.payload?.corpStoredAccessLimitQuoteJson)),
      ).toMatchObject({
        complete: true,
        protectedUpgrades: 1,
        beforeStoredAccesses: 1,
        afterStoredAccesses: 1,
      });
    state = apply(state, install);
  }
  state = apply(
    state,
    offer(state, "corp", (a) => a.type === "rez_card" && a.source === source),
  );
  state = toRunnerTurnFromCorpMain(state);
  state = run({ ...f, state, serverId: "r1" });
  expect(state.run?.breach?.queue.map((e) => e.cardInstanceId)).toEqual([
    agenda,
    source,
  ]);
  const done = finishRun(state);
  expect(done.runner.scoreArea).toContain(agenda);
  assertReplay(initial, done);
});
it.each([1, 2, 4])(
  "preserves maximum %s at the common owner, including empty/single zones and rebuilt queues",
  (maximum) => {
    const original = registry.cardImplementationForDefinitionId;
    vi.spyOn(registry, "cardImplementationForDefinitionId").mockImplementation(
      (id) => {
        const impl = original(id);
        return id !== 1234 || !impl
          ? impl
          : {
              ...impl,
              successfulRunFollowups: impl.successfulRunFollowups!.map((f) =>
                f.kind === "corp_stored_access_limit" ? { ...f, maximum } : f,
              ),
            };
      },
    );
    for (const server of ["hq", "rd"] as const)
      for (const origin of ["basic", "prep", "ability"] as const)
        for (const population of [0, 1, 6]) {
          const f = runnerPosition(server);
          // Controlled hidden population before the native run; all cards retain
          // their real zones and neither run selects hidden identities.
          const other = server === "hq" ? "rd" : "hq";
          const extra = f.state.corp[server].splice(0);
          f.state.corp[other].push(...extra);
          for (const id of extra)
            f.state.cardInstances[id]!.zone = { side: "corp", zone: other };
          for (let i = 0; i < population; i++) {
            const id = f.state.corp[other].shift()!;
            f.state.corp[server].push(id);
            f.state.cardInstances[id]!.zone = { side: "corp", zone: server };
          }
          const inactive = structuredClone(f);
          inactive.state.cardInstances[f.sources[0]!]!.rezzed = false;
          inactive.state.cardInstances[f.sources[0]!]!.faceup = false;
          const unbounded = run(inactive, origin);
          const state = run(f, origin);
          const ordinary =
            unbounded.run?.breach?.queue.filter((e) => e.zone === server)
              .length ?? 0;
          const stored =
            state.run?.breach?.queue.filter((e) => e.zone === server).length ??
            0;
          expect(stored).toBe(Math.min(maximum, ordinary));
          expect(stored).toBeLessThanOrEqual(population);
          expect(
            state.run?.breach?.queue
              .filter((e) => e.zone === "remote_root")
              .map((e) => e.cardInstanceId),
          ).toEqual(f.sources);
          if (state.run) {
            state.run.storedCardsAccessed = { [server]: maximum };
            expect(remainingStoredAccessCount(state.run, server, 99)).toBe(0);
            expect(remainingStoredAccessCount(state.run, other, 99)).toBe(99);
          }
        }
  },
);

it("keeps Security Zone active and out of reach, caps two remote contents and charges five to trash", () => {
  const f = prepared("rd", 0, false, false, [573, 626]);
  let state = f.state;
  const source = moveCorpCardToHq(state, 1234);
  const zone = moveCorpCardToHq(state, 626);
  const plaza = moveCorpCardToHq(state, 573);
  const node = moveCorpCardToHq(state, 594);
  const agenda = moveCorpCardToHq(state, 588);
  const initial = structuredClone(state);
  for (const id of [source, zone, plaza, node, agenda]) {
    state = apply(
      state,
      offer(
        state,
        "corp",
        (a) =>
          a.type === "install_card" &&
          a.source === id &&
          a.payload?.serverId === (id === source ? "new_remote" : "r1"),
      ),
    );
    if (id === source || id === zone)
      state = apply(
        state,
        offer(state, "corp", (a) => a.type === "rez_card" && a.source === id),
      );
  }
  state = toRunnerTurnFromCorpMain(state);
  state = run({ ...f, state, serverId: "r1" });
  expect(state.run?.breach?.queue.map((e) => e.cardInstanceId)).toEqual([
    source,
    node,
  ]);
  state = apply(
    state,
    offer(state, "runner", (a) => a.type === "access_card"),
  );
  const credits = state.runner.credits;
  state = apply(
    state,
    offer(state, "runner", (a) => a.type === "trash_accessed_card"),
  );
  expect(state.runner.credits).toBe(credits - 5);
  const done = finishRun(state);
  expect(done.runner.scoreArea).not.toContain(agenda);
  const second = run({ ...f, state: done, serverId: "r1" });
  expect(second.run?.breach?.queue.map((e) => e.cardInstanceId)).toEqual([
    zone,
    plaza,
    node,
    agenda,
  ]);
  assertReplay(initial, finishRun(second));
});
