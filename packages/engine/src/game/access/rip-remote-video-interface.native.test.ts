import { expect, it } from "vitest";
import {
  applyAction,
  getLegalActions,
  getPlayerView,
  hashState,
  replayEvents,
  validateGameState,
} from "../../index";
import {
  apply,
  applyChoices,
} from "../../test-fixtures/mechanic-smoke-fixtures";
import { brazenAccess } from "../../../../../tests/cards/brazen-ai/fixture";
import {
  addInstalledRemoteVideo,
  playRemoteVideo,
  remoteVideo,
  remoteVideoAccess,
  remoteVideoFixture,
} from "../../../../../tests/cards/remote-video-interface/fixture";
import {
  statusReportFixture,
  playStatusReport,
} from "../../../../../tests/cards/status-report-request/fixture";

type State = ReturnType<typeof remoteVideoFixture>["state"];
const offers = (state: State) => getLegalActions(state, "runner");
const payout = (state: State, source: string) =>
  offers(state).find(
    (offer) =>
      offer.source === source && offer.type === "activated_card_ability",
  );
const decline = (state: State) =>
  apply(state, "runner", (offer) => offer.type === "decline_trash");
const score = (state: State) =>
  apply(state, "runner", (offer) => offer.type === "steal_agenda");
const takeCredits = (state: State, source: string) =>
  apply(
    state,
    "runner",
    (offer) => offer.actionId === payout(state, source)?.actionId,
  );

function verify(before: State, after: State) {
  expect(validateGameState(after)).toEqual({ ok: true, errors: [] });
  const replay = replayEvents(
    before,
    after.eventLog.slice(before.eventLog.length),
  );
  expect(replay.ok).toBe(true);
  expect(replay.actualFinalStateHash).toBe(hashState(after));
}

it("really pays installation, offers a private optional non-score and pays five per distinct action without consuming the turn fact", () => {
  const f = remoteVideoFixture();
  const source = f.sources[0]!;
  const installed = playRemoteVideo(f.state, source);
  expect(installed.runner.credits).toBe(0);
  expect(installed.cardInstances[source]!.zone).toEqual({ side: "runner", zone: "rig" });
  expect(installed.runner.rig.hardware).toContain(source);
  expect(payout(installed, source)).toBeUndefined();
  const accessed = remoteVideoAccess(installed);
  expect(accessed.run?.attackedServerId).toBe("rd");
  expect(accessed.run?.accessedCardId).toBe(f.agenda);
  expect(accessed.cardInstances[f.agenda]!.zone).toEqual({ side: "corp", zone: "rd" });
  const voluntary = offers(accessed).find((a) => a.type === "decline_trash");
  expect(voluntary?.payload?.agendaVoluntaryDeclineSourceDefinitionId).toBe(
    remoteVideo,
  );
  expect(offers(accessed).some((a) => a.type === "steal_agenda")).toBe(true);
  const declined = decline(accessed);
  expect(declined.runner.credits).toBe(0);
  expect(declined.corp.rd[0]).toBe(f.agenda);
  expect(declined.cardInstances[f.agenda]!.zone).toEqual({ side: "corp", zone: "rd" });
  expect(declined.runner.scoreArea).not.toContain(f.agenda);
  expect(payout(declined, source)?.costs).toEqual([{ clicks: 1 }]);
  for (const side of ["runner", "corp"] as const) {
    const event = getPlayerView(declined, side).publicEvents.at(-1)!;
    expect(event.publicPayload.agendaVoluntaryDeclineSourceDefinitionId).toBe(
      remoteVideo,
    );
    expect(JSON.stringify(event.publicPayload)).not.toContain(f.agenda);
  }
  const once = takeCredits(declined, source);
  const twice = takeCredits(once, source);
  expect(once.runner.credits).toBe(5);
  expect(twice.runner.credits).toBe(10);
  expect(twice.runner.clicks).toBe(0);
  expect(payout(twice, source)).toBeUndefined();
  verify(f.state, twice);
  const stolen = score(accessed);
  expect(stolen.runner.scoreArea).toContain(f.agenda);
  expect(payout(stolen, source)).toBeUndefined();
  verify(f.state, stolen);
});

it("requires an active source, gives one access option across two copies and clears turn evidence", () => {
  const f = remoteVideoFixture({ credits: 2 });
  const source = f.sources[0]!;
  expect(
    offers(f.state).some(
      (a) => a.type === "install_card" && a.source === source,
    ),
  ).toBe(false);
  expect(
    offers(remoteVideoAccess(f.state)).some((a) => a.type === "decline_trash"),
  ).toBe(false);

  const g = remoteVideoFixture({ installed: true, copies: 2 });
  const accessed = remoteVideoAccess(g.state);
  expect(
    offers(accessed).filter((a) => a.type === "decline_trash"),
  ).toHaveLength(1);
  const declined = decline(accessed);
  expect(g.sources.every((id) => payout(declined, id))).toBe(true);
  const ended = apply(declined, "runner", (a) => a.type === "end_turn");
  expect(ended.runnerTurnFlags?.accessedAgendaIdsThisTurn).toBeUndefined();
  verify(g.state, ended);
});

it("records a genuine non-score from Brazen AI even before installation, with the original payout separate", () => {
  const f = brazenAccess({ tax: true, runnerCredits: 3 });
  const state = f.beforeRun;
  const source = addInstalledRemoteVideo(state);
  // The first access occurs while the hardware is in Grip; optional paid steal was already unavailable.
  state.runner.rig.hardware = state.runner.rig.hardware.filter(
    (id) => id !== source,
  );
  state.runner.grip.unshift(source);
  Object.assign(state.cardInstances[source]!, {
    zone: { side: "runner", zone: "grip" },
    faceup: false,
    rezzed: false,
  });
  const fort = state.corp.servers.find((s) => s.root.includes(f.id))!;
  const accessed = remoteVideoAccess(state, fort.id);
  expect(offers(accessed).some((a) => a.type === "steal_agenda")).toBe(false);
  expect(
    offers(accessed).find((a) => a.type === "decline_trash")?.payload
      ?.stealBlockedByCost,
  ).toBe(true);
  let declined = decline(accessed);
  for (let i = 0; declined.run && i < 4; i++) {
    if (offers(declined).some((a) => a.type === "access_card"))
      declined = apply(declined, "runner", (a) => a.type === "access_card");
    else declined = decline(declined);
  }
  expect(declined.run).toBeUndefined();
  expect(declined.runner.credits).toBe(8);
  const installed = playRemoteVideo(declined, source);
  expect(installed.runner.credits).toBe(5);
  const paid = takeCredits(installed, source);
  expect(paid.runner.credits).toBe(10);
  verify(state, paid);
});

it("a later steal of the same agenda prevents activation, and an old activation offer cannot be replayed", () => {
  const f = remoteVideoFixture({ installed: true });
  const source = f.sources[0]!;
  const declined = decline(remoteVideoAccess(f.state));
  const old = payout(declined, source)!;
  const rescored = score(remoteVideoAccess(declined));
  expect(payout(rescored, source)).toBeUndefined();
  const beforeStale = hashState(rescored);
  const stale = applyAction(rescored, {
    matchId: rescored.matchId,
    side: "runner",
    actionId: old.actionId,
    clientKnownStateVersion: declined.stateVersion,
    idempotencyKey: "stale-video-offer",
  });
  expect(stale.ok).toBe(false);
  expect(hashState(rescored)).toBe(beforeStale);
  verify(f.state, rescored);
});

it("counts an actual Archives decision but not Status Report Request's replaced HQ access", () => {
  const f = remoteVideoFixture({ installed: true, archive: true });
  const first = remoteVideoAccess(f.state, f.serverId);
  expect(first.run?.accessedCardId).toBe(f.agenda);
  let declined = decline(first);
  for (let i = 0; declined.run && i < 8; i++) {
    if (offers(declined).some((a) => a.type === "access_card"))
      declined = apply(declined, "runner", (a) => a.type === "access_card");
    else declined = decline(declined);
  }
  expect(declined.run).toBeUndefined();
  expect(payout(declined, f.sources[0]!)).toBeDefined();
  verify(f.state, declined);

  const report = statusReportFixture();
  const source = addInstalledRemoteVideo(report.state);
  const hqBefore = [...report.state.corp.hq];
  const eventsBefore = report.state.eventLog.length;
  const result = playStatusReport(report.state, report.events[0]!);
  expect(result.runnerTurnFlags?.successfulHqRunThisTurn).toBe(true);
  expect(payout(result, source)).toBeUndefined();
  expect(result.run).toBeUndefined();
  expect(result.corp.hq).toEqual(hqBefore);
  expect(result.runnerTurnFlags?.accessedAgendaIdsThisTurn ?? []).toEqual([]);
  expect(offers(result).some((a) => a.type === "access_card" || a.type === "steal_agenda")).toBe(false);
  expect(result.eventLog.slice(eventsBefore).some((e) => e.publicPayload.actionType === "access_card")).toBe(false);
  verify(report.state, result);
});
