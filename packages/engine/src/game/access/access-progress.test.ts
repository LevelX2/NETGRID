import type { AccessQueueEntry, BreachState, ServerId } from "@netgrid/shared";
import { describe, expect, it } from "vitest";
import { accessProgressForBreach } from "./access-progress";
import {
  CARD_DEFINITIONS_BY_ID,
  getPlayerView,
  hashState,
  replayEvents,
} from "../../index";
import {
  apply,
  MECHANIC_SMOKE_GAMES,
  putCorpCardOnTopOfRd,
  toRunnerTurn,
} from "../../test-fixtures/mechanic-smoke-fixtures";
import { addRezzedCorpRootForTest } from "../../test-fixtures/index-test-helpers";

function breach(
  serverId: Exclude<ServerId, "new_remote">,
  zones: AccessQueueEntry["zone"][],
  currentIndex: number,
): BreachState {
  return {
    breachId: "access-progress",
    serverId,
    currentIndex,
    accessMode: "multi",
    completed: false,
    accessedSummaries: [],
    queue: zones.map((zone, index) => ({
      entryId: `entry-${index}`,
      cardInstanceId: `private-card-${index}`,
      serverId,
      zone,
      status: index <= currentIndex ? "accessed" : "pending",
      hiddenInfo: true,
    })),
  };
}

describe("public access progress by storage origin", () => {
  it("publishes matching event and reconnect counters with hidden identities protected and exact replay", () => {
    let state = toRunnerTurn(
      MECHANIC_SMOKE_GAMES.runAccess("access-progress-boundaries"),
    );
    const upgrade = Object.values(CARD_DEFINITIONS_BY_ID).find(
      (card) => card.title === "Chester Mix",
    )!;
    const upgradeId = addRezzedCorpRootForTest(
      state,
      upgrade.id,
      "rd",
      "access-progress",
    );
    state.cardInstances[upgradeId]!.rezzed = false;
    state.cardInstances[upgradeId]!.faceup = false;
    putCorpCardOnTopOfRd(state, 588);
    const queue = breach("rd", ["remote_root", "rd", "rd"], 0);
    const ids = [upgradeId, ...state.corp.rd.slice(0, 2)];
    queue.queue = queue.queue.map((entry, index) => ({
      ...entry,
      cardInstanceId: ids[index]!,
      status: "pending",
    }));
    state.phase = "run";
    state.timingPoint = "access.resolve_card";
    state.run = {
      runId: state.stateVersion + 1,
      attackedServerId: "rd",
      phase: "access",
      position: { kind: "server", serverId: "rd" },
      brokenSubroutineIndexes: [],
      resolvedSubroutineIndexes: [],
      successful: true,
      accessCount: 2,
      breach: queue,
    };
    const initial = structuredClone(state);
    state = apply(state, "runner", (action) => action.type === "access_card");
    expect(state.run?.accessedCardId).toBe(upgradeId);
    expect(state.cardInstances[upgradeId]!.zone).toEqual({ side: "corp", zone: "serverRoot", serverId: "rd" });
    expect(state.run?.breach?.queue.map(({ status }) => status)).toEqual(["accessed", "pending", "pending"]);
    expect(state.eventLog.at(-1)?.publicPayload).toMatchObject({
      currentAccessGroup: "installed_upgrades",
      serverCardsAccessed: 0,
      serverCardsTotal: 2,
      installedUpgradesAccessed: 1,
      installedUpgradesTotal: 1,
    });
    state = apply(state, "runner", (action) => action.type === "decline_trash");
    state = apply(state, "runner", (action) => action.type === "access_card");
    expect(state.run?.accessedCardId).toBe(ids[1]);
    expect(state.cardInstances[ids[1]!]!.zone).toEqual({ side: "corp", zone: "rd" });
    expect(state.run?.breach?.queue[2]).toMatchObject({ cardInstanceId: ids[2], status: "pending" });
    expect(state.corp.rd.slice(0, 2)).toEqual(ids.slice(1));
    const runnerView = getPlayerView(state, "runner");
    const corpView = getPlayerView(state, "corp");
    const progress = runnerView.run?.breach?.accessProgress;
    expect(progress).toMatchObject({
      currentAccessGroup: "server_cards",
      serverCardsAccessed: 1,
      serverCardsTotal: 2,
      installedUpgradesAccessed: 1,
      installedUpgradesTotal: 1,
    });
    expect(corpView.run?.breach?.accessProgress).toEqual(progress);
    expect(runnerView.publicEvents.at(-1)?.publicPayload).toMatchObject(
      progress!,
    );
    expect(corpView.publicEvents.at(-1)?.publicPayload).not.toHaveProperty(
      "cardDefinitionId",
    );
    expect(corpView.publicEvents.at(-1)?.publicPayload).not.toHaveProperty(
      "title",
    );
    expect(corpView.run?.accessedCard?.known).toBe(false);
    expect(JSON.stringify(progress)).not.toContain(upgradeId);
    expect(JSON.stringify(runnerView.publicEvents.at(-1)?.publicPayload)).not.toContain(ids[2]);
    expect(JSON.stringify(corpView.publicEvents.at(-1)?.publicPayload)).not.toContain(ids[2]);
    const replay = replayEvents(
      initial,
      state.eventLog.slice(initial.eventLog.length),
    );
    expect(replay.ok).toBe(true);
    expect(hashState(replay.state)).toBe(hashState(state));
  });
  it.each(["hq", "rd"] as const)(
    "counts %s upgrades independently from three server cards",
    (serverId) => {
      const zones: AccessQueueEntry["zone"][] = [
        "remote_root",
        "remote_root",
        serverId,
        serverId,
        serverId,
      ];
      expect(accessProgressForBreach(breach(serverId, zones, 0))).toEqual({
        serverCardOrigin: serverId,
        currentAccessGroup: "installed_upgrades",
        serverCardsAccessed: 0,
        serverCardsTotal: 3,
        installedUpgradesAccessed: 1,
        installedUpgradesTotal: 2,
      });
      expect(accessProgressForBreach(breach(serverId, zones, 2))).toEqual({
        serverCardOrigin: serverId,
        currentAccessGroup: "server_cards",
        serverCardsAccessed: 1,
        serverCardsTotal: 3,
        installedUpgradesAccessed: 2,
        installedUpgradesTotal: 2,
      });
      expect(
        accessProgressForBreach(breach(serverId, zones, 4))
          ?.serverCardsAccessed,
      ).toBe(3);
    },
  );

  it("does not count one upgrade plus two R&D cards as three R&D cards", () => {
    const progress = accessProgressForBreach(
      breach("rd", ["remote_root", "rd", "rd"], 1),
    );
    expect(progress).toMatchObject({
      serverCardsAccessed: 1,
      serverCardsTotal: 2,
      installedUpgradesTotal: 1,
    });
    expect(JSON.stringify(progress)).not.toContain("private-card");
    expect(JSON.stringify(progress)).not.toContain("hiddenInfo");
  });

  it("does not count the next pending card before it is accessed", () => {
    const pending = breach("rd", ["remote_root", "rd", "rd"], 1);
    pending.queue[1]!.status = "pending";
    expect(accessProgressForBreach(pending)).toMatchObject({
      serverCardsAccessed: 0,
      installedUpgradesAccessed: 1,
    });
    expect(accessProgressForBreach(pending, true)).toMatchObject({
      serverCardsAccessed: 1,
      installedUpgradesAccessed: 1,
    });
  });

  it("keeps all remote cards neutral without looking up hidden card types", () => {
    expect(
      accessProgressForBreach(
        breach("r1", ["remote_root", "remote_root", "remote_root"], 1),
      ),
    ).toEqual({
      serverCardOrigin: "remote_root",
      currentAccessGroup: "server_cards",
      serverCardsAccessed: 2,
      serverCardsTotal: 3,
      installedUpgradesAccessed: 0,
      installedUpgradesTotal: 0,
    });
  });

  it("keeps Archives in their own group and omits progress for an empty breach", () => {
    expect(
      accessProgressForBreach(breach("archives", ["archives", "archives"], 1)),
    ).toMatchObject({
      serverCardOrigin: "archives",
      serverCardsAccessed: 2,
      serverCardsTotal: 2,
      installedUpgradesTotal: 0,
    });
    expect(accessProgressForBreach(breach("hq", [], 0))).toBeUndefined();
  });

  it("fails closed on invalid positions and mismatched storage origins", () => {
    expect(() => accessProgressForBreach(breach("rd", ["rd"], 1))).toThrow(
      "access_progress_current_index_invalid",
    );
    expect(() => accessProgressForBreach(breach("rd", ["hq"], 0))).toThrow(
      "access_progress_entry_origin_invalid",
    );
  });
});
