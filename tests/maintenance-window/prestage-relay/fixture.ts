import {
  createGameAfterSetup,
  getLegalActions,
  hashState,
  replayEvents,
} from "../../../packages/engine/src/index";
import { DEMO_DECKS, type GameState } from "../../../packages/shared/src/index";
import {
  moveCorpCardToHq,
  putCorpIceOnServer,
  toRunnerTurnFromCorpMain,
} from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import { enterEncounterFromMovementWindow } from "../../../packages/engine/src/test-fixtures/index-test-helpers";
export { apply, offer, choose } from "../modal-ice/fixture";
import { apply, offer } from "../modal-ice/fixture";

export function base(extraIce = 89) {
  let state = createGameAfterSetup({
    seed: "prestage-relay",
    corpDeck: {
      ...DEMO_DECKS.demo_corp_001,
      cards: [
        ...DEMO_DECKS.demo_corp_001.cards.filter(
          (c) => ![1249, 89, extraIce].includes(c.id),
        ),
        ...[...new Set([1249, 89, extraIce])].map((id) => ({
          id,
          quantity: 1,
        })),
      ],
    },
    runnerDeck: DEMO_DECKS.demo_runner_001,
  });
  state = apply(state, offer(state, "corp", "mandatory_draw"));
  state.corp.credits = 30;
  const source = moveCorpCardToHq(state, 1249);
  return { state, source };
}

export function encounter(neighbour = true, targetDefinition = 89) {
  let { state, source } = base(targetDefinition);
  const target = neighbour
    ? putCorpIceOnServer(state, "hq", targetDefinition)
    : undefined;
  if (target)
    Object.assign(state.cardInstances[target]!, {
      rezzed: false,
      faceup: false,
    });
  state = apply(
    state,
    offer(
      state,
      "corp",
      "install_card",
      (a) =>
        a.source === source &&
        a.payload?.serverId === "hq" &&
        (a.payload.iceInstallIndex === (neighbour ? 1 : 0) ||
          a.payload.iceInstallIndex === undefined),
    ),
  );
  state = toRunnerTurnFromCorpMain(state);
  state = apply(
    state,
    offer(state, "runner", "start_run", (a) => a.payload?.serverId === "hq"),
  );
  state = apply(
    state,
    offer(state, "corp", "rez_ice", (a) => a.source === source),
  );
  state = enterEncounterFromMovementWindow(state);
  return { state, source, target };
}

/** Controlled broken-subroutine starting position; execution and subsequent actions are native. */
export function resolveRelay(state: GameState, broken = [1]) {
  state = structuredClone(state);
  state.run!.brokenSubroutineIndexes = broken;
  return apply(state, offer(state, "runner", "continue_run"));
}

export function approachTarget(state: GameState, target: string) {
  for (let n = 0; n < 8; n++) {
    if (
      state.run?.phase === "approach_ice" &&
      state.run.approachedIceId === target
    )
      return state;
    const action = getLegalActions(state, state.activeSide).find(
      (a) => a.type === "continue_run",
    );
    if (!action)
      throw Error("prestage_target_approach_missing:" + state.timingPoint);
    state = apply(state, action);
  }
  throw Error("prestage_target_approach_limit");
}

export function assertReplay(before: GameState, after: GameState) {
  const result = replayEvents(
    before,
    after.eventLog.slice(before.eventLog.length),
  );
  if (!result.ok || hashState(result.state) !== hashState(after))
    throw Error("prestage_replay_mismatch");
}
