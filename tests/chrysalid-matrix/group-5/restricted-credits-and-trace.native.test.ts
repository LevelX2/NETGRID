import { expect, it } from "vitest";
import {
  createGameAfterSetup,
  getLegalActions,
  getPlayerView,
} from "../../../packages/engine/src/index";
import { DEMO_DECKS } from "../../../packages/shared/src/index";
import {
  installRunnerProgramForTest,
  installRunnerResourceForTest,
  moveRunnerCardToGrip,
  toRunnerTurnFromCorpMain,
} from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import { cardCounter } from "../../../packages/engine/src/game/state/turn-flags-counters";
import { apply, assertReplay, offer } from "../lobe-yank/fixture";
import { choose } from "../diagnostic-agent/fixture";
import { buy } from "../beta-of-the-month/fixture";
import {
  avoidBid,
  linkChoice,
  ready,
  roll,
  settle,
  traceOn,
} from "../house-of-constructs/fixture";

function setupInstallProbe(seed: string) {
  const deck = {
    ...DEMO_DECKS.demo_runner_001,
    cards: [
      ...DEMO_DECKS.demo_runner_001.cards,
      ...[1039, 1060, 1057, 357, 266].map((id) => ({ id, quantity: 1 })),
    ],
  };
  let before = createGameAfterSetup({
    seed,
    runnerDeck: deck,
  });
  before = apply(
    before,
    offer(before, "corp", (a) => a.type === "mandatory_draw"),
  );
  const diagnostic = installRunnerProgramForTest(before, 1039);
  const pug = installRunnerResourceForTest(before, 1060);
  const club = installRunnerResourceForTest(before, 1057);
  const hardware = moveRunnerCardToGrip(before, 357);
  const program = moveRunnerCardToGrip(before, 266);
  before.runner.credits = 1;
  const runner = choose(toRunnerTurnFromCorpMain(before), "roll");
  return { before, runner, diagnostic, pug, club, hardware, program };
}
it("uses R002 hardware-only credits on the R023 free hardware install, never on the R020 program sequence", () => {
  let sample = setupInstallProbe("cm-group5-install");
  for (
    let i = 0;
    i < 20 && cardCounter(sample.runner, sample.diagnostic, "bit") < 2;
    i++
  )
    sample = setupInstallProbe(`cm-group5-install-${i}`);
  const { before, diagnostic, pug, club, hardware, program } = sample;
  let { runner } = sample;
  expect(cardCounter(runner, diagnostic, "bit")).toBeGreaterThanOrEqual(2);
  runner = apply(
    runner,
    offer(
      runner,
      "runner",
      (a) => a.source === pug && a.type === "activated_card_ability",
    ),
  );
  expect(runner.runner.credits).toBe(0);
  const paid = offer(
    runner,
    "runner",
    (a) =>
      a.type === "install_card" &&
      a.source === hardware &&
      a.payload?.runnerHardwareInstallReservePayment === true &&
      !a.costs.some((c) => (c.clicks ?? 0) > 0),
  );
  const amount = cardCounter(runner, diagnostic, "bit");
  const clicked = runner.runner.clicks;
  const installed = apply(runner, paid);
  expect(installed.runner.clicks).toBe(clicked);
  expect(cardCounter(installed, diagnostic, "bit")).toBe(amount - 1);
  const restricted = buy(installed, club);
  expect(
    getLegalActions(restricted, "runner").some(
      (a) => a.type === "install_card" && a.source === program,
    ),
  ).toBe(false);
  const stop = apply(
    restricted,
    offer(
      restricted,
      "runner",
      (a) => a.type === "stop_restricted_action_sequence",
    ),
  );
  expect(cardCounter(stop, diagnostic, "bit")).toBe(amount - 1);
  expect(stop.runner.credits).toBe(0);
  assertReplay(before, stop);
});

it("runs C012 and R026 together through a real Trace payment and credits only the Runner who actually avoids it", () => {
  const f = ready({ bride: true, seed: "cm-group5-trace" });
  const trace = traceOn(f.running, "hq");
  const offered = linkChoice(trace, 1, f.reserve);
  const rolled = roll(offered, f.source);
  const bid = avoidBid(rolled);
  const done = settle(rolled, bid);
  expect(cardCounter(done, f.reserve, "bit")).toBe(0);
  expect(done.corp.credits).toBe(trace.corp.credits);
  expect(done.runner.credits).toBe(rolled.runner.credits - bid + 1);
  for (const side of ["runner", "corp"] as const) {
    const publicEvents = getPlayerView(done, side).publicEvents;
    expect(
      publicEvents.some(
        (e) => e.publicPayload.traceBaseLinkDieSourceDefinitionId === 1063,
      ),
    ).toBe(true);
    expect(
      publicEvents.some(
        (e) => e.publicPayload.recurringTraceCreditPoolSpent === 1,
      ),
    ).toBe(true);
  }
  assertReplay(f.state, done);
});
