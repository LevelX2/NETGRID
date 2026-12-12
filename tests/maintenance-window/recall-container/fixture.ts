import {
  createGameAfterSetup,
  getLegalActions,
} from "../../../packages/engine/src/index";
import type { GameState } from "../../../packages/shared/src/index";
import {
  apply,
  moveRunnerCardCopyToGrip,
  putCorpRootInRemote,
  toRunnerTurnFromCorpMain,
  ONR_V1_9_20_GLOBAL_MODIFIER_CORP_DECK,
  ONR_V1_RUNNER_DECK,
} from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";

export const CARD = 1239;
export const corpDeck = {
  ...ONR_V1_9_20_GLOBAL_MODIFIER_CORP_DECK,
  cards: [
    ...ONR_V1_9_20_GLOBAL_MODIFIER_CORP_DECK.cards.filter((c) => c.id !== 541),
    { id: CARD, quantity: 2 },
    { id: 541, quantity: 1 },
    ...[628, 663, 669, 684, 627, 636, 654].map((id) => ({ id, quantity: 1 })),
  ],
};
export const runnerDeck = {
  ...ONR_V1_RUNNER_DECK,
  cards: [
    ...ONR_V1_RUNNER_DECK.cards.filter(
      (c) => ![668, 644, 354, 733].includes(c.id),
    ),
    { id: 668, quantity: 1 },
    { id: 644, quantity: 1 },
    { id: 354, quantity: 1 },
    { id: 733, quantity: 1 },
    { id: 251, quantity: 5 },
  ],
};
export function fixture(
  options: {
    rezzed?: boolean;
    credits?: number;
    runnerTurn?: boolean;
    hardware?: number[];
  } = {},
) {
  let state = createGameAfterSetup({
    seed: "recall-container",
    corpDeck,
    runnerDeck,
  });
  state = apply(state, "corp", (a) => a.type === "mandatory_draw");
  const source = putCorpRootInRemote(state, CARD);
  state.cardInstances[source]!.rezzed = options.rezzed ?? false;
  state.cardInstances[source]!.faceup = options.rezzed ?? false;
  state.corp.credits = options.credits ?? 2;
  state.runner.credits = 30;
  const hardware: string[] = [];
  if (options.runnerTurn !== false) {
    state = toRunnerTurnFromCorpMain(state);
    for (const id of options.hardware ?? [668, 644]) {
      const cardId = moveRunnerCardCopyToGrip(state, id);
      state = apply(
        state,
        "runner",
        (a) => a.type === "install_card" && a.source === cardId,
      );
      hardware.push(cardId);
    }
    state.runner.credits = 10;
  }
  return { state, source, hardware };
}
export function access(state: GameState, serverId = "r1") {
  let next = apply(
    state,
    "runner",
    (a) => a.type === "start_run" && a.payload?.serverId === serverId,
  );
  for (let i = 0; i < 10; i++) {
    if (!next.run) return next;
    if (getLegalActions(next, "runner").some((a) => a.type === "access_card"))
      return apply(next, "runner", (a) => a.type === "access_card");
    const pass = getLegalActions(next, "corp").find(
      (a) => a.type === "decline_rez",
    );
    next = pass
      ? apply(next, "corp", (a) => a.actionId === pass.actionId)
      : apply(next, "runner", (a) => a.type === "continue_run");
  }
  throw Error("recall_access_not_reached");
}
export function cashOut(state: GameState, source: string) {
  return apply(
    state,
    "corp",
    (a) => a.type === "activated_card_ability" && a.source === source,
  );
}
