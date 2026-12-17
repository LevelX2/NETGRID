import {
  createGameAfterSetup,
  getLegalActions,
} from "../../../packages/engine/src";
import {
  apply,
  applyChoice,
  moveRunnerCardCopyToGrip,
  toRunnerTurnFromCorpMain,
} from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import { DEMO_DECKS, type GameState } from "../../../packages/shared/src";

export const DANSHI = 1282;
export const ARASAKA = 1281;
export const CITY_SURVEILLANCE = 525;

export function danshiFixture(seed = "danshi-licenses", first = DANSHI) {
  let ready = createGameAfterSetup({
    seed,
    runnerDeck: {
      ...DEMO_DECKS.demo_runner_001,
      cards: [
        ...DEMO_DECKS.demo_runner_001.cards,
        { id: DANSHI, quantity: 1 },
        { id: ARASAKA, quantity: 1 },
      ],
    },
    corpDeck: {
      ...DEMO_DECKS.demo_corp_001,
      cards: [
        ...DEMO_DECKS.demo_corp_001.cards,
        { id: CITY_SURVEILLANCE, quantity: 1 },
      ],
    },
  });
  ready = apply(ready, "corp", (a) => a.type === "mandatory_draw");
  ready = toRunnerTurnFromCorpMain(ready);
  const danshi = moveRunnerCardCopyToGrip(ready, DANSHI);
  const arasaka = moveRunnerCardCopyToGrip(ready, ARASAKA);
  ready.runner.credits = 14;
  ready.runner.clicks = 4;
  const state = apply(
    ready,
    "runner",
    (a) =>
      a.type === "install_card" &&
      a.source === (first === DANSHI ? danshi : arasaka),
  );
  return { ready, state, danshi, arasaka };
}

export function danshiRemove(
  state: GameState,
  id: string,
  mode: "one" | "all",
) {
  return getLegalActions(state, "runner").find(
    (a) =>
      a.type === "activated_card_ability" &&
      a.source === id &&
      a.payload?.cardImplementationAbilityKey ===
        (mode === "all" ? "license_remove_all_tags" : "license_remove_one_tag"),
  );
}

export function nextCorp(s: GameState, keep?: string) {
  let state = apply(s, "runner", (a) => a.type === "end_turn");
  while (state.pendingChoice?.source === "discard_phase") {
    const discard = state.pendingChoice.options.find(
      (o) => o.id !== keep && o.value !== keep,
    );
    if (!discard) throw Error("No valid non-license discard");
    state = applyChoice(state, state.pendingChoice.side, discard.id);
  }
  state = apply(state, "corp", (a) => a.type === "mandatory_draw");
  state.corp.credits = 7;
  return state;
}

export function corpTrashesLicense(s: GameState, id: string) {
  return apply(
    s,
    "corp",
    (a) => a.type === "trash_resource" && a.payload?.resourceId === id,
  );
}
