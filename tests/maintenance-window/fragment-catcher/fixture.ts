import { createGameAfterSetup } from "../../../packages/engine/src/index";
import {
  DEMO_DECKS,
  type DamageType,
  type GameState,
} from "../../../packages/shared/src/index";
import {
  encounterIce,
  moveCorpCardToHq,
  moveRunnerCardCopyToGrip,
  putCorpIceOnServer,
  toRunnerTurnFromCorpMain,
} from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import {
  createDamageImminentEvent,
  openDamageResolutionWindow,
} from "../../../packages/engine/src/game/damage/damage-core";
import {
  apply,
  choose,
  offer,
  prevent,
  assertReplay,
} from "../repair-reactive-group/fixture";
export { apply, choose, offer, prevent, assertReplay };

export function fixture(ids = [733]) {
  let state = createGameAfterSetup({
    seed: "fragment-catcher-native",
    corpDeck: {
      ...DEMO_DECKS.demo_corp_001,
      cards: [
        ...DEMO_DECKS.demo_corp_001.cards,
        { id: 446, quantity: 2 },
        { id: 514, quantity: 2 },
      ],
    },
    runnerDeck: {
      ...DEMO_DECKS.demo_runner_001,
      cards: [
        ...DEMO_DECKS.demo_runner_001.cards,
        ...[733, 677, 715, 641].map((id) => ({ id, quantity: 3 })),
      ],
    },
  });
  state = apply(
    state,
    offer(state, "corp", (a) => a.type === "mandatory_draw"),
  );
  state.runner.credits = 30;
  state.corp.credits = 30;
  const ice = putCorpIceOnServer(state, "hq", 446);
  state = toRunnerTurnFromCorpMain(state);
  state.runner.clicks = 8; // Bounded setup budget; installation still uses native actions.
  const installed: Record<number, string[]> = {};
  for (const definitionId of ids) {
    const id = moveRunnerCardCopyToGrip(state, definitionId);
    state = apply(
      state,
      offer(
        state,
        "runner",
        (a) => a.type === "install_card" && a.source === id,
      ),
    );
    (installed[definitionId] ??= []).push(id);
  }
  return { state, installed, ice };
}

export function runDamage(f: ReturnType<typeof fixture>) {
  const state = encounterIce(f.state, "hq", 446);
  return apply(
    state,
    offer(
      state,
      "runner",
      (a) => a.type === "continue_run" && a.payload?.encounterContinue === true,
    ),
  );
}

export function corpDamage(f: ReturnType<typeof fixture>) {
  let state = apply(
    f.state,
    offer(f.state, "runner", (a) => a.type === "end_turn"),
  );
  while (state.pendingChoice?.source === "discard_phase")
    state = choose(state, state.pendingChoice.options[0]!.id);
  state = apply(
    state,
    offer(state, "corp", (a) => a.type === "mandatory_draw"),
  );
  state.runner.tags = 1;
  const operation = moveCorpCardToHq(state, 514);
  return apply(
    state,
    offer(
      state,
      "corp",
      (a) => a.type === "play_operation" && a.source === operation,
    ),
  );
}

// Parameter boundary at the common damage owner; native opening actions are tested separately.
export function packet(
  state: GameState,
  damageType: DamageType,
  amount: number,
  preventable = true,
) {
  const event = createDamageImminentEvent(state, {
    damageId: "fragment-catcher-packet",
    damageType,
    amount,
    source: "operation:514",
    randomSource: ["c", 514],
  });
  if (!preventable) event.payload.cannotBePrevented = true;
  const action = structuredClone(
    offer(state, state.activeSide, (a) => a.type === "gain_credit"),
  );
  const opened = openDamageResolutionWindow(state, event, action);
  if (opened) state.stateVersion++;
  return { state, event, opened };
}
