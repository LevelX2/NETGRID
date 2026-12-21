import {
  createGameAfterSetup,
  getLegalActions,
  applyAction,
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
  toRunnerTurnFromCorpMain,
  putCorpIceOnServer,
  putCorpIceCopyOnServer,
  moveRunnerCardToGrip,
  moveCorpCardToHq,
  scoreCorpAgendaForTest,
} from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import { enterEncounterFromMovementWindow } from "../../../packages/engine/src/test-fixtures/index-test-helpers";

export function offer(
  state: GameState,
  side: Side,
  type: LegalAction["type"],
  predicate: (action: LegalAction) => boolean = () => true,
): LegalAction {
  const result = getLegalActions(state, side).find(
    (action) => action.type === type && predicate(action),
  );
  if (!result)
    throw Error(
      JSON.stringify({
        missing: type,
        side,
        timing: state.timingPoint,
        active: state.activeSide,
        actions: getLegalActions(state, side),
      }),
    );
  return result;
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
  if (!result.ok) throw Error(`${result.error.code}: ${result.error.message}`);
  const validation = validateGameState(result.state);
  if (!validation.ok) throw Error(JSON.stringify(validation));
  return result.state;
}
export function choose(state: GameState, optionId: string): GameState {
  const choice = state.pendingChoice;
  if (!choice || !choice.options.some((option) => option.id === optionId))
    throw Error(`No current option ${optionId}`);
  return apply(state, offer(state, choice.side, "resolve_choice"), {
    choiceId: choice.choiceId,
    selectedOptionIds: [optionId],
  });
}
export function chooseValue(
  state: GameState,
  value: string | number | boolean,
): GameState {
  const option = state.pendingChoice?.options.find(
    (option) => option.value === value && option.selectable !== false,
  );
  if (!option)
    throw Error(
      JSON.stringify({ missingValue: value, choice: state.pendingChoice }),
    );
  return choose(state, option.id);
}
export function encounter(
  id: 658 | 659,
  credits = 5,
  options: {
    transmitter?: boolean;
    crash?: boolean;
    breaker?: 230 | 266 | 629 | 630 | 660;
    innerIce?: 450 | 457 | 658 | 659;
    innerRezzed?: boolean;
    startupReserve?: boolean;
    scoredMaintenanceRewards?: 0 | 1 | 2;
    investmentFirm?: boolean;
    encoder?: boolean;
    tracePool?: boolean;
    support?: 373 | 223 | 210 | 625;
    traceRulesProfile?: GameState["traceRulesProfile"];
  } = {},
) {
  let state = createGameAfterSetup({
    seed: `modal-ice-${id}-${credits}`,
    corpDeck: {
      ...DEMO_DECKS.demo_corp_001,
      cards: [
        ...DEMO_DECKS.demo_corp_001.cards.filter(
          (card) =>
            card.id !== options.innerIce &&
            (!options.investmentFirm || card.id !== 541) &&
            (!options.encoder || card.id !== 532) &&
            (!options.startupReserve || card.id !== 656),
        ),
        ...(options.innerIce && ![658, 659].includes(options.innerIce)
          ? [{ id: options.innerIce, quantity: 1 }]
          : []),
        ...(options.scoredMaintenanceRewards
          ? [{ id: 638, quantity: options.scoredMaintenanceRewards }]
          : []),
        ...(options.investmentFirm ? [{ id: 541, quantity: 1 }] : []),
        ...(options.encoder ? [{ id: 532, quantity: 1 }] : []),
        ...(options.tracePool ? [{ id: 542, quantity: 1 }] : []),
        ...(options.startupReserve ? [{ id: 656, quantity: 1 }] : []),
        { id: 658, quantity: 2 },
        { id: 659, quantity: 2 },
      ],
    },
    runnerDeck: {
      ...DEMO_DECKS.demo_runner_001,
      cards: [
        ...DEMO_DECKS.demo_runner_001.cards.filter(
          (card) =>
            ![644, 48, 266, 629, 373, 223, 210].includes(card.id) &&
            (options.breaker !== 660 || card.id !== 660) &&
            (options.support !== 625 || card.id !== 625),
        ),
        { id: 644, quantity: 1 },
        { id: 48, quantity: 1 },
        ...([230, 630, 660].includes(options.breaker ?? 0)
          ? [{ id: options.breaker!, quantity: 1 }]
          : []),
        { id: 266, quantity: 1 },
        { id: 629, quantity: 1 },
        { id: 373, quantity: 1 },
        { id: 223, quantity: 1 },
        { id: 210, quantity: 1 },
        ...(options.support === 625 ? [{ id: 625, quantity: 1 }] : []),
      ],
    },
    ...(options.traceRulesProfile
      ? { traceRulesProfile: options.traceRulesProfile }
      : {}),
  });
  state = apply(state, offer(state, "corp", "mandatory_draw"));
  state.corp.credits = 20;
  const reserveSources: string[] = [];
  if (options.encoder) {
    const encoder = moveCorpCardToHq(state, 532);
    state = apply(
      state,
      offer(
        state,
        "corp",
        "install_card",
        (action) =>
          action.source === encoder &&
          action.payload?.serverId === "new_remote",
      ),
    );
    state = apply(
      state,
      offer(state, "corp", "rez_card", (action) => action.source === encoder),
    );
  }
  if (options.startupReserve) {
    // Controlled setup budget; all installation, advancement, scoring and
    // hosted-credit initialization still go through their real Engine actions.
    state.corp.clicks = 10;
    const agenda = moveCorpCardToHq(state, 656);
    state = apply(
      state,
      offer(
        state,
        "corp",
        "install_card",
        (action) =>
          action.source === agenda && action.payload?.serverId === "new_remote",
      ),
    );
    for (let count = 0; count < 4; count++)
      state = apply(
        state,
        offer(
          state,
          "corp",
          "advance_card",
          (action) => action.source === agenda,
        ),
      );
    state = apply(
      state,
      offer(
        state,
        "corp",
        "score_agenda",
        (action) => action.source === agenda,
      ),
    );
    if (state.cardInstances[agenda]!.counters?.bit !== 5)
      throw Error(
        "Native Startup Reserve score did not load five hosted credits",
      );
    reserveSources.push(agenda);
  }
  if (options.investmentFirm) {
    const firm = moveCorpCardToHq(state, 541);
    state = apply(
      state,
      offer(
        state,
        "corp",
        "install_card",
        (action) =>
          action.source === firm && action.payload?.serverId === "new_remote",
      ),
    );
    state = apply(
      state,
      offer(state, "corp", "rez_card", (action) => action.source === firm),
    );
  }
  let tracePool: string | undefined;
  if (options.tracePool) {
    tracePool = moveCorpCardToHq(state, 542);
    state = apply(
      state,
      offer(
        state,
        "corp",
        "install_card",
        (action) =>
          action.payload?.cardId === tracePool &&
          action.payload?.serverId === "new_remote",
      ),
    );
    state = apply(
      state,
      offer(state, "corp", "rez_card", (action) => action.source === tracePool),
    );
  }
  let innerSource: string | undefined;
  if (options.innerIce) {
    innerSource = putCorpIceOnServer(state, "rd", options.innerIce);
    state.cardInstances[innerSource]!.rezzed = options.innerRezzed !== false;
    state.cardInstances[innerSource]!.faceup = options.innerRezzed !== false;
  }
  const source = putCorpIceCopyOnServer(state, "rd", id);
  for (let count = 0; count < (options.scoredMaintenanceRewards ?? 0); count++)
    scoreCorpAgendaForTest(state, 638);
  state = toRunnerTurnFromCorpMain(state);
  state.runner.credits = 30;
  const installed: Record<string, string> = {};
  for (const cardId of [
    ...(options.transmitter ? [644] : []),
    ...(options.crash ? [48] : []),
    ...(options.breaker ? [options.breaker] : []),
    ...(options.support ? [options.support] : []),
  ]) {
    const card = moveRunnerCardToGrip(state, cardId);
    state = apply(
      state,
      offer(
        state,
        "runner",
        "install_card",
        (action) => action.source === card,
      ),
    );
    installed[String(cardId)] = card;
  }
  state.runner.credits = credits;
  state = apply(
    state,
    offer(
      state,
      "runner",
      "start_run",
      (action) => action.payload?.serverId === "rd",
    ),
  );
  state = apply(
    state,
    offer(state, "corp", "rez_ice", (action) => action.source === source),
  );
  state = enterEncounterFromMovementWindow(state);
  return { state, source, installed, tracePool, innerSource, reserveSources };
}
export function openModes(state: GameState): GameState {
  return apply(
    state,
    offer(
      state,
      "runner",
      "continue_run",
      (action) => action.payload?.encounterContinue === true,
    ),
  );
}

/** Controlled remote threat: two real scored agendas, normal installs/advance,
 * before the native Runner chooses its own plan and Run. No full-game claim. */
export function prepareNativeRunnerRun(
  id: 658 | 659,
  credits: number,
  options: { crash?: boolean; transmitter?: boolean } = {},
) {
  let state = createGameAfterSetup({
    seed: `modal-native-run-${id}-${credits}`,
    corpDeck: {
      ...DEMO_DECKS.demo_corp_001,
      cards: [
        ...DEMO_DECKS.demo_corp_001.cards,
        { id, quantity: 1 },
        { id: 599, quantity: 1 },
        { id: 617, quantity: 1 },
      ],
    },
    runnerDeck: {
      ...DEMO_DECKS.demo_runner_001,
      cards: [
        ...DEMO_DECKS.demo_runner_001.cards.filter(
          (card) => ![644, 48].includes(card.id),
        ),
        { id: 644, quantity: 1 },
        { id: 48, quantity: 1 },
      ],
    },
    traceRulesProfile: "modern_open",
  });
  state = apply(state, offer(state, "corp", "mandatory_draw"));
  state.corp.credits = 30;
  state.corp.clicks = 10;
  const source = moveCorpCardToHq(state, id);
  state = apply(
    state,
    offer(
      state,
      "corp",
      "install_card",
      (action) =>
        action.source === source && action.payload?.serverId === "new_remote",
    ),
  );
  const zone = state.cardInstances[source]!.zone;
  if (zone.zone !== "serverIce")
    throw Error("native installed ICE source missing");
  const serverId = zone.serverId;
  const agenda = moveCorpCardToHq(state, 588);
  state = apply(
    state,
    offer(
      state,
      "corp",
      "install_card",
      (action) =>
        action.source === agenda && action.payload?.serverId === serverId,
    ),
  );
  state = apply(
    state,
    offer(state, "corp", "advance_card", (action) => action.source === agenda),
  );
  scoreCorpAgendaForTest(state, 599);
  scoreCorpAgendaForTest(state, 617);
  state = toRunnerTurnFromCorpMain(state);
  state.runner.credits = 30;
  for (const cardId of [
    ...(options.transmitter ? [644] : []),
    ...(options.crash ? [48] : []),
  ]) {
    const card = moveRunnerCardToGrip(state, cardId);
    state = apply(
      state,
      offer(
        state,
        "runner",
        "install_card",
        (action) => action.source === card,
      ),
    );
  }
  state.runner.credits = credits;
  state.runner.clicks = 4;
  return { state, source, serverId };
}
