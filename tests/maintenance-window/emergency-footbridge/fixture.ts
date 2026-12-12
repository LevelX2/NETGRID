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
  moveRunnerCardToGrip,
} from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import { enterEncounterFromMovementWindow } from "../../../packages/engine/src/test-fixtures/index-test-helpers";
import { apply, offer, choose } from "../modal-ice/fixture";
import { effectiveIceRunSubroutines } from "../../../packages/engine/src/game/run/effective-ice-run-subroutines";
import { definitionFor } from "../../../packages/engine/src/game/state/card-server-lookup";
export { apply, offer, choose };
export const FOOTBRIDGE = 1251;
export const corpDeck = {
  ...DEMO_DECKS.demo_corp_001,
  id: "footbridge-corp",
  cards: [
    ...DEMO_DECKS.demo_corp_001.cards.filter(
      (c) => ![1251, 89, 622, 541].includes(c.id),
    ),
    ...[1251, 89, 622, 541].map((id) => ({ id, quantity: 1 })),
  ],
};
export const runnerDeck = {
  ...DEMO_DECKS.demo_runner_001,
  id: "footbridge-runner",
  cards: [
    ...DEMO_DECKS.demo_runner_001.cards.filter((c) => c.id !== 226),
    { id: 226, quantity: 1 },
  ],
};
export function base() {
  let state = createGameAfterSetup({
    seed: "footbridge",
    corpDeck,
    runnerDeck,
  });
  state = apply(state, offer(state, "corp", "mandatory_draw"));
  state.corp.credits = 30;
  const source = moveCorpCardToHq(state, FOOTBRIDGE);
  return { state, source };
}
export function encounter(
  options: {
    inner?: boolean;
    rezzed?: boolean;
    breaker?: boolean;
    investment?: boolean;
  } = {},
) {
  let { state, source } = base();
  let target: string | undefined;
  if (options.inner !== false) {
    target = putCorpIceOnServer(state, "hq", 89);
    Object.assign(state.cardInstances[target]!, {
      rezzed: options.rezzed !== false,
      faceup: options.rezzed !== false,
    });
  }
  if (options.investment) {
    const firm = moveCorpCardToHq(state, 541);
    state = apply(
      state,
      offer(
        state,
        "corp",
        "install_card",
        (a) => a.source === firm && a.payload?.serverId === "new_remote",
      ),
    );
    state = apply(
      state,
      offer(state, "corp", "rez_card", (a) => a.source === firm),
    );
  }
  state = apply(
    state,
    offer(
      state,
      "corp",
      "install_card",
      (a) =>
        a.source === source &&
        a.payload?.serverId === "hq" &&
        (target
          ? a.payload?.iceInstallIndex === 1
          : a.payload?.iceInstallIndex === undefined),
    ),
  );
  state = toRunnerTurnFromCorpMain(state);
  state.runner.credits = 20;
  if (options.breaker) {
    const program = moveRunnerCardToGrip(state, 226);
    state = apply(
      state,
      offer(state, "runner", "install_card", (a) => a.source === program),
    );
  }
  const before = structuredClone(state);
  state = apply(
    state,
    offer(state, "runner", "start_run", (a) => a.payload?.serverId === "hq"),
  );
  state = apply(
    state,
    offer(state, "corp", "rez_ice", (a) => a.source === source),
  );
  state = enterEncounterFromMovementWindow(state);
  return { state, source, target, before };
}
/** Controlled copied routine; the subsequent resolution and presentation are native. */
export function withCreditAmount(
  state: GameState,
  source: string,
  amount: number,
) {
  const original = effectiveIceRunSubroutines(
    state,
    source,
    definitionFor(state, source),
  )[0]!;
  state.run!.encounterAdditionalSubroutines = [
    {
      sourceCardInstanceId: source,
      sourceDefinitionId: FOOTBRIDGE,
      sourceTitle: "Emergency Footbridge",
      targetIceId: source,
      originalSubroutineProvenance: original.provenance!,
      subroutineKind: original.type,
      copiedSubroutine: { ...original, amount },
    },
  ];
  state.run!.brokenSubroutineIndexes = [0];
}
export function resolve(state: GameState) {
  return apply(state, offer(state, "runner", "continue_run"));
}
export function approachNext(state: GameState) {
  for (let n = 0; n < 5; n++) {
    if (
      state.run?.phase === "encounter_ice" ||
      state.run?.position.kind === "server" ||
      !state.run
    )
      return state;
    const action =
      getLegalActions(state, "runner").find((a) => a.type === "continue_run") ??
      getLegalActions(state, "corp").find((a) => a.type === "continue_run");
    if (!action) throw Error("footbridge_continue_missing");
    state = apply(state, action);
  }
  throw Error("footbridge_approach_not_reached");
}
export function assertReplay(before: GameState, after: GameState) {
  const replay = replayEvents(
    before,
    after.eventLog.slice(before.eventLog.length),
  );
  if (!replay.ok || hashState(replay.state) !== hashState(after))
    throw Error("footbridge_replay_mismatch");
}
