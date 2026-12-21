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
  encounterIce,
  moveCorpCardToHq,
  moveRunnerCardToGrip,
  putCorpIceOnServer,
  toRunnerTurnFromCorpMain,
} from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
export function offer(
  state: GameState,
  side: Side,
  predicate: (a: LegalAction) => boolean,
) {
  const action = getLegalActions(state, side).find(predicate);
  if (!action)
    throw Error(
      `Native offer missing ${side}/${state.timingPoint}: ${JSON.stringify(getLegalActions(state, side).map((a) => ({ type: a.type, source: a.source, server: a.payload?.serverId })))}`,
    );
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
  if (!result.ok) throw Error(`${result.error.code}: ${result.error.message}`);
  const validation = validateGameState(result.state);
  if (!validation.ok) throw Error(JSON.stringify(validation));
  return result.state;
}
export function choose(state: GameState, id: string) {
  const c = state.pendingChoice;
  if (!c || !c.options.some((o) => o.id === id))
    throw Error(`Current choice missing ${id}: ${JSON.stringify(c)}`);
  return apply(
    state,
    offer(state, c.side, (a) => a.type === "resolve_choice"),
    { choiceId: c.choiceId, selectedOptionIds: [id] },
  );
}
export function chooseValue(state: GameState, value: number | string) {
  const o = state.pendingChoice?.options.find((o) => o.value === value);
  if (!o)
    throw Error(
      `Choice value ${value}: ${JSON.stringify(state.pendingChoice)}`,
    );
  return choose(state, o.id);
}
export function fixture(
  ids: number[],
  iceDefinitionId = 446,
  city = false,
  extraRunnerCards: number[] = [],
) {
  let state = createGameAfterSetup({
    seed: "maintenance-repair-reactive",
    runnerDeck: {
      ...DEMO_DECKS.demo_runner_001,
      cards: [
        ...DEMO_DECKS.demo_runner_001.cards,
        ...[
          ...new Set([
            650,
            651,
            660,
            676,
            677,
            678,
            369,
            ...ids,
            ...extraRunnerCards,
          ]),
        ].map((id) => ({
          id,
          quantity: 2,
        })),
      ],
    },
    corpDeck: {
      ...DEMO_DECKS.demo_corp_001,
      cards: [
        ...DEMO_DECKS.demo_corp_001.cards,
        { id: iceDefinitionId, quantity: iceDefinitionId === 98 ? 6 : 2 },
        { id: 525, quantity: 1 },
      ],
    },
  });
  state = apply(
    state,
    offer(state, "corp", (a) => a.type === "mandatory_draw"),
  );
  state.corp.credits = 50;
  state.runner.credits = 50;
  const ice = putCorpIceOnServer(state, "hq", iceDefinitionId);
  let cityId: string | undefined;
  if (city) {
    cityId = moveCorpCardToHq(state, 525);
    state = apply(
      state,
      offer(
        state,
        "corp",
        (a) =>
          a.type === "install_card" &&
          a.source === cityId &&
          a.payload?.serverId === "new_remote",
      ),
    );
    state = apply(
      state,
      offer(state, "corp", (a) => a.source === cityId && a.type === "rez_card"),
    );
  }
  state = toRunnerTurnFromCorpMain(state);
  // Eight explicit setup actions allow this bounded mechanics fixture; no full-game claim.
  state.runner.clicks = 8;
  state.traceRulesProfile = "modern_open";
  const installed: Record<number, string[]> = {};
  for (const definitionId of ids) {
    const id = [
      ...state.runner.grip,
      ...state.runner.stack,
      ...state.runner.heap,
    ].find((id) => state.cardInstances[id]?.definitionId === definitionId);
    if (!id) throw Error(`Unused Runner fixture card missing ${definitionId}`);
    state.runner.grip = state.runner.grip.filter((x) => x !== id);
    state.runner.stack = state.runner.stack.filter((x) => x !== id);
    state.runner.heap = state.runner.heap.filter((x) => x !== id);
    state.runner.grip.unshift(id);
    Object.assign(state.cardInstances[id]!, {
      zone: { side: "runner", zone: "grip" },
      faceup: true,
      rezzed: true,
    });
    state = apply(
      state,
      offer(
        state,
        "runner",
        (a) => a.type === "install_card" && a.source === id,
      ),
    );
    (installed[definitionId] ??= []).push(id);
  }
  return {
    state,
    installed,
    ice,
    ...(cityId ? { cityId } : {}),
    iceDefinitionId,
  };
}
export function encounter(f: ReturnType<typeof fixture>) {
  return encounterIce(f.state, "hq", f.iceDefinitionId);
}
export function fire(state: GameState) {
  return apply(
    state,
    offer(
      state,
      "runner",
      (a) => a.type === "continue_run" && a.payload?.encounterContinue === true,
    ),
  );
}
export function prevent(
  state: GameState,
  source: string,
  index: number,
  amount?: number,
) {
  const c = state.eventModificationWindow?.candidates.find(
    (c) =>
      c.sourceRef.instanceId === source &&
      (c.preventionSourceIndex ?? c.tagPreventionSourceIndex) === index,
  );
  if (!c)
    throw Error(
      `Source candidate missing ${source}/${index}: ${JSON.stringify(state.pendingChoice)}`,
    );
  return choose(
    state,
    amount === undefined
      ? c.candidateId
      : `${c.candidateId}__prevent_amount_${amount}`,
  );
}
export function assertReplay(before: GameState, after: GameState) {
  const replay = replayEvents(
    before,
    after.eventLog.slice(before.eventLog.length),
  );
  if (!replay.ok) throw Error(JSON.stringify(replay.errors));
  if (hashState(replay.state) !== hashState(after))
    throw Error("Replay hash drift");
}

export function corpFixture(ids: number[], spg = false) {
  let state = createGameAfterSetup({
    seed: "corp-archive-native",
    corpDeck: {
      ...DEMO_DECKS.demo_corp_001,
      cards: [
        ...DEMO_DECKS.demo_corp_001.cards,
        { id: 674, quantity: 2 },
        { id: 675, quantity: 3 },
        { id: 635, quantity: 2 },
        { id: 599, quantity: 2 },
        { id: 29, quantity: 1 },
        { id: 669, quantity: 1 },
        ...(ids.includes(1245) ? [{ id: 1245, quantity: 1 }] : []),
      ],
    },
    runnerDeck: DEMO_DECKS.demo_runner_001,
  });
  state = apply(
    state,
    offer(state, "corp", (a) => a.type === "mandatory_draw"),
  );
  state.corp.credits = 50;
  state.runner.credits = 50;
  state.corp.clicks = 8; // Explicit setup action budget for this bounded board fixture.
  const installed: Record<number, string[]> = {};
  for (const definitionId of [...ids, ...(spg ? [29] : [])]) {
    const id = [
      ...state.corp.hq,
      ...state.corp.rd,
      ...state.corp.archives,
    ].find((id) => state.cardInstances[id]?.definitionId === definitionId);
    if (!id) throw Error(`Unused fixture card missing ${definitionId}`);
    state.corp.hq = state.corp.hq.filter((x) => x !== id);
    state.corp.rd = state.corp.rd.filter((x) => x !== id);
    state.corp.archives = state.corp.archives.filter((x) => x !== id);
    state.corp.hq.unshift(id);
    Object.assign(state.cardInstances[id]!, {
      zone: { side: "corp", zone: "hq" },
      faceup: false,
      rezzed: false,
    });
    state = apply(
      state,
      offer(
        state,
        "corp",
        (a) =>
          a.type === "install_card" &&
          a.source === id &&
          a.payload?.serverId === "new_remote",
      ),
    );
    state = apply(
      state,
      offer(state, "corp", (a) => a.type === "rez_card" && a.source === id),
    );
    (installed[definitionId] ??= []).push(id);
  }
  return { state, installed };
}
export function toRunner(state: GameState) {
  return toRunnerTurnFromCorpMain(state);
}
export function chooseCards(state: GameState, ids: string[]) {
  const c = state.pendingChoice;
  if (!c) throw Error("choice absent");
  return apply(
    state,
    offer(state, "corp", (a) => a.type === "resolve_choice"),
    { choiceId: c.choiceId, selectedOptionIds: ids },
  );
}
export function runRemote(state: GameState, cardId: string) {
  const zone = state.cardInstances[cardId]!.zone;
  if (zone.side !== "corp" || zone.zone !== "serverRoot")
    throw Error("installed remote target required");
  state = apply(
    state,
    offer(
      state,
      "runner",
      (a) => a.type === "start_run" && a.payload?.serverId === zone.serverId,
    ),
  );
  state = apply(
    state,
    offer(state, "runner", (a) => a.type === "access_card"),
  );
  // These shared scenarios exercise the later Runner trash and recovery.
  // An installed Records Vault now first gives Corp its independent paid tag
  // window. Decline that actual option instead of bypassing or mutating it.
  if (
    state.cardInstances[cardId]?.definitionId === 674 &&
    state.pendingChoice?.sourceCardInstanceId === cardId &&
    state.pendingChoice.side === "corp" &&
    state.pendingChoice.options.some((option) => option.id === "decline")
  ) state = choose(state, "decline");
  return state;
}
