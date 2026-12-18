import type { GameState } from "@netgrid/shared";
import { apply, onrV1Game, toRunnerTurn } from "./mechanic-smoke-fixtures";
import { addRezzedCorpIceForTest, addRezzedCorpRootForTest, passRootRezWindowBeforeAccessIfOpen } from "./index-test-helpers";

const nemesis = 695;

export function setupNemesis(strength: 0 | 1 | 2, copies = 2, runnerCredits = 3) {
  const state = toRunnerTurn(onrV1Game("nemesis-defense-center"));
  const ice = addRezzedCorpIceForTest(state, 465, "rd", "rd_target");
  if (strength < 2)
    state.cardInstances[ice]!.counters = { strain: 2 - strength };
  const outside = addRezzedCorpIceForTest(state, 465, "hq", "outside");
  const sources = Array.from({ length: copies }, (_, i) =>
    addRezzedCorpRootForTest(state, nemesis, `r${i + 1}` as "r1" | "r2", `network_${i}`),
  );
  const event = "bypass_nemesis_ice";
  state.runner.grip.push(event);
  state.cardInstances[event] = {
    instanceId: event,
    definitionId: 306,
    owner: "runner",
    controller: "runner",
    zone: { side: "runner", zone: "grip" },
    faceup: false,
    rezzed: false,
    advancementCounters: 0,
    strengthModifier: 0,
  };
  state.runner.credits = runnerCredits;
  return { state, ice, outside, event, sources };
}

export function successfulNemesisRun(initial: GameState, event: string) {
  let state = apply(initial, "runner", (a) => a.type === "play_event" && a.source === event && a.payload?.serverId === "rd");
  for (let n = 0; n < 8; n++) {
    state = passRootRezWindowBeforeAccessIfOpen(state);
    if (state.pendingChoice || state.run?.breach) return state;
    state = apply(state, "runner", (a) => a.type === "continue_run");
  }
  throw Error("nemesis_run_did_not_reach_success");
}
