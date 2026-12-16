import { createGameAfterSetup } from "../../../packages/engine/src/index";
import { DEMO_DECKS, type GameState } from "../../../packages/shared/src/index";
import {
  moveRunnerCardToGrip,
  toRunnerTurnFromCorpMain,
} from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import { removeFromAllZones } from "../../../packages/engine/src/game/state/zone-mutation";
import { apply, offer } from "../lobe-yank/fixture";
export { apply, offer, assertReplay } from "../lobe-yank/fixture";

export const runnerDeck = {
  ...DEMO_DECKS.demo_runner_001,
  id: "cm-r018-runner",
  cards: [
    ...DEMO_DECKS.demo_runner_001.cards,
    { id: 1055, quantity: 2 },
    ...[1263, 678, 1053, 203].map((id) => ({ id, quantity: 1 })),
  ],
};
export function kelpFixture() {
  let s = createGameAfterSetup({ seed: "cm-r018", runnerDeck });
  s = apply(
    s,
    offer(s, "corp", (a) => a.type === "mandatory_draw"),
  );
  s = toRunnerTurnFromCorpMain(s);
  s.runner.credits = 20;
  const tanks = Object.values(s.cardInstances)
    .filter((c) => c.definitionId === 1055)
    .map((c) => c.instanceId);
  for (const id of tanks) {
    removeFromAllZones(s, id);
    s.runner.grip.push(id);
    s.cardInstances[id]!.zone = { side: "runner", zone: "grip" };
  }
  const ordinary = moveRunnerCardToGrip(s, 678);
  const returnable = moveRunnerCardToGrip(s, 1263);
  const hardware = moveRunnerCardToGrip(s, 1053);
  return { s, tanks, ordinary, returnable, hardware };
}
export function install(s: GameState, target: string) {
  return apply(
    s,
    offer(s, "runner", (a) => a.type === "install_card" && a.source === target),
  );
}
function finishDiscard(state: GameState) {
  while (state.pendingChoice?.source === "discard_phase") {
    const choice = state.pendingChoice;
    const discard = [...choice.options]
      .sort((a, b) => {
        const kelp = (o: typeof a) =>
          Number(state.cardInstances[String(o.value)]?.definitionId === 1055);
        return kelp(a) - kelp(b);
      })
      .slice(0, choice.minSelections)
      .map((o) => o.id);
    state = apply(
      state,
      offer(state, choice.side, (a) => a.type === "resolve_choice"),
      { choiceId: choice.choiceId, selectedOptionIds: discard },
    );
  }
  return state;
}
function startCorp(s: GameState) {
  s = finishDiscard(
    apply(
      s,
      offer(s, "runner", (a) => a.type === "end_turn"),
    ),
  );
  return apply(
    s,
    offer(s, "corp", (a) => a.type === "mandatory_draw"),
  );
}
export function nextRunner(s: GameState) {
  s = startCorp(s);
  return finishDiscard(
    apply(
      s,
      offer(s, "corp", (a) => a.type === "end_turn"),
    ),
  );
}
export function toCorp(s: GameState) {
  const next = startCorp(s);
  next.corp.credits = 20;
  return next;
}
export function corpTrash(s: GameState, cardId: string) {
  return apply(
    s,
    offer(
      s,
      "corp",
      (a) => a.type === "trash_resource" && a.payload?.resourceId === cardId,
    ),
  );
}
