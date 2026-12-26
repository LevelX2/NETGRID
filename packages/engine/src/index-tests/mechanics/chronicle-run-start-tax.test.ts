import { expect, it } from "vitest";
import {
  getLegalActions,
  getPlayerView,
  hashState,
  replayEvents,
} from "../../index";
import type { GameState } from "@netgrid/shared";
import {
  apply,
  fixture,
  placeCorpRoot,
  runnerDeck,
  strong,
} from "../../../../../tests/maintenance-window/front-money/fixture";
import {
  aubreyActivate,
  aubreyFixture,
  aubreyLaunch,
  driveAubreyRun,
} from "../../../../../tests/chrysalid-matrix/aubrey-apprentice-cowboy/fixture";
import { moveRunnerCardToGrip } from "../../test-fixtures/mechanic-smoke-fixtures";

function payments(before: GameState, after: GameState, amounts: number[]) {
  const steps = after.eventLog.slice(before.eventLog.length);
  const replay = replayEvents(before, steps);
  expect(replay.ok).toBe(true);
  expect(replay.actualFinalStateHash).toBe(hashState(after));
  for (const side of ["corp", "runner"] as const) {
    const events = getPlayerView(after, side).publicEvents.slice(-steps.length);
    expect(
      getPlayerView(replay.state, side).publicEvents.slice(-steps.length),
    ).toEqual(events);
    expect(
      events.flatMap((e) => e.publicPayload.runCreditPayments ?? []),
    ).toEqual(
      amounts.map((amount) => ({
        purpose: "startTax",
        amount,
        poolCredits: amount,
        hiddenHostedCredits: 0,
        reserves: [],
        causeDefinitionIds: Array(amount).fill(544),
      })),
    );
  }
}
it("charges each taxed Archives run separately from the price of Aubrey", () => {
  const f = aubreyFixture({ credits: 4, tax: true });
  const active = aubreyActivate(f);
  expect(active.runner.credits).toBe(2);
  const first = aubreyLaunch(active);
  expect(first.runner.credits).toBe(1);
  const second = aubreyLaunch(driveAubreyRun(first));
  expect(second.runner.credits).toBe(0);
  payments(f.state, driveAubreyRun(second), [1, 1]);
  for (const start of [first, second])
    expect(start.eventLog.at(-1)?.publicPayload.runCreditPayments).toHaveLength(
      1,
    );
});

it("separates the actual tax from income and the later loss despite a positive net balance", () => {
  const { state, source } = fixture(0);
  placeCorpRoot(state, 544, "hq");
  placeCorpRoot(state, 544, "rd", 1);
  placeCorpRoot(state, 30, "archives");
  state.runner.tags = 1;
  const offer = strong(state, source);
  expect(offer).not.toHaveProperty("runCreditPayments");
  const after = apply(state, offer);
  expect(after.runner.credits).toBe(1);
  expect(after.eventLog.at(-1)?.publicPayload).toMatchObject({
    runStartLossApplied: 1,
    runStartLossSourceDefinitionIds: "30",
    resolvedEffects: expect.arrayContaining([
      expect.objectContaining({
        kind: "lose_credits", reason: "start_of_run", amount: 1, side: "runner",
      }),
    ]),
  });
  payments(state, after, [2]);
});

it.each([false, true])(
  "reports the tax only after funding a run (prepaid %s)",
  (prepaid) => {
    const { state: s, source } = fixture(6, {
      ...runnerDeck,
      cards: [...runnerDeck.cards, { id: 191, quantity: 1 }],
    });
    const bank = moveRunnerCardToGrip(s, 191);
    const before = apply(
      s,
      getLegalActions(s, "runner").find(
        (a) => a.type === "install_card" && a.source === bank,
      )!,
    );
    before.runner.credits = prepaid ? 0 : 1;
    before.runner.clicks = 4;
    placeCorpRoot(before, 544, "hq");
    const offer = prepaid
      ? strong(before, source, "hq")
      : getLegalActions(before, "runner").find(
          (a) => a.type === "start_run" && a.payload?.serverId === "hq",
        )!;
    const pending = apply(before, offer);
    expect(pending.run).toBeUndefined();
    expect(
      pending.eventLog.at(-1)?.publicPayload.runCreditPayments,
    ).toBeUndefined();
    const support = apply(
      pending,
      getLegalActions(pending, "runner").find((a) => a.source === bank)!,
    );
    expect(
      support.eventLog.at(-1)?.publicPayload.runCreditPayments,
    ).toBeUndefined();
    const resume = getLegalActions(support, "runner").find(
      (a) => a.actionId === offer.actionId,
    )!;
    expect(resume).not.toHaveProperty("runCreditPayments");
    const started = apply(support, resume);
    expect(started.run?.attackedServerId).toBe("hq");
    expect(started.runner.credits).toBe(support.runner.credits - 1);
    payments(before, started, [1]);
  },
);

it.each([false, true])(
  "respects restricted Link credits at run start (tax %s)",
  (tax) => {
    const { state } = fixture(10, {
      ...runnerDeck,
      cards: [...runnerDeck.cards, { id: 1216, quantity: 1 }],
    });
    const link = moveRunnerCardToGrip(state, 1216);
    const before = apply(
      state,
      getLegalActions(state, "runner").find(
        (a) => a.type === "install_card" && a.source === link,
      )!,
    );
    if (tax) placeCorpRoot(before, 544, "hq");
    const after = apply(
      before,
      getLegalActions(before, "runner").find(
        (a) => a.type === "start_run" && a.payload?.serverId === "rd",
      )!,
    );
    expect(before.cardInstances[link]!.counters?.bit).toBe(2);
    expect(after.cardInstances[link]!.counters?.bit).toBe(2);
    expect(after.runner.credits).toBe(before.runner.credits - Number(tax));
    payments(before, after, tax ? [1] : []);
  },
);
