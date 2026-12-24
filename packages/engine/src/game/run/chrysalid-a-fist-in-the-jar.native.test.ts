import { DEMO_DECKS, RandomPurposeCode, type GameState } from "@netgrid/shared";
import { rollDeterministicDie } from "../state/draw-random";
import { describe, expect, it } from "vitest";
import {
  applyAction,
  getLegalActions,
  getPlayerView,
  hashState,
  validateGameState,
} from "../../index";
import { assertRunStartEligible } from "./run-start-eligibility";
import { choose } from "../../../../../tests/maintenance-window/repair-reactive-group/fixture";
import { removeFromAllZones } from "../state/zone-mutation";
import { canRunOnFort } from "./run-destination-lock";
import {
  installRunnerProgramForTest,
  toRunnerTurnFromCorpMain,
} from "../../test-fixtures/mechanic-smoke-fixtures";
import {
  accessSource,
  advanceRun,
  apply,
  assertReplay,
  finishRun,
  fixture,
  lockedEmptyFort,
  main,
  offer,
  start,
} from "../../../../../tests/chrysalid-matrix/a-fist-in-the-jar/fixture";

describe("CM-C011 A Fist in the Jar", () => {
  it.each([false, true])(
    "places exactly one counter on an installed access (rezzed=%s)",
    (rezzed) => {
      const f = fixture({ rezzed });
      const state = accessSource(f);
      expect(state.run?.attackedServerId).toBe("r1");
      expect(state.run?.accessedCardId).toBe(f.source);
      expect(state.runnerRunDestinationLock).toEqual({
        serverId: "r1",
        counterType: "jar",
        placedDuringRunId: state.run!.runId,
        sourceDefinitionId: 1011,
        sourceAbilityId: "access_persistent_fort_run_lock",
      });
      for (const side of ["corp", "runner"] as const) {
        const view = getPlayerView(state, side);
        expect(
          view.servers.find((s) => s.id === "r1")!.counterDisplays,
        ).toEqual([expect.objectContaining({ counterType: "jar", amount: 1 })]);
        expect(view.servers.flatMap((server) =>
          (server.counterDisplays ?? []).filter((counter) => counter.counterType === "jar")
            .map((counter) => ({ server: server.id, amount: counter.amount })),
        )).toEqual([{ server: "r1", amount: 1 }]);
        const prohibited = view.servers.find((s) => s.id === "hq")!.statuses;
        expect(prohibited).toEqual([
          expect.objectContaining({
            permittedServerId: "r1",
            reason: "different_fort_has_persistent_run_lock",
          }),
        ]);
        expect(prohibited![0]).not.toHaveProperty("sourceCardInstanceId");
        expect(
          view.publicEvents.at(-1)?.publicPayload.counterMutations,
        ).toContainEqual(
          expect.objectContaining({
            counterType: "jar",
            operation: "add",
            amount: 1,
            scope: { kind: "server", serverId: "r1" },
          }),
        );
      }
      const finish = finishRun(state);
      expect(finish.runnerRunDestinationLock).toEqual(
        state.runnerRunDestinationLock,
      );
      assertReplay(f.state, finish);
    },
  );

  it.each(["hq", "rd", "archives"] as const)(
    "never places a counter for a %s pile access",
    (zone) => {
      const f = fixture({ zone });
      const state =
        zone === "archives"
          ? finishRun(start(f.state, "archives"))
          : accessSource(f);
      if (zone === "archives") {
        const autoAccess = state.eventLog
          .slice(f.state.eventLog.length)
          .find(
            (event) =>
              Number(event.publicPayload.archivesAutoAccessedCount ?? 0) > 0,
          );
        expect(autoAccess).toBeDefined();
      }
      expect(state.runnerRunDestinationLock).toBeUndefined();
      expect(
        getPlayerView(state, "runner")
          .publicEvents.flatMap((e) => e.publicPayload.counterMutations ?? [])
          .some((e) => e.counterType === "jar"),
      ).toBe(false);
      assertReplay(f.state, finishRun(state));
    },
  );

  it("holds the empty fort after trashing the source; rejects other runs and frees them at next success", () => {
    const f = lockedEmptyFort();
    expect(f.state.corp.archives).toContain(f.source);
    expect(f.state.corp.servers.find((s) => s.id === "r1")).toMatchObject({
      root: [],
      ice: [],
    });
    expect(canRunOnFort(f.state, "r1")).toBe(true);
    expect(canRunOnFort(f.state, "hq")).toBe(false);
    expect(() => assertRunStartEligible(f.state, "rd")).toThrow(/Jar counter/);
    const stale = offer(
      f.initial,
      "runner",
      (a) => a.type === "start_run" && a.payload?.serverId === "hq",
    );
    const before = hashState(f.state);
    expect(
      applyAction(f.state, {
        matchId: f.state.matchId,
        side: "runner",
        actionId: stale.actionId,
        clientKnownStateVersion: f.state.stateVersion,
      }).ok,
    ).toBe(false);
    expect(hashState(f.state)).toBe(before);
    expect(
      getLegalActions(f.state, "runner")
        .filter((a) => a.type === "start_run")
        .map((a) => a.payload?.serverId),
    ).toEqual(["r1"]);
    const done = finishRun(start(f.state));
    expect(done.runnerRunDestinationLock).toBeUndefined();
    expect(done.corp.servers.some((s) => s.id === "r1")).toBe(false);
    expect(
      getLegalActions(done, "runner")
        .filter((a) => a.type === "start_run")
        .map((a) => a.payload?.serverId),
    ).toEqual(["hq", "rd", "archives"]);
    expect(
      getPlayerView(done, "runner").publicEvents.flatMap(
        (e) => e.publicPayload.counterMutations ?? [],
      ),
    ).toContainEqual(
      expect.objectContaining({
        counterType: "jar",
        operation: "remove",
        before: 1,
        after: 0,
      }),
    );
    assertReplay(f.initial, done);
  });

  it("offers the Protocol Files R&D run only while R&D is an eligible destination", () => {
    const runner = DEMO_DECKS.demo_runner_001;
    const f = fixture({
      runnerDeck: {
        ...runner,
        cards: [...runner.cards, { id: 262, quantity: 1 }],
      },
    });
    const source = installRunnerProgramForTest(f.state, 262);
    const filesRun = (a: ReturnType<typeof getLegalActions>[number]) =>
      a.type === "activated_card_ability" &&
      a.source === source &&
      a.payload?.runServerId === "rd";
    const exposedRuns = (state: GameState) =>
      getLegalActions(state, "runner").filter(filesRun);
    const before = offer(f.state, "runner", filesRun);
    expect(exposedRuns(f.state)).toHaveLength(1);
    const locked = finishRun(accessSource(f), f.source);
    expect(locked.runnerRunDestinationLock?.serverId).toBe("r1");
    expect(exposedRuns(locked)).toEqual([]);
    expect(getPlayerView(locked, "runner").legalActions.filter(filesRun)).toEqual([]);
    const unchanged = hashState(locked);
    expect(applyAction(locked, {
      matchId: locked.matchId,
      side: "runner",
      actionId: before.actionId,
      clientKnownStateVersion: locked.stateVersion,
    }).ok).toBe(false);
    expect(hashState(locked)).toBe(unchanged);
    const released = finishRun(start(locked));
    expect(released.runnerRunDestinationLock).toBeUndefined();
    const available = offer(released, "runner", filesRun);
    const started = apply(released, available);
    expect(started.run?.attackedServerId).toBe("rd");
    expect(started.run?.successfulRunAccessReplacement).toBe("private_look_top_rd");
    assertReplay(f.state, started);
  });

  it("keeps the counter on an unsuccessful run and across a full turn pair", () => {
    const f = fixture({ ice: "unrezzed" });
    let state = finishRun(accessSource(f), f.source);
    state = start(state);
    for (let i = 0; i < 10 && state.run; i++) {
      const options = getLegalActions(state, state.activeSide);
      const jackOut = options.find((a) => a.type === "jack_out");
      if (jackOut) {
        state = apply(state, jackOut);
        break;
      }
      state = advanceRun(state);
    }
    expect(state.run).toBeUndefined();
    expect(state.runnerTurnFlags?.runAttemptsThisTurn).toBe(2);
    expect(state.runnerRunDestinationLock?.serverId).toBe("r1");
    const toCorp = apply(
      state,
      offer(state, "runner", (a) => a.type === "end_turn"),
    );
    const corpMain = apply(
      toCorp,
      offer(toCorp, "corp", (a) => a.type === "mandatory_draw"),
    );
    state = toRunnerTurnFromCorpMain(corpMain);
    expect(state.runnerRunDestinationLock?.serverId).toBe("r1");
    expect(
      getLegalActions(state, "runner")
        .filter((a) => a.type === "start_run")
        .map((a) => a.payload?.serverId),
    ).toEqual(["r1"]);
    assertReplay(f.state, state);
  });

  it("removes the old counter before re-access can put back a new one", () => {
    const f = fixture();
    const first = finishRun(accessSource(f));
    const again = accessSource({ ...f, state: first });
    expect(again.runnerRunDestinationLock?.placedDuringRunId).toBe(
      again.run?.runId,
    );
    expect(again.runnerRunDestinationLock?.placedDuringRunId).not.toBe(
      first.runnerRunDestinationLock?.placedDuringRunId,
    );
    const movements = getPlayerView(again, "runner")
      .publicEvents.flatMap((e) => e.publicPayload.counterMutations ?? [])
      .filter((c) => c.counterType === "jar");
    expect(movements.map((m) => m.operation)).toEqual(["add", "remove", "add"]);
    assertReplay(first, again);
  });

  it("uses the established Corp uniqueness lifecycle for actual rezzed duplicates", () => {
    const f = main();
    let state = f.state;
    const second = [...state.corp.hq, ...state.corp.rd].find(
      (id) => id !== f.source && state.cardInstances[id]?.definitionId === 1011,
    )!;
    removeFromAllZones(state, second);
    state.corp.hq.push(second);
    state.cardInstances[second]!.zone = { side: "corp", zone: "hq" };
    const before = state;
    for (const source of [f.source, second]) {
      state = apply(
        state,
        offer(
          state,
          "corp",
          (a) =>
            a.type === "install_card" &&
            a.source === source &&
            a.payload?.serverId === "new_remote",
        ),
      );
      if (state.pendingChoice) state = choose(state, `keep_${source}`);
      state = apply(
        state,
        offer(
          state,
          "corp",
          (a) => a.type === "rez_card" && a.source === source,
        ),
      );
    }
    expect(state.corp.archives).toContain(f.source);
    expect(state.cardInstances[second]?.rezzed).toBe(true);
    assertReplay(before, state);
  });

  it("keeps a forced redirection on the only permitted fort without rolling twice", () => {
    const { state: initial } = lockedEmptyFort();
    const sourceDefinitionId = 1308;
    const state = structuredClone(initial);
    state.runnerCyberPsychosis = { sourceDefinitionId, markers: 1 };
    const purpose = [
      RandomPurposeCode.CyberPsychosisRunDie,
      sourceDefinitionId,
      state.stateVersion + 1,
    ] as const;
    let die = 0;
    for (let n = 0; n < 80; n++) {
      state.seed = `jar-with-cyber-psychosis-${n}`;
      die = rollDeterministicDie(structuredClone(state), purpose);
      if (die === 1 || die === 2) break;
    }
    expect([1, 2]).toContain(die);
    const result = finishRun(start(state));
    expect(result.randomCounter - state.randomCounter).toBe(1);
    expect(result.runnerRunDestinationLock).toBeUndefined();
    expect(
      result.eventLog
        .slice(state.eventLog.length)
        .flatMap((event) => event.publicPayload.resolvedEffects ?? []),
    ).toContainEqual(
      expect.objectContaining({
        reason: "cyber_psychosis_run_die",
        dieRoll: die,
        randomEffectOutcome: "run_destination_locked",
        serverId: "r1",
        attackedServerId: "r1",
      }),
    );
    assertReplay(state, result);
  });

  it("rejects a lock bound to a missing fort", () => {
    const { state } = lockedEmptyFort();
    state.runnerRunDestinationLock!.serverId = "r22";
    expect(validateGameState(state).ok).toBe(false);
  });
});
