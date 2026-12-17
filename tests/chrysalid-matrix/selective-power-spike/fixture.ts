import {
  createGameAfterSetup,
  getLegalActions,
} from "../../../packages/engine/src/index";
import {
  installRunnerProgramForTest,
  moveCorpCardToHq,
  moveRunnerCardCopyToGrip,
  putCorpIceOnServer,
} from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import { DEMO_DECKS, type GameState } from "../../../packages/shared/src/index";
import {
  apply,
  choose,
  chooseValue,
  offer,
} from "../../maintenance-window/repair-reactive-group/fixture";
import { enter } from "../ai-template/fixture";

export { apply, choose, chooseValue, offer };
export { assertReplay } from "../../maintenance-window/repair-reactive-group/fixture";
export const spikeDefinitionId = 1037;
const breakerDefinitionId = 1042;
const wallDefinitionId = 449;

export function spikeFixture(
  credits = 8,
  iceDefinitionId = wallDefinitionId,
  breakerId = breakerDefinitionId,
  encounterMarkCount = 0,
  withInfinityJest = false,
) {
  let state = createGameAfterSetup({
    seed: "cm-c037-paid-break",
    corpDeck: {
      ...DEMO_DECKS.demo_corp_001,
      id: "spike-corp",
      cards: [
        ...DEMO_DECKS.demo_corp_001.cards,
        { id: spikeDefinitionId, quantity: 2 },
        { id: iceDefinitionId, quantity: 1 },
      ],
    },
    runnerDeck: {
      ...DEMO_DECKS.demo_runner_001,
      id: "spike-runner",
      cards: [
        ...DEMO_DECKS.demo_runner_001.cards,
        { id: breakerId, quantity: 1 },
        ...(withInfinityJest ? [{ id: 1040, quantity: 1 }] : []),
      ],
    },
  });
  state = apply(
    state,
    offer(state, "corp", (a) => a.type === "mandatory_draw"),
  );
  const preActionSource = moveCorpCardToHq(state, spikeDefinitionId);
  const onMain = structuredClone(state);
  const ice = putCorpIceOnServer(state, "hq", iceDefinitionId);
  state.cardInstances[ice]!.faceup = true;
  state.cardInstances[ice]!.rezzed = true;
  if (encounterMarkCount) state.cardInstances[ice]!.counters = { mark: encounterMarkCount };
  state = apply(
    state,
    offer(state, "corp", (a) => a.type === "end_turn"),
  );
  const discard = state.pendingChoice;
  if (discard?.source === "discard_phase") {
    const picked = discard.options
      .filter((o) => o.id !== preActionSource && o.value !== preActionSource)
      .slice(0, discard.minSelections);
    state = apply(
      state,
      offer(state, "corp", (a) => a.type === "resolve_choice"),
      {
        choiceId: discard.choiceId,
        selectedOptionIds: picked.map((o) => o.id),
      },
    );
  }
  const source = moveCorpCardToHq(state, spikeDefinitionId);
  state.runner.credits = credits + (withInfinityJest ? 6 : 0);
  if (withInfinityJest) {
    const jest = moveRunnerCardCopyToGrip(state, 1040);
    state = apply(
      state,
      offer(state, "runner", (a) => a.type === "install_card" && a.source === jest),
    );
  }
  state.traceRulesProfile = "modern_open";
  state.corp.credits = 10;
  const breaker = installRunnerProgramForTest(state, breakerId);
  const encountered = enter(state, ice);
  return { initial: state, encountered, breaker, ice, source, onMain };
}

export function breaks(state: GameState, breaker: string) {
  return getLegalActions(state, "runner").filter(
    (a) => a.type === "break_subroutine" && a.source === breaker,
  );
}

export function finishTrace(
  state: GameState,
  corpBid: number,
  runnerBid: number,
) {
  for (let i = 0; i < 10 && state.trace; i++) {
    const c = state.pendingChoice;
    if (!c) throw new Error("Missing trace choice");
    const amount = c.side === "corp" ? corpBid : runnerBid;
    const bid = c.options.find((o) => o.value === amount);
    if (bid) state = chooseValue(state, amount);
    else {
      const pass = c.options.find(
        (o) => o.id === "pass" || o.id === "continue",
      );
      if (!pass) throw new Error(`Unknown trace step ${JSON.stringify(c)}`);
      state = choose(state, pass.id);
    }
  }
  if (state.trace) throw new Error("Trace fixture exhausted");
  return state;
}
