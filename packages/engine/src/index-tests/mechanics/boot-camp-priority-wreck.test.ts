import type { GameState } from "@netgrid/shared";
import { describe, expect, it } from "vitest";
import { getPlayerView, hashState, replayEvents, validateGameState } from "../../index";
import { applyChoice } from "../../test-fixtures/mechanic-smoke-fixtures";
import { prepareBootCampWreck } from "../../test-fixtures/boot-camp-priority-wreck-fixture";
import { executeCreditLoss } from "../../ability-engine/credit-loss";
import { credits } from "../../game/state/economy-mutation";

function checkReplay(initial: GameState, ended: GameState) {
  expect(validateGameState(ended)).toEqual({ ok: true, errors: [] });
  const replay = replayEvents(initial, ended.eventLog.slice(initial.eventLog.length));
  expect(replay.ok, replay.errors.join("\n")).toBe(true);
  expect(replay.actualFinalStateHash).toBe(hashState(ended));
  expect(replay.state.randomCounter).toBe(ended.randomCounter);
  expect(replay.state.randomDrawRecords).toEqual(ended.randomDrawRecords);
  for (const side of ["corp", "runner"] as const) {
    const replayView = getPlayerView(replay.state, side);
    const liveView = getPlayerView(ended, side);
    expect(
      replayView.publicEvents.filter((e) => e.stateVersionAfter > initial.stateVersion),
    ).toEqual(liveView.publicEvents.filter((e) => e.stateVersionAfter > initial.stateVersion));
    expect({ ...replayView, publicEvents: [] }).toEqual({ ...liveView, publicEvents: [] });
  }
}

function checkOutcome(
  choice: GameState,
  ended: GameState,
  paid: number,
  lost: number,
  returned: number,
  final: number,
) {
  expect(ended.corp.credits).toBe(final);
  expect(ended.runner.credits).toBe(choice.runner.credits - paid);
  expect(ended.run).toBeUndefined();
  expect(ended.corp.hq).toEqual(choice.corp.hq);
  for (const side of ["corp", "runner"] as const) {
    const view = getPlayerView(ended, side);
    expect(view.publicEvents.at(-1)?.publicPayload).toMatchObject({
      sourceDefinitionId: 317,
      runnerPaidAmount: paid,
      corpLostCredits: lost,
      corpTemporaryRunCreditsReturned: returned,
      corpTemporaryRunCreditsRemaining: 0,
      corpCreditsAfter: final,
    });
    expect(side === "corp" ? view.own.credits : view.opponent.credits).toBe(final);
  }
  expect(choice.corp.credits - lost - returned).toBe(final);
}

describe("Priority Wreck forced loss of Boot Camp run credits", () => {
  // All six amounts branch from this exact same native open choice.
  const baseline = prepareBootCampWreck();
  const baselineHash = hashState(baseline.choice);
  it.each([
    [0, 0, 2, 3],
    [1, 1, 2, 2],
    [3, 3, 2, 0],
    [4, 4, 1, 0],
    [5, 5, 0, 0],
    [6, 5, 0, 0],
  ])("pays %i, loses %i, returns %i and leaves %i", (paid, lost, returned, final) => {
    const { initial, grant, choice } = baseline;
    expect(hashState(choice)).toBe(baselineHash);
    expect(grant.corp.credits).toBe(5);
    expect(grant.run?.corpRunTemporaryCredits?.remaining).toBe(2);
    expect(choice.corp.credits).toBe(5);
    expect(choice.run?.corpRunTemporaryCredits?.remaining).toBe(2);
    expect(grant.randomCounter).toBe(initial.randomCounter + 1);
    const discarded = grant.corp.archives.find((id) => !initial.corp.archives.includes(id));
    expect(discarded).toBeDefined();
    expect(initial.corp.hq).toContain(discarded);
    expect(grant.corp.hq).not.toContain(discarded);
    expect(JSON.stringify(grant.eventLog.at(-1)?.publicPayload)).not.toContain(discarded!);
    expect(JSON.stringify(getPlayerView(grant, "runner"))).not.toContain(discarded!);
    const ended = applyChoice(choice, "runner", `pay_${paid}`);
    checkOutcome(choice, ended, paid, lost, returned, final);
    checkReplay(initial, ended);
    expect(hashState(choice)).toBe(baselineHash);
  });
  it("keeps the random HQ discard private through the public refund and replay", () => {
    const { initial, grant, choice } = baseline;
    const discarded = grant.corp.archives.find((id) => !initial.corp.archives.includes(id))!;
    const other = initial.corp.hq.find(
      (id) =>
        initial.cardInstances[id]!.definitionId !==
        initial.cardInstances[discarded]!.definitionId,
    )!;
    expect(other).toBeDefined();
    const twin = prepareBootCampWreck({ swapHidden: [discarded, other] });
    expect(twin.grant.corp.archives).toContain(other);
    expect(twin.grant.corp.archives).not.toContain(discarded);
    const original = applyChoice(choice, "runner", "pay_4");
    const result = applyChoice(twin.choice, "runner", "pay_4");
    expect(getPlayerView(twin.grant, "runner")).toEqual(getPlayerView(grant, "runner"));
    expect(getPlayerView(result, "runner")).toEqual(getPlayerView(original, "runner"));
    checkReplay(twin.initial, result);
  });
  it("uses the actual remaining run portion after a native one-credit voluntary rez", () => {
    const { initial, grant, afterRez, choice } = prepareBootCampWreck({ partialSpend: true });
    expect(grant.run?.corpRunTemporaryCredits?.remaining).toBe(2);
    expect(afterRez.corp.credits).toBe(4);
    expect(afterRez.run?.corpRunTemporaryCredits?.remaining).toBe(1);
    const ended = applyChoice(choice, "runner", "pay_4");
    checkOutcome(choice, ended, 4, 4, 0, 0);
    checkReplay(initial, ended);
  });
  it.each([
    [1, 1, 2, 2],
    [6, 5, 0, 0],
  ])(
    "recovers actual pool loss on payment %i, not unused return or Runner overpayment",
    (paid, lost, returned, final) => {
      const { initial, choice, recovery } = prepareBootCampWreck({ recovery: true });
      const ended = applyChoice(choice, "runner", `pay_${paid}`);
      checkOutcome(choice, ended, paid, lost, returned, final);
      expect(ended.cardInstances[recovery!]!.counters?.bit).toBe(2 + lost);
      for (const side of ["corp", "runner"] as const)
        expect(
          getPlayerView(ended, side).publicEvents.at(-1)?.publicPayload.resolvedEffects,
        ).toContainEqual(
          expect.objectContaining({
            kind: "add_hosted_credits",
            amount: lost,
            sourceDefinitionId: 1016,
          }),
        );
      checkReplay(initial, ended);
    },
  );
  it("books loss immediately and later ordinary gain never revives the spent run part", () => {
    // Explicit isolated owner-level control: arrange a mid-run loss then a normal gain.
    // The Wreck choice itself always ends the run, so it cannot produce this ordering.
    const { choice, wreck } = prepareBootCampWreck();
    const checkpoint = structuredClone(choice);
    const cause = {
      kind: "card_effect",
      controller: "runner",
      sourceDefinitionId: 317,
      sourceCardId: wreck,
    } as const;
    expect(executeCreditLoss(checkpoint, "corp", 0, cause, undefined).amount).toBe(0);
    expect(checkpoint.run?.corpRunTemporaryCredits?.remaining).toBe(2);
    expect(executeCreditLoss(checkpoint, "corp", 3, cause, undefined).amount).toBe(3);
    expect(checkpoint.corp.credits).toBe(2);
    expect(checkpoint.run?.corpRunTemporaryCredits?.remaining).toBe(2);
    expect(executeCreditLoss(checkpoint, "corp", 1, cause, undefined).amount).toBe(1);
    expect(checkpoint.corp.credits).toBe(1);
    expect(checkpoint.run?.corpRunTemporaryCredits?.remaining).toBe(1);
    expect(executeCreditLoss(checkpoint, "corp", 1, cause, undefined).amount).toBe(1);
    expect(checkpoint.corp.credits).toBe(0);
    expect(checkpoint.run?.corpRunTemporaryCredits?.remaining).toBe(0);
    credits(checkpoint, "corp", 3);
    expect(checkpoint.corp.credits).toBe(3);
    expect(checkpoint.run?.corpRunTemporaryCredits?.remaining).toBe(0);
    const ended = applyChoice(checkpoint, "runner", "pay_0");
    checkOutcome(checkpoint, ended, 0, 0, 0, 3);
    checkReplay(checkpoint, ended);
  });
});
