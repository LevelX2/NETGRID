import type { GameState } from "@netgrid/shared";
import { createGameAfterSetup, getLegalActions } from "../index";
import {
  ONR_V1_1_2K_CORP_DECK,
  ONR_V1_1_2K_RUNNER_DECK,
  apply,
  applyChoices,
  encounterIce,
  moveRunnerCardCopyToGrip,
  putCorpIceOnServer,
  toRunnerTurn,
} from "./mechanic-smoke-fixtures";

export const PHARMACY = 732;
export function firstDamageRewardFixture(
  copies = 2,
  options: {
    seed?: string;
    box?: boolean;
    crash?: boolean;
    rdInterface?: boolean;
    tagAnswers?: boolean;
    hiddenResources?: boolean;
    virus?: boolean;
  } = {},
) {
  const runnerDeck = {
    ...ONR_V1_1_2K_RUNNER_DECK,
    cards: [
      ...ONR_V1_1_2K_RUNNER_DECK.cards.filter(
        (c) => ![PHARMACY, 51, 369, 40, 383, 730].includes(c.id),
      ),
      { id: PHARMACY, quantity: 3 },
      { id: 51, quantity: 1 },
      { id: 369, quantity: 1 },
      { id: 40, quantity: 2 },
      { id: 383, quantity: 2 },
      { id: 730, quantity: 1 },
      ...(options.hiddenResources
        ? [
            { id: 190, quantity: 1 },
            { id: 198, quantity: 1 },
          ]
        : []),
      ...(options.tagAnswers
        ? [
            { id: 373, quantity: 1 },
            { id: 678, quantity: 1 },
          ]
        : []),
      ...(options.rdInterface ? [{ id: 351, quantity: 1 }] : []),
    ],
  };
  let state = toRunnerTurn(
    createGameAfterSetup({
      seed: options.seed ?? "first-damage-rewards",
      runnerDeck,
      corpDeck: {
        ...ONR_V1_1_2K_CORP_DECK,
        cards: [
          ...ONR_V1_1_2K_CORP_DECK.cards.filter(
            (c) => ![470, 469, 446, 514, 525, 62, 557].includes(c.id),
          ),
          ...(options.virus ? [{ id: 560, quantity: 1 }] : []),
          ...[470, 469, 446, 514, 525, 62, 557].map((id) => ({
            id,
            quantity: 2,
          })),
        ],
      },
    }),
  );
  state.runner.credits = 40;
  state.runner.clicks = 20;
  state.corp.credits = 40;
  const install = (definitionId: number) => {
    const id = moveRunnerCardCopyToGrip(state, definitionId);
    state = apply(
      state,
      "runner",
      (a) => a.type === "install_card" && a.source === id,
    );
    return id;
  };
  const sources = Array.from({ length: copies }, () => install(PHARMACY));
  const box = options.box ? install(51) : undefined;
  const crash = options.crash ? install(369) : undefined;
  setGripCount(state, 5);
  return { state, sources, runnerDeck, box, crash };
}

export function setGripCount(state: GameState, count: number): void {
  while (state.runner.grip.length > count) {
    const id = state.runner.grip.pop()!;
    state.runner.stack.push(id);
    state.cardInstances[id]!.zone = { side: "runner", zone: "stack" };
    state.cardInstances[id]!.faceup = false;
  }
  while (state.runner.grip.length < count) {
    const id = state.runner.stack.shift();
    if (!id) throw Error("fixture_stack_empty");
    state.runner.grip.push(id);
    state.cardInstances[id]!.zone = { side: "runner", zone: "grip" };
    state.cardInstances[id]!.faceup = false;
  }
}

export function startDamageEncounter(state: GameState, definitionId = 470) {
  putCorpIceOnServer(state, "hq", definitionId);
  return encounterIce(state, "hq", definitionId);
}

export function sufferEncounterDamage(state: GameState) {
  return apply(
    state,
    "runner",
    (a) => a.type === "continue_run" && a.payload?.encounterContinue === true,
  );
}

export function finishTurn(state: GameState): GameState {
  const side = state.activeSide;
  let next = apply(state, side, (a) => a.type === "end_turn");
  while (next.pendingChoice?.source === "discard_phase") {
    const choice = next.pendingChoice;
    next = applyChoices(
      next,
      choice.side,
      choice.options.slice(0, choice.minSelections).map((o) => o.id),
    );
  }
  if (getLegalActions(next, "corp").some((a) => a.type === "mandatory_draw"))
    next = apply(next, "corp", (a) => a.type === "mandatory_draw");
  return next;
}
