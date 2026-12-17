import { getLegalActions } from "../../../packages/engine/src/index";
import {
  addCorpCardToHqForTest,
  addInstalledRunnerProgramForTest,
  addRezzedCorpRootForTest,
} from "../../../packages/engine/src/test-fixtures/index-test-helpers";
import {
  onrV1Game,
  toRunnerTurn,
} from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import { resource, apply, offer, assertReplay } from "../headmaster/fixture";
import { advanceRun } from "../a-fist-in-the-jar/fixture";
import type { GameState } from "../../../packages/shared/src/index";

export { resource, apply, offer, assertReplay, advanceRun };
export const RUSTY = 1065;
export const BANK = "bank_stored_access_trash_run";
export const SPEND = "spend_stored_access_trash_run";
export const REDRAW = "shuffle_grip_and_redraw";
export function position(
  opts: { infinityJest?: boolean; root?: boolean; seed?: string } = {},
) {
  const state = toRunnerTurn(onrV1Game(`rusty:${opts.seed ?? "engine"}`));
  state.matchId = `rusty:${opts.seed ?? "engine"}`;
  state.runner.credits = 12;
  state.corp.credits = 0;
  state.runner.clicks = 4;
  const source = resource(state, RUSTY, "rusty");
  const interfaceId = addInstalledRunnerProgramForTest(state, 351, "interface");
  state.runner.rig.programs = state.runner.rig.programs.filter(
    (id) => id !== interfaceId,
  );
  state.runner.rig.hardware.push(interfaceId);
  if (opts.infinityJest) addInstalledRunnerProgramForTest(state, 1040, "jest");
  const first = addCorpCardToHqForTest(state, 514, "stored_first");
  const second = addCorpCardToHqForTest(state, 514, "stored_second");
  for (const id of [second, first]) {
    state.corp.hq = state.corp.hq.filter((card) => card !== id);
    state.corp.rd.unshift(id);
    state.cardInstances[id]!.zone = { side: "corp", zone: "rd" };
  }
  const root = opts.root
    ? addRezzedCorpRootForTest(state, 578, "rd", "root_upgrade")
    : undefined;
  return { state, source, first, second, root };
}
export function bank(state: GameState) {
  return apply(
    state,
    offer(state, "runner", (a) => a.payload?.runnerAbility === BANK),
  );
}
export function spend(state: GameState, serverId: "hq" | "rd" = "rd") {
  return apply(
    state,
    offer(
      state,
      "runner",
      (a) =>
        a.type === "start_run" &&
        a.payload?.runnerAbility === SPEND &&
        a.payload.serverId === serverId,
    ),
  );
}
export function access(state: GameState, id: string) {
  for (let i = 0; i < 60 && state.run; i++) {
    if (state.run.accessedCardId === id) return state;
    const breach = state.run.breach;
    const current = breach?.queue[breach.currentIndex];
    const next = advanceRun(state);
    if (
      current?.cardInstanceId === id &&
      current.status === "pending" &&
      next.eventLog.at(-1)?.publicPayload.actionType === "access_card"
    )
      return next;
    state = next;
  }
  if (state.run?.accessedCardId === id) return state;
  throw Error(`rusty_access_missing:${id}`);
}
export function freeTrash(state: GameState) {
  return getLegalActions(state, "runner").find(
    (a) =>
      a.type === "trash_accessed_card" &&
      a.payload?.storedAccessTrashOfferSourceDefinitionId === RUSTY,
  );
}
