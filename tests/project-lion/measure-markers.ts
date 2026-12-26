// Run with node --import tsx tests/project-lion/measure-markers.ts.
// For the reference run use the same fixtures with Engine sources from 12a.
import type { GameState } from "../../packages/shared/src/index";
import { validateGameState } from "../../packages/engine/src/index";
import { paidStressTestFixture } from "../../packages/engine/src/test-fixtures/paid-stress-test";
import { setCardCounterForTest } from "../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import { setGripCount } from "../../packages/engine/src/test-fixtures/first-damage-reward-fixture";
import { answer, markerFixture, start } from "./marker-fixture";

const reference = process.argv.includes("--reference");
const plays = 10;
function scenario(
  name: string,
  initial: GameState,
  options: string[],
  expectedHand: number,
) {
  function run() {
    const states = [start(initial)];
    for (const id of options) states.push(answer(states.at(-1)!, id));
    return states;
  }
  const states = run(),
    end = states.at(-1)!;
  if (
    ![initial, ...states].every((s) => validateGameState(s).ok) ||
    end.winner ||
    end.runner.grip.length !== expectedHand ||
    end.pendingChoice ||
    end.stateVersion - initial.stateVersion !== states.length
  )
    throw Error("invalid_run_" + name);
  if (
    name === "passes" &&
    Boolean(states[0]!.executionStack?.length) === reference
  )
    throw Error("wrong_revision");
  for (let i = 0; i < plays; i++) run();
  const values = Array.from({ length: 7 }, () => {
    const then = performance.now();
    for (let i = 0; i < plays; i++) run();
    return Number(((performance.now() - then) / plays).toFixed(3));
  }).sort((a, b) => a - b);
  console.log(
    JSON.stringify({
      name,
      reference,
      ms: [values[0], values[3], values[6]],
      steps: states.length,
      hand: end.runner.grip.length,
      random: end.randomCounter - initial.randomCounter,
      credits: end.runner.credits,
      tags: end.runner.tags,
      approach: end.run?.approachedIceId,
      stops: [initial, ...states].map((s) => [
        s.pendingChoice?.source ?? (s === initial ? "start" : "end"),
        Buffer.byteLength(JSON.stringify({ ...s, eventLog: [] })),
        s.executionStack?.length ?? 0,
        s.tagAvoidanceDrawFrames?.length ?? 0,
      ]),
    }),
  );
}
scenario("normal", markerFixture({ hand: 5, count: 0 }), [], 5);
scenario(
  "passes",
  markerFixture({ hardware: 340, copies: 0, hand: 5 }),
  ["pass", "pass"],
  1,
);
scenario(
  "pharmacy",
  markerFixture({ hardware: 340, hand: 5 }),
  ["pass", "draw", "pass"],
  2,
);
if (!reference) {
  scenario("direct", markerFixture(), ["draw"], 0);
  scenario("hold", markerFixture({ hold: true }), ["pass", "draw", "pass"], 0);
  scenario(
    "discard",
    markerFixture({ copies: 2, install: [369] }),
    ["draw", "use", "decline"],
    0,
  );
  scenario(
    "expose",
    markerFixture({ install: [234, 679], hand: 1, count: 1, hardware: 340 }),
    ["pass", "use", "draw", "use", "done"],
    1,
  );
  for (const id of [373, 724, 1226]) {
    scenario(
      String(id),
      markerFixture({
        hardware: 340,
        hand: id === 724 ? 4 : 2,
        copies: 2,
        tax: true,
        install: id === 724 ? [] : [id],
        agendas: id === 724 ? [724] : [],
      }),
      [
        "pass",
        "draw",
        "take_tag",
        id === 724 ? "pass" : "use",
        "draw",
        "pay_credit",
        ...(id === 1226 ? [] : ["pass"]),
      ],
      id === 1226 ? 2 : 0,
    );
  }
  const { initial } = paidStressTestFixture(2, true);
  setGripCount(initial, 5);
  setCardCounterForTest(initial, initial.runner.identity, "cerberus", 2);
  scenario("allocation", initial, ["draw", "redirect_1", "decline"], 2);
}
