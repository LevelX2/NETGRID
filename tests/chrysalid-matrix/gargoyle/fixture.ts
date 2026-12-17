import { createGameAfterSetup } from "../../../packages/engine/src/index";
import { DEMO_DECKS, type GameState } from "../../../packages/shared/src/index";
import {
  putCorpIceOnServer,
  toRunnerTurnFromCorpMain,
} from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import { apply, offer } from "../lobe-yank/fixture";
export { apply, offer, assertReplay } from "../lobe-yank/fixture";
export const corpDeck = {
  ...DEMO_DECKS.demo_corp_001,
  id: "cm-c028-corp",
  cards: [
    ...DEMO_DECKS.demo_corp_001.cards,
    ...[1028, 449, 491].map((id) => ({ id, quantity: 1 })),
  ],
};
export function gargoyle({
  wallRezzed = true,
  sourceRezzed = false,
  credits = 20,
  attacked = "rd",
}: {
  wallRezzed?: boolean;
  sourceRezzed?: boolean;
  credits?: number;
  attacked?: string;
} = {}) {
  let s = createGameAfterSetup({ seed: "cm-c028", corpDeck });
  s = apply(
    s,
    offer(s, "corp", (a) => a.type === "mandatory_draw"),
  );
  const source = putCorpIceOnServer(s, "hq", 1028);
  const wall = putCorpIceOnServer(s, "rd", 449);
  const hiddenWall = putCorpIceOnServer(s, "archives", 491);
  s.cardInstances[source]!.faceup = sourceRezzed;
  s.cardInstances[source]!.rezzed = sourceRezzed;
  s.cardInstances[wall]!.faceup = wallRezzed;
  s.cardInstances[wall]!.rezzed = wallRezzed;
  s = toRunnerTurnFromCorpMain(s);
  s.corp.credits = credits;
  const started = apply(
    s,
    offer(
      s,
      "runner",
      (a) => a.type === "start_run" && a.payload?.serverId === attacked,
    ),
  );
  return { s, source, wall, hiddenWall, started };
}
export function choose(s: GameState, id: string) {
  return apply(
    s,
    offer(s, "corp", (a) => a.type === "resolve_choice"),
    { choiceId: s.pendingChoice!.choiceId, selectedOptionIds: [id] },
  );
}
export function moves(s: GameState) {
  return (
    s.pendingChoice?.options.filter((o) => o.id.startsWith("ice_self_move_")) ??
    []
  );
}
export function moved() {
  const f = gargoyle();
  return { ...f, after: choose(f.started, moves(f.started)[0]!.id) };
}
