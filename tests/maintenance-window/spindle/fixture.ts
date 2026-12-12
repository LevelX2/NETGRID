import {
  createGameAfterSetup,
  getLegalActions,
  getPlayerView,
} from "../../../packages/engine/src/index";
import { DEMO_DECKS, type GameState } from "../../../packages/shared/src/index";
import {
  putCorpIceOnServer,
  toRunnerTurn,
  removeEverywhere,
} from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
export { apply, choose, offer, assertReplay } from "../mule/fixture";
import { apply, choose, offer } from "../mule/fixture";

export const SPINDLE = 1225,
  HARDWARE = 357;
export const runnerDeck = {
  ...DEMO_DECKS.demo_runner_001,
  id: "spindle-runner",
  cards: [
    ...DEMO_DECKS.demo_runner_001.cards.filter(
      (c) => ![SPINDLE, HARDWARE, 358, 719, 213, 713, 228, 366].includes(c.id),
    ),
    ...[SPINDLE, HARDWARE, 358, 719, 213, 713, 228, 366].map((id) => ({
      id,
      quantity: 3,
    })),
  ],
};
export function fixture(hand = [SPINDLE, HARDWARE], iceDefinition = 17) {
  let state = toRunnerTurn(
    createGameAfterSetup({
      seed: "spindle-native",
      runnerDeck,
      corpDeck: {
        ...DEMO_DECKS.demo_corp_001,
        cards: [
          ...DEMO_DECKS.demo_corp_001.cards,
          ...[17, 449, 473].map((id) => ({ id, quantity: 3 })),
        ],
      },
    }),
  );
  state.runner.credits = 40;
  state.corp.credits = 40;
  state.runner.clicks = 12;
  for (const id of [...state.runner.grip]) {
    removeEverywhere(state, id);
    state.runner.stack.push(id);
    state.cardInstances[id]!.zone = { side: "runner", zone: "stack" };
  }
  const cards: string[] = [];
  for (const definitionId of hand) {
    const card = Object.values(state.cardInstances).find(
      (c) => c.definitionId === definitionId && !cards.includes(c.instanceId),
    )!;
    removeEverywhere(state, card.instanceId);
    state.runner.grip.push(card.instanceId);
    Object.assign(card, {
      zone: { side: "runner", zone: "grip" },
      faceup: false,
      rezzed: false,
    });
    cards.push(card.instanceId);
  }
  const ice = putCorpIceOnServer(state, "rd", iceDefinition);
  return { state, before: structuredClone(state), cards, ice };
}
export function install(state: GameState, card: string, host?: string) {
  return apply(
    state,
    offer(
      state,
      "runner",
      "install_card",
      (a) => a.source === card && a.payload?.hostOnCardId === host,
    ),
  );
}
export function strength(
  state: GameState,
  id: string,
  side: "runner" | "corp" = "runner",
) {
  const view = getPlayerView(state, side);
  return (side === "runner" ? view.own.rig : view.opponent.rig)!.find(
    (c) => c.instanceId === id,
  )?.strength;
}
export function encounter(state: GameState, ice: string) {
  let s = apply(
    state,
    offer(state, "runner", "start_run", (a) => a.payload?.serverId === "rd"),
  );
  if (!s.cardInstances[ice]!.rezzed)
    s = apply(
      s,
      offer(s, "corp", "rez_ice", (a) => a.source === ice),
    );
  else if (s.activeSide === "corp")
    s = apply(
      s,
      getLegalActions(s, "corp").find(
        (a) => a.type === "decline_rez" || a.type === "continue_run",
      )!,
    );
  if (s.timingPoint === "run.jack_out_window")
    s = apply(s, offer(s, "runner", "continue_run"));
  return s;
}
export function endRun(state: GameState) {
  let s = state;
  for (let n = 0; s.run && n < 20; n++) {
    const a = getLegalActions(s, s.activeSide).find((a) =>
      [
        "jack_out",
        "continue_run",
        "decline_rez",
        "access_card",
        "steal_agenda",
        "decline_trash",
      ].includes(a.type),
    );
    if (!a) throw Error("spindle_run_end_action_missing");
    s = apply(s, a);
  }
  if (s.run) throw Error("spindle_run_did_not_end");
  return s;
}
export function nextSideTurn(state: GameState) {
  let s = apply(state, offer(state, state.activeSide, "end_turn"));
  while (s.pendingChoice?.source === "discard_phase")
    s = choose(s, s.pendingChoice.options[0]!.id);
  return s;
}
