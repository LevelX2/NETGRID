import type { GameState } from "../../../packages/shared/src/index";
import {
  applyAction,
  createGameAfterSetup,
  getLegalActions,
} from "../../../packages/engine/src/index";
import { CARD_DEFINITIONS } from "../../../packages/engine/src/card-definitions";
import {
  ONR_V1_1_2K_CORP_DECK,
  ONR_V1_1_2K_RUNNER_DECK,
  apply,
  putCorpIceOnServer,
  putCorpRootInRemote,
  toRunnerTurnFromCorpMain,
} from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";

export function reserveFixture(
  options: {
    agendas?: number;
    station?: boolean;
    iceTitle?: string;
    cash?: number;
    main?: boolean;
    extraCorpIds?: number[];
    extraRunnerIds?: number[];
  } = {},
) {
  const iceDefinition = CARD_DEFINITIONS.find(
    (d) => d.title === (options.iceTitle ?? "Wall of Static"),
  )!;
  let state = createGameAfterSetup({
    seed: "mw-rez-reserves",
    runnerDeck: {
      ...ONR_V1_1_2K_RUNNER_DECK,
      cards: [
        ...ONR_V1_1_2K_RUNNER_DECK.cards.filter(
          (c) => !options.extraRunnerIds?.includes(c.id),
        ),
        ...(options.extraRunnerIds ?? []).map((id) => ({ id, quantity: 1 })),
      ],
    },
    corpDeck: {
      ...ONR_V1_1_2K_CORP_DECK,
      cards: [
        ...ONR_V1_1_2K_CORP_DECK.cards.filter(
          (c) =>
            ![
              656,
              657,
              iceDefinition.id,
              ...(options.extraCorpIds ?? []),
            ].includes(c.id),
        ),
        { id: 656, quantity: 3 },
        { id: 657, quantity: 1 },
        { id: iceDefinition.id, quantity: 1 },
        ...(options.extraCorpIds ?? []).map((id) => ({ id, quantity: 1 })),
      ],
    },
  });
  state = apply(state, "corp", (a) => a.type === "mandatory_draw");
  state.corp.credits = 30;
  const agendas: string[] = [];
  for (let i = 0; i < (options.agendas ?? 1); i++) {
    const agenda = putCorpRootInRemote(state, 656);
    state.cardInstances[agenda]!.advancementCounters = 4;
    state = apply(
      state,
      "corp",
      (a) => a.type === "score_agenda" && a.source === agenda,
    );
    agendas.push(agenda);
  }
  let station: string | undefined;
  if (options.station) {
    station = putCorpRootInRemote(state, 657);
    state = apply(
      state,
      "corp",
      (a) => a.type === "rez_card" && a.source === station,
    );
  }
  const ice = putCorpIceOnServer(state, "hq", iceDefinition.id);
  if (!options.main) state = toRunnerTurnFromCorpMain(state);
  state.corp.credits = options.cash ?? 0;
  if (!options.main)
    state = apply(
      state,
      "runner",
      (a) => a.type === "start_run" && a.payload?.serverId === "hq",
    );
  return { state, agendas, station, ice, iceDefinition };
}

export function reservePayment(state: GameState, entries: [string, number][]) {
  const action = getLegalActions(state, "corp").find(
    (a) => a.type === "resolve_choice",
  )!;
  return applyAction(state, {
    matchId: state.matchId,
    side: "corp",
    actionId: action.actionId,
    clientKnownStateVersion: state.stateVersion,
    selectedChoices: {
      choiceId: state.pendingChoice!.choiceId,
      selectedOptionIds: entries.map(([id]) => `ice_rez_credit:${id}`),
      selectedOptionAmounts: entries.map(([, amount]) => amount),
    },
  });
}
