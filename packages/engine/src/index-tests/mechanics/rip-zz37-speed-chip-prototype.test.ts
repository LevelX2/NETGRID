import { expect, it } from "vitest";
import {
  getLegalActions,
  getPlayerView,
  hashState,
  replayEvents,
} from "../../index";
import {
  apply,
  cardCounterAmount,
  toCorpTurnFromRunnerMain,
  applyChoices,
} from "../../test-fixtures/mechanic-smoke-fixtures";
import {
  zz37,
  zz37Encounter,
  zz37InstallFixture,
} from "../../../../../tests/cards/zz37-speed-chip-prototype/fixture";
function breakEnd(f: ReturnType<typeof zz37Encounter>) {
  return apply(
    f.encounter,
    "runner",
    (a) =>
      a.source === f.breaker &&
      a.type === "break_subroutine" &&
      a.payload?.subroutineIndex === 1,
  );
}
it("installs for zero, grants one general credit and a separate hosted Killer-only bit", () => {
  const f = zz37InstallFixture();
  const next = f.install();
  const offer = getLegalActions(f.state, "runner").find((a) => a.type === "install_card" && a.source === f.prototype)!;
  expect(offer.costs.reduce((sum, c) => sum + (c.credits ?? 0), 0)).toBe(0);
  expect(next.runner.clicks).toBe(f.state.runner.clicks - 1);
  expect(next.runner.credits).toBe(f.state.runner.credits + 1);
  expect(cardCounterAmount(next, f.prototype, "bit")).toBe(1);
  expect(next.runner.rig.hardware).toContain(f.prototype);
  expect(
    replayEvents(f.state, next.eventLog.slice(f.state.eventLog.length))
      .actualFinalStateHash,
  ).toBe(hashState(next));
});
it("uses the bit for a Killer and replenishes it at the next start of the Runner turn, not before", () => {
  const f = zz37Encounter();
  const next = breakEnd(f);
  expect(next.runner.credits).toBe(0);
  expect(cardCounterAmount(next, f.chip, "bit")).toBe(0);
  expect(next.runner.rig.hardware).toContain(f.chip);
  for (const side of ["corp", "runner"] as const)
    expect(
      getPlayerView(next, side).publicEvents.at(-1)!.publicPayload,
    ).toMatchObject({
      breakerCreditSourceDefinitionIds: String(zz37),
      breakerCreditSourceAmounts: "1",
      breakerPoolCreditsPaid: 1,
    });
  let finished = next;
  for (let i = 0; i < 20 && finished.run; i++) {
    const a = ["jack_out", "decline_trash", "access_card", "continue_run"]
      .map((type) =>
        getLegalActions(finished, "runner").find((x) => x.type === type),
      )
      .find(Boolean);
    if (!a) throw Error("run did not end");
    finished = apply(finished, "runner", (x) => x.actionId === a.actionId);
  }
  expect(cardCounterAmount(finished, f.chip, "bit")).toBe(0);
  const corp = toCorpTurnFromRunnerMain(finished);
  expect(cardCounterAmount(corp, f.chip, "bit")).toBe(0);
  let refreshed = apply(corp, "corp", (a) => a.type === "end_turn");
  while (refreshed.pendingChoice?.source === "discard_phase") {
    const choice = refreshed.pendingChoice;
    refreshed = applyChoices(
      refreshed,
      choice.side,
      choice.options.slice(0, choice.minSelections).map((o) => o.id),
    );
  }
  expect(cardCounterAmount(refreshed, f.chip, "bit")).toBe(1);
});
it("does not fund a decoder and trashes both local prototypes only when an installed breaker actually leaves", () => {
  const d = zz37Encounter({ decoder: true });
  const decoder = structuredClone(d.encounter);
  decoder.runner.credits = 0;
  expect(
    getLegalActions(decoder, "runner").some(
      (a) =>
        a.source === d.breaker &&
        ["break_subroutine", "pump_breaker"].includes(a.type),
    ),
  ).toBe(false);
  expect(cardCounterAmount(decoder, d.chip, "bit")).toBe(1);
  const f = zz37Encounter({ returning: true, pair: true });
  const next = breakEnd(f);
  expect(next.runner.grip).toContain(f.breaker);
  expect(next.runner.heap).toEqual(expect.arrayContaining([f.chip, f.paired]));
  expect(
    getPlayerView(next, "corp")
      .publicEvents.at(-1)!
      .publicPayload.resolvedEffects?.filter(
        (e) => e.reason === "another_runner_installation_left_play",
      )
      .some((e) => e.cardDefinitionId === zz37),
  ).toBe(true);
});
