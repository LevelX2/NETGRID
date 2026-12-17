import {
  createGameAfterSetup,
  getLegalActions,
} from "../../../packages/engine/src/index";
import {
  installRunnerHardwareForTest,
  installRunnerProgramCopyForTest,
  keepOnlyCorpHqCard,
  moveCorpCardToHq,
  putCorpIceOnServer,
  toCorpTurnFromRunnerMain,
} from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import { DEMO_DECKS, type GameState } from "../../../packages/shared/src/index";
import {
  apply,
  offer,
} from "../../maintenance-window/repair-reactive-group/fixture";
export {
  apply,
  assertReplay,
  offer,
} from "../../maintenance-window/repair-reactive-group/fixture";

export const recall = 1036;
export const chosenProgram = 278;
export const singleHardware = 1054;
export const excluded = [223, 281, 337, 356];
export const corpDeck = {
  ...DEMO_DECKS.demo_corp_001,
  id: "cm-forced-recall-corp",
  cards: [
    ...DEMO_DECKS.demo_corp_001.cards,
    { id: recall, quantity: 1 },
    { id: 446, quantity: 1 },
  ],
};
const runnerDeck = {
  ...DEMO_DECKS.demo_runner_001,
  id: "cm-forced-recall-runner",
  cards: [
    ...DEMO_DECKS.demo_runner_001.cards,
    ...[chosenProgram, singleHardware, ...excluded].map((id) => ({
      id,
      quantity: id === chosenProgram ? 3 : 1,
    })),
  ],
};
function unsuccessfulRun(state: GameState) {
  let after = apply(
    state,
    offer(
      state,
      "runner",
      (a) => a.type === "start_run" && a.payload?.serverId === "archives",
    ),
  );
  for (let i = 0; after.run && i < 12; i++) {
    const legal = getLegalActions(after, after.activeSide);
    const next =
      legal.find((a) => a.type === "jack_out" || a.type === "decline_rez") ??
      legal.find((a) => a.type === "continue_run");
    if (!next) throw Error("cannot close eligible run before access");
    after = apply(after, next);
  }
  if (after.run) throw Error("did not end run");
  return after;
}
export function forcedRecallFixture({
  credits = 7,
  attempts = 2,
  tags = 2,
  copies = 2,
  addExcluded = false,
} = {}) {
  const matchId = `cm-forced-recall-${credits}-${attempts}-${tags}-${copies}-${addExcluded}`;
  let state = createGameAfterSetup({
    matchId,
    seed: "cm-forced-recall",
    corpDeck,
    runnerDeck,
  });
  state = apply(
    state,
    offer(state, "corp", (a) => a.type === "mandatory_draw"),
  );
  putCorpIceOnServer(state, "archives", 446);
  const source = moveCorpCardToHq(state, recall);
  // Two real jack-outs, in different turns, distinguish lifetime attempts from
  // successes and previous-turn counters. Preserve the operation in HQ.
  for (let i = 0; i < attempts; i++) {
    state = apply(
      state,
      offer(state, "corp", (a) => a.type === "end_turn"),
    );
    const discard = state.pendingChoice;
    if (discard?.source === "discard_phase" && discard.side === "corp")
      state = apply(
        state,
        offer(state, "corp", (a) => a.type === "resolve_choice"),
        {
          choiceId: discard.choiceId,
          selectedOptionIds: discard.options
            .filter((o) => o.value !== source)
            .slice(0, discard.minSelections)
            .map((o) => o.id),
        },
      );
    state = unsuccessfulRun(state);
    state = toCorpTurnFromRunnerMain(state);
  }
  state.corp.credits = credits;
  state.runner.tags = tags;
  if (!state.corp.hq.includes(source)) moveCorpCardToHq(state, recall);
  keepOnlyCorpHqCard(state, source);
  const installed = Array.from({ length: copies }, () =>
    installRunnerProgramCopyForTest(state, chosenProgram),
  );
  const heldCopy =
    state.runner.stack.find(
      (id) => state.cardInstances[id]?.definitionId === chosenProgram,
    ) ??
    state.runner.grip.find(
      (id) => state.cardInstances[id]?.definitionId === chosenProgram,
    );
  const hardware = installRunnerHardwareForTest(state, singleHardware);
  const barred = addExcluded
    ? [
        ...excluded
          .slice(0, 2)
          .map((id) => installRunnerProgramCopyForTest(state, id)),
        ...excluded
          .slice(2)
          .map((id) => installRunnerHardwareForTest(state, id)),
      ]
    : [];
  return { state, source, installed, hardware, heldCopy, barred };
}
