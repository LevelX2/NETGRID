import {
  createGameAfterSetup,
  getLegalActions,
  getPlayerView,
  hashState,
  replayEvents,
} from "../../../packages/engine/src/index";
import { DEMO_DECKS, type GameState } from "../../../packages/shared/src/index";
import {
  addCorpCardToHqForTest,
  addRezzedCorpIceForTest,
  addInstalledRunnerProgramForTest,
  enterEncounterFromMovementWindow,
} from "../../../packages/engine/src/test-fixtures/index-test-helpers";
import { toRunnerTurnFromCorpMain } from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
export { apply, offer, choose, chooseValue } from "../modal-ice/fixture";
import { apply, offer } from "../modal-ice/fixture";
import { effectiveIceRunSubroutines } from "../../../packages/engine/src/game/run/effective-ice-run-subroutines";
import { definitionFor } from "../../../packages/engine/src/game/state/card-server-lookup";

export function withOptionalDrawAmount(
  state: GameState,
  source: string,
  amount: number,
  retainConditional = false,
) {
  const original = effectiveIceRunSubroutines(
    state,
    source,
    definitionFor(state, source),
  )[0]!;
  // A controlled dynamic subroutine exercises the same generic native owner.
  state.run!.encounterAdditionalSubroutines = [
    {
      sourceCardInstanceId: source,
      sourceDefinitionId: 1250,
      sourceTitle: "Auditor",
      targetIceId: source,
      originalSubroutineProvenance: original.provenance!,
      subroutineKind: "corp_optional_draw",
      copiedSubroutine: {
        id: original.id,
        provenance: original.provenance!,
        type: "corp_optional_draw",
        amount,
      },
    },
  ];
  state.run!.brokenSubroutineIndexes = retainConditional ? [0] : [0, 2];
}
export const AUDITOR = 1250;
export function base(seed = "auditor") {
  let state = createGameAfterSetup({
    seed,
    corpDeck: DEMO_DECKS.demo_corp_001,
    runnerDeck: DEMO_DECKS.demo_runner_001,
  });
  state = apply(state, offer(state, "corp", "mandatory_draw"));
  state.corp.credits = 30;
  const source = addCorpCardToHqForTest(state, AUDITOR, "auditor-source");
  return { state, source };
}
export function encounterChain(
  outer: number[] = [],
  options: { breaker?: boolean; unrezzed?: number[] } = {},
) {
  let { state, source } = base();
  state = apply(
    state,
    offer(
      state,
      "corp",
      "install_card",
      (a) => a.source === source && a.payload?.serverId === "hq",
    ),
  );
  Object.assign(state.cardInstances[source]!, { rezzed: true, faceup: true });
  const iceIds = [
    source,
    ...outer.map((id, i) =>
      addRezzedCorpIceForTest(state, id, "hq", "auditor-outer-" + i),
    ),
  ];
  for (const index of options.unrezzed ?? [])
    Object.assign(state.cardInstances[iceIds[index]!]!, {
      rezzed: false,
      faceup: false,
    });
  state = toRunnerTurnFromCorpMain(state);
  state.runner.credits = 30;
  if (options.breaker)
    addInstalledRunnerProgramForTest(state, 631, "auditor-fencer");
  const before = structuredClone(state);
  state = apply(
    state,
    offer(state, "runner", "start_run", (a) => a.payload?.serverId === "hq"),
  );
  if (!(options.unrezzed ?? []).includes(iceIds.length - 1))
    state = enterEncounterFromMovementWindow(state);
  return { state, source, iceIds, before };
}
export function continueRun(state: GameState) {
  return apply(state, offer(state, "runner", "continue_run"));
}
export function breakRoutine(state: GameState, index: number) {
  const isBreak = (a: ReturnType<typeof getLegalActions>[number]) =>
    a.type === "break_subroutine" && a.payload?.subroutineIndex === index;
  if (!getLegalActions(state, "runner").some(isBreak))
    state = apply(state, offer(state, "runner", "pump_breaker"));
  return apply(state, offer(state, "runner", "break_subroutine", isBreak));
}
export function currentCondition(state: GameState) {
  return getPlayerView(
    state,
    "runner",
  ).run?.encounteredIce?.effectiveRunQuote?.subroutines.find(
    (s) => s.type === "end_the_run_if_last_passage_resolved",
  )?.lastPassageCondition;
}
export function assertReplay(before: GameState, after: GameState) {
  const r = replayEvents(before, after.eventLog.slice(before.eventLog.length));
  if (!r.ok || hashState(r.state) !== hashState(after))
    throw Error("auditor_replay_mismatch");
}
