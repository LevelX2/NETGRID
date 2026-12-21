import { DEMO_DECKS } from "@netgrid/shared";
import { createGameAfterSetup } from "../index";
import { addRezzedCorpIceForTest } from "./index-test-helpers";
import {
  apply,
  applyChoice,
  encounterIce,
  moveCorpCardCopyToHq,
  toRunnerTurnFromCorpMain,
} from "./mechanic-smoke-fixtures";

export function jormungandFixture() {
  let state = createGameAfterSetup({
    seed: "native-jormungand",
    corpDeck: {
      ...DEMO_DECKS.demo_corp_001,
      cards: [
        ...DEMO_DECKS.demo_corp_001.cards,
        { id: 1316, quantity: 1 },
        { id: 1317, quantity: 1 },
      ],
    },
    runnerDeck: DEMO_DECKS.demo_runner_001,
  });

  state = apply(state, "corp", (a) => a.type === "mandatory_draw");
  state.corp.credits = 60;
  const inner = moveCorpCardCopyToHq(state, 1317);
  const jorm = moveCorpCardCopyToHq(state, 1316);
  for (const id of [inner, jorm])
    state = apply(
      state,
      "corp",
      (a) =>
        a.type === "install_card" &&
        a.source === id &&
        a.payload?.serverId === "rd",
    );
  state = toRunnerTurnFromCorpMain(state);
  const start = state;
  state = encounterIce(state, "rd", 1316);
  state = apply(state, "runner", (a) => a.type === "continue_run");
  state = apply(state, "runner", (a) => a.type === "end_turn");
  while (state.pendingChoice?.source === "discard_phase") {
    state = applyChoice(state, "runner", state.pendingChoice.options[0]!.id);
  }
  return { start, state, jorm, inner };
}

export function simultaneousConvoyFixture() {
  const { start, jorm, inner } = jormungandFixture();
  start.cardInstances[jorm]!.rezzed = true;
  start.cardInstances[jorm]!.faceup = true;
  const other = addRezzedCorpIceForTest(start, 1316, "hq", "second-convoy");
  let state = apply(start, "runner", (a) => a.type === "end_turn");
  while (state.pendingChoice?.source === "discard_phase")
    state = applyChoice(state, "runner", state.pendingChoice.options[0]!.id);
  return { start, state, jorm, inner, other };
}
