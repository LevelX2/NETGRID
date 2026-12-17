import { expect, it } from "vitest";
import {
  getLegalActions,
  getPlayerView,
} from "../../../packages/engine/src/index";
import {
  toCorpTurnFromRunnerMain,
  toRunnerTurnFromCorpMain,
} from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import { apply, assertReplay, offer, paid, pick, play, ready } from "./fixture";

it("charges the printed cost and point payment separately from the next action debt", () => {
  const f = paid();
  expect(f.opened.corp.credits).toBe(f.state.corp.credits - 2);
  expect(f.opened.corp.clicks).toBe(f.state.corp.clicks - 1);
  expect(f.opened.corpActionDebt?.forgoActionsPending).toBe(1);
  expect(f.after.cardInstances[f.agenda!]!.agendaPointsSpent).toBe(1);
  expect(f.after.corp.badPublicity).toBe(2);
  expect(
    getPlayerView(f.after, "runner").publicEvents.at(-1)?.publicPayload,
  ).toMatchObject({
    badPublicityTradeRemoved: 1,
    badPublicityTradeAgendaPaid: 1,
  });
  const allowed = getLegalActions(f.after, "corp");
  expect(allowed.map((a) => a.type)).toEqual(["forgo_action"]);
  const forgone = apply(f.after, allowed[0]!);
  expect(forgone.corp.clicks).toBe(f.after.corp.clicks - 1);
  expect(forgone.corpActionDebt).toBeUndefined();
  assertReplay(f.state, forgone);
});
it("allows zero, rejects paying for more than can actually be removed, and retains debt across the last click", () => {
  const f = ready({ clicks: 1, bp: 1 });
  const opened = play(f.state, f.source);
  expect(() => pick(opened, 2)).toThrow();
  const zero = pick(opened, 0);
  expect(zero.corp.badPublicity).toBe(1);
  expect(zero.corp.clicks).toBe(0);
  expect(zero.corpActionDebt?.forgoActionsPending).toBe(1);
  const subsequent = toCorpTurnFromRunnerMain(toRunnerTurnFromCorpMain(zero));
  expect(getLegalActions(subsequent, "corp").map((a) => a.type)).toEqual([
    "forgo_action",
  ]);
  assertReplay(
    f.state,
    apply(
      subsequent,
      offer(subsequent, "corp", (a) => a.type === "forgo_action"),
    ),
  );
});
it("auto-resolves zero if there is neither a payable point nor a target, but still incurs debt", () => {
  const f = ready({ scored: false, bp: 0 });
  const after = play(f.state, f.source);
  expect(after.pendingChoice).toBeUndefined();
  expect(after.corpActionDebt?.forgoActionsPending).toBe(1);
  expect(
    getPlayerView(after, "corp").publicEvents.at(-1)?.publicPayload
      .badPublicityTradeRemoved,
  ).toBe(0);
  assertReplay(f.state, after);
});
