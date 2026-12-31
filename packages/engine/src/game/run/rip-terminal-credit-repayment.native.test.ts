import type { GameState } from "@netgrid/shared";
import { expect, it } from "vitest";
import {
  getLegalActions,
  getPlayerView,
  hashState,
  replayEvents,
  validateGameState,
} from "../../index";
import {
  terminalRepaymentFixture,
  terminalQueuedRewardFixture,
} from "../../../../../tests/cards/celeritine-auto-inject/terminal-repayment-fixture";

function verify(initial: GameState, result: GameState) {
  expect(validateGameState(result)).toEqual({ ok: true, errors: [] });
  const replay = replayEvents(initial, result.eventLog.slice(initial.eventLog.length));
  expect(replay.ok, replay.errors.join("\n")).toBe(true);
  expect(replay.actualFinalStateHash).toBe(hashState(result));
  expect(replay.state.randomCounter).toBe(result.randomCounter);
  expect(replay.state.randomDrawRecords).toEqual(result.randomDrawRecords);
  for (const side of ["corp", "runner"] as const) {
    const live = getPlayerView(result, side);
    const repeated = getPlayerView(replay.state, side);
    expect(
      repeated.publicEvents.filter((e) => e.stateVersionAfter > initial.stateVersion),
    ).toEqual(live.publicEvents.filter((e) => e.stateVersionAfter > initial.stateVersion));
    expect({ ...repeated, publicEvents: [] }).toEqual({ ...live, publicEvents: [] });
  }
}

it.each([
  ["booster", 1197, 6, 6],
  ["injector", 1277, 3, 3],
] as const)(
  "settles only the actual payment before the lethal %s hit",
  (kind, id, paid, balance) => {
    const { initial, first, ended } = terminalRepaymentFixture(kind);
    if (first) {
      expect(first.winner).toBeNull();
      expect(first.runner.credits).toBe(0);
      expect(first.eventLog.at(-1)?.publicPayload.runCreditRepayment?.entries).toEqual([
        { incident: 0, sourceDefinitionId: 1277, due: 3, paid: 3, meatDamage: null },
        { incident: 1, sourceDefinitionId: 1277, due: 3, paid: 3, meatDamage: null },
      ]);
    }
    expect(ended.winner).toBe("corp");
    expect(ended.runner.credits).toBe(balance);
    expect(ended.phase).toBe("game_over");
    expect(ended.timingPoint).toBe("game.checkpoint");
    expect(ended.activeSide).toBe("corp");
    expect(ended.pendingChoice).toBeUndefined();
    expect(ended.run).toBeUndefined();
    for (const side of ["corp", "runner"] as const) {
      expect(getLegalActions(ended, side)).toEqual([]);
      expect(getPlayerView(ended, side).publicEvents.at(-1)?.publicPayload).toMatchObject({
        runCreditRepayment: {
          entries: [
            {
              incident: 0,
              sourceDefinitionId: id,
              due: paid,
              paid,
              meatDamage: {
                amount: 1,
                cardsTrashed: 0,
                flatline: true,
                runnerGripBefore: 0,
                runnerGripAfter: 0,
              },
            },
          ],
        },
        damageAmount: 1,
        cardsTrashed: 0,
        flatline: true,
        runEndDamagePosition: "only",
        runnerCreditsAfter: balance,
      });
    }
    verify(initial, ended);
  },
);
it("does not begin repayment if a prior native core hit has already ended the game", () => {
  const { initial, ended } = terminalRepaymentFixture("core");
  expect(ended.winner).toBe("corp");
  expect(ended.runner.credits).toBe(6);
  expect(ended.run).toBeUndefined();
  expect(ended.pendingChoice).toBeUndefined();
  for (const side of ["corp", "runner"] as const) {
    const p = getPlayerView(ended, side).publicEvents.at(-1)?.publicPayload;
    expect(p?.runCreditRepayment).toBeUndefined();
    expect(p?.runEndCoreDamage).toMatchObject({
      sourceDefinitionId: 310,
      amount: 1,
      flatline: true,
      cardsTrashed: 0,
    });
    expect(getLegalActions(ended, side)).toEqual([]);
  }
  verify(initial, ended);
});

it("keeps a completed nonlethal repayment before the next lethal source, then stops", () => {
  const { initial, first, ended } = terminalRepaymentFixture("later");
  expect(first?.winner).toBeNull();
  expect(first?.runner.credits).toBe(0);
  expect(ended.winner).toBe("corp");
  expect(ended.runner.credits).toBe(3);
  expect(ended.run).toBeUndefined();
  expect(ended.pendingChoice).toBeUndefined();
  expect(ended.randomCounter).toBe(first!.randomCounter + 1);
  for (const side of ["corp", "runner"] as const) {
    const p = getPlayerView(ended, side).publicEvents.at(-1)?.publicPayload;
    expect(p?.runCreditRepayment?.entries).toEqual([
      {
        incident: 0,
        sourceDefinitionId: 1197,
        due: 6,
        paid: 6,
        meatDamage: {
          amount: 1,
          cardsTrashed: 1,
          flatline: false,
          runnerGripBefore: 1,
          runnerGripAfter: 0,
        },
      },
      {
        incident: 1,
        sourceDefinitionId: 1277,
        due: 3,
        paid: 3,
        meatDamage: {
          amount: 1,
          cardsTrashed: 0,
          flatline: true,
          runnerGripBefore: 0,
          runnerGripAfter: 0,
        },
      },
    ]);
    expect(p).toMatchObject({
      damageAmount: 2,
      cardsTrashed: 1,
      flatline: true,
      runnerCreditsAfter: 3,
      runEndDamagePosition: "only",
    });
    expect(getLegalActions(ended, side)).toEqual([]);
  }
  verify(initial, ended);
});

it("does not grant a still-queued unsuccessful-run reward after lethal repayment", () => {
  const { initial, run, ended } = terminalQueuedRewardFixture();
  expect(run.pendingChoice?.options.map((o) => o.id)).toEqual(["pay", "end"]);
  const before = run.corp.credits;
  expect(ended.winner).toBe("corp");
  expect(ended.runner.credits).toBe(6);
  expect(ended.corp.credits).toBe(before);
  expect(ended.pendingRunEndCreditRewards).toBeUndefined();
  expect(ended.pendingChoice).toBeUndefined();
  for (const side of ["corp", "runner"] as const) {
    const p = getPlayerView(ended, side).publicEvents.at(-1)?.publicPayload;
    expect(p?.unsuccessfulRunCorpCreditBonus).toBeUndefined();
    expect(
      p?.resolvedEffects?.some(
        (e) => e.sourceDefinitionId === 583 && e.kind === "gain_credits",
      ),
    ).not.toBe(true);
    expect(getLegalActions(ended, side)).toEqual([]);
  }
  verify(initial, ended);
});
