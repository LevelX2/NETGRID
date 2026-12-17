import { createGameAfterSetup, getLegalActions } from "../../../packages/engine/src/index";
import { DEMO_DECKS, type GameState } from "../../../packages/shared/src/index";
import { apply, applyChoice, toRunnerTurn } from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import { addCorpCardToHqForTest, addInstalledRunnerProgramForTest, addRezzedCorpIceForTest, addRezzedCorpRootForTest } from "../../../packages/engine/src/test-fixtures/index-test-helpers";
import { removeFromAllZones } from "../../../packages/engine/src/game/state/zone-mutation";

export const arena = 1311;
export const arenaReplacement = 457;
export const arenaReveal = 8;
export function arenaFixture(first: "ice" | "other" | "empty" | "arena" = "ice", rezzed = true) {
  const matchId = `rip-arena-${first}-${rezzed}`;
  const state = toRunnerTurn(createGameAfterSetup({
    seed: matchId, matchId, corpDeck: DEMO_DECKS.demo_corp_001, runnerDeck: DEMO_DECKS.demo_runner_001,
  }));
  const inner = addRezzedCorpIceForTest(state, 440, "r1", "arena-inner");
  const source = addRezzedCorpIceForTest(state, arena, "r1", "arena");
  Object.assign(state.cardInstances[source]!, { rezzed, faceup: rezzed });
  const putOnTop = (definitionId: number, tag: string) => {
    const id = addCorpCardToHqForTest(state, definitionId, tag);
    removeFromAllZones(state, id);
    state.corp.rd.unshift(id);
    state.cardInstances[id]!.zone = { side: "corp", zone: "rd" };
    return id;
  };
  const secret = putOnTop(1309, "arena-next-private");
  let top: typeof secret | undefined;
  let second: typeof secret | undefined;
  if (first === "empty") {
    for (const id of state.corp.rd.slice()) {
      removeFromAllZones(state, id);
      state.corp.hq.push(id);
      state.cardInstances[id]!.zone = { side: "corp", zone: "hq" };
    }
  } else if (first === "arena") {
    second = putOnTop(arenaReplacement, "arena-chain-ice");
    top = putOnTop(arena, "arena-chain-arena");
  } else top = putOnTop(first === "ice" ? arenaReplacement : arenaReveal, "arena-top");
  state.corp.credits = 12;
  state.runner.credits = 7;
  return { state, source, inner, top: top!, secret, second };
}
export function approachArena(state: GameState) {
  return apply(state, "runner", (a) => a.type === "start_run" && a.payload?.serverId === "r1");
}
export function enterArena(state: GameState) {
  for (let i = 0; i < 10; i++) {
    if (state.run?.encounteredIceId) return state;
    const c = getLegalActions(state, state.activeSide).find((a) => a.type === "continue_run" || a.type === "decline_rez");
    if (!c) throw Error(`arena_encounter_action_missing ${state.timingPoint}`);
    state = apply(state, c.side, (a) => a.actionId === c.actionId);
  }
  throw Error("arena_encounter_unreachable");
}

export function temporaryArenaFixture() {
  const f = arenaFixture();
  const server = f.state.corp.servers.find((s) => s.id === "r1")!;
  for (const id of server.ice.slice()) {
    removeFromAllZones(f.state, id);
    f.state.corp.hq.push(id);
    Object.assign(f.state.cardInstances[id]!, { zone: { side: "corp", zone: "hq" }, faceup: false, rezzed: false });
  }
  addRezzedCorpRootForTest(f.state, 570, "r1", "arena-dreff");
  addInstalledRunnerProgramForTest(f.state, 252, "arena-loony-goon");
  const offered = approachArena(f.state);
  const option = offered.pendingChoice?.options.find((o) => o.value === f.source);
  if (!option) throw Error("arena_dreff_option_missing");
  return { ...f, offered, during: applyChoice(offered, "corp", option.id) };
}
