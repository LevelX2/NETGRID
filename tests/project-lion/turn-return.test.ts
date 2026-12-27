import { it, expect } from "vitest";
import {
  getPlayerView,
  validateGameState,
  replayEvents,
  hashState,
} from "../../packages/engine/src/index";
import {
  apply,
  applyChoice,
  moveRunnerCardCopyToGrip,
  toCorpTurnFromRunnerMain,
  toRunnerTurnFromCorpMain,
  setCardCounterForTest,
} from "../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import { firstDamageRewardFixture } from "../../packages/engine/src/test-fixtures/first-damage-reward-fixture";
import type { GameState } from "../../packages/shared/src/index";
import { paidReturnFixture } from "./paid-return-fixture";
import { markerFixture, answer } from "./marker-fixture";
import { departure } from "./departure-fixture";
import { sellCards } from "./loan-fixture";

function check(held: GameState, option = "draw") {
  const reward = held.pendingFirstDamageRewards!;
  expect(validateGameState(held).errors).toEqual([]);
  for (const side of ["corp", "runner"] as const)
    expect(JSON.stringify(getPlayerView(held, side))).not.toContain(
      "firstDamageTurnReturn",
    );
  for (const target of ["runner_start", "runner_end", undefined] as const) {
    if (target === reward.resumeTurn) continue;
    const bad = structuredClone(held);
    if (target) bad.pendingFirstDamageRewards!.resumeTurn = target;
    else delete bad.pendingFirstDamageRewards!.resumeTurn;
    const before = structuredClone(bad);
    expect(validateGameState(bad).errors).toContain(
      "first_damage_turn_return_invalid",
    );
    expect(() => answer(bad, option)).toThrow(
      "first_damage_turn_return_invalid",
    );
    expect(bad).toEqual(before);
  }
  const result = answer(held, option);
  expect(validateGameState(result).errors).toEqual([]);
  const replay = replayEvents(
    held,
    result.eventLog.slice(held.eventLog.length),
  );
  expect(replay.ok).toBe(true);
  expect(replay.actualFinalStateHash).toBe(hashState(result));
  return result;
}
it("LION-31 refuses an extra turn return before the payout, both departures and the resumed run reward", () => {
  const { state } = firstDamageRewardFixture(1);
  const id = moveRunnerCardCopyToGrip(state, 730);
  state.runner.credits = 0;
  const payment = check(
    apply(state, "runner", (a) => a.type === "play_event" && a.source === id),
  );
  expect(payment.runner.credits).toBe(5);
  expect(payment.activeSide).toBe("runner");
  for (const n of [1, 2]) {
    const { s, event, ids } = departure(n, 2 * n - 1);
    const end = check(
      sellCards(
        apply(
          s,
          "runner",
          (a) => a.type === "play_event" && a.source === event,
        ),
        ids,
      ),
    );
    expect(end.runner.credits).toBe(s.runner.credits + 3 * n);
    expect(end.phase).toBe("runner_action_phase");
  }
  const paid = paidReturnFixture();
  const back = applyChoice(
    applyChoice(paid.state, "corp", "redirect_1"),
    "corp",
    "redirect_0",
  );
  expect(check(back).phase).toBe("runner_action_phase");
});
it.each([false, true])(
  "LION-31 preserves a real turn end across two delayed hits and a draw (tax %s)",
  (tax) => {
    let s = markerFixture({
      hand: 3,
      count: 0,
      ice: false,
      install: [383, 383],
      tax,
    });
    for (let i = 0; i < 2; i++)
      s = apply(
        s,
        "runner",
        (a) =>
          a.type === "trigger_ability" &&
          a.payload?.runnerUtilityAbility ===
            "optional_extra_action_with_delayed_damage",
      );
    const held = apply(s, "runner", (a) => a.type === "end_turn");
    expect(held.pendingFirstDamageRewards?.resumeTurn).toBe("runner_end");
    let end = check(held);
    if (tax) end = check(end, "pay_credit");
    expect(end.runner.coreDamage).toBe(2);
    expect(end.turnSerial).toBe(s.turnSerial! + 1);
    expect(end.activeSide).toBe("corp");
    expect(end.pendingFirstDamageRewards).toBeUndefined();
    expect(end.executionStack).toBeUndefined();
    expect(
      replayEvents(s, end.eventLog.slice(s.eventLog.length))
        .actualFinalStateHash,
    ).toBe(hashState(end));
  },
);
it("LION-31 keeps the real Runner start after a drip counter and a draw", () => {
  const s = markerFixture({ hand: 3, count: 0, ice: false, install: [202] });
  const drip = s.runner.rig.hardware.find(
    (id) => s.cardInstances[id]!.definitionId === 202,
  )!;
  setCardCounterForTest(s, drip, "drip", 2);
  const corp = toCorpTurnFromRunnerMain(s);
  const held = toRunnerTurnFromCorpMain(corp);
  expect(held.pendingFirstDamageRewards?.resumeTurn).toBe("runner_start");
  const end = check(held);
  expect(end.activeSide).toBe("runner");
  expect(end.phase).toBe("runner_action_phase");
  expect(end.runner.coreDamage).toBe(1);
  expect(end.pendingFirstDamageRewards).toBeUndefined();
});
