import { expect, it } from "vitest";
import {
  applyAction,
  getLegalActions,
  getPlayerView,
  replayEvents,
  hashState,
} from "../../index";
import {
  apply,
  applyChoice,
  applyChoices,
} from "../../test-fixtures/mechanic-smoke-fixtures";
import {
  chuckFixture,
  chuckLie,
} from "../../../../../tests/cards/chuck-lie/fixture";
function begin(f: ReturnType<typeof chuckFixture>) {
  f.state.corp.clicks = 0;
  return apply(f.state, "corp", (a) => a.type === "end_turn");
}
it.each([
  [1, 4, 1],
  [2, 4, 2],
  [3, 1, 1],
  [2, 0, 0],
  [0, 4, 0],
])(
  "shows %s copy/copies from an HQ capped at %s; only the Runner sees the %s exact chosen cards",
  (copies, limit, count) => {
    const f = chuckFixture({ copies, limit });
    expect(f.state.pendingChoice).toBeUndefined();
    const next = begin(f);
    if (!count) {
      expect(next.pendingChoice).toBeUndefined();
      expect(getPlayerView(next, "runner").pendingChoice).toBeUndefined();
      expect(next.corp.hq).toEqual(f.state.corp.hq);
      return;
    }
    expect(next.pendingChoice).toMatchObject({
      side: "corp",
      minSelections: count,
      maxSelections: count,
    });
    expect(getPlayerView(next, "runner").pendingChoice).toBeUndefined();
    const chosen = f.state.corp.hq.slice(0, count);
    expect(next.pendingChoice?.options.filter((o) => o.selectable !== false).map((o) => o.value).sort()).toEqual([...f.state.corp.hq].sort());
    const viewing = applyChoices(
      next,
      "corp",
      chosen.map((id) => `card_${id}`),
    );
    expect(getPlayerView(viewing, "corp").pendingChoice).toBeUndefined();
    const opts = getPlayerView(viewing, "runner").pendingChoice?.options;
    expect(
      opts?.filter((o) => o.selectable === false).map((o) => o.value),
    ).toEqual(chosen.map((_, i) => "inspection-" + (i + 1)));
    for (const id of chosen) expect(JSON.stringify(opts)).not.toContain(id);
    expect(opts?.find((o) => o.id === "done")).toBeDefined();
    expect(viewing.corp.hq).toEqual(f.state.corp.hq);
    expect(viewing.randomCounter).toBe(f.state.randomCounter);
    for (const side of ["corp", "runner"] as const) {
      const event = getPlayerView(viewing, side).publicEvents.at(-1);
      expect(event?.publicPayload).toMatchObject({
        sourceDefinitionId: chuckLie,
        runnerInspectionCount: count,
        runnerInspectionStatus: "shown",
      });
      for (const id of chosen) expect(JSON.stringify(event)).not.toContain(id);
    }
    const done = applyChoice(viewing, "runner", "done");
    expect(done.pendingChoice).toBeUndefined();
    expect(
      replayEvents(f.state, done.eventLog.slice(f.state.eventLog.length))
        .actualFinalStateHash,
    ).toBe(hashState(done));
  },
);
it("rejects duplicate IDs and only grants the remaining copy its disclosure after the paid trash", () => {
  const f = chuckFixture();
  const trash = getLegalActions(f.state, "corp").find(
    (a) => a.source === f.chuckIds[1] && a.type === "trigger_ability",
  )!;
  expect(trash.costs).toEqual([{ clicks: 1, credits: 1 }]);
  const paid = apply(f.state, "corp", (a) => a.actionId === trash.actionId);
  expect(paid.runner.heap).toContain(f.chuckIds[1]);
  expect(paid.corp.credits).toBe(f.state.corp.credits - 1);
  const next = begin({ ...f, state: paid });
  expect(next.pendingChoice?.minSelections).toBe(1);
  const first = begin(chuckFixture());
  const option = first.pendingChoice!.options[0]!;
  const a = getLegalActions(first, "corp").find(
    (a) => a.type === "resolve_choice",
  )!;
  expect(
    applyAction(first, {
      matchId: first.matchId,
      side: "corp",
      actionId: a.actionId,
      clientKnownStateVersion: first.stateVersion,
      idempotencyKey: "chuck-duplicate",
      selectedChoices: {
        choiceId: first.pendingChoice!.choiceId,
        selectedOptionIds: [option.id, option.id],
      },
    }).ok,
  ).toBe(false);
});
it("opens Chuck and Blackball in the same ordered turn-start and resumes income after the private acknowledgment", () => {
  const f = chuckFixture({ blackball: true });
  const ordering = begin(f);
  expect(ordering.pendingChoice?.source.startsWith("runner_start.order:")).toBe(
    true,
  );
  const option = ordering.pendingChoice!.options.find(
    (o) => o.value === f.chuckIds[0],
  )!;
  const on = applyChoice(ordering, "runner", option.id);
  expect(on.pendingChoice?.side).toBe("corp");
  const viewing = applyChoices(
    on,
    "corp",
    f.state.corp.hq.slice(0, 2).map((id) => `card_${id}`),
  );
  const done = applyChoice(viewing, "runner", "done");
  expect(done.pendingChoice).toBeUndefined();
  expect(done.runner.credits - f.state.runner.credits).toBe(2);
});
