import { createGameAfterSetup, getLegalActions } from "../../../packages/engine/src/index";
import { DEMO_DECKS, type GameState } from "../../../packages/shared/src/index";
import { apply, toRunnerTurn } from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import { addRezzedCorpRootForTest } from "../../../packages/engine/src/test-fixtures/index-test-helpers";
import { advanceSmokeRunToAccess } from "../../../packages/engine/src/test-fixtures/until-it-smokes-fixture";
import { addRunnerHandCard } from "../electronic-interference/fixture";

export const hqAccessShunt = 1306;
export const rdAccessShunt = 1307;

export function shuntFixture(seed = "base", definition = hqAccessShunt) {
  const matchId = `central-pile-shunt-${seed}`;
  const state = toRunnerTurn(createGameAfterSetup({
    seed: matchId, matchId, corpDeck: DEMO_DECKS.demo_corp_001, runnerDeck: DEMO_DECKS.demo_runner_001,
  }));
  state.runner.credits = 10;
  const source = `native-access-shunt-${definition}`;
  addRunnerHandCard(state, source, definition);
  const hqRoot = addRezzedCorpRootForTest(state, 1173, "hq", "shunt-hq-root");
  const rdRoot = addRezzedCorpRootForTest(state, 1173, "rd", "shunt-rd-root");
  return { state, source, hqRoot, rdRoot };
}
export function reachCentralBreach(state: GameState, server: "hq" | "rd") {
  return advanceSmokeRunToAccess(apply(state, "runner", (a) => a.type === "start_run" && a.payload?.serverId === server));
}
export function passAllAccess(state: GameState): GameState {
  for (let n = 0; state.run && n < 20; n++) {
    const a = getLegalActions(state, state.activeSide).find((a) =>
      ["access_card", "decline_access", "decline_trash", "continue_run", "decline_rez", "steal_agenda"].includes(a.type),
    );
    if (!a) throw Error(`Cannot leave access: ${getLegalActions(state, state.activeSide).map(x=>x.type).join(", ")}`);
    state = apply(state, a.side, (x) => x.actionId === a.actionId);
  }
  if (state.run) throw Error("Run has not ended");
  return state;
}
export function installShuntAfterHq(f: ReturnType<typeof shuntFixture>) {
  const returned = passAllAccess(reachCentralBreach(f.state, "hq"));
  const installed = apply(returned, "runner", (a) => a.type === "install_card" && a.source === f.source);
  return { returned, installed };
}


export function installShuntAfterRd(f: ReturnType<typeof shuntFixture>) {
  const returned = passAllAccess(reachCentralBreach(f.state, "rd"));
  const installed = apply(returned, "runner", (a) => a.type === "install_card" && a.source === f.source);
  return { returned, installed };
}
