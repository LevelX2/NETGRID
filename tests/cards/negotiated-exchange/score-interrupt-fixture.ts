import { DEMO_DECKS, type GameState } from "../../../packages/shared/src/index";
import { getLegalActions } from "../../../packages/engine/src/index";
import {
  apply,
  createMechanicFixtureGameAfterSetup,
  moveCorpCardToHq,
  moveRunnerCardCopyToGrip,
  toCorpTurnFromRunnerMain,
  toRunnerTurnFromCorpMain,
} from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";

export const hollowVictory = 1293;
export const boltHole = 190;
export const hostileTakeover = 415;
export const researchTechnology = 1108;
export const projectBabylon = 426;

export function prepareHiddenScore(
  sourceDefinition: number,
  agendaDefinition: number,
  credits = 6,
) {
  const withCard = (
    deck: { cards: { id: number; quantity: number }[] },
    id: number,
  ) => [...deck.cards.filter((card) => card.id !== id), { id, quantity: 1 }];
  let state = createMechanicFixtureGameAfterSetup({
    seed: `hollow-victory-${agendaDefinition}-${sourceDefinition}`,
    runnerDeck: {
      ...DEMO_DECKS.demo_runner_001,
      cards: withCard(DEMO_DECKS.demo_runner_001, sourceDefinition),
    },
    corpDeck: {
      ...DEMO_DECKS.demo_corp_001,
      cards: withCard(DEMO_DECKS.demo_corp_001, agendaDefinition),
    },
  });
  state = apply(state, "corp", (a) => a.type === "mandatory_draw");
  state = toRunnerTurnFromCorpMain(state);
  state.runner.credits = credits;
  const source = moveRunnerCardCopyToGrip(state, sourceDefinition);
  const runnerStart = state;
  state = apply(
    state,
    "runner",
    (a) => a.type === "install_card" && a.source === source,
  );
  return { ...prepareCorpScore(state, agendaDefinition), source, runnerStart };
}

export function prepareCorpScore(state: GameState, agendaDefinition: number) {
  state = toCorpTurnFromRunnerMain(state);
  if (getLegalActions(state, "corp").some((a) => a.type === "mandatory_draw"))
    state = apply(state, "corp", (a) => a.type === "mandatory_draw");
  const agenda = moveCorpCardToHq(state, agendaDefinition);
  state = apply(
    state,
    "corp",
    (a) =>
      a.type === "install_card" &&
      a.source === agenda &&
      a.payload?.serverId === "new_remote",
  );
  state.cardInstances[agenda]!.advancementCounters = 8;
  return { state, agenda };
}

export function scoreWithHidden(state: GameState, agenda: string) {
  return apply(
    state,
    "corp",
    (a) => a.type === "score_agenda" && a.payload?.cardId === agenda,
  );
}
