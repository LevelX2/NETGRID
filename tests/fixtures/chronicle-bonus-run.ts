import { normalMaintenanceRewardFixture } from "../../packages/engine/src/test-fixtures/normal-maintenance-reward-fixture";
import { addRunnerHandCard } from "../cards/electronic-interference/fixture";
import { apply, assertReplay, offer } from "../chrysalid-matrix/headmaster/fixture";
import {
  installRunnerHardwareForTest, moveRunnerCardToGrip,
  putCorpCardOnTopOfRd, toRunnerTurn, v192CardReleaseGame,
} from "../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";

export function bonusPosition(id: number, both = false) {
  if (id === 694) {
    const f = normalMaintenanceRewardFixture(1);
    return apply(f.state, offer(f.state, "runner", a => a.type === "repair_card" && a.source === f.targets[0]));
  }
  const state = toRunnerTurn(v192CardReleaseGame("granted-run-" + id));
  state.runner.credits = 15;
  if (id === 335 || both) {
    addRunnerHandCard(state, "extra-run-source", 335);
    installRunnerHardwareForTest(state, 335);
  }
  const source = id === 288 ? moveRunnerCardToGrip(state, 288) : "basic_action";
  putCorpCardOnTopOfRd(state, 596);
  const started = apply(state, offer(state, "runner", a =>
    a.type === (id === 288 ? "play_event" : "start_run") && a.source === source && a.payload?.serverId === "rd"));
  const ended = apply(started, offer(started, "runner", a => a.type === "access_card"));
  assertReplay(state, ended);
  return ended;
}
