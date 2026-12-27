import { toRunnerTurnFromCorpMain } from "../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import { addRezzedCorpIceForTest } from "../../packages/engine/src/test-fixtures/index-test-helpers";
import * as switchyard from "../maintenance-window/switchyard/fixture";
import * as coupling from "../maintenance-window/cross-coupling/fixture";

// The only donor is already rezzed. No further rez window separates the
// movement from the encounter. Fixed seeds cover both possible roll outcomes.
export function movementIntoEncounter(kind: "move" | "swap", ice: 93 | 703, pass = false) {
  const setup = kind === "move" ? switchyard.main({ donors: [] }) : coupling.main({ other: [] });
  setup.state.seed = "road-move-" + (pass ? kind === "move" ? 9 : 1 : 0);
  const target = addRezzedCorpIceForTest(setup.state, ice, "hq", "block");
  const initial = toRunnerTurnFromCorpMain(setup.state);
  const state = switchyard.apply(initial, switchyard.offer(initial, "runner",
    a => a.type === "start_run" && a.payload?.serverId === setup.targetId));
  const option = kind === "move"
    ? switchyard.movement(state, undefined, target)
    : coupling.swap(state, undefined, target);
  return { initial, state, target, after: switchyard.choose(state, option.id) };
}
