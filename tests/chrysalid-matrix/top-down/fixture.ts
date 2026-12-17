import { createGameAfterSetup } from "../../../packages/engine/src/index";
import { DEMO_DECKS, type GameState } from "../../../packages/shared/src/index";
import {
  moveCorpCardToHq,
  putCorpIceOnServer,
} from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import { apply, offer } from "../lobe-yank/fixture";
export { apply, offer, assertReplay } from "../lobe-yank/fixture";
export const corpDeck = {
  ...DEMO_DECKS.demo_corp_001,
  id: "cm-c032-corp",
  cards: [
    ...DEMO_DECKS.demo_corp_001.cards,
    ...[1032, 449, 435].map((id) => ({ id, quantity: 1 })),
  ],
};
export function topDown({
  sameFort = false,
  credits = 20,
  one = false,
}: { sameFort?: boolean; credits?: number; one?: boolean } = {}) {
  let s = createGameAfterSetup({ seed: "cm-c032", corpDeck });
  s = apply(
    s,
    offer(s, "corp", (a) => a.type === "mandatory_draw"),
  );
  const operation = moveCorpCardToHq(s, 1032);
  const a = putCorpIceOnServer(s, "hq", 449);
  const b = one
    ? undefined
    : putCorpIceOnServer(s, sameFort ? "hq" : "rd", 435);
  s.corp.credits = credits;
  return { s, a, b, operation };
}
export function play(s: GameState, source: string) {
  return apply(
    s,
    offer(s, "corp", (a) => a.type === "play_operation" && a.source === source),
  );
}
export function choose(s: GameState, ids: string[]) {
  return apply(
    s,
    offer(s, "corp", (a) => a.type === "resolve_choice"),
    { choiceId: s.pendingChoice!.choiceId, selectedOptionIds: ids },
  );
}
export function rezzing(s: GameState, target: string) {
  const option = s.pendingChoice?.options.find(
    (o) => o.metadata?.targetCardInstanceId === target,
  );
  if (!option) throw Error("actual C032 rez was unavailable");
  return choose(s, [option.id]);
}
export function swapped() {
  const f = topDown();
  const opened = play(f.s, f.operation);
  const after = choose(opened, [f.a, f.b!]);
  return { ...f, opened, after };
}
