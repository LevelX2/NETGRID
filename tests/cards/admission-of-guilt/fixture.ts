import { DEMO_DECKS, type GameState } from "../../../packages/shared/src/index";
import { createGameAfterSetup } from "../../../packages/engine/src/index";
import {
  apply,
  applyChoices,
  moveCorpCardToHq,
} from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";

export const admission = 1101;
export const pattern = 1107;
export const corpDeck = {
  ...DEMO_DECKS.demo_corp_001,
  cards: [
    ...DEMO_DECKS.demo_corp_001.cards,
    { id: admission, quantity: 1 },
    { id: pattern, quantity: 1 },
  ],
};
export function admissionPosition() {
  const state = apply(
    createGameAfterSetup({
      seed: "rip-admission-of-guilt",
      corpDeck,
      runnerDeck: DEMO_DECKS.demo_runner_001,
    }),
    "corp",
    (a) => a.type === "mandatory_draw",
  );
  return { state, id: moveCorpCardToHq(state, admission) };
}
export function installAdmission(state: GameState, id: string) {
  return apply(
    state,
    "corp",
    (a) =>
      a.type === "install_card" &&
      a.source === id &&
      a.payload?.serverId === "new_remote",
  );
}
export function runAtAdmission(state: GameState, id: string) {
  const server = state.corp.servers.find((s) => s.root.includes(id))!.id;
  let runner = apply(state, "corp", (a) => a.type === "end_turn");
  const choice = runner.pendingChoice;
  if (choice?.source === "discard_phase" && choice.side === "corp")
    runner = applyChoices(
      runner,
      "corp",
      choice.options.slice(0, choice.minSelections).map((o) => o.id),
    );
  return apply(
    runner,
    "runner",
    (a) => a.type === "start_run" && a.payload?.serverId === server,
  );
}
