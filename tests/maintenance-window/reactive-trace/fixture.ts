import {
  createGameAfterSetup,
  getLegalActions,
  applyAction,
  hashState,
  replayEvents,
  validateGameState,
  getPlayerView,
} from "../../../packages/engine/src/index";
import {
  DEMO_DECKS,
  type GameState,
  type LegalAction,
  type PlayerAction,
} from "../../../packages/shared/src/index";
import {
  moveCorpCardToHq,
  moveRunnerCardToGrip,
  toRunnerTurnFromCorpMain,
  apply as smokeApply,
  scoreCorpAgendaForTest,
} from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
export const runnerDeck = {
  ...DEMO_DECKS.demo_runner_001,
  id: "r16-native-runner",
  cards: [
    ...DEMO_DECKS.demo_runner_001.cards.filter(
      (c) => ![644, 48, 187].includes(c.id),
    ),
    { id: 644, quantity: 2 },
    { id: 48, quantity: 1 },
    { id: 187, quantity: 1 },
  ],
};
export const corpDeck = {
  ...DEMO_DECKS.demo_corp_001,
  id: "r16-native-corp",
  cards: [
    ...DEMO_DECKS.demo_corp_001.cards.filter((c) => ![461, 439].includes(c.id)),
    { id: 461, quantity: 2 },
    { id: 439, quantity: 1 },
    { id: 111, quantity: 1 },
  ],
};
export function action(
  state: GameState,
  side: "runner" | "corp",
  predicate: (a: LegalAction) => boolean,
) {
  const actions = getLegalActions(state, side),
    a = actions.find(predicate);
  if (!a)
    throw Error(
      JSON.stringify({
        timing: state.timingPoint,
        trace: state.trace?.status,
        choice: state.pendingChoice?.source,
        side,
        offers: actions.map((x) => ({
          type: x.type,
          source: x.source,
          payload: x.payload,
        })),
      }),
    );
  return a;
}
export function apply(
  state: GameState,
  a: LegalAction,
  selectedChoices?: PlayerAction["selectedChoices"],
) {
  const result = applyAction(state, {
    matchId: state.matchId,
    side: a.side,
    actionId: a.actionId,
    clientKnownStateVersion: state.stateVersion,
    ...(selectedChoices ? { selectedChoices } : {}),
  });
  if (!result.ok) throw Error(result.error.code + ":" + result.error.message);
  const validation = validateGameState(result.state);
  if (!validation.ok) throw Error(JSON.stringify(validation));
  return result.state;
}
export function select(state: GameState, id: string) {
  const c = state.pendingChoice!;
  return apply(
    state,
    action(state, c.side, (a) => a.type === "resolve_choice"),
    { choiceId: c.choiceId, selectedOptionIds: [id] },
  );
}
export function fixture(
  iceDefinition = 461,
  crash = false,
  profile: GameState["traceRulesProfile"] = "modern_open",
  urgentRemote = false,
  extra: {
    withoutTransmitter?: boolean;
    backDoor?: boolean;
    secondTrace?: boolean;
    runnerCredits?: number;
    operation?: boolean;
    initialCerberusCounters?: number;
    runnerGripSize?: number;
  } = {},
) {
  let state = createGameAfterSetup({
    seed: `r16-native-${iceDefinition}-${crash}-${profile}`,
    runnerDeck,
    corpDeck: urgentRemote
      ? {
          ...corpDeck,
          cards: [
            ...corpDeck.cards,
            { id: 599, quantity: 1 },
            { id: 617, quantity: 1 },
          ],
        }
      : corpDeck,
    traceRulesProfile: profile,
  });
  state = smokeApply(state, "corp", (a) => a.type === "mandatory_draw");
  state.corp.credits = 30;
  state.corp.clicks = 10;
  const serverId = urgentRemote ? "r1" : "hq";
  const ice = moveCorpCardToHq(state, iceDefinition);
  state = apply(
    state,
    action(
      state,
      "corp",
      (a) =>
        a.type === "install_card" &&
        a.source === ice &&
        a.payload?.serverId === (urgentRemote ? "new_remote" : "hq"),
    ),
  );
  if (extra.secondTrace) {
    const second = Object.values(state.cardInstances).find(
      (c) => c.definitionId === 461 && c.instanceId !== ice,
    )!.instanceId;
    const cards = state.corp.rd;
    const at = cards.indexOf(second);
    if (at >= 0) cards.splice(at, 1);
    if (!state.corp.hq.includes(second)) state.corp.hq.push(second);
    state.cardInstances[second]!.zone = { side: "corp", zone: "hq" };
    state = apply(
      state,
      action(
        state,
        "corp",
        (a) =>
          a.type === "install_card" &&
          a.source === second &&
          a.payload?.serverId === serverId,
      ),
    );
  }
  if (urgentRemote) {
    const agenda = moveCorpCardToHq(state, 588);
    state = apply(
      state,
      action(
        state,
        "corp",
        (a) =>
          a.type === "install_card" &&
          a.source === agenda &&
          a.payload?.serverId === serverId,
      ),
    );
    state = apply(
      state,
      action(
        state,
        "corp",
        (a) => a.type === "advance_card" && a.source === agenda,
      ),
    );
    // Two actual neutral agenda copies establish the authored scoring premise.
    // This controlled fixture starts before Runner installs, not before scoring.
    scoreCorpAgendaForTest(state, 599);
    scoreCorpAgendaForTest(state, 617);
    if (getPlayerView(state, "corp").own.agendaPoints !== 5)
      throw Error("urgent remote fixture requires five actual scored points");
  }
  state = toRunnerTurnFromCorpMain(state);
  const operation = extra.operation ? moveCorpCardToHq(state, 111) : undefined;
  const transmitter = moveRunnerCardToGrip(state, 644),
    other = Object.values(state.cardInstances).find(
      (c) => c.definitionId === 644 && c.instanceId !== transmitter,
    )!.instanceId;
  const crashId = crash ? moveRunnerCardToGrip(state, 48) : undefined;
  const backDoorId = extra.backDoor
    ? moveRunnerCardToGrip(state, 187)
    : undefined;
  state.runner.credits = extra.runnerCredits ?? 20;
  state.runner.clicks = 4;
  if (extra.initialCerberusCounters !== undefined) {
    if (
      !Number.isSafeInteger(extra.initialCerberusCounters) ||
      extra.initialCerberusCounters < 0
    )
      throw Error("invalid authored Cerberus counter count");
    const identity = state.cardInstances[state.runner.identity]!;
    identity.counters = {
      ...identity.counters,
      cerberus: extra.initialCerberusCounters,
    };
  }
  if (extra.runnerGripSize !== undefined) {
    while (state.runner.grip.length < extra.runnerGripSize) {
      const id = state.runner.stack.shift();
      if (!id) throw Error("authored grip exceeds actual fixture deck");
      state.runner.grip.push(id);
      state.cardInstances[id]!.zone = { side: "runner", zone: "grip" };
    }
  }
  const validation = validateGameState(state);
  if (!validation.ok) throw Error(JSON.stringify(validation));
  // Initial fixture is authored before the real install/run sequence.
  const initial = structuredClone(state);
  if (!extra.withoutTransmitter)
    state = apply(
      state,
      action(
        state,
        "runner",
        (a) => a.type === "install_card" && a.source === transmitter,
      ),
    );
  if (crashId)
    state = apply(
      state,
      action(
        state,
        "runner",
        (a) => a.type === "install_card" && a.source === crashId,
      ),
    );
  if (backDoorId)
    state = apply(
      state,
      action(
        state,
        "runner",
        (a) => a.type === "install_card" && a.source === backDoorId,
      ),
    );
  return {
    state,
    initial,
    transmitter,
    other,
    ice,
    crashId,
    backDoorId,
    serverId,
    operation,
  };
}
export function beginRun(f: ReturnType<typeof fixture>) {
  let state = apply(
    f.state,
    action(
      f.state,
      "runner",
      (a) => a.type === "start_run" && a.payload?.serverId === f.serverId,
    ),
  );
  for (let n = 0; n < 15 && !state.trace; n++) {
    const side = state.pendingChoice?.side ?? state.activeSide;
    const a = action(
      state,
      side,
      (a) =>
        a.type === "rez_ice" ||
        a.type === "continue_run" ||
        a.type === "decline_rez",
    );
    state = apply(state, a);
  }
  if (!state.trace) throw Error("real trace initiation missing");
  return state;
}
export function finishTraceWithZeroBids(state: GameState) {
  for (let n = 0; n < 16 && state.trace; n++) {
    const choice = state.pendingChoice!;
    const option =
      choice.options.find((o) => o.id === "pass") ??
      choice.options.find((o) => o.id === "bid_0");
    if (!option)
      throw Error("native control requires its actual pass/zero-bid offer");
    state = select(state, option.id);
  }
  if (state.trace) throw Error("normal Trace failed to finish");
  return state;
}
export function replayMatches(initial: GameState, state: GameState) {
  const r = replayEvents(
    initial,
    state.eventLog.slice(initial.eventLog.length),
  );
  if (!r.ok) throw Error(JSON.stringify(r));
  if (r.actualFinalStateHash !== hashState(state))
    throw Error("replay mismatch");
  const v = validateGameState(state);
  if (!v.ok) throw Error(JSON.stringify(v));
}
