import test from "node:test";
import assert from "node:assert/strict";
import { fit, predict, hybrid, vector } from "./corp-terminal-value.mjs";
const context = {
  position: {
    rdCards: 3,
    runnerCredits: 4,
    hqPressure: 0.4,
    rdPressure: 0.6,
    remotePressure: 0.3,
    visibleBreakers: 1,
  },
  pointsToWin: 7,
  deck: { automatic: { primary: ["corp.remote_scoring"] } },
};
function board(points) {
  return {
    points,
    clicks: 0,
    runnerPoints: 3,
    free: 2,
    activeIce: 2,
    pressureHQ: 1,
    progress: 1,
    nextTurn: 1,
    secondTurn: 0,
    futureBudget: true,
    horizon: { draws: 3 },
    attack: { hq: 0, rd: 1, remote: 0.4, exposure: 2, terminal: false },
  };
}
const sample = (group, label) => ({
  group,
  label,
  context,
  board: board(label ? 6 : 0),
});
const a = sample(1, 1),
  b = sample(2, 0),
  model = fit([a, b]);
const score = (x) => predict(model, context, x.board);
test("learns an outcome signal with equal start weights and no identifiers", () => {
  assert(score(a) > score(b));
  assert.deepEqual(model, fit([a, b]));
  const duplicate = fit([a, a, b]);
  for (const x of [a, b])
    assert(Math.abs(score(x) - predict(duplicate, context, x.board)) < 1e-10);
  assert.deepEqual(
    vector(context, b.board),
    vector(
      { ...context, deckId: "foreign", seed: "new" },
      { ...b.board, id: "unknown" },
    ),
  );
  assert.throws(() => fit([]), /empty/);
  assert.throws(() => fit([{ ...a, label: 2 }]), /sample/);
  assert.throws(
    () => predict({ ...model, output: [NaN] }, context, a.board),
    /weights/,
  );
  assert.throws(
    () => predict(model, context, { ...a.board, free: NaN }),
    /features/,
  );
});
test("only adjusts fully measured comparable positions inside the fixed margin", () => {
  const alternatives = [a, b].map((x) => ({
    outlook: {
      after: x.board,
      goalPressure: true,
      review: {},
      stop: "turn_complete",
    },
  }));
  const run = () => hybrid(model, { context, alternatives }, [2, 2]);
  const [first, second] = run();
  assert.equal(first, 2);
  assert(second < first && first - second <= 12);
  alternatives[1].outlook.stop = "game_over";
  assert.deepEqual(run(), [2, 2]);
  alternatives[1].outlook.stop = "turn_complete";
  alternatives[1].outlook.after.attack = null;
  assert.deepEqual(run(), [2, 2]);
});
