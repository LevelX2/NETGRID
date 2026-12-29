import { expect, it } from "vitest";
import { drawRunnerCardsForTest } from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import { removeFromAllZones } from "../../../packages/engine/src/game/state/zone-mutation";
import {
  applyAction,
  getLegalActions,
  getPlayerView,
  hashState,
} from "../../../packages/engine/src/index";
import {
  apply,
  assertReplay,
  choose,
  offer,
  offers,
  scrapEaterAtTurnEnd,
  vibrations,
} from "./fixture";
import { isTurnDerezLocked } from "../../../packages/engine/src/mechanics/turn-ice-derez-state";

it.each([0, 1, 4])(
  "resumes the next free rez after hosting %i ICE on Scrap Eater",
  (count) => {
    const { state, end, rd, archives, candidates } = scrapEaterAtTurnEnd();
    const host = choose(end, "rez:fixed");
    expect(host.pendingChoice).toMatchObject({
      source: "corp.archives_ice_host_rez",
      sourceCardInstanceId: rd,
      side: "corp",
      maxSelections: 4,
    });
    expect(host.cardInstances[rd]?.rezzed).toBe(true);
    expect(host.corp.credits).toBe(0);
    const view = JSON.stringify(getPlayerView(host, "runner"));
    for (const id of candidates) expect(view).not.toContain(JSON.stringify(id));
    const selected = candidates.slice(0, count);
    const next = apply(
      JSON.parse(JSON.stringify(host)),
      offer(host, "corp", (a) => a.type === "resolve_choice"),
      {
        choiceId: host.pendingChoice!.choiceId,
        selectedOptionIds: selected.map((id) => "card_" + id),
      },
    );
    for (const id of selected)
      expect(next.cardInstances[id]?.hostedOn).toBe(rd);
    expect(next.pendingChoice?.options[0]?.metadata?.targetCardInstanceId).toBe(
      archives,
    );
    const done = choose(next, "decline");
    expect(done.pendingChoice).toBeUndefined();
    expect(done.activeSide).toBe("corp");
    expect(done.cardInstances[archives]?.rezzed).toBe(false);
    expect(done.corp.credits).toBe(0);
    assertReplay(state, done);
  },
);

it("finishes both free rezzes once, then resumes the Runner discard phase", () => {
  const { state, rd, archives, candidates } = scrapEaterAtTurnEnd();
  drawRunnerCardsForTest(state, 6 - state.runner.grip.length);
  const end = apply(
    state,
    offer(state, "runner", (a) => a.type === "end_turn"),
  );
  const first = choose(end, "rez:fixed");
  const next = choose(first, "card_" + candidates[0]);
  const second = choose(next, "rez:fixed");
  expect(second.pendingChoice?.sourceCardInstanceId).toBe(archives);
  expect(
    second.pendingChoice?.options.some((o) => o.value === candidates[0]),
  ).toBe(false);
  const discard = choose(second, "card_" + candidates[1]);
  expect(discard.pendingChoice).toMatchObject({
    source: "discard_phase",
    side: "runner",
  });
  expect(discard.cardInstances[rd]?.rezzed).toBe(true);
  expect(discard.cardInstances[archives]?.rezzed).toBe(true);
  expect(discard.runnerTurnFlags?.temporaryNamedIceDerez).toBeUndefined();
  const done = choose(discard, discard.pendingChoice!.options[0]!.id);
  expect(done.activeSide).toBe("corp");
  expect(done.corp.credits).toBe(0);
  assertReplay(state, done);
});

it.each(["host", "candidate"])(
  "rejects a stale %s before resuming the interrupted rez",
  (kind) => {
    const { end, candidates } = scrapEaterAtTurnEnd();
    const host = choose(end, "rez:fixed");
    const resolve = offer(host, "corp", (a) => a.type === "resolve_choice");
    if (kind === "host")
      host.corp.servers.find((s) => s.id === "rd")!.ice.reverse();
    else removeFromAllZones(host, candidates[0]!);
    const before = hashState(host);
    const result = applyAction(host, {
      matchId: host.matchId,
      side: "corp",
      actionId: resolve.actionId,
      clientKnownStateVersion: host.stateVersion,
      selectedChoices: {
        choiceId: host.pendingChoice!.choiceId,
        selectedOptionIds: ["card_" + candidates[0]],
      },
    });
    expect(result.ok).toBe(false);
    expect(hashState(host)).toBe(before);
  },
);

it("finishes a single free rez without opening an empty Archives choice", () => {
  const { state, end, rd } = scrapEaterAtTurnEnd(1, true);
  const done = choose(end, "rez:fixed");
  expect(done.cardInstances[rd]?.rezzed).toBe(true);
  expect(done.pendingChoice).toBeUndefined();
  expect(done.activeSide).toBe("corp");
  assertReplay(state, done);
});

it("requires a real successful HQ run and binds both same-title offers to separate positions", () => {
  const absent = vibrations({ hq: false, credits: 30 });
  expect(offers(absent.state, absent.source)).toEqual([]);
  const f = vibrations({ credits: 30 });
  const targets = offers(f.state, f.source);
  expect(
    targets
      .filter((a) => a.payload?.targetCardDefinitionId === 1025)
      .map((a) => a.payload?.targetCardId)
      .sort(),
  ).toEqual([f.rd, f.archives].sort());
  expect(new Set(targets.map((a) => a.actionId)).size).toBe(targets.length);
  expect(targets.some((a) => a.payload?.targetCardId === f.concealed)).toBe(
    false,
  );
  expect(f.state.runnerTurnFlags?.successfulHqRunThisTurn).toBe(true);
});

it("charges printed cost plus target rez cost once, locks both rezzed copies, and permits independent free re-rezzes", () => {
  const f = vibrations();
  const choice = offers(f.state, f.source).find(
    (a) => a.payload?.targetCardId === f.rd,
  )!;
  // Source: Acid Wall rez 6, Sympathetic Vibrations play 1.
  expect(choice.costs).toEqual([{ clicks: 1, credits: 1 }, { credits: 6 }]);
  let s = apply(f.state, choice);
  expect(s.runner.credits).toBe(0);
  expect(s.runner.clicks).toBe(f.state.runner.clicks - 1);
  expect(s.cardInstances[f.rd]?.rezzed).toBe(false);
  expect(s.cardInstances[f.archives]?.rezzed).toBe(false);
  expect(s.cardInstances[f.other]?.rezzed).toBe(true);
  for (const id of [f.rd, f.archives])
    expect(isTurnDerezLocked(s, id)).toBe(true);
  expect(isTurnDerezLocked(s, f.concealed)).toBe(false);
  // Runner runs on the affected fort; the unrelated concealed same-title ICE may
  // be rezzed but neither derezzed copy can be rezzed before turn end.
  s = apply(
    s,
    offer(
      s,
      "runner",
      (a) => a.type === "start_run" && a.payload?.serverId === "rd",
    ),
  );
  expect(
    getLegalActions(s, "corp").some(
      (a) => a.type === "rez_ice" && a.source === f.concealed,
    ),
  ).toBe(true);
  for (let i = 0; i < 16 && s.run; i++) {
    const actions = getLegalActions(s, s.pendingChoice?.side ?? s.activeSide);
    expect(
      actions.some(
        (a) => a.type === "rez_ice" && [f.rd, f.archives].includes(a.source),
      ),
    ).toBe(false);
    s = apply(
      s,
      actions.find((a) =>
        [
          "decline_rez",
          "continue_run",
          "access_card",
          "decline_trash",
          "steal_agenda",
        ].includes(a.type),
      )!,
    );
  }
  expect(s.run).toBeUndefined();
  s = apply(
    s,
    offer(s, "runner", (a) => a.type === "end_turn"),
  );
  const corpCreditsBefore = s.corp.credits;
  expect(s.pendingChoice?.side).toBe("corp");
  expect(
    s.pendingChoice?.options.find((o) => o.id === "rez:fixed")?.metadata
      ?.targetCardInstanceId,
  ).toBe(f.rd);
  s = choose(s, "rez:fixed");
  expect(s.cardInstances[f.rd]?.rezzed).toBe(true);
  expect(
    s.pendingChoice?.options.find((o) => o.id === "rez:fixed")?.metadata
      ?.targetCardInstanceId,
  ).toBe(f.archives);
  s = choose(s, "decline");
  expect(s.corp.credits).toBe(corpCreditsBefore);
  expect(s.cardInstances[f.archives]?.rezzed).toBe(false);
  expect(s.pendingChoice).toBeUndefined();
  expect(isTurnDerezLocked(s, f.archives)).toBe(false);
  assertReplay(f.state, s);
});

it("does not mutate state on a stale action when one credit is missing, and does not expose a concealed copy", () => {
  const f = vibrations();
  const a = offers(f.state, f.source).find(
    (offer) => offer.payload?.targetCardId === f.rd,
  )!;
  const low = structuredClone(f.state);
  --low.runner.credits;
  expect(
    offers(low, f.source).some((o) => o.payload?.targetCardId === f.rd),
  ).toBe(false);
  const digest = hashState(low);
  const rejected = applyAction(low, {
    matchId: low.matchId,
    side: "runner",
    actionId: a.actionId,
    clientKnownStateVersion: low.stateVersion,
  });
  expect(rejected.ok).toBe(false);
  expect(hashState(low)).toBe(digest);
  const played = apply(f.state, a);
  const rv = getPlayerView(played, "runner");
  expect(rv.servers.find(({ id }) => id === "rd")?.ice[2]?.known).toBe(false);
  expect(JSON.stringify(rv.publicEvents.slice(-1))).not.toContain(f.concealed);
});

it("does not round a zero-cost target up and rejects a stale or unrelated Corp choice without a side effect", () => {
  const f = vibrations({ credits: 1, zeroCostTarget: true });
  const targets = offers(f.state, f.source);
  expect(targets.map((o) => o.payload?.targetCardId)).toEqual([f.other]);
  expect(targets[0]?.costs).toEqual([
    { clicks: 1, credits: 1 },
    { credits: 0 },
  ]);
  const s = apply(f.state, targets[0]!);
  expect(s.runner.credits).toBe(0);
  expect(s.cardInstances[f.other]?.rezzed).toBe(false);
  expect(s.cardInstances[f.rd]?.rezzed).toBe(true);
  const end = apply(
    s,
    offer(s, "runner", (a) => a.type === "end_turn"),
  );
  const digest = hashState(end);
  const a = offer(
    end,
    "corp",
    (candidate) => candidate.type === "resolve_choice",
  );
  const stale = applyAction(end, {
    matchId: end.matchId,
    side: "corp",
    actionId: a.actionId,
    clientKnownStateVersion: end.stateVersion,
    selectedChoices: {
      choiceId: end.pendingChoice!.choiceId,
      selectedOptionIds: ["not_an_offered_target"],
    },
  });
  expect(stale.ok).toBe(false);
  expect(hashState(end)).toBe(digest);
  const after = choose(end, "rez:fixed");
  expect(after.cardInstances[f.other]?.rezzed).toBe(true);
  expect(after.corp.credits).toBe(end.corp.credits);
  assertReplay(f.state, after);
});
