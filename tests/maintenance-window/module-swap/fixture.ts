import { CARD_DEFINITIONS } from "../../../packages/engine/src/card-definitions";
import {
  createGameAfterSetup,
  getLegalActions,
} from "../../../packages/engine/src/index";
import type {
  GameState,
  LegalAction,
} from "../../../packages/shared/src/index";
import {
  apply,
  applyChoices,
  toRunnerTurn,
  moveRunnerCardCopyToGrip,
  moveCorpCardToHq,
  toRunnerTurnFromCorpMain,
  ONR_V1_1_2K_CORP_DECK,
  ONR_V1_1_2K_RUNNER_DECK,
} from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";

export const definition = (title: string) => {
  const d = CARD_DEFINITIONS.find((c) => c.title === title);
  if (!d) throw Error(`Normal definition missing: ${title}`);
  return d;
};
export function fixture(
  returnDefinitionId = 226,
  targetDefinitionId = 266,
  iceTitle = "Hunter",
  sourceDefinitionId = 653,
) {
  const extras = [
    ...new Set([
      sourceDefinitionId,
      647,
      143,
      245,
      266,
      287,
      210,
      650,
      returnDefinitionId,
      targetDefinitionId,
    ]),
  ];
  let state = createGameAfterSetup({
    seed: "normal-module-swap",
    corpDeck: {
      ...ONR_V1_1_2K_CORP_DECK,
      cards: [
        ...ONR_V1_1_2K_CORP_DECK.cards.filter(
          (c) => c.id !== definition(iceTitle).id,
        ),
        { id: definition(iceTitle).id, quantity: 1 },
      ],
    },
    runnerDeck: {
      ...ONR_V1_1_2K_RUNNER_DECK,
      cards: [
        ...ONR_V1_1_2K_RUNNER_DECK.cards.filter((c) => !extras.includes(c.id)),
        ...extras.map((id) => ({ id, quantity: 3 })),
      ],
    },
  });
  state = apply(state, "corp", (a) => a.type === "mandatory_draw");
  state.corp.credits = 100;
  const ice = moveCorpCardToHq(state, definition(iceTitle).id);
  state = apply(
    state,
    "corp",
    (a) =>
      a.type === "install_card" &&
      a.source === ice &&
      a.payload?.serverId === "hq",
  );
  state = toRunnerTurnFromCorpMain(state);
  state.runner.clicks = 20;
  state.runner.credits = 100;
  const returned = moveRunnerCardCopyToGrip(state, returnDefinitionId);
  state = install(state, returned);
  const target = moveRunnerCardCopyToGrip(state, targetDefinitionId);
  const event = moveRunnerCardCopyToGrip(state, sourceDefinitionId);
  if (
    CARD_DEFINITIONS.find((c) => c.id === sourceDefinitionId)?.type ===
    "hardware"
  )
    state = install(state, event);
  return { state, returned, target, event, ice };
}
export function install(
  state: GameState,
  id: string,
  hostId?: string,
): GameState {
  return apply(
    state,
    "runner",
    (a) =>
      a.type === "install_card" &&
      a.payload?.cardId === id &&
      a.payload?.runnerProgramTrashBeforeInstall !== true &&
      (hostId
        ? a.payload?.hostOnCardId === hostId
        : a.payload?.hostOnCardId === undefined),
  );
}
export function swaps(state: GameState, event?: string): LegalAction[] {
  return getLegalActions(state, "runner").filter(
    (a) =>
      (a.type === "play_event" || a.type === "activated_card_ability") &&
      a.payload?.cardImplementationEffectKind ===
        "return_installed_program_then_install_grip_program" &&
      (!event || a.source === event),
  );
}
export function swap(
  state: GameState,
  event: string,
  returned: string,
  target: string,
  extra: (a: LegalAction) => boolean = () => true,
): GameState {
  return apply(
    state,
    "runner",
    (a) =>
      a.source === event &&
      a.payload?.targetCardId === returned &&
      a.payload?.secondTargetCardId === target &&
      extra(a),
  );
}
// Keep the swap inputs through cleanup. The preparatory program install
// consumed this turn's first-install discount even before the Workshop entered play.
export function nextSwapTurn(state: GameState, keep: string[]) {
  let next = apply(state, "runner", (a) => a.type === "end_turn");
  const discard = next.pendingChoice;
  if (discard?.source === "discard_phase") {
    const ids = discard.options
      .filter(
        (o) =>
          o.selectable !== false &&
          typeof o.value === "string" &&
          !keep.includes(o.value),
      )
      .slice(0, discard.minSelections)
      .map((o) => o.id);
    next = applyChoices(next, "runner", ids);
  }
  return toRunnerTurn(next);
}

export { apply, moveRunnerCardCopyToGrip };
