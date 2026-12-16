import { createGameAfterSetup, getLegalActions } from "../../../packages/engine/src/index";
import { DEMO_DECKS, type GameState } from "../../../packages/shared/src/index";
import { apply, toRunnerTurn } from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import { addRezzedCorpIceForTest, addRezzedCorpRootForTest } from "../../../packages/engine/src/test-fixtures/index-test-helpers";

export const scalper = 1310;
export function scalperFixture(mode: "rezzed" | "unrezzed" | "absent" = "rezzed", first: "source" | "guarded" | "advanced" = "source") {
  const matchId = `scalper-mattison-${mode}`;
  const state = toRunnerTurn(createGameAfterSetup({
    seed: matchId, matchId, corpDeck: DEMO_DECKS.demo_corp_001, runnerDeck: DEMO_DECKS.demo_runner_001,
  }));
  const advanced = addRezzedCorpRootForTest(state, 8, "r1", "mattison-advanced");
  Object.assign(state.cardInstances[advanced]!, { rezzed: false, faceup: false, advancementCounters: 2 });
  const guarded = addRezzedCorpRootForTest(state, 1309, "r1", "mattison-guarded");
  const source = mode === "absent" ? undefined : addRezzedCorpRootForTest(state, scalper, "r1", "mattison-sysop");
  if (source && mode === "unrezzed")
    Object.assign(state.cardInstances[source]!, { rezzed: false, faceup: false });
  const root = state.corp.servers.find((s) => s.id === "r1")!.root;
  const firstId = { source, advanced, guarded }[first];
  if (firstId) root.unshift(...root.splice(root.indexOf(firstId), 1));
  const ice = addRezzedCorpIceForTest(state, 440, "r1", "mattison-ice");
  Object.assign(state.cardInstances[ice]!, { rezzed: false, faceup: false });
  const other = addRezzedCorpRootForTest(state, 1309, "r2", "mattison-other");
  state.runner.credits = 16;
  state.corp.credits = 10;
  return { state, source: source!, advanced, guarded, ice, other };
}

export function mattisonChooseAccess(s: GameState, target: string) {
  const accessed = apply(s, "runner", (a) => a.type === "access_card");
  if (accessed.run?.accessedCardId !== target)
    throw Error(`mattison_access expected ${target}, got ${accessed.run?.accessedCardId}`);
  return accessed;
}
export function reachMattisonAccess(s: GameState, server = "r1"): GameState {
  let state = apply(s, "runner", (a) => a.type === "start_run" && a.payload?.serverId === server);
  for (let i = 0; i < 22; i++) {
    if (getLegalActions(state, "runner").some((a) => a.type === "access_card")) return state;
    const legal = getLegalActions(state, state.activeSide).find((a) =>
      a.type === "decline_rez" || a.type === "continue_run" || a.type === "declare_successful_run");
    if (!legal) throw Error(`mattison_access_unreachable at ${state.timingPoint}`);
    state = apply(state, legal.side, (a) => a.actionId === legal.actionId);
  }
  throw Error("mattison_access_timeout");
}
