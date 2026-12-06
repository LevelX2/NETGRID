import {
  applyAction,
  createGameAfterSetup,
  getLegalActions,
  hashState,
  replayEvents,
  validateGameState,
} from "../../packages/engine/src/index";
import {
  installRunnerProgramForTest,
  moveCorpCardToHq,
  moveRunnerCardToGrip,
  putCorpIceOnServer,
  toRunnerTurnFromCorpMain,
} from "../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import { enterEncounterFromMovementWindow } from "../../packages/engine/src/test-fixtures/index-test-helpers";
import {
  DEMO_DECKS,
  type GameState,
  type LegalAction,
  type PlayerAction,
  type Side,
  type TraceRulesProfile,
} from "../../packages/shared/src/index";

export const CORP_IDS = [
  1023, 1102, 1108, 1119, 1126, 1133, 1139, 1153, 1164,
] as const;
export const RUNNER_IDS = [1182, 1183, 1188, 1215] as const;
export const ALL_IDS = [...CORP_IDS, ...RUNNER_IDS];

export function offer(
  state: GameState,
  side: Side,
  type: LegalAction["type"],
  definitionId?: number,
) {
  const actions = getLegalActions(state, side).filter(
    (action) =>
      action.type === type &&
      (definitionId === undefined ||
        state.cardInstances[action.source]?.definitionId === definitionId),
  );
  if (!actions.length)
    throw Error(
      `Missing native ${side}/${type}/${definitionId} at ${state.timingPoint}: ${JSON.stringify(getLegalActions(state, side))}`,
    );
  return actions[0]!;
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
  const valid = validateGameState(result.state);
  if (!valid.ok) throw Error(JSON.stringify(valid));
  return result.state;
}

export function choose(state: GameState, optionId: string) {
  const choice = state.pendingChoice;
  if (!choice || !choice.options.some((option) => option.id === optionId))
    throw Error(`Missing option ${optionId}: ${JSON.stringify(choice)}`);
  return apply(state, offer(state, choice.side, "resolve_choice"), {
    choiceId: choice.choiceId,
    selectedOptionIds: [optionId],
  });
}

export function corpMain(
  traceRulesProfile: TraceRulesProfile = "classic_blind",
) {
  let state = createGameAfterSetup({
    seed: "imported-expansions-native-v1",
    traceRulesProfile,
    corpDeck: {
      ...DEMO_DECKS.demo_corp_001,
      id: "expansion-import-corp",
      cards: [
        ...DEMO_DECKS.demo_corp_001.cards,
        { id: 636, quantity: 1 },
        ...CORP_IDS.map((id) => ({ id, quantity: 3 })),
      ],
    },
    runnerDeck: {
      ...DEMO_DECKS.demo_runner_001,
      id: "expansion-import-runner",
      cards: [
        ...DEMO_DECKS.demo_runner_001.cards,
        { id: 33, quantity: 1 },
        { id: 226, quantity: 2 },
        { id: 286, quantity: 2 },
        ...RUNNER_IDS.map((id) => ({ id, quantity: 3 })),
      ],
    },
  });
  state = apply(state, offer(state, "corp", "mandatory_draw"));
  state.corp.credits = 100;
  state.corp.clicks = 20;
  return state;
}

export function runnerMain(rdIceDefinitionId = 1023) {
  const state = toRunnerTurnFromCorpMain(corpMain());
  state.runner.credits = 50;
  state.runner.clicks = 20;
  const ice = putCorpIceOnServer(state, "rd", rdIceDefinitionId);
  state.cardInstances[ice]!.rezzed = true;
  state.cardInstances[ice]!.faceup = true;
  return state;
}

export function installedRunner(
  definitionId: (typeof RUNNER_IDS)[number],
  rdIceDefinitionId = 1023,
) {
  let state = runnerMain(rdIceDefinitionId);
  const source = moveRunnerCardToGrip(state, definitionId);
  const before = structuredClone(state);
  state = apply(state, offer(state, "runner", "install_card", definitionId));
  return { before, state, source };
}

export function installedCorp(definitionId: (typeof CORP_IDS)[number]) {
  let state = corpMain();
  const source = moveCorpCardToHq(state, definitionId);
  const before = structuredClone(state);
  const action = getLegalActions(state, "corp").find(
    (action) =>
      action.type === "install_card" &&
      action.source === source &&
      action.payload?.serverId === "new_remote",
  );
  if (!action) throw Error("Missing native new-remote installation");
  state = apply(state, action);
  return { before, state, source };
}

export function scoredAgenda(definitionId: 1102 | 1108) {
  const f = installedCorp(definitionId);
  let state = f.state;
  const requirement = definitionId === 1102 ? 5 : 4;
  for (let count = 0; count < requirement; count++)
    state = apply(state, offer(state, "corp", "advance_card", definitionId));
  state = apply(state, offer(state, "corp", "score_agenda", definitionId));
  return { ...f, state };
}

export function encounteredIce(
  definitionId: 1023 | 1119 | 1126 | 1133 | 1139,
  programs: readonly number[] = [],
) {
  let state = corpMain();
  const source = putCorpIceOnServer(state, "rd", definitionId);
  for (const id of programs) installRunnerProgramForTest(state, id);
  state = toRunnerTurnFromCorpMain(state);
  state = apply(
    state,
    getLegalActions(state, "runner").find(
      (action) =>
        action.type === "start_run" && action.payload?.serverId === "rd",
    )!,
  );
  state = apply(state, offer(state, "corp", "rez_ice", definitionId));
  state = enterEncounterFromMovementWindow(state);
  return { state, source };
}

/** Fixed test script: Corp bids the printed limit, Runner bids zero; sole trash targets are selected. */
export function resolveUnopposedIce(
  start: GameState,
  corpBids: "maximum" | "zero" = "maximum",
) {
  let state = apply(start, offer(start, "runner", "continue_run"));
  for (let step = 0; step < 20; step++) {
    const choice = state.pendingChoice;
    if (choice) {
      if (choice.options.some((option) => option.id === "bid_0")) {
        const bid =
          choice.side === "corp" && corpBids === "maximum"
            ? state.trace!.traceLimit
            : 0;
        state = choose(state, `bid_${bid}`);
      } else if (
        choice.source.startsWith("trace_") &&
        choice.options.some((option) => option.id === "pass")
      )
        state = choose(state, "pass");
      else if (choice.options.length === 1)
        state = choose(state, choice.options[0]!.id);
      else
        throw Error(
          `Unexpected unopposed ICE choice: ${JSON.stringify(choice)}`,
        );
      continue;
    }
    const resume = getLegalActions(state, "runner").find(
      (action) =>
        action.type === "continue_run" &&
        action.payload?.encounterContinue === true,
    );
    if (resume) {
      state = apply(state, resume);
      continue;
    }
    return state;
  }
  throw Error("Unopposed ICE script did not terminate");
}

export function replayCheck(before: GameState, after: GameState) {
  const result = replayEvents(
    before,
    after.eventLog.slice(before.eventLog.length),
  );
  if (!result.ok || hashState(result.state) !== hashState(after))
    throw Error("Native expansion replay differs");
}

export { installRunnerProgramForTest, moveCorpCardToHq, moveRunnerCardToGrip };
