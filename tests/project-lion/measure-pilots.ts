// Run from the repository root with node --import tsx tests/project-lion/measure-pilots.ts
// The same script measures both versions. Correctness is checked in the native scenarios.
import type { GameState } from "../../packages/shared/src/index";
import { hashState, validateGameState } from "../../packages/engine/src/index";
import { cloneGameStateForAction } from "../../packages/engine/src/game/apply-action-state";
import {
  apply,
  applyChoice,
  putCorpRootInRemote,
  moveCorpCardCopyToHq,
} from "../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import { firstDamageRewardFixture } from "../../packages/engine/src/test-fixtures/first-damage-reward-fixture";
import { passRootRezWindowBeforeAccessIfOpen } from "../../packages/engine/src/test-fixtures/index-test-helpers";
import { paidStressTestFixture } from "../../packages/engine/src/test-fixtures/paid-stress-test";
import {
  fixture,
  nativeInput,
  fundedAdvanceSource,
} from "../maintenance-window/prefabrication-line/fixture";
import { chooseAiAction } from "../../packages/ai/src/index";
import { resetResidentPlanPortfolioMemory } from "../../packages/ai/src/plans/resident-plan-portfolio-memory";

const blocks = 7,
  plays = 10,
  copies = 100,
  decisions = 2;

function measure(repetitions: number, fn: () => void) {
  for (let i = 0; i < repetitions; i++) fn();
  const values = Array.from({ length: blocks }, () => {
    const start = performance.now();
    for (let i = 0; i < repetitions; i++) fn();
    return (performance.now() - start) / repetitions;
  }).sort((a, b) => a - b);
  return values[Math.floor(blocks / 2)]!;
}

function snapshot(state: GameState) {
  const size = Buffer.byteLength(JSON.stringify({ ...state, eventLog: [] }));
  const time = measure(copies, () => {
    cloneGameStateForAction(state);
  });
  return { bytes: size, copyUs: Math.round(time * 1000) };
}

function scenario(
  name: string,
  initial: GameState,
  play: () => { waiting: GameState; end: GameState },
) {
  const { waiting, end } = play();
  const transitions = end.stateVersion - initial.stateVersion;
  if (
    !validateGameState(initial).ok ||
    !validateGameState(waiting).ok ||
    !waiting.pendingChoice
  )
    throw Error("invalid_setup_" + name);
  const duration = measure(plays, play);
  console.log(
    JSON.stringify({
      name,
      initial: hashState(initial),
      waiting: hashState(waiting),
      end: hashState(end),
      transitions,
      ...snapshot(waiting),
      transitionsPerSecond: Math.round((transitions * 1000) / duration),
      valid: validateGameState(end).ok,
      runnerCredits: end.runner.credits,
      tags: end.runner.tags,
    }),
  );
}

function stress(n: 1 | 2, redirect?: "redirect_0" | "redirect_1") {
  const { initial, event } = paidStressTestFixture(n, !!redirect);
  scenario("pharmacy-" + n + "-" + (redirect ?? "inactive"), initial, () => {
    const damaged = apply(
      initial,
      "runner",
      (a) => a.type === "play_event" && a.source === event,
    );
    const drawn = applyChoice(damaged, "runner", "draw");
    const paid = redirect ? applyChoice(drawn, "corp", redirect) : drawn;
    const end = n === 2 ? applyChoice(paid, "runner", "decline") : paid;
    return { waiting: redirect ? drawn : damaged, end };
  });
}
function trap(box: boolean) {
  const { state: initial } = firstDamageRewardFixture(1, { box });
  const card = putCorpRootInRemote(initial, 557);
  scenario("trap-" + (box ? "prevention" : "direct"), initial, () => {
    let state = apply(
      initial,
      "runner",
      (a) => a.type === "start_run" && a.payload?.serverId === "r1",
    );
    state = apply(state, "runner", (a) => a.type === "continue_run");
    state = apply(
      state,
      "corp",
      (a) => a.type === "rez_card" && a.source === card,
    );
    state = passRootRezWindowBeforeAccessIfOpen(state);
    state = apply(state, "runner", (a) => a.type === "access_card");
    state = applyChoice(state, "corp", "pay");
    const waiting = box ? applyChoice(state, "runner", "pass") : state;
    return { waiting, end: applyChoice(waiting, "runner", "draw") };
  });
}

function corp() {
  const { state } = fixture(2);
  fundedAdvanceSource(state);
  for (const id of [546, 559, 71, 560]) moveCorpCardCopyToHq(state, id);
  if (!validateGameState(state).ok) throw Error("invalid_corp");
  function decide() {
    resetResidentPlanPortfolioMemory();
    const input = nativeInput(cloneGameStateForAction(state), "corp");
    const decision = chooseAiAction(input);
    if (!input.legalActions.some((a) => a.actionId === decision.actionId))
      throw Error("missing_offer");
    return { decision, input };
  }
  const { decision, input } = decide();
  const duration = measure(decisions, () => {
    if (decide().decision.actionId !== decision.actionId)
      throw Error("unstable_decision");
  });
  resetResidentPlanPortfolioMemory();
  console.log(
    JSON.stringify({
      name: "corp",
      initial: hashState(state),
      action: decision.actionId,
      offers: input.legalActions.length,
      ...snapshot(state),
      decisionMs: Number(duration.toFixed(2)),
    }),
  );
}

console.log({ node: process.version, blocks, plays, copies, decisions });
stress(1);
stress(2, "redirect_0");
stress(2, "redirect_1");
trap(false);
trap(true);
corp();
// Old versions stop early. Keep these out of the comparison of equivalent work.
stress(1, "redirect_0");
stress(1, "redirect_1");
