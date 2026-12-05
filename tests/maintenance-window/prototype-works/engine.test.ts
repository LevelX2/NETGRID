import { expect, it } from "vitest";
import {
  applyAction,
  getLegalActions,
  getPlayerView,
  hashState,
  replayEvents,
} from "../../../packages/engine/src/index";
import { scoreCorpAgendaForTest } from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import { removeFromAllZones } from "../../../packages/engine/src/game/state/zone-mutation";
import {
  fixture,
  advance,
  overload,
  place,
  apply,
  offered,
  nextCorpTurn,
  installNew,
} from "./fixture";
import { cardSpec } from "../../../packages/cards/src/specs/maintenance-window/mw_c50_prototype-works.card-spec";

it("registers the bound bilingual rare Node without self-advancement", () => {
  const f = fixture();
  expect(cardSpec.identity.cardDefinitionId).toBe(721);
  expect(cardSpec.printings[0]).toMatchObject({
    printingId: "maintenance_window_mw-c50",
    collectorNumber: "MW-C50",
    rarity: "rare",
  });
  expect(Object.keys(cardSpec.text.localizations)).toEqual(["de"]);
  expect(
    getLegalActions(f.state, "corp").some(
      (a) => a.type === "advance_card" && a.source === f.source,
    ),
  ).toBe(false);
});
it("counts actual basic actions across late rez, copies, overload and maintenance; resets at next turn", () => {
  const f = fixture();
  let s = f.state;
  s.cardInstances[f.source]!.rezzed = false;
  expect(advance(s, f.agenda).costs).toEqual([{ clicks: 1, credits: 1 }]);
  s = apply(s, advance(s, f.agenda));
  s = apply(
    s,
    offered(s, "corp", (a) => a.type === "rez_card" && a.source === f.source),
  );
  const installed = installNew(s, 721);
  s = installed.state;
  const second = installed.id;
  Object.assign(s.cardInstances[second]!, { rezzed: true, faceup: true });
  expect(advance(s, f.agenda).costs).toEqual([{ clicks: 1, credits: 0 }]);
  s = apply(s, overload(s, f.source));
  s = place(s, f.agenda);
  expect(s.cardInstances[f.source]!.maintenance).toBe(true);
  s = apply(
    s,
    offered(
      s,
      "corp",
      (a) => a.type === "repair_card" && a.source === f.source,
    ),
  );
  expect(advance(s, f.agenda).costs).toEqual([{ clicks: 1, credits: 0 }]);
  s = apply(s, advance(s, f.agenda));
  expect(advance(s, f.agenda).costs).toEqual([{ clicks: 1, credits: 1 }]);
  s = nextCorpTurn(s);
  expect(advance(s, f.agenda).costs).toEqual([{ clicks: 1, credits: 0 }]);
  s = apply(s, advance(s, f.agenda));
  s = apply(s, advance(s, f.agenda));
  expect(advance(s, f.agenda).costs).toEqual([{ clicks: 1, credits: 1 }]);
});
it("binds old concealed agenda and non-agenda targets, excludes new/reinstalled targets, preserves installed movement", () => {
  const f = fixture();
  let s = f.state;
  const installed = installNew(s, 432);
  s = installed.state;
  const fresh = installed.id;
  s = apply(s, advance(s, fresh));
  const oldServer = s.corp.servers.find((x) => x.root.includes(f.bank))!;
  const newServer = s.corp.servers.find((x) => x.root.includes(f.source))!;
  oldServer.root = oldServer.root.filter((id) => id !== f.bank);
  newServer.root.push(f.bank);
  s.cardInstances[f.bank]!.zone = {
    side: "corp",
    zone: "serverRoot",
    serverId: newServer.id,
  };
  s = apply(s, overload(s, f.source));
  expect(s.pendingChoice!.options.map((o) => o.value)).toEqual(
    expect.arrayContaining([f.agenda + ":2", f.bank + ":2"]),
  );
  expect(s.pendingChoice!.options.map((o) => o.value)).not.toContain(
    fresh + ":2",
  );
  expect(getPlayerView(s, "runner").pendingChoice).toBeUndefined();
  s = place(s, f.bank);
  expect(s.cardInstances[f.bank]!.advancementCounters).toBe(2);
  expect(s.cardInstances[f.bank]!.faceup).toBe(false);
  expect(s.corpDevelopment!.basicAdvanceCount).toBe(1);
  // A real removal owner invalidates the old installation even if the same instance returns.
  const priorZone = s.cardInstances[f.agenda]!.zone;
  removeFromAllZones(s, f.agenda);
  s.corp.servers
    .find((x) => x.id === (priorZone as { serverId: string }).serverId)!
    .root.push(f.agenda);
  s.cardInstances[f.agenda]!.zone = priorZone;
  s = apply(
    s,
    offered(
      s,
      "corp",
      (a) => a.type === "repair_card" && a.source === f.source,
    ),
  );
  s = apply(s, overload(s, f.source));
  expect(s.pendingChoice!.options.map((o) => o.value)).not.toContain(
    f.agenda + ":2",
  );
});
it("revalidates payment and stale offers atomically and replays private placement and maintenance", () => {
  const f = fixture(),
    before = structuredClone(f.state);
  const action = overload(f.state, f.source);
  for (const [clicks, credits] of [
    [0, 20],
    [8, 1],
  ]) {
    const s = structuredClone(before);
    s.corp.clicks = clicks!;
    s.corp.credits = credits!;
    const hash = hashState(s);
    const result = applyAction(s, {
      matchId: s.matchId,
      side: "corp",
      actionId: action.actionId,
      clientKnownStateVersion: s.stateVersion,
    });
    expect(result.ok).toBe(false);
    expect(hashState(s)).toBe(hash);
  }
  let s = apply(before, advance(before, f.agenda));
  const stale = applyAction(s, {
    matchId: s.matchId,
    side: "corp",
    actionId: action.actionId,
    clientKnownStateVersion: before.stateVersion,
  });
  expect(stale.ok).toBe(false);
  s = apply(s, overload(s, f.source));
  s = place(s, f.agenda);
  expect(s.cardInstances[f.agenda]!.advancementCounters).toBe(3);
  expect(s.corp.credits).toBe(18);
  expect(advance(s, f.agenda).costs).toEqual([{ clicks: 1, credits: 1 }]);
  s = apply(
    s,
    offered(
      s,
      "corp",
      (a) => a.type === "repair_card" && a.source === f.source,
    ),
  );
  expect(advance(s, f.agenda).costs).toEqual([{ clicks: 1, credits: 0 }]);
  const replay = replayEvents(before, s.eventLog.slice(before.eventLog.length));
  expect(replay.ok).toBe(true);
  expect(hashState(replay.state)).toBe(hashState(s));
  const runnerView = getPlayerView(s, "runner");
  const publicEvents = JSON.stringify(runnerView.publicEvents);
  for (const hidden of [
    "Tycho",
    f.agenda,
    f.bank,
    "advancementCounterEligibleTargetIds",
  ])
    expect(publicEvents).not.toContain(hidden);
  expect(runnerView).not.toHaveProperty("corpDevelopment");
});
it("resumes the paid placement after income replacement, converts counters to real actions and does not pay the reward twice", () => {
  const f = fixture();
  scoreCorpAgendaForTest(f.state, 638);
  const installed = installNew(f.state, 541);
  let s = apply(
    installed.state,
    offered(
      installed.state,
      "corp",
      (a) => a.type === "rez_card" && a.source === installed.id,
    ),
  );
  s.corp.credits = 1;
  expect(
    getLegalActions(s, "corp").some(
      (a) => a.type === "activated_card_ability" && a.source === f.source,
    ),
  ).toBe(false);
  s.corp.credits = 4;
  const before = structuredClone(s),
    clicks = s.corp.clicks;
  s = apply(s, overload(s, f.source));
  expect(s.pendingChoice!.source).toContain("investment_firm.credit_gain:");
  expect(s.corp.credits).toBe(2);
  const suspended = s.pendingMaintenanceEntryCreditRewards!.suspendedChoice!;
  expect(suspended.source).toContain("p3_34.distribute_advancement:");
  const selection = offered(s, "corp", (a) => a.type === "resolve_choice");
  s = apply(s, selection, {
    choiceId: s.pendingChoice!.choiceId,
    selectedOptionIds: ["redirect_0"],
  });
  expect(s.corp.credits).toBe(4);
  expect(s.pendingChoice!.source).toBe(suspended.source);
  expect(s.pendingChoice!.stateVersion).toBe(s.stateVersion);
  s = place(s, f.bank);
  s = apply(
    s,
    offered(s, "corp", (a) => a.type === "rez_card" && a.source === f.bank),
  );
  s = apply(s, overload(s, f.bank));
  s = apply(s, overload(s, f.bank));
  expect(s.cardInstances[f.bank]!.advancementCounters).toBe(0);
  expect(s.corp.clicks).toBe(clicks + 1);
  expect(s.corpDevelopment!.basicAdvanceCount).toBe(0);
  s = apply(
    s,
    offered(
      s,
      "corp",
      (a) => a.type === "repair_card" && a.source === f.source,
    ),
  );
  s = apply(s, overload(s, f.source));
  expect(s.pendingChoice!.source).toContain("p3_34.distribute_advancement:");
  expect(s.pendingMaintenanceEntryCreditRewards).toBeUndefined();
  s = place(s, f.agenda);
  expect(s.corp.credits).toBe(0);
  expect(s.cardInstances[f.agenda]!.advancementCounters).toBe(2);
  expect(s.corpDevelopment!.basicAdvanceCount).toBe(0);
  const replay = replayEvents(before, s.eventLog.slice(before.eventLog.length));
  expect(replay.ok).toBe(true);
  expect(hashState(replay.state)).toBe(hashState(s));
});
it("allows a newly installed source, keeps shutdown through turns and pays out ordinary counters", () => {
  const f = fixture();
  const information = installNew(f.state, 540);
  let s = nextCorpTurn(information.state);
  s.corp.credits = 20;
  s.corp.clicks = 8;
  const installed = installNew(s, 721);
  s = installed.state;
  s = apply(
    s,
    offered(
      s,
      "corp",
      (a) => a.type === "rez_card" && a.source === installed.id,
    ),
  );
  const before = structuredClone(s);
  s = apply(s, overload(s, installed.id));
  s = place(s, information.id);
  s = apply(
    s,
    offered(
      s,
      "corp",
      (a) => a.type === "rez_card" && a.source === information.id,
    ),
  );
  const credits = s.corp.credits;
  s = apply(s, overload(s, information.id));
  expect(s.corp.credits).toBe(credits + 8);
  expect(s.corp.archives).toContain(information.id);
  expect(s.corpDevelopment!.basicAdvanceCount).toBe(0);
  s = nextCorpTurn(s);
  expect(s.cardInstances[installed.id]!.maintenance).toBe(true);
  expect(
    getLegalActions(s, "corp").some(
      (a) => a.type === "activated_card_ability" && a.source === installed.id,
    ),
  ).toBe(false);
  const replay = replayEvents(before, s.eventLog.slice(before.eventLog.length));
  expect(replay.ok).toBe(true);
  expect(hashState(replay.state)).toBe(hashState(s));
});
