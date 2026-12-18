import { createGameAfterSetup } from "../../../packages/engine/src/index";
import { DEMO_DECKS, type GameState } from "../../../packages/shared/src/index";
import {
  encounterIce,
  moveRunnerCardCopyToGrip,
  putCorpIceOnServer,
  toRunnerTurnFromCorpMain,
} from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import { apply, choose, offer, assertReplay } from "../mule/fixture";
export { apply, choose, offer, assertReplay };
export function fixture(programs = [712, 224], iceDefinitionId = 691) {
  const runnerIds = [
    ...new Set([712, 224, 668, 677, 694, 686, 692, 191, ...programs]),
  ];
  let state = createGameAfterSetup({
    seed: "bodyguard-native",
    corpDeck: {
      ...DEMO_DECKS.demo_corp_001,
      cards: [
        ...DEMO_DECKS.demo_corp_001.cards,
        { id: iceDefinitionId, quantity: 3 },
      ],
    },
    runnerDeck: {
      ...DEMO_DECKS.demo_runner_001,
      cards: [
        ...DEMO_DECKS.demo_runner_001.cards.filter(
          (c) => !runnerIds.includes(c.id),
        ),
        ...runnerIds.map((id) => ({
          id,
          quantity: 3,
        })),
      ],
    },
  });
  state = apply(state, offer(state, "corp", "mandatory_draw"));
  state.runner.credits = 60;
  state.corp.credits = 60;
  const ice = putCorpIceOnServer(state, "rd", iceDefinitionId);
  state = toRunnerTurnFromCorpMain(state);
  state.runner.clicks = 12;
  const installed: Record<number, string[]> = {};
  for (const id of programs) {
    const card = moveRunnerCardCopyToGrip(state, id);
    state = apply(
      state,
      offer(state, "runner", "install_card", (a) => a.source === card),
    );
    (installed[id] ??= []).push(card);
  }
  return { state, ice, installed, iceDefinitionId };
}
export function encounter(f: ReturnType<typeof fixture>) {
  let state = encounterIce(f.state, "rd", f.iceDefinitionId);
  if (
    state.pendingChoice?.source === "ice_encounter.optional_counter_subroutine"
  )
    state = choose(state, "use");
  return state;
}
export function threaten(state: GameState, target: string) {
  state = apply(state, offer(state, "runner", "continue_run"));
  return choose(
    state,
    state.pendingChoice!.options.find((o) => o.value === target)!.id,
  );
}
export function protect(state: GameState, source: string, target: string) {
  const option = state.pendingChoice!.options.find(
    (o) => o.metadata?.sourceCardInstanceId === source,
  )!;
  state = choose(state, option.id);
  return choose(state, target);
}
