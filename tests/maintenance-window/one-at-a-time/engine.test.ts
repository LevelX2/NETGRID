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
  chooseCards,
  finishRun,
  assertReplay,
} from "./fixture";
afterEach(() => vi.restoreAllMocks());

it("publishes a bound post-cost count without mutating the source and rejects invented unknown values", () => {
  const opened = run(runnerPosition(), "prep");
  const snapshot = JSON.stringify(opened);
  const a = getLegalActions(opened, "corp").find(
    (a) => a.type === "resolve_choice",
  )!;
  const q = readCorpStoredAccessLimitQuote(
    JSON.parse(String(a.payload?.corpStoredAccessLimitQuoteJson)),
  );
  if (!q?.complete) throw Error("complete native quote required");
  expect(q).toMatchObject({
    context: "resolve",
    optionId: "use",
    choiceId: opened.pendingChoice!.choiceId,
    actionId: a.actionId,
    stateVersion: opened.stateVersion,
    runId: opened.run!.runId,
    sourceDefinitionId: 1234,
    maximum: 1,
    currentCredits: 0,
    currentClicks: 0,
    remainingRezCredits: 0,
    beforeStoredAccesses: 5,
    afterStoredAccesses: 1,
    assumption: "same_board_before_access_without_new_responses",
  });
  expect(JSON.stringify(opened)).toBe(snapshot);
  expect(
    readCorpStoredAccessLimitQuote({
      ...q,
      complete: false,
      reason: "unproven",
    }),
  ).toBeUndefined();
  const {
    currentCredits,
    currentClicks,
    remainingRezCredits,
    creditsAfterPreparation,
    beforeStoredAccesses,
    afterStoredAccesses,
    ...binding
  } = q;
  const unknown = {
    ...binding,
    complete: false,
    reason: "unmodeled_source_leave_effects",
  };
  expect(readCorpStoredAccessLimitQuote(unknown)).toEqual(unknown);
  expect(
    readCorpStoredAccessLimitQuote({ ...q, hiddenCardIds: ["private"] }),
  ).toBeUndefined();
  expect(readCorpStoredAccessLimitQuote({ ...q, maximum: 0 })).toBeUndefined();
});

it.each(["hq", "rd"] as const)(
  "limits %s prep multiaccess including bonuses, keeps root, and expires at run end",
  (server) => {
    const f = runnerPosition(server);
    const before = structuredClone(f.state);
    const opened = run(f, "prep");
    expect(opened.run?.breach).toBeUndefined();
    expect(getLegalActions(opened, "runner")).toEqual([]);
    expect(opened.pendingChoice?.source).toBe(
      "successful_run.corp_stored_access_limit",
    );
    const bank = opened.corp.credits;
    const state = chooseCards(opened, ["use"]);
    expect(state.cardInstances[f.sources[0]!]!.zone.zone).toBe("archives");
    expect(state.corp.credits).toBe(bank);
    expect(
      state.run?.breach?.queue.filter((e) => e.zone === server),
    ).toHaveLength(1);
    expect(
      state.run?.breach?.queue
        .filter((e) => e.zone === "remote_root")
        .map((e) => e.cardInstanceId),
    ).toEqual(f.roots);
    expect(state.run?.storedAccessLimits?.[0]).toMatchObject({
      maximum: 1,
      serverId: server,
    });
    const end = finishRun(state);
    expect(end.run).toBeUndefined();
    assertReplay(before, end);
    const next = run({ ...f, state: end });
    expect(next.pendingChoice).toBeUndefined();
    expect(next.run?.storedAccessLimits).toBeUndefined();
    if (server === "rd")
      expect(
        next.run?.breach?.queue.filter((e) => e.zone === "rd"),
      ).toHaveLength(3);
    const publicView = JSON.stringify(getPlayerView(state, "runner"));
    for (const id of state.corp.rd.slice(1))
      expect(publicView).not.toContain('"' + id + '"');
  },
);

it("declines without costs, rejects stale bindings and only installs in HQ/R&D", () => {
  const f = runnerPosition("rd", 1, 0),
    opened = run(f);
  const action = getLegalActions(opened, "corp").find(
    (a) => a.type === "resolve_choice",
  )!;
  expect(
    applyAction(opened, {
      matchId: opened.matchId,
      side: "corp",
      actionId: action.actionId,
      clientKnownStateVersion: opened.stateVersion - 1,
      selectedChoices: {
        choiceId: opened.pendingChoice!.choiceId,
        selectedOptionIds: ["use"],
      },
    }).ok,
  ).toBe(false);
  const declined = chooseCards(opened, ["decline"]);
  expect(declined.cardInstances[f.sources[0]!]!.zone.zone).toBe("serverRoot");
  expect(declined.corp.credits).toBe(opened.corp.credits);
  expect(declined.run?.storedAccessLimits).toBeUndefined();
  const setup = prepared("rd", 0);
  const id = moveCorpCardToHq(setup.state, 1234);
  expect(
    getLegalActions(setup.state, "corp")
      .filter((a) => a.type === "install_card" && a.source === id)
      .map((a) => a.payload?.serverId)
      .sort(),
  ).toEqual(["hq", "rd"]);
  const inactive = runnerPosition("rd");
  inactive.state.cardInstances[inactive.sources[0]!]!.rezzed = false;
  expect(run(inactive).pendingChoice).toBeUndefined();
  const wrongFort = runnerPosition("hq");
  expect(run({ ...wrongFort, serverId: "rd" }).pendingChoice).toBeUndefined();
  const sourceLost = structuredClone(opened);
  sourceLost.cardInstances[f.sources[0]!]!.rezzed = false;
  const lostQuote = readCorpStoredAccessLimitQuote(
    JSON.parse(
      String(
        getLegalActions(sourceLost, "corp")[0]!.payload
          ?.corpStoredAccessLimitQuoteJson,
      ),
    ),
  );
  expect(lostQuote).toMatchObject({
    complete: false,
    reason: "source_unavailable",
  });
  expect(lostQuote).not.toHaveProperty("afterStoredAccesses");
  expect(
    applyAction(sourceLost, {
      matchId: sourceLost.matchId,
      side: "corp",
      actionId: action.actionId,
      clientKnownStateVersion: sourceLost.stateVersion,
      selectedChoices: {
        choiceId: sourceLost.pendingChoice!.choiceId,
        selectedOptionIds: ["use"],
      },
    }).ok,
  ).toBe(false);
});

it("uses the same ceiling for ability runs, duplicate sources and a later Simon reduction", () => {
  const f = runnerPosition("rd", 2, 2, true),
    before = structuredClone(f.state);
  const first = chooseCards(run(f, "ability"), ["use"]);
  expect(first.run?.breach).toBeUndefined();
  const second = chooseCards(first, ["use"]);
  expect(second.run?.storedAccessLimits).toHaveLength(2);
  expect(second.run?.breach?.queue.filter((e) => e.zone === "rd")).toHaveLength(
    1,
  );
  const done = finishRun(second);
  const accesses = getPlayerView(done, "runner")
    .publicEvents.slice(getPlayerView(before, "runner").publicEvents.length)
    .filter((e) => e.publicPayload.actionType === "access_card");
  expect(accesses.some((e) => e.publicPayload.accessOrigin === "rd")).toBe(
    false,
  );
  assertReplay(before, done);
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
          // their real zones and neither choice branch selects hidden identities.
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
          const opened = run(f, origin);
          const unbounded = chooseCards(opened, ["decline"]);
          const state = chooseCards(opened, ["use"]);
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
          ).toEqual(f.roots);
          if (state.run) {
            state.run.storedCardsAccessed = { [server]: maximum };
            expect(remainingStoredAccessCount(state.run, server, 99)).toBe(0);
            expect(remainingStoredAccessCount(state.run, other, 99)).toBe(99);
          }
        }
  },
);
