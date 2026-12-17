import { createGameAfterSetup } from "../../../packages/engine/src/index";
import { DEMO_DECKS, RandomPurposeCode, type GameState } from "../../../packages/shared/src/index";
import { apply, installRunnerHardwareForTest, keepOnlyCorpHqCards, toRunnerTurnFromCorpMain } from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import { addCorpCardToHqForTest, addRezzedCorpIceForTest } from "../../../packages/engine/src/test-fixtures/index-test-helpers";
import { rollDeterministicDie } from "../../../packages/engine/src/game/state/draw-random";
export const cyberPsychosis = 1308;
export function cyberPsychosisFixture(seed = "base", tagged = true, equipped = true) {
  const matchId = `cyber-psychosis-${seed}`;
  const corp = apply(createGameAfterSetup({
    seed: matchId, matchId, corpDeck: DEMO_DECKS.demo_corp_001,
    runnerDeck: { ...DEMO_DECKS.demo_runner_001, cards: [...DEMO_DECKS.demo_runner_001.cards,
      { id: 346, quantity: 1 }, { id: 337, quantity: 1 }, { id: 357, quantity: 1 },
    ] },
  }), "corp", (a) => a.type === "mandatory_draw");
  const source = addCorpCardToHqForTest(corp, cyberPsychosis, "cyber-psychosis-operation");
  const second = addCorpCardToHqForTest(corp, cyberPsychosis, "cyber-psychosis-second");
  keepOnlyCorpHqCards(corp, [source, second]);
  const ordinary = installRunnerHardwareForTest(corp, 357);
  const cyber = equipped ? installRunnerHardwareForTest(corp, 346) : undefined;
  const armored = equipped ? installRunnerHardwareForTest(corp, 337) : undefined;
  corp.runner.tags = tagged ? 1 : 0;
  addRezzedCorpIceForTest(corp, 440, "hq", "cyber-psychosis-hq");
  addRezzedCorpIceForTest(corp, 440, "rd", "cyber-psychosis-rd");
  return { corp, source, second, ordinary, cyber, armored };
}

export function startWithCyberPsychosis(f: ReturnType<typeof cyberPsychosisFixture>, two = false) {
  let infected = apply(f.corp, "corp", (a) => a.type === "play_operation" && a.source === f.source);
  if (two) infected = apply(infected, "corp", (a) => a.type === "play_operation" && a.source === f.second);
  return toRunnerTurnFromCorpMain(infected);
}

export function findCyberPsychosisRoll(expected: number, two = false, clearTag = false) {
  for (let n = 0; n < 80; n++) {
    const f = cyberPsychosisFixture(String(n));
    const infected = startWithCyberPsychosis(f, two);
    const runner = clearTag ? apply(infected, "runner", (a) => a.type === "remove_tag") : infected;
    const roll = rollDeterministicDie(structuredClone(runner), [RandomPurposeCode.CyberPsychosisRunDie, cyberPsychosis, runner.stateVersion + 1]);
    if (roll === expected) return { ...f, runner };
  }
  throw Error("No Cyber-Psychosis fixture for the requested die");
}

export function attemptWithCyberPsychosis(state: GameState) {
  return apply(state, "runner", (a) => a.type === "start_run" && a.payload?.serverId === "archives");
}
