import {
  applyAction,
  createGameAfterSetup,
  getLegalActions,
  hashState,
  replayEvents,
  validateGameState,
} from "../../../packages/engine/src/index";
import {
  DEMO_DECKS,
  type GameState,
  type LegalAction,
  type PlayerAction,
  type Side,
} from "../../../packages/shared/src/index";
import {
  moveCorpCardToHq,
  toRunnerTurnFromCorpMain,
} from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";

export const CHANNEL = 1216;
export const runnerDeck = {
  ...DEMO_DECKS.demo_runner_001,
  id: "return-channel-runner",
  cards: [
    ...DEMO_DECKS.demo_runner_001.cards.filter(
      (c) => ![CHANNEL, 48, 631, 215].includes(c.id),
    ),
    { id: CHANNEL, quantity: 3 },
    { id: 48, quantity: 1 },
    { id: 631, quantity: 1 },
    { id: 215, quantity: 1 },
  ],
};
const corpDeck = {
  ...DEMO_DECKS.demo_corp_001,
  cards: [
    ...DEMO_DECKS.demo_corp_001.cards.filter((c) => ![461, 111].includes(c.id)),
    { id: 461, quantity: 2 },
    { id: 111, quantity: 2 },
  ],
};
export function offer(
  state: GameState,
  side: Side,
  accepts: (a: LegalAction) => boolean,
) {
  const action = getLegalActions(state, side).find(accepts);
  if (!action)
    throw Error(`Missing ${side} action at ${state.timingPoint}: ${accepts}`);
  return action;
}
export function apply(
  state: GameState,
  action: LegalAction,
  selectedChoices?: PlayerAction["selectedChoices"],
) {
  const result = applyAction(state, {
    matchId: state.matchId,
    side: action.side,
    actionId: action.actionId,
    clientKnownStateVersion: state.stateVersion,
    ...(selectedChoices ? { selectedChoices } : {}),
  });
  if (!result.ok) throw Error(result.error.code + ": " + result.error.message);
  const validation = validateGameState(result.state);
  if (!validation.ok) throw Error(JSON.stringify(validation));
  return result.state;
}
export function select(state: GameState, option: string) {
  const choice = state.pendingChoice!;
  return apply(
    state,
    offer(state, choice.side, (a) => a.type === "resolve_choice"),
    {
      choiceId: choice.choiceId,
      selectedOptionIds: [option],
    },
  );
}
export function amount(state: GameState, value: number) {
  const option = state.pendingChoice?.options.find((o) => o.value === value);
  if (!option)
    throw Error(
      "Missing amount " + value + ": " + JSON.stringify(state.pendingChoice),
    );
  return select(state, option.id);
}
export function fixture(
  copies = 1,
  profile: GameState["traceRulesProfile"] = "modern_open",
  crash = false,
  link = false,
) {
  let state = createGameAfterSetup({
    seed: "return-channel",
    runnerDeck,
    corpDeck,
    traceRulesProfile: profile,
  });
  state = apply(
    state,
    offer(state, "corp", (a) => a.type === "mandatory_draw"),
  );
  state.corp.credits = 30;
  const ice = moveCorpCardToHq(state, 461);
  state = apply(
    state,
    offer(
      state,
      "corp",
      (a) =>
        a.type === "install_card" &&
        a.source === ice &&
        a.payload?.serverId === "hq",
    ),
  );
  state = toRunnerTurnFromCorpMain(state);
  state.runner.credits = 30;
  state.runner.clicks = 12;
  const sources = Object.values(state.cardInstances)
    .filter((c) => c.definitionId === CHANNEL)
    .slice(0, copies)
    .map((c) => c.instanceId);
  const extras = [...(crash ? [48] : []), ...(link ? [215] : [])].map(
    (def) =>
      Object.values(state.cardInstances).find((c) => c.definitionId === def)!
        .instanceId,
  );
  for (const id of [...sources, ...extras]) {
    state.runner.stack = state.runner.stack.filter((x) => x !== id);
    if (!state.runner.grip.includes(id)) state.runner.grip.push(id);
    state.cardInstances[id]!.zone = { side: "runner", zone: "grip" };
  }
  const operation = moveCorpCardToHq(state, 111);
  const initial = structuredClone(state);
  for (const id of [...sources, ...extras]) {
    state = apply(
      state,
      offer(
        state,
        "runner",
        (a) => a.type === "install_card" && a.source === id,
      ),
    );
  }
  return {
    initial,
    state,
    sources,
    ice,
    operation,
    link: extras.find((id) => state.cardInstances[id]!.definitionId === 215),
  };
}
export function beginTrace(state: GameState) {
  state = apply(
    state,
    offer(
      state,
      "runner",
      (a) => a.type === "start_run" && a.payload?.serverId === "hq",
    ),
  );
  for (let i = 0; i < 16 && !state.trace; i++) {
    const side = state.pendingChoice?.side ?? state.activeSide;
    state = apply(
      state,
      offer(state, side, (a) =>
        ["rez_ice", "continue_run", "decline_rez"].includes(a.type),
      ),
    );
  }
  if (state.trace?.status !== "corp_bid")
    throw Error("Native trace not opened");
  return state;
}
export function runnerBid(state: GameState, bid: number) {
  state = amount(state, 0);
  if (state.trace?.status === "base_link") state = select(state, "pass");
  if (state.trace?.status !== "runner_bid")
    throw Error("Runner bid window missing");
  return amount(state, bid);
}
export function endTurn(state: GameState) {
  state = apply(
    state,
    offer(state, state.activeSide, (a) => a.type === "end_turn"),
  );
  while (state.pendingChoice?.source === "discard_phase") {
    const choice = state.pendingChoice;
    state = apply(
      state,
      offer(state, choice.side, (a) => a.type === "resolve_choice"),
      {
        choiceId: choice.choiceId,
        selectedOptionIds: choice.options
          .slice(0, choice.minSelections)
          .map((o) => o.id),
      },
    );
  }
  return state;
}
export function replay(initial: GameState, final: GameState) {
  const result = replayEvents(
    initial,
    final.eventLog.slice(initial.eventLog.length),
  );
  if (!result.ok || result.actualFinalStateHash !== hashState(final))
    throw Error("Return Channel replay mismatch: " + JSON.stringify(result));
}
