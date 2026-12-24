import { expect, it } from "vitest";
import {
  applyAction,
  getLegalActions,
  getPlayerView,
  hashState,
  replayEvents,
  validateGameState,
} from "../index";
import { apply, applyChoice } from "../test-fixtures/mechanic-smoke-fixtures";
import { SCORED_RUN_START_TAG_TOLL } from "../game/run/scored-run-start-tag-toll";
import {
  netMatrix,
  netMatrixFixture,
} from "../../../../tests/cards/net-matrix-technology/fixture";

type State = ReturnType<typeof netMatrixFixture>["state"];
const target = (a: ReturnType<typeof getLegalActions>[number]) =>
  a.type === "start_run" && a.payload?.serverId === "rd";
const start = (state: State) => apply(state, "runner", target);
function replay(s: State, out: State) {
  expect(
    replayEvents(s, out.eventLog.slice(s.eventLog.length)).actualFinalStateHash,
  ).toBe(hashState(out));
}
function newest(s: State) {
  return getPlayerView(s, "corp").publicEvents.at(-1)!.publicPayload;
}

it.each([
  [0, true],
  [2, false],
])("does not open a toll for %i tags/scored=%s", (tags, scored) => {
  const f = netMatrixFixture({ tags, scored, credits: 0 });
  const next = start(f.state);
  expect(next.pendingChoice).toBeUndefined();
  expect(next.run?.successful).toBe(true);
  expect(next.runner.credits).toBe(0);
  expect(next.runner.clicks).toBe(f.state.runner.clicks - 1);
  replay(f.state, next);
});

it("resolves two independent scored sources at four credits, then actual Brazen AI access and both its outcomes", () => {
  const f = netMatrixFixture({ copies: 2, tags: 2, credits: 4 });
  const first = start(f.state);
  expect(first.run?.successful).toBe(false);
  expect(first.pendingChoice).toMatchObject({
    source: SCORED_RUN_START_TAG_TOLL,
    sourceCardInstanceId: f.sources[0],
  });
  expect(newest(first)).toMatchObject({
    scoredRunStartTollStatus: "offered",
    scoredRunStartTollSourceDefinitionId: netMatrix,
    scoredRunStartTollOutstanding: 4,
  });
  const second = applyChoice(first, "runner", "pay");
  expect(second.pendingChoice?.sourceCardInstanceId).toBe(f.sources[1]);
  expect(second.runner.credits).toBe(2);
  expect(second.runner.clicks).toBe(3);
  const through = applyChoice(second, "runner", "pay");
  expect(through.runner.credits).toBe(0);
  expect(through.pendingChoice).toBeUndefined();
  expect(through.run?.successful).toBe(true);
  const access = apply(through, "runner", (a) => a.type === "access_card");
  expect(access.run?.accessedCardId).toBe(f.brazenId);
  const declined = apply(access, "runner", (a) => a.type === "decline_trash");
  expect(declined.runner.credits).toBe(5);
  expect(declined.corp.rd).toContain(f.brazenId);
  const stolen = apply(access, "runner", (a) => a.type === "steal_agenda");
  expect(stolen.runner.scoreArea).toContain(f.brazenId);
  expect(stolen.runner.credits).toBe(0);
  const stop = applyChoice(first, "runner", "end");
  expect(stop.run).toBeUndefined();
  expect(stop.runner.credits).toBe(4);
  expect(stop.runner.clicks).toBe(3);
  expect(stop.runner.scoreArea).not.toContain(f.brazenId);
  expect(newest(stop)).toMatchObject({
    scoredRunStartTollStatus: "ended",
    scoredRunStartTollCreditsPaid: 0,
  });
  for (const state of [declined, stolen, stop]) {
    expect(validateGameState(state).ok).toBe(true);
    replay(f.state, state);
  }
  const firstOld = getLegalActions(first, "runner").find(
    (a) => a.type === "resolve_choice",
  )!;
  expect(
    applyAction(second, {
      matchId: second.matchId,
      side: "runner",
      clientKnownStateVersion: first.stateVersion,
      actionId: firstOld.actionId,
      idempotencyKey: "c006-stale-queue",
      selectedChoices: {
        choiceId: first.pendingChoice!.choiceId,
        selectedOptionIds: ["pay"],
      },
    }).ok,
  ).toBe(false);
});

it("allows paying the first toll but refuses a stale or underfunded second payment, preserving the spent credit", () => {
  const f = netMatrixFixture({ copies: 2, tags: 2, credits: 3 });
  const first = start(f.state);
  expect(
    first.pendingChoice?.options.find((o) => o.id === "pay")?.metadata
      ?.optionKind,
  ).toBe("scored_toll_pay_insufficient_for_remaining");
  const second = applyChoice(first, "runner", "pay");
  expect(second.runner.credits).toBe(1);
  expect(second.pendingChoice?.options.map((o) => o.id)).toEqual(["end"]);
  const out = applyChoice(second, "runner", "end");
  expect(out.run).toBeUndefined();
  expect(out.runner.credits).toBe(1);
  expect(out.runner.clicks).toBe(3);
  replay(f.state, out);
});

it("uses actual run-only bad publicity credits and applies the toll to a card-created Hit on R&D run", () => {
  const f = netMatrixFixture({
    event: true,
    tags: 2,
    credits: 3,
    badPublicity: 2,
  });
  const event = getLegalActions(f.state, "runner").find(
    (a) => a.type === "play_event" && a.source === f.eventId,
  )!;
  expect(event).toBeDefined();
  const entry = apply(f.state, "runner", (a) => a.actionId === event.actionId);
  expect(entry.run?.attackedServerId).toBe("rd");
  expect(entry.pendingChoice?.source).toBe(SCORED_RUN_START_TAG_TOLL);
  expect(entry.run?.badPublicityCredits).toBe(2);
  const paid = applyChoice(entry, "runner", "pay");
  expect(paid.runner.credits).toBe(entry.runner.credits);
  expect(paid.run?.badPublicityCredits).toBe(0);
  expect(paid.run?.successful).toBe(true);
  const abort = applyChoice(entry, "runner", "end");
  expect(abort.run).toBeUndefined();
  expect(abort.runner.heap).toContain(f.eventId);
  replay(f.state, paid);
  replay(f.state, abort);
});

it.each([2, 3])(
  "pays Newsgroup Taunting upfront before offering the extra scored toll at %i credits",
  (credits) => {
    const f = netMatrixFixture({ tags: 2, credits, loss: true });
    const line = getLegalActions(f.state, "runner").find(target)!;
    expect(line.costs).toEqual([{ clicks: 1, credits: 1 }]);
    expect(line.payload).toMatchObject({
      scoredRunStartTollForecastCredits: 2,
      scoredRunStartTollForecastUnpayable: credits === 2,
    });
    const pending = start(f.state);
    expect(pending.runner.credits).toBe(credits - 1);
    expect(pending.pendingChoice?.options.map((o) => o.id)).toEqual(
      credits === 3 ? ["pay", "end"] : ["end"],
    );
    const out = applyChoice(pending, "runner", credits === 3 ? "pay" : "end");
    expect(out.runner.credits).toBe(credits === 3 ? 0 : 1);
    if (credits === 3) expect(out.run?.successful).toBe(true);
    else expect(out.run).toBeUndefined();
    replay(f.state, out);
  },
);

it("recalculates tags on a new run in the same turn after an actual tag removal", () => {
  const f = netMatrixFixture({ copies: 1, tags: 2, credits: 4 });
  const first = start(f.state);
  expect(first.pendingChoice?.options[0]?.metadata?.creditCost).toBe(2);
  const ended = applyChoice(first, "runner", "end");
  const cleaned = apply(ended, "runner", (a) => a.type === "remove_tag");
  expect(cleaned.runner.tags).toBe(1);
  const next = start(cleaned);
  expect(next.pendingChoice?.options[0]?.metadata?.creditCost).toBe(1);
  const paid = applyChoice(next, "runner", "pay");
  expect(paid.run?.successful).toBe(true);
  expect(paid.runner.credits).toBe(1);
  replay(f.state, paid);
});
