import {
  createGameAfterSetup,
  getPlayerView,
  hashState,
  replayEvents,
  validateGameState,
} from "@netgrid/engine";
import { DEMO_DECKS, type GameState } from "@netgrid/shared";
import { expect, it } from "vitest";
import {
  apply,
  applyChoice,
  putCorpCardOnTopOfRd,
  toRunnerTurn,
} from "../../../engine/src/test-fixtures/mechanic-smoke-fixtures";
import { wuFixture } from "../../../../tests/cards/wu/fixture";
import { nativeInput } from "../../../../tests/maintenance-window/final-support/fixture";

// Controlled alternatives before the run. Only the order changes, never the
// card population, random draws or actions leading up to the observation.
function swap(state: GameState, a: number, b: number) {
  const other = structuredClone(state);
  const rd = other.corp.rd;
  [rd[a], rd[b]] = [rd[b]!, rd[a]!];
  return other;
}

function history(start: GameState, ...steps: GameState[]) {
  const end = steps.at(-1)!;
  expect(validateGameState(start).errors).toEqual([]);
  expect(validateGameState(end).errors).toEqual([]);
  const replay = replayEvents(start, end.eventLog.slice(start.eventLog.length));
  expect(replay.ok).toBe(true);
  expect(replay.actualFinalStateHash).toBe(hashState(end));
  const states = [start, ...steps];
  return {
    corp: states.map((s) => getPlayerView(s, "corp")),
    runner: states.map((s) => getPlayerView(s, "runner")),
    random: states.map((s) => [
      s.randomCounter,
      s.randomDrawRecords,
      s.aiTurnPlanRandomCounter,
      s.aiTurnPlanRandomDrawRecords,
    ]),
  };
}

function position() {
  const top = [521, 432, 520]; // Original access, rejected replacement, second asset.
  const deck = DEMO_DECKS.demo_corp_001;
  const state = toRunnerTurn(
    createGameAfterSetup({
      seed: "meister-rd-access",
      corpDeck: {
        ...deck,
        cards: [...deck.cards, ...top.map((id) => ({ id, quantity: 1 }))],
      },
      runnerDeck: DEMO_DECKS.demo_runner_001,
    }),
  );
  for (const id of top.reverse()) putCorpCardOnTopOfRd(state, id);
  return state;
}

function access(start: GameState) {
  const run = apply(
    start,
    "runner",
    (a) => a.type === "start_run" && a.payload?.serverId === "rd",
  );
  const seen = apply(run, "runner", (a) => a.type === "access_card");
  expect(seen.corp.rd).toEqual(start.corp.rd);
  return { run, seen };
}

function leaveInRd(start: GameState) {
  const { run, seen } = access(start);
  const end = apply(seen, "runner", (a) => a.type === "decline_trash");
  expect(end.run).toBeUndefined();
  expect(end.corp.rd).toEqual(start.corp.rd);
  return { end, prefix: history(start, run, seen, end) };
}

it("rejects the historical 521/432 swap at the first Runner-only R&D observation", () => {
  const initial = position();
  const observe = (start: GameState) => {
    const { run, seen } = access(start);
    return history(start, run, seen);
  };
  const control = observe(initial);
  const changed = observe(swap(initial, 0, 1));
  expect(changed.random).toEqual(control.random);
  expect(changed.corp).toEqual(control.corp);
  expect(changed.runner).not.toEqual(control.runner);
  expect(changed.runner.slice(0, -1)).toEqual(control.runner.slice(0, -1));
  for (const [prefix, definitionId] of [
    [control, 521],
    [changed, 432],
  ] as const) {
    expect(prefix.runner.at(-1)?.run?.accessedCard).toMatchObject({
      known: true,
      definitionId,
    });
  }
});

it("retains a declined R&D access even when both runs end with the same visible board", () => {
  const initial = position();
  const control = leaveInRd(initial);
  const changed = leaveInRd(swap(initial, 0, 2));
  expect(changed.prefix.random).toEqual(control.prefix.random);
  expect(changed.prefix.corp).toEqual(control.prefix.corp);
  expect(changed.prefix.runner).not.toEqual(control.prefix.runner);
  const board = (s: GameState) =>
    getPlayerView(s, "runner", { publicEventLimit: 0 });
  expect(board(changed.end)).toEqual(board(control.end));
  const remembered = (s: GameState, side: "runner" | "corp") =>
    nativeInput(s, side).eventTail.find((e) => e.type === "access_card")
      ?.publicPayload.cardDefinitionId;
  expect(remembered(control.end, "runner")).toBe(521);
  expect(remembered(changed.end, "runner")).toBe(520);
  expect(remembered(control.end, "corp")).toBeUndefined();
  expect(remembered(changed.end, "corp")).toBeUndefined();
});

it("accepts a real swap below the accessed card through the next decision", () => {
  const initial = position();
  const control = leaveInRd(initial);
  const changed = leaveInRd(swap(initial, 1, 2));
  expect(changed.end.corp.rd).not.toEqual(control.end.corp.rd);
  expect(changed.prefix).toEqual(control.prefix);
  expect(nativeInput(changed.end, "runner")).toEqual(
    nativeInput(control.end, "runner"),
  );
});

it("distinguishes a Runner-only R&D inspection option and the retained preview without a run", () => {
  const { state } = wuFixture({ copies: 1 });
  state.corp.clicks = 0;
  const inspect = (start: GameState) => {
    const prompt = apply(start, "corp", (a) => a.type === "end_turn");
    const ack = applyChoice(prompt, "runner", "done");
    const kept = applyChoice(ack, "corp", "decline");
    expect(kept.corp.rd).toEqual(start.corp.rd);
    const prefix = history(start, prompt, ack, kept);
    const card = start.cardInstances[start.corp.rd[0]!]!.definitionId;
    expect(
      prefix.runner[1]?.pendingChoice?.options.map((o) => o.card?.definitionId),
    ).toContain(card);
    expect(
      prefix.runner.at(-1)?.own.runnerRdPreview?.map((c) => c.definitionId),
    ).toEqual([card]);
    return prefix;
  };
  const control = inspect(state);
  const changed = inspect(swap(state, 0, 1));
  expect(changed.random).toEqual(control.random);
  expect(changed.corp).toEqual(control.corp);
  expect(changed.runner[0]).toEqual(control.runner[0]);
  expect(changed.runner[1]).not.toEqual(control.runner[1]);
  expect(changed.runner.at(-1)).not.toEqual(control.runner.at(-1));
  expect(inspect(swap(state, 1, 2))).toEqual(control);
});
