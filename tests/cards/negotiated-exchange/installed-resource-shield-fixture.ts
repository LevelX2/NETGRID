import { DEMO_DECKS, type GameState } from "../../../packages/shared/src/index";
import {
  apply,
  applyChoices,
  createMechanicFixtureGameAfterSetup,
  installRunnerResourceForTest,
  moveCorpCardToHq,
  moveRunnerCardCopyToGrip,
} from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";

export const nash = 1297;
export const detectiveAgency = 498;
export const gwen = 1264;
export const hollow = 1293;
export const lylewood = 1296;

export function prepareNash(copyCount = 0) {
  let state = createMechanicFixtureGameAfterSetup({
    seed: "rip-nash-native",
    corpDeck: {
      ...DEMO_DECKS.demo_corp_001,
      cards: [
        ...DEMO_DECKS.demo_corp_001.cards.filter(
          ({ id }) => id !== detectiveAgency,
        ),
        { id: detectiveAgency, quantity: 1 },
      ],
    },
    runnerDeck: {
      ...DEMO_DECKS.demo_runner_001,
      cards: [
        ...DEMO_DECKS.demo_runner_001.cards.filter(
          ({ id }) => ![gwen, hollow, lylewood, nash].includes(id),
        ),
        { id: gwen, quantity: 1 },
        { id: hollow, quantity: 1 },
        { id: lylewood, quantity: 1 },
        { id: nash, quantity: 2 },
      ],
    },
  });
  const visible = installRunnerResourceForTest(state, lylewood);
  const returned = installRunnerResourceForTest(state, gwen);
  const hidden = installRunnerResourceForTest(state, hollow);
  state.cardInstances[hidden]!.faceup = false;
  state.cardInstances[hidden]!.rezzed = false;
  state = apply(state, "corp", (a) => a.type === "mandatory_draw");
  const agency = moveCorpCardToHq(state, detectiveAgency);
  state = apply(state, "corp", (a) => a.type === "end_turn");
  if (state.pendingChoice?.source === "discard_phase") {
    const discard = state.pendingChoice;
    state = applyChoices(
      state,
      "corp",
      discard.options
        .filter((option) => option.value !== agency)
        .slice(0, discard.minSelections)
        .map((option) => option.id),
    );
  }
  state.runner.credits = 8;
  state.runner.tags = 1;
  const copies: string[] = [];
  for (let i = 0; i < copyCount; i++) {
    const id = moveRunnerCardCopyToGrip(state, nash);
    const before = state;
    state = apply(
      state,
      "runner",
      (a) => a.type === "install_card" && a.source === id,
    );
    if (
      state.runner.credits !== before.runner.credits - 2 ||
      state.runner.clicks !== before.runner.clicks - 1
    )
      throw new Error("Nash did not use the printed install cost");
    copies.push(id);
  }
  return { runner: state, agency, visible, returned, hidden, copies };
}

export function playDetectiveAgency(state: GameState, card: string) {
  return apply(
    state,
    "corp",
    (a) => a.type === "play_operation" && a.source === card,
  );
}
