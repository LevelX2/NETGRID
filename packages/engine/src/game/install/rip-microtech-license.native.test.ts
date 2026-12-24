import { addCorpCardToHqForTest } from "../../test-fixtures/index-test-helpers";
import { removeFromAllZones } from "../state/zone-mutation";
import { expect, it } from "vitest";
import {
  applyAction,
  buildMatchPlayerOffer,
  getLegalActions,
  getPlayerView,
  hashState,
  replayEvents,
} from "../../index";
import {
  apply,
  applyChoice,
  toCorpTurnFromRunnerMain,
  toRunnerTurnFromCorpMain,
} from "../../test-fixtures/mechanic-smoke-fixtures";
import {
  finishRun,
  limitRd,
  microtechFixture,
  microtechOffer,
} from "../../../../../tests/cards/microtech-license/fixture";

it("requires an actual successful R&D run in this turn and mills one facedown card per paid action", () => {
  const f = microtechFixture();
  expect(microtechOffer(f.state, f.source)).toBeUndefined();
  const wrong = finishRun(f.state, "hq");
  expect(microtechOffer(wrong, f.source)).toBeUndefined();
  const n = finishRun(f.state, "rd");
  const first = microtechOffer(n, f.source)!;
  expect(first.costs).toEqual([{ clicks: 1 }]);
  const wrongHash = hashState(wrong);
  expect(
    applyAction(wrong, {
      matchId: wrong.matchId,
      side: "runner",
      actionId: first.actionId,
      clientKnownStateVersion: wrong.stateVersion,
    }).ok,
  ).toBe(false);
  expect(hashState(wrong)).toBe(wrongHash);
  expect(
    buildMatchPlayerOffer(getPlayerView(n, "runner")).legalActions.some(
      (a) =>
        a.source === f.source &&
        a.payload?.runnerAbility === "license_trash_rd_top",
    ),
  ).toBe(true);
  const top = n.corp.rd[0]!;
  const next = apply(n, "runner", (a) => a.actionId === first.actionId);
  expect(next.corp.archives).toContain(top);
  expect(next.cardInstances[top]).toMatchObject({
    faceup: false,
    rezzed: false,
    zone: { side: "corp", zone: "archives" },
  });
  expect(next.corp.rd).toEqual(n.corp.rd.slice(1));
  expect(next.runner.clicks).toBe(n.runner.clicks - 1);
  expect(next.runner.credits).toBe(n.runner.credits);
  const evt = getPlayerView(next, "runner").publicEvents.at(-1)!;
  expect(evt.publicPayload).toMatchObject({
    licenseRdTrashedCount: 1,
    hiddenZoneChangesRd: true,
    licenseRdRemainingCount: next.corp.rd.length,
  });
  expect(JSON.stringify(evt)).not.toContain(top);
  const second = microtechOffer(next, f.source)!;
  expect(second).toBeDefined();
  expect(second.costs).toEqual([{ clicks: 1 }]);
  const secondTop = next.corp.rd[0]!;
  const again = apply(next, "runner", (a) => a.actionId === second.actionId);
  expect(again.corp.rd).toEqual(n.corp.rd.slice(2));
  expect(again.runner.clicks).toBe(n.runner.clicks - 2);
  expect(again.runner.credits).toBe(n.runner.credits);
  expect(again.corp.archives).toContain(secondTop);
  expect(again.cardInstances[secondTop]).toMatchObject({
    faceup: false,
    rezzed: false,
    zone: { side: "corp", zone: "archives" },
  });
  expect(JSON.stringify(getPlayerView(again, "runner").publicEvents.at(-1))).not.toContain(secondTop);

  expect(
    applyAction(next, {
      matchId: next.matchId,
      side: "runner",
      actionId: first.actionId,
      clientKnownStateVersion: n.stateVersion,
    }).ok,
  ).toBe(false);
  expect(replayEvents(n, next.eventLog.slice(n.eventLog.length))).toMatchObject(
    { ok: true, actualFinalStateHash: hashState(next) },
  );
  const following = toRunnerTurnFromCorpMain(toCorpTurnFromRunnerMain(next));
  expect(microtechOffer(following, f.source)).toBeUndefined();
});
it.each([true, false])(
  "optionally recycles every Archives card into R&D after actual Corp trash (%s)",
  (accept) => {
    const f = microtechFixture();
    f.state.runner.tags = 1;
    const n = toCorpTurnFromRunnerMain(f.state);
    n.corp.credits = 7;
    limitRd(n, 3);
    const ids = [...n.corp.rd, ...n.corp.archives];
    if (n.corp.archives[0]) n.cardInstances[n.corp.archives[0]]!.faceup = true;
    const archive = [...n.corp.archives];
    const out = apply(
      n,
      "corp",
      (a) => a.type === "trash_resource" && a.payload?.resourceId === f.source,
    );
    expect(out.runner.heap).toContain(f.source);
    expect(out.corp.credits).toBe(5);
    expect(out.pendingChoice).toMatchObject({
      side: "corp",
      presentationKey: "runner_license_archives_shuffle",
    });
    const end = applyChoice(out, "corp", accept ? "shuffle" : "decline");
    expect(end.corp.credits).toBe(out.corp.credits);
    expect(end.corp.hq).toEqual(n.corp.hq);
    if (accept) {
      expect(end.corp.archives).toHaveLength(0);
      expect([...end.corp.rd].sort()).toEqual([...ids].sort());
      expect(end.randomCounter).toBe(n.randomCounter + ids.length - 1);
      for (const id of end.corp.rd)
        expect(end.cardInstances[id]).toMatchObject({
          faceup: false,
          rezzed: false,
          zone: { side: "corp", zone: "rd" },
        });
    } else {
      expect(end.corp.archives).toEqual(archive);
      expect(end.corp.rd).toEqual(n.corp.rd);
      expect(end.randomCounter).toBe(n.randomCounter);
    }
    const publicEvent = getPlayerView(end, "runner").publicEvents.at(-1)!;
    expect(publicEvent.publicPayload).toMatchObject({
      licenseArchivesShuffleStage: accept ? "shuffled" : "declined",
      ...(accept ? { hiddenZoneChangesRd: true } : {}),
      licenseArchivesShuffleCount: accept ? archive.length : 0,
    });
    for (const id of archive)
      expect(JSON.stringify(publicEvent)).not.toContain(id);
    expect(
      replayEvents(n, end.eventLog.slice(n.eventLog.length)),
    ).toMatchObject({ ok: true, actualFinalStateHash: hashState(end) });
  },
);

it("provides no imitation mill at zero cards even after a successful real run", () => {
  const f = microtechFixture("empty-microtech-stock");
  const s = finishRun(f.state, "rd");
  limitRd(s, 0);
  expect(microtechOffer(s, f.source)).toBeUndefined();
  expect(
    getLegalActions(s, "runner").some(
      (a) => a.payload?.runnerAbility === "license_trash_rd_top",
    ),
  ).toBe(false);
});

it("does not treat a failed R&D run as successful", () => {
  const f = microtechFixture("microtech-failed-rd");
  const id = addCorpCardToHqForTest(f.state, 490, "microtech-wall-corp");
  removeFromAllZones(f.state, id);
  f.state.corp.servers.find((s) => s.id === "rd")!.ice.push(id);
  Object.assign(f.state.cardInstances[id]!, {
    faceup: true,
    rezzed: true,
    zone: { side: "corp", zone: "serverIce", serverId: "rd" },
  });
  const n = finishRun(f.state, "rd", false);
  expect(n.runnerTurnFlags?.successfulRdRunThisTurn).not.toBe(true);
  expect(microtechOffer(n, f.source)).toBeUndefined();
});
