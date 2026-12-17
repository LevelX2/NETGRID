import {
  onrV1Game,
  toRunnerTurnFromCorpMain,
} from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import { addCorpCardToHqForTest } from "../../../packages/engine/src/test-fixtures/index-test-helpers";
import type { GameState } from "../../../packages/shared/src/index";
import {
  apply,
  choose,
  offer,
} from "../../maintenance-window/repair-reactive-group/fixture";
export {
  apply,
  choose,
  offer,
  assertReplay,
} from "../../maintenance-window/repair-reactive-group/fixture";

export function setupCritical(credits: number, tag: string, clicks = 3) {
  let state = onrV1Game(`critical-path-maintenance-${tag}`);
  state = apply(
    state,
    offer(state, "corp", (a) => a.type === "mandatory_draw"),
  );
  for (const id of state.corp.hq.splice(0)) {
    state.corp.rd.push(id);
    state.cardInstances[id]!.zone = { side: "corp", zone: "rd" };
  }
  state.corp.credits = credits;
  state.corp.clicks = clicks;
  const source = addCorpCardToHqForTest(
    state,
    1002,
    "critical-path-maintenance",
  );
  state.corp.hq.splice(state.corp.hq.indexOf(source), 1);
  state.corp.scoreArea.push(source);
  Object.assign(state.cardInstances[source]!, {
    faceup: true,
    rezzed: true,
    zone: { side: "corp", zone: "scoreArea" },
  });
  const held = [
    addCorpCardToHqForTest(state, 435, "hq-secret-a"),
    addCorpCardToHqForTest(state, 449, "hq-secret-b"),
  ];
  const target = addCorpCardToHqForTest(state, 444, "rd-selected-ice");
  state.corp.hq.splice(state.corp.hq.indexOf(target), 1);
  state.corp.rd.push(target);
  state.cardInstances[target]!.zone = { side: "corp", zone: "rd" };
  return { state, source, held, target };
}
export function activateCritical(state: GameState, mode: "click" | "credits") {
  return apply(
    state,
    offer(state, "corp", (a) => a.payload?.criticalPathMode === mode),
  );
}
export function chooseCriticalTarget(state: GameState, target: string) {
  const option = state.pendingChoice?.options.find((o) => o.value === target);
  if (!option) throw Error("Missing exact R&D choice");
  return choose(state, option.id);
}
export function runnerUseCritical(state: GameState) {
  const started = toRunnerTurnFromCorpMain(state);
  return { started, opened: activateCritical(started, "credits") };
}
