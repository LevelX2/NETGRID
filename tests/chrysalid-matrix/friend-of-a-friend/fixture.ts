import { createGameAfterSetup } from "../../../packages/engine/src/index";
import { DEMO_DECKS, type GameState } from "../../../packages/shared/src/index";
import {
  moveRunnerCardToGrip,
  toRunnerTurnFromCorpMain,
} from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import { removeFromAllZones } from "../../../packages/engine/src/game/state/zone-mutation";
import { apply, offer } from "../lobe-yank/fixture";
import { advance } from "../pug-underwood/fixture";
export { apply, offer, assertReplay } from "../lobe-yank/fixture";
export { advance } from "../pug-underwood/fixture";
export const deck = {
  ...DEMO_DECKS.demo_runner_001,
  id: "cm-r036-runner",
  cards: [
    ...DEMO_DECKS.demo_runner_001.cards,
    { id: 678, quantity: 2 },
    ...[1073, 1055, 1060, 199, 357].map((id) => ({ id, quantity: 1 })),
  ],
};

function move(s: GameState, id: string, kind: "grip" | "stack") {
  removeFromAllZones(s, id);
  s.runner[kind].push(id);
  s.cardInstances[id] = {
    ...s.cardInstances[id]!,
    zone: { side: "runner", zone: kind },
    faceup: kind === "grip",
    rezzed: kind === "grip",
  };
}
export function ready({ choosePug = false, kelp = false } = {}) {
  let s = createGameAfterSetup({ seed: "cm-r036", runnerDeck: deck });
  s = apply(
    s,
    offer(s, "corp", (a) => a.type === "mandatory_draw"),
  );
  s = toRunnerTurnFromCorpMain(s);
  s.runner.credits = 15;
  const source = moveRunnerCardToGrip(s, 1073);
  const kelpId = moveRunnerCardToGrip(s, 1055);
  if (kelp) s = install(s, kelpId);
  const hardware = moveRunnerCardToGrip(s, 357);
  const copies = Object.values(s.cardInstances).filter(
    (card) => card.definitionId === 678,
  );
  const [one, two] = copies.map((c) => c.instanceId);
  move(s, one!, "grip");
  s = install(s, one!);
  move(s, two!, "stack");
  const hidden = moveRunnerCardToGrip(s, 199);
  move(s, hidden, "stack");
  const pug = moveRunnerCardToGrip(s, 1060);
  move(s, pug, "stack");
  return {
    s,
    source,
    old: one!,
    target: choosePug ? pug : two!,
    hidden,
    pug,
    hardware,
    kelpId,
  };
}

export function install(s: GameState, target: string) {
  return apply(
    s,
    offer(s, "runner", (a) => a.type === "install_card" && a.source === target),
  );
}
export function play(s: GameState, source: string) {
  return apply(
    s,
    offer(s, "runner", (a) => a.type === "play_event" && a.source === source),
  );
}
export function pick(s: GameState, cardId: string) {
  return apply(
    s,
    offer(s, "runner", (a) => a.type === "resolve_choice"),
    {
      choiceId: s.pendingChoice!.choiceId,
      selectedOptionIds: [`card_${cardId}`],
    },
  );
}
export function installed(f = ready()) {
  const opened = play(f.s, f.source);
  const after = pick(opened, f.target);
  return { ...f, opened, after };
}
export function returned() {
  const f = installed();
  return { ...f, after: advance(f.after, "runner") };
}
