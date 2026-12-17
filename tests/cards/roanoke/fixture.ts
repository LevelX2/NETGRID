import { apply, applyChoice, toCorpTurnFromRunnerMain, toRunnerTurn } from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import { addCorpCardToHqForTest, addRezzedCorpIceForTest, addRezzedCorpRootForTest } from "../../../packages/engine/src/test-fixtures/index-test-helpers";
import { rollDeterministicDie } from "../../../packages/engine/src/game/state/draw-random";
import { createGameAfterSetup } from "../../../packages/engine/src/index";
import { DEMO_DECKS, RandomPurposeCode } from "../../../packages/shared/src/index";

export const roanoke = 1305;
export const roanokeAgenda = 588;
export const roanokeIce = 440;
export function roanokeFixture(seed: number, asInstalled = true) {
  const matchId = `roanoke-native-${seed}-${asInstalled}`;
  const state = toCorpTurnFromRunnerMain(toRunnerTurn(createGameAfterSetup({
    seed: matchId, matchId, corpDeck: DEMO_DECKS.demo_corp_001, runnerDeck: DEMO_DECKS.demo_runner_001,
  })));
  const source = asInstalled ? addRezzedCorpRootForTest(state, roanoke, "r1", "roanoke") : addCorpCardToHqForTest(state, roanoke, "roanoke-from-hq");
  if (!asInstalled) addRezzedCorpRootForTest(state, 1173, "r1", "roanoke-old-region");
  const existingIce = addRezzedCorpIceForTest(state, 440, "r1", "roanoke-guard");
  const agenda = addCorpCardToHqForTest(state, roanokeAgenda, "roanoke-agenda");
  const ice = addCorpCardToHqForTest(state, roanokeIce, "roanoke-ice");
  state.corp.credits = 7;
  return { state, source, agenda, ice, existingIce };
}
export function findRoanokeRoll(rolls: readonly number[], selection: "agenda" | "ice" = "agenda") {
  for (let i = 0; i < 80; i++) {
    const f = roanokeFixture(i);
    const probe = structuredClone(f.state);
    const expected = rollDeterministicDie(probe, [RandomPurposeCode.LocalInstallDie, f.source, f[selection], f.state.stateVersion + 2]);
    if (rolls.includes(expected)) return { ...f, expected, selection };
  }
  throw Error("roanoke_fixture_roll_not_found");
}

export function startRoanoke(f: ReturnType<typeof roanokeFixture>) {
  return apply(f.state, "corp", (a) => a.type === "activated_card_ability" && a.source === f.source);
}

export function selectRoanokeInstall(f: ReturnType<typeof roanokeFixture>, opened: ReturnType<typeof startRoanoke>, selected: "agenda" | "ice") {
  const option = opened.pendingChoice!.options.find((o) => o.value === f[selected]);
  if (!option) throw Error("roanoke_fixture_install_option_missing");
  return applyChoice(opened, "corp", option.id);
}
