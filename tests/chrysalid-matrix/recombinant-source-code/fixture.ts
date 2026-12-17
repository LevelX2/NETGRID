import { createGameAfterSetup } from "../../../packages/engine/src/index";
import { DEMO_DECKS, type GameState } from "../../../packages/shared/src/index";
import {
  installRunnerProgramForTest,
  moveRunnerCardToGrip,
  toRunnerTurnFromCorpMain,
} from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import { removeFromAllZones } from "../../../packages/engine/src/game/state/zone-mutation";
import { apply, offer } from "../lobe-yank/fixture";
export { apply, offer, assertReplay } from "../lobe-yank/fixture";
export const runnerDeck = {
  ...DEMO_DECKS.demo_runner_001,
  id: "cm-r031-runner",
  cards: [
    ...DEMO_DECKS.demo_runner_001.cards,
    ...[1068, 226, 266, 268, 283, 267, 281].map((id) => ({ id, quantity: 1 })),
  ],
};
export function ready({
  credits = 3,
  installed = 2,
  memory = 4,
  hosted = false,
} = {}) {
  let s = createGameAfterSetup({ seed: "cm-r031", runnerDeck });
  s = apply(
    s,
    offer(s, "corp", (a) => a.type === "mandatory_draw"),
  );
  s = toRunnerTurnFromCorpMain(s);
  const source = moveRunnerCardToGrip(s, 1068);
  const programs = [226, 266, 267]
    .slice(0, installed)
    .map((id) => installRunnerProgramForTest(s, id));
  const host = hosted ? installRunnerProgramForTest(s, 281) : undefined;
  if (host) {
    for (const id of programs.slice(0, 2)) s.cardInstances[id]!.hostedOn = host;
    s.runner.memoryUsed -= 2;
  }
  const stack = (def: number) => {
    const cardId = moveRunnerCardToGrip(s, def);
    removeFromAllZones(s, cardId);
    s.runner.stack.push(cardId);
    s.cardInstances[cardId] = {
      ...s.cardInstances[cardId]!,
      faceup: false,
      rezzed: false,
      zone: { side: "runner", zone: "stack" },
    };
    return cardId;
  };
  const expensive = stack(268);
  const other = stack(283);
  s.runner.credits = credits;
  s.runner.memoryLimit = memory;
  return { s, source, programs, expensive, other, host };
}
export function play(s: GameState, source: string) {
  return apply(
    s,
    offer(s, "runner", (a) => a.type === "play_event" && a.source === source),
  );
}
export function pick(s: GameState, cards: string[]) {
  return apply(
    s,
    offer(s, "runner", (a) => a.type === "resolve_choice"),
    {
      choiceId: s.pendingChoice!.choiceId,
      selectedOptionIds: cards.map((id) => `card_${id}`),
    },
  );
}
export function search(scenario = ready()) {
  const played = play(scenario.s, scenario.source);
  return {
    ...scenario,
    played,
    searched: pick(played, scenario.programs.slice(0, 2)),
  };
}
export function paid() {
  const f = search();
  return { ...f, after: pick(f.searched, [f.expensive]) };
}
