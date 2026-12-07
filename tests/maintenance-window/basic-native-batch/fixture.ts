import {
  applyAction,
  createGameAfterSetup,
  getLegalActions,
  getPlayerView,
  hashState,
  replayEvents,
  validateGameState,
} from "../../../packages/engine/src/index";
import { CARD_DEFINITIONS } from "../../../packages/engine/src/card-definitions";
import {
  moveCorpCardToHq,
  moveRunnerCardToGrip,
  scoreRunnerAgendaForTest,
  scoreCorpAgendaForTest,
  toRunnerTurnFromCorpMain,
} from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import {
  DEMO_DECKS,
  type GameState,
  type LegalAction,
  type PlayerAction,
  type Side,
} from "../../../packages/shared/src/index";

export function definitionId(title: string): number {
  const definition = CARD_DEFINITIONS.find((card) => card.title === title);
  if (!definition) throw new Error(`Native fixture card not found: ${title}`);
  return definition.id;
}
const extras = (side: Side, titles: string[]) =>
  titles.map((title) => ({ id: definitionId(title), quantity: 1 }));
export const runnerDeck = {
  ...DEMO_DECKS.demo_runner_001,
  id: "basic-native-batch-runner",
  cards: [
    ...DEMO_DECKS.demo_runner_001.cards,
    { id: 647, quantity: 2 },
    ...extras("runner", [
      "Hijack",
      "Smith's Pawnshop",
      "Self-Modifying Code",
      "Corrosion",
      "Imp",
    ]),
  ],
};
export const corpDeck = {
  ...DEMO_DECKS.demo_corp_001,
  id: "basic-native-batch-corp",
  cards: [
    ...DEMO_DECKS.demo_corp_001.cards,
    { id: 648, quantity: 2 },
    { id: 649, quantity: 3 },
    ...extras("corp", [
      "Cerberus",
      "Glacier",
      "Digiconda",
      "Wall of Static",
      "Strategic Planning Group",
      "Misleading Access Menus",
      "Main-Office Relocation",
      "Corporate Retreat",
    ]),
  ],
};

export function offered(
  state: GameState,
  side: Side,
  predicate: (action: LegalAction) => boolean,
): LegalAction {
  const action = getLegalActions(state, side).find(predicate);
  if (!action)
    throw new Error(
      `Missing native ${side} action at ${state.stateVersion}/${state.timingPoint}: ${getLegalActions(
        state,
        side,
      )
        .map((a) => a.type + ":" + a.source)
        .join(",")}`,
    );
  return action;
}
export function apply(
  state: GameState,
  action: LegalAction,
  selectedChoices?: PlayerAction["selectedChoices"],
): GameState {
  const result = applyAction(state, {
    matchId: state.matchId,
    side: action.side,
    actionId: action.actionId,
    clientKnownStateVersion: state.stateVersion,
    ...(selectedChoices ? { selectedChoices } : {}),
  });
  if (!result.ok)
    throw new Error(`${result.error.code}: ${result.error.message}`);
  return result.state;
}
export function choice(state: GameState, option: string): GameState {
  if (!state.pendingChoice) throw new Error("Missing native choice");
  return apply(
    state,
    offered(
      state,
      state.pendingChoice.side,
      (a) => a.type === "resolve_choice",
    ),
    { choiceId: state.pendingChoice.choiceId, selectedOptionIds: [option] },
  );
}
export function initial(): GameState {
  let state = createGameAfterSetup({
    seed: "basic-native-batch-20261129",
    corpDeck,
    runnerDeck,
  });
  state = apply(
    state,
    offered(state, "corp", (a) => a.type === "mandatory_draw"),
  );
  for (const id of state.corp.hq) {
    state.corp.rd.push(id);
    state.cardInstances[id]!.zone = { side: "corp", zone: "rd" };
  }
  state.corp.hq = [];
  for (const id of state.runner.grip) {
    state.runner.stack.push(id);
    state.cardInstances[id]!.zone = { side: "runner", zone: "stack" };
  }
  state.runner.grip = [];
  state.corp.credits = 30;
  state.runner.credits = 30;
  return state;
}
export function installCorp(
  state: GameState,
  id: number,
  serverId = "rd",
): GameState {
  const source = moveCorpCardToHq(state, id);
  return apply(
    state,
    offered(
      state,
      "corp",
      (a) =>
        a.type === "install_card" &&
        a.source === source &&
        a.payload?.serverId === serverId,
    ),
  );
}
export function runnerInitial(
  withDoctor = true,
  corpState = initial(),
): GameState {
  let state = toRunnerTurnFromCorpMain(corpState);
  if (withDoctor) {
    moveRunnerCardToGrip(state, 647);
    state = apply(
      state,
      offered(
        state,
        "runner",
        (a) =>
          a.type === "install_card" &&
          state.cardInstances[a.source]?.definitionId === 647,
      ),
    );
  }
  return state;
}
export function runnerCopyToGrip(
  state: GameState,
  definitionId: number,
): string {
  const id = state.runner.stack.find(
    (id) => state.cardInstances[id]?.definitionId === definitionId,
  );
  if (!id) throw new Error("Native stack copy missing");
  state.runner.stack = state.runner.stack.filter((ref) => ref !== id);
  state.runner.grip.push(id);
  state.cardInstances[id]!.zone = { side: "runner", zone: "grip" };
  return id;
}
export function operation(state: GameState): LegalAction | undefined {
  return getLegalActions(state, "corp").find(
    (a) =>
      a.type === "play_operation" &&
      state.cardInstances[a.source]?.definitionId === 649,
  );
}
export function rezFixture(title = "Wall of Static", credits = 0): GameState {
  let state = installCorp(initial(), definitionId(title));
  moveCorpCardToHq(state, 649);
  state.corp.credits = credits;
  return state;
}
export function scoreFixture(rdCount?: number): GameState {
  let state = installCorp(initial(), 648, "new_remote");
  const id = state.corp.servers
    .flatMap((server) => server.root)
    .find((id) => state.cardInstances[id]!.definitionId === 648)!;
  // Standard pre-action rules fixture; the score itself is always a real LegalAction.
  state.cardInstances[id]!.advancementCounters = 6;
  if (rdCount !== undefined) {
    for (const id of state.corp.rd.slice(rdCount)) {
      state.corp.archives.push(id);
      state.cardInstances[id]!.zone = { side: "corp", zone: "archives" };
    }
    state.corp.rd = state.corp.rd.slice(0, rdCount);
  }
  return state;
}
export function assertReplay(before: GameState, after: GameState): void {
  const result = replayEvents(
    before,
    after.eventLog.slice(before.eventLog.length),
  );
  if (!result.ok || hashState(result.state) !== hashState(after))
    throw new Error("Native replay diverged");
  const valid = validateGameState(after);
  if (!valid.ok) throw new Error(valid.errors.join(";"));
}
export {
  moveRunnerCardToGrip,
  moveCorpCardToHq,
  scoreRunnerAgendaForTest,
  scoreCorpAgendaForTest,
  getLegalActions,
  getPlayerView,
  hashState,
  validateGameState,
};
