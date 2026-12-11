import {
  createGameAfterSetup,
  getLegalActions,
  validateGameState,
} from "../../packages/engine/src/index";
import {
  moveRunnerCardToGrip,
  toRunnerTurnFromCorpMain,
} from "../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import {
  apply,
  corpDeck,
  runnerDeck,
} from "../maintenance-window/front-money/fixture";

/** Both remotes and Front Money are installed through the native offered actions. */
export function frontMoneyMenuFixture() {
  let state = createGameAfterSetup({
    seed: "front-money-menu",
    corpDeck,
    runnerDeck,
  });
  state = apply(
    state,
    getLegalActions(state, "corp").find((a) => a.type === "mandatory_draw")!,
  );
  for (let count = 0; count < 2; count++) {
    const install = getLegalActions(state, "corp").find(
      (a) => a.type === "install_card" && a.payload?.serverId === "new_remote",
    );
    if (!install) throw Error("front_money_menu_remote_install_missing");
    state = apply(state, install);
  }
  state = toRunnerTurnFromCorpMain(state);
  state.runner.credits = 20;
  const source = moveRunnerCardToGrip(state, 651);
  state = apply(
    state,
    getLegalActions(state, "runner").find(
      (a) => a.type === "install_card" && a.source === source,
    )!,
  );
  state.runner.credits = 6;
  const validation = validateGameState(state);
  if (!validation.ok) throw Error(validation.errors.join("|"));
  return { state, source };
}
