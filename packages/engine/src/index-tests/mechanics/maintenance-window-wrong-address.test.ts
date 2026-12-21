import { describe, expect, it } from "vitest";
import type { GameState } from "@netgrid/shared";
import {
  applyAction,
  getLegalActions,
  getPlayerView,
  hashState,
  replayEvents,
} from "../../index";
import {
  apply,
  applyChoices,
  moveCorpCardToHq,
  putCorpRootInRemote,
  removeEverywhere,
} from "../../test-fixtures/mechanic-smoke-fixtures";
import {
  WRONG_ADDRESS,
  WRONG_ADDRESS_ICE,
  wrongAddressFixture,
  wrongAddressRunnerWindow,
  finishWrongAddressTurn,
  installWrongAddressIce,
  isWrongAddressPlay,
} from "../../test-fixtures/wrong-address-fixture";

function replayMatches(initial: GameState, final: GameState) {
  const replay = replayEvents(
    initial,
    final.eventLog.slice(initial.eventLog.length),
  );
  expect(replay.ok).toBe(true);
  expect(replay.actualFinalStateHash).toBe(hashState(final));
  expect(final.randomCounter).toBe(initial.randomCounter);
}

describe("Wrong Address: fixed transfer with present unrezzed ICE", () => {
  it.each(["action", "score_effect"] as const)(
    "records a completed %s installation, transfers exactly two and replays without revealing ICE",
    (mode) => {
      let state = wrongAddressFixture(2);
      const agenda =
        mode === "score_effect" ? putCorpRootInRemote(state, 667) : undefined;
      if (agenda) state.cardInstances[agenda]!.advancementCounters = 4;
      const initial = structuredClone(state);
      if (agenda) {
        state = apply(
          state,
          "corp",
          (a) => a.type === "score_agenda" && a.source === agenda,
        );
        const option = state.pendingChoice!.options.find(
          (o) =>
            o.metadata?.targetServerId === "hq" &&
            state.cardInstances[String(o.value)]?.definitionId ===
              WRONG_ADDRESS_ICE,
        )!;
        state = applyChoices(state, "corp", [option.id]);
      } else {
        state = installWrongAddressIce(state);
      }
      expect(state.corpTurnFlags?.installedIceThisTurn).toBe(true);
      expect(state.corpTurnFlags?.installedIceLastTurn).toBe(false);
      state = finishWrongAddressTurn(state, "corp");
      const clicks = state.runner.clicks;
      state = apply(state, "runner", isWrongAddressPlay);
      expect([
        state.corp.credits,
        state.runner.credits,
        state.runner.clicks,
      ]).toEqual([0, 2, clicks - 1]);
      expect(state.runner.heap).toHaveLength(1);
      expect(state.cardInstances[state.runner.heap[0]!]!.definitionId).toBe(
        WRONG_ADDRESS,
      );
      expect(state.pendingChoice).toBeUndefined();
      for (const side of ["corp", "runner"] as const) {
        const view = getPlayerView(state, side);
        const play = view.publicEvents.at(-1)!;
        expect(play.publicPayload.resolvedEffects).toEqual(
          expect.arrayContaining([
            expect.objectContaining({
              kind: "lose_credits",
              side: "corp",
              amount: 2,
              sourceDefinitionId: WRONG_ADDRESS,
            }),
            expect.objectContaining({
              kind: "gain_credits",
              side: "runner",
              amount: 2,
              sourceDefinitionId: WRONG_ADDRESS,
            }),
          ]),
        );
        expect(JSON.stringify(play)).not.toContain("Boreas");
      }
      expect(
        getPlayerView(state, "runner").servers.find((s) => s.id === "hq")!
          .ice[0]!.definitionId,
      ).toBeUndefined();
      replayMatches(initial, state);
    },
  );

  it.each([0, 1])("offers no transfer at %i Corp credits", (credits) => {
    const state = wrongAddressRunnerWindow(credits);
    expect(getLegalActions(state, "runner").filter(isWrongAddressPlay)).toEqual(
      [],
    );
    expect(state.runner.credits).toBe(0);
    expect(state.runner.grip).toHaveLength(3);
  });

  it("allows repeated copies, then rejects both stale and currently unaffordable actions without mutation", () => {
    let state = wrongAddressRunnerWindow(5);
    const initial = structuredClone(state);
    const offered = getLegalActions(state, "runner").filter(isWrongAddressPlay);
    expect(offered).toHaveLength(3);
    const oldVersion = state.stateVersion;
    state = apply(state, "runner", (a) => a.actionId === offered[0]!.actionId);
    state = apply(state, "runner", isWrongAddressPlay);
    expect([
      state.corp.credits,
      state.runner.credits,
      state.runner.clicks,
    ]).toEqual([1, 4, 2]);
    expect(state.corpTurnFlags?.installedIceLastTurn).toBe(true);
    expect(getLegalActions(state, "runner").filter(isWrongAddressPlay)).toEqual(
      [],
    );
    const before = hashState(state);
    for (const version of [oldVersion, state.stateVersion]) {
      const result = applyAction(state, {
        matchId: state.matchId,
        side: "runner",
        actionId: offered[2]!.actionId,
        clientKnownStateVersion: version,
      });
      expect(result.ok).toBe(false);
      expect(hashState(state)).toBe(before);
    }
    const now = wrongAddressRunnerWindow(2);
    const action = getLegalActions(now, "runner").find(isWrongAddressPlay)!;
    now.corp.credits = 1;
    const beforeRecheck = hashState(now);
    expect(
      applyAction(now, {
        matchId: now.matchId,
        side: "runner",
        actionId: action.actionId,
        clientKnownStateVersion: now.stateVersion,
      }).ok,
    ).toBe(false);
    expect(hashState(now)).toBe(beforeRecheck);
    replayMatches(initial, state);
  });

  it("requires an installed piece of ICE, not just another installed card", () => {
    const noPreviousTurn = wrongAddressFixture();
    noPreviousTurn.activeSide = "runner";
    noPreviousTurn.phase = "runner_action_phase";
    noPreviousTurn.timingPoint = "runner_action.main";
    noPreviousTurn.runner.clicks = 4;
    expect(
      getLegalActions(noPreviousTurn, "runner").filter(isWrongAddressPlay),
    ).toEqual([]);
    let state = wrongAddressFixture();
    const agenda = moveCorpCardToHq(state, 667);
    state = apply(
      state,
      "corp",
      (a) =>
        a.type === "install_card" &&
        a.source === agenda &&
        a.payload?.serverId === "new_remote",
    );
    state = finishWrongAddressTurn(state, "corp");
    expect(state.corpTurnFlags?.installedIceLastTurn).toBe(false);
    expect(getLegalActions(state, "runner").filter(isWrongAddressPlay)).toEqual(
      [],
    );
  });

  it("uses current board, independently of installation history, and rejects removed ICE", () => {
    let absent = wrongAddressFixture();
    // A board position without a last-turn installation still qualifies.
    const ice = absent.corp.hq[0]!;
    removeEverywhere(absent, ice);
    absent.corp.servers.find((s) => s.id === "hq")!.ice.push(ice);
    absent.cardInstances[ice]!.zone = {
      side: "corp",
      zone: "serverIce",
      serverId: "hq",
    };
    absent = finishWrongAddressTurn(absent, "corp");
    expect(
      getLegalActions(absent, "runner").filter(isWrongAddressPlay),
    ).toHaveLength(3);

    let removed = installWrongAddressIce(wrongAddressFixture());
    const installed = removed.corp.servers.find((s) => s.id === "hq")!.ice[0]!;
    removeEverywhere(removed, installed);
    removed.corp.archives.push(installed);
    removed.cardInstances[installed]!.zone = { side: "corp", zone: "archives" };
    removed = finishWrongAddressTurn(removed, "corp");
    expect(
      getLegalActions(removed, "runner").filter(isWrongAddressPlay),
    ).toEqual([]);
  });

  it("does not offer the Prep once the only installed ICE was rezzed", () => {
    let state = wrongAddressRunnerWindow(9);
    const initial = structuredClone(state);
    state = apply(
      state,
      "runner",
      (a) => a.type === "start_run" && a.payload?.serverId === "hq",
    );
    state = apply(state, "corp", (a) => a.type === "rez_ice");
    state = apply(state, "runner", (a) => a.type === "continue_run");
    expect(state.corpTurnFlags?.installedIceThisTurn).toBe(false);
    state = finishWrongAddressTurn(state, "runner");
    state = apply(state, "corp", (a) => a.type === "mandatory_draw");
    state = finishWrongAddressTurn(state, "corp");
    expect(state.corpTurnFlags?.installedIceLastTurn).toBe(false);
    expect(getLegalActions(state, "runner").filter(isWrongAddressPlay)).toEqual(
      [],
    );
    replayMatches(initial, state);
  });
});
