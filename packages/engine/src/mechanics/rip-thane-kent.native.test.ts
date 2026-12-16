import {
  applyAction,
  getLegalActions,
  getPlayerView,
  hashState,
  replayEvents,
} from "../index";
import {
  apply,
  toCorpTurnFromRunnerMain,
} from "../test-fixtures/mechanic-smoke-fixtures";
import {
  handDefinitions,
  thaneFixture,
  thaneId,
} from "../../../../tests/cards/thane-kent/fixture";
import { hitOnRdId } from "../../../../tests/cards/cyberpunk-breach/fixture";
import { expect, it } from "vitest";

it.each([
  ["odd", 5, 3],
  ["even", 2, 1],
  ["zero", 0, 0],
  ["nonhardware", 5, 0],
] as const)(
  "uses the printed price and pays only for hardware (%s)",
  (key, price, reward) => {
    const f = thaneFixture({
      seed: `thane-${key}`,
      hardwired: true,
      credits: 3,
    });
    expect(f.state.runner.credits).toBe(3);
    const grip = f.hand[key];
    if (key === "odd") {
      const under = getLegalActions(f.state, "runner").find(
        (a) => a.type === "install_card" && a.source === grip,
      )!;
      expect(under.costs.reduce((n, c) => n + (c.credits ?? 0), 0)).toBe(3);
    }
    const quote = getLegalActions(f.state, "runner").find(
      (a) => a.payload?.salvageDiscardId === grip,
    )!;
    expect(quote.payload).toMatchObject({
      salvageDiscardPrintedPrice: price,
      salvageRewardCredits: reward,
    });
    expect(
      getLegalActions(f.state, "corp").some(
        (a) => a.payload?.salvageDiscardId === grip,
      ),
    ).toBe(false);
    const result = apply(
      f.state,
      "runner",
      (a) => a.actionId === quote.actionId,
    );
    expect(result.runner.credits).toBe(3 + reward);
    expect(result.runner.clicks).toBe(f.state.runner.clicks - 1);
    expect(result.runner.heap).toContain(grip);
    expect(result.runner.grip).not.toContain(grip);
    expect(result.runner.grip).toContain(f.hand.duplicate);
    expect(
      applyAction(result, {
        matchId: result.matchId,
        side: "runner",
        actionId: quote.actionId,
        clientKnownStateVersion: f.state.stateVersion,
        idempotencyKey: "thane-stale",
      }).ok,
    ).toBe(false);
    for (const side of ["corp", "runner"] as const) {
      const last = getPlayerView(result, side).publicEvents.at(-1)!;
      expect(last.publicPayload).toMatchObject({
        sourceDefinitionId: thaneId,
        salvageResolved: true,
        salvageDiscardDefinitionId: handDefinitions[key],
        salvageRewardCredits: reward,
        salvageCreditsAfter: 3 + reward,
      });
      expect(JSON.stringify(last)).not.toContain(f.hand.duplicate);
    }
    expect(
      replayEvents(f.state, result.eventLog.slice(f.state.eventLog.length))
        .actualFinalStateHash,
    ).toBe(hashState(result));
  },
);

it("gives Hit on R&D a real Tech extra access, lost after the Corp returns Thane by paying exactly five", () => {
  const f = thaneFixture({
    seed: "thane-real-tech-rd",
    targets: [493, 529, 102],
  });
  function hit(initial: typeof f.state, extra: number) {
    const expected = initial.corp.rd.slice(0, 1 + extra);
    let s = apply(
      initial,
      "runner",
      (a) => a.type === "play_event" && a.source === f.source,
    );
    for (let i = 0; i < 14 && !s.run?.breach; ++i)
      s = apply(
        s,
        s.activeSide,
        (a) => a.type === "continue_run" || a.type === "decline_rez",
      );
    expect(s.run?.cyberpunkBreach).toMatchObject({
      sourceDefinitionId: hitOnRdId,
      accessBonus: extra,
      freeTrashesRemaining: 1,
    });
    expect(s.run?.breach?.queue.map((q) => q.cardInstanceId)).toEqual(expected);
    s = apply(s, "runner", (a) => a.type === "access_card");
    if (extra) {
      s = apply(s, "runner", (a) => a.type === "decline_trash");
      s = apply(s, "runner", (a) => a.type === "access_card");
    }
    const trash = getLegalActions(s, "runner").find(
      (a) =>
        a.type === "trash_accessed_card" &&
        a.payload?.cyberpunkBreachTrashSource === hitOnRdId,
    )!;
    expect(trash.costs).toEqual([]);
    s = apply(s, "runner", (a) => a.actionId === trash.actionId);
    expect(s.run).toBeUndefined();
    expect(s.corp.archives).toContain(expected[extra]);
    expect(s.runner.credits).toBe(initial.runner.credits);
    expect(
      replayEvents(initial, s.eventLog.slice(initial.eventLog.length))
        .actualFinalStateHash,
    ).toBe(hashState(s));
  }
  hit(f.state, 1);
  f.state.runner.maxHandSize = 20;
  const corp = toCorpTurnFromRunnerMain(f.state);
  const bounce = (a: ReturnType<typeof getLegalActions>[number]) =>
    a.source === f.thane &&
    a.payload?.abilityKind === "corp_return_installed_runner_resource";
  corp.corp.credits = 4;
  expect(getLegalActions(corp, "corp").some(bounce)).toBe(false);
  corp.corp.credits = 5;
  const returned = apply(corp, "corp", bounce);
  expect(returned.corp.credits).toBe(0);
  expect(returned.corp.clicks).toBe(corp.corp.clicks - 1);
  expect(returned.runner.grip).toContain(f.thane);
  expect(returned.runner.heap).not.toContain(f.thane);
  returned.corp.clicks = 0;
  returned.corp.maxHandSize = returned.corp.hq.length;
  const later = apply(returned, "corp", (a) => a.type === "end_turn");
  expect(
    getLegalActions(later, "runner").some(
      (a) => a.payload?.runnerDiscardHardwareSalvage === true,
    ),
  ).toBe(false);
  hit(later, 0);
});
