import { getLegalActions } from "../../../packages/engine/src/index";
import { addInstalledRunnerProgramForTest } from "../../../packages/engine/src/test-fixtures/index-test-helpers";
import {
  onrV1Game,
  toRunnerTurn,
} from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import type { GameState } from "../../../packages/shared/src/index";
import {
  apply,
  choose,
  offer,
  assertReplay,
} from "../selective-power-spike/fixture";
export { apply, choose, offer, assertReplay };
export const ACADEMY = 1061;
export const PROGRAMME = "runner_distinct_fort_run_programme";
export const UPKEEP = "runner_start.connection_upkeep";
export function resource(
  state: GameState,
  definitionId: number,
  suffix: string,
) {
  const id = addInstalledRunnerProgramForTest(state, definitionId, suffix);
  state.runner.rig.programs = state.runner.rig.programs.filter(
    (card) => card !== id,
  );
  state.runner.rig.resources.push(id);
  return id;
}
export function mainPosition(seed = "main") {
  const state = toRunnerTurn(onrV1Game(`academy:${seed}`));
  state.matchId = `academy:${seed}`;
  state.runner.clicks = 4;
  state.runner.credits = 12;
  const source = resource(state, ACADEMY, "headmaster");
  return { state, source };
}
export function upkeepPosition(connections = 2, avoidTag = false) {
  const state = onrV1Game(`academy-start:${connections}:${avoidTag}`);
  const source = resource(state, ACADEMY, "headmaster");
  const connectionIds = [366, 368, 369]
    .slice(0, connections)
    .map((definitionId, i) => resource(state, definitionId, `connection_${i}`));
  const nonConnection = resource(state, 373, "non_connection");
  if (!avoidTag) {
    // At zero, the paid avoidance mode is unavailable where relevant;
    // tests choose pass explicitly if the installed card can be scrapped.
    state.runner.credits = 5;
  }
  return { state, source, connectionIds, nonConnection };
}
export function programmeOffer(state: GameState) {
  return getLegalActions(state, "runner").find(
    (a) => a.payload?.runnerAbility === PROGRAMME,
  );
}
export function beginProgramme(state: GameState) {
  return apply(state, programmeOffer(state)!);
}
export function runOn(state: GameState, fort: string) {
  return apply(
    state,
    offer(
      state,
      "runner",
      (a) => a.type === "start_run" && a.payload?.serverId === fort,
    ),
  );
}
export function finishRun(state: GameState) {
  let s = state;
  for (let i = 0; i < 30 && s.run; i++) {
    if (s.pendingChoice) break;
    const legal = [
      ...getLegalActions(s, "corp"),
      ...getLegalActions(s, "runner"),
    ];
    const action =
      legal.find((a) => a.type === "decline_rez") ??
      legal.find((a) => a.type === "continue_run") ??
      legal.find((a) => a.type === "access_card") ??
      legal.find(
        (a) =>
          a.type === "decline_trash" ||
          a.type === "steal_agenda" ||
          a.type === "decline_steal",
      );
    if (!action)
      throw Error(`academy_test_run_not_finished:${legal.map((a) => a.type)}`);
    s = apply(s, action);
  }
  return s;
}
