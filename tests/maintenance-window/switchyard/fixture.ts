import {
  applyAction,
  createGameAfterSetup,
  getLegalActions,
} from "../../../packages/engine/src/index";
import {
  moveRunnerCardToGrip,
  scoreRunnerAgendaForTest,
  toRunnerTurnFromCorpMain,
} from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import {
  DEMO_DECKS,
  type GameState,
  type LegalAction,
} from "../../../packages/shared/src/index";

export const corpDeck = {
  ...DEMO_DECKS.demo_corp_001,
  id: "switchyard-native-corp",
  cards: [
    ...DEMO_DECKS.demo_corp_001.cards,
    { id: 652, quantity: 2 },
    { id: 622, quantity: 1 },
    { id: 491, quantity: 2 },
    { id: 638, quantity: 2 },
    { id: 599, quantity: 1 },
    { id: 617, quantity: 1 },
  ],
};
export const runnerDeck = {
  ...DEMO_DECKS.demo_runner_001,
  id: "switchyard-native-runner",
  cards: [...DEMO_DECKS.demo_runner_001.cards, { id: 248, quantity: 1 }],
};
export function offer(
  state: GameState,
  side: "corp" | "runner",
  predicate: (a: LegalAction) => boolean,
): LegalAction {
  const found = getLegalActions(state, side).find(predicate);
  if (!found)
    throw Error(
      `Missing ${side} native action at ${state.timingPoint}: ${getLegalActions(
        state,
        side,
      )
        .map((a) => a.type + ":" + a.label)
        .join("|")}`,
    );
  return found;
}
export function apply(state: GameState, action: LegalAction): GameState {
  const result = applyAction(state, {
    matchId: state.matchId,
    side: action.side,
    actionId: action.actionId,
    clientKnownStateVersion: state.stateVersion,
  });
  if (!result.ok) throw Error(JSON.stringify(result.error));
  return result.state;
}
export function install(
  state: GameState,
  definitionId: number,
  target: string,
) {
  const id = handCard(state, definitionId);
  const action = offer(
    state,
    "corp",
    (a) =>
      a.type === "install_card" &&
      a.source === id &&
      a.payload?.serverId === target,
  );
  const next = apply(state, action);
  const zone = next.cardInstances[id]!.zone;
  if (
    zone.side !== "corp" ||
    (zone.zone !== "serverRoot" && zone.zone !== "serverIce")
  )
    throw Error("Expected a real installed Corp server zone");
  return { state: next, id, serverId: zone.serverId, action };
}
export function handCard(state: GameState, definitionId: number) {
  const id = [...state.corp.hq, ...state.corp.rd].find(
    (id) => state.cardInstances[id]!.definitionId === definitionId,
  );
  if (!id) throw Error(`No uninstalled fixture card ${definitionId}`);
  state.corp.rd = state.corp.rd.filter((entry) => entry !== id);
  state.corp.hq = [id, ...state.corp.hq.filter((entry) => entry !== id)];
  state.cardInstances[id]!.zone = { side: "corp", zone: "hq" };
  return id;
}
export function main() {
  let state = createGameAfterSetup({
    seed: "switchyard-native-main",
    runnerDeck,
    corpDeck,
  });
  state = apply(
    state,
    offer(state, "corp", (a) => a.type === "mandatory_draw"),
  );
  // Controlled fixture resources fund the explicitly executed setup installations.
  state.corp.credits = 40;
  state.corp.clicks = 12;
  const source = install(state, 652, "new_remote");
  state = source.state;
  state = apply(
    state,
    offer(
      state,
      "corp",
      (a) => a.type === "rez_card" && a.source === source.id,
    ),
  );
  const passed = install(state, 491, source.serverId);
  state = passed.state;
  const donor = install(state, 622, "new_remote");
  state = donor.state;
  // The donor is a controlled previously rezzed installation, not a claimed setup rez action.
  state.cardInstances[donor.id]!.rezzed = true;
  state.cardInstances[donor.id]!.faceup = true;
  const agenda = install(state, 638, source.serverId);
  state = agenda.state;
  return {
    state,
    sourceId: source.id,
    targetId: source.serverId,
    originId: donor.serverId,
    iceId: donor.id,
    passedId: passed.id,
    agendaId: agenda.id,
  };
}
export function window(
  options: {
    terminal?: boolean;
    protectedOrigin?: boolean;
    breaker?: boolean;
    oldRezzed?: boolean;
    runCredits?: number;
  } = {},
) {
  const fixture = main();
  if (options.terminal) {
    scoreRunnerAgendaForTest(fixture.state, 599);
    scoreRunnerAgendaForTest(fixture.state, 617);
  }
  if (options.protectedOrigin)
    fixture.state = install(fixture.state, 638, fixture.originId).state;
  if (options.oldRezzed) {
    fixture.state.cardInstances[fixture.passedId]!.rezzed = true;
    fixture.state.cardInstances[fixture.passedId]!.faceup = true;
  }
  let state = toRunnerTurnFromCorpMain(fixture.state);
  if (options.breaker) {
    state.runner.credits = 20;
    const id = moveRunnerCardToGrip(state, 248);
    state = apply(
      state,
      offer(
        state,
        "runner",
        (a) => a.type === "install_card" && a.source === id,
      ),
    );
  }
  if (options.runCredits !== undefined)
    state.runner.credits = options.runCredits;
  const initial = structuredClone(state);
  state = apply(
    state,
    offer(
      state,
      "runner",
      (a) => a.type === "start_run" && a.payload?.serverId === fixture.targetId,
    ),
  );
  if (state.timingPoint === "run.approach_ice")
    state = apply(
      state,
      offer(state, "corp", (a) => a.type === "decline_rez"),
    );
  if (options.oldRezzed) {
    let breaks = getLegalActions(state, "runner").filter(
      (a) => a.type === "break_subroutine",
    );
    for (let pumps = 0; breaks.length === 0 && pumps < 3; pumps++) {
      state = apply(
        state,
        offer(state, "runner", (a) => a.type === "pump_breaker"),
      );
      breaks = getLegalActions(state, "runner").filter(
        (a) => a.type === "break_subroutine",
      );
    }
    if (breaks.length !== 1) throw Error("Expected one real old-wall break");
    state = apply(state, breaks[0]!);
    state = apply(
      state,
      offer(state, "runner", (a) => a.type === "continue_run"),
    );
  }
  return { ...fixture, state, initial };
}
export function movement(state: GameState) {
  return offer(
    state,
    "corp",
    (a) =>
      a.payload?.fortRunWindowAbility ===
      "move_rezzed_ice_from_other_fort_to_innermost",
  );
}
