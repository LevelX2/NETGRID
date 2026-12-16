import { DEMO_DECKS, type GameState } from "../../../packages/shared/src/index";
import {
  apply,
  applyChoice,
  createMechanicFixtureGameAfterSetup,
  installRunnerResourceForTest,
  moveCorpCardToHq,
  removeEverywhere,
} from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";

export const selectiveRecall = 1294;
export const bufferCore = 668;
export const umbrellaPolicy = 398;

export function makeStackRecallFixture({
  publicity = 0,
  tagged = true,
  protection = false,
  targetDefinition = bufferCore,
} = {}) {
  let state = createMechanicFixtureGameAfterSetup({
    seed: "rip-selective-recall-native",
    corpDeck: {
      ...DEMO_DECKS.demo_corp_001,
      cards: [
        ...DEMO_DECKS.demo_corp_001.cards,
        { id: selectiveRecall, quantity: 1 },
      ],
    },
    runnerDeck: {
      ...DEMO_DECKS.demo_runner_001,
      cards: [
        ...DEMO_DECKS.demo_runner_001.cards.filter(
          ({ id }) => id !== targetDefinition && id !== umbrellaPolicy,
        ),
        { id: targetDefinition, quantity: 5 },
        { id: umbrellaPolicy, quantity: 1 },
      ],
    },
  });
  state = apply(state, "corp", (a) => a.type === "mandatory_draw");
  const source = moveCorpCardToHq(state, selectiveRecall);
  state.corp.credits = 16;
  state.corp.badPublicity = publicity;
  state.runner.tags = tagged ? 1 : 0;
  const copies = Object.values(state.cardInstances)
    .filter(({ definitionId }) => definitionId === targetDefinition)
    .map(({ instanceId }) => instanceId);
  const stackCopies = copies.slice(0, 2);
  const installed = copies.slice(2, 4);
  const grip = copies[4]!;
  for (const id of copies) {
    removeEverywhere(state, id);
    const card = state.cardInstances[id]!;
    if (stackCopies.includes(id)) {
      state.runner.stack.push(id);
      state.cardInstances[id] = {
        ...card,
        faceup: false,
        rezzed: false,
        zone: { side: "runner", zone: "stack" },
      };
    } else if (installed.includes(id)) {
      state.runner.rig.hardware.push(id);
      state.cardInstances[id] = {
        ...card,
        faceup: true,
        rezzed: true,
        zone: { side: "runner", zone: "rig" },
      };
    } else {
      state.runner.grip.push(id);
      state.cardInstances[id] = {
        ...card,
        faceup: true,
        rezzed: false,
        zone: { side: "runner", zone: "grip" },
      };
    }
  }
  const shield = protection
    ? installRunnerResourceForTest(state, umbrellaPolicy)
    : undefined;
  return { state, source, stackCopies, installed, grip, shield };
}

export function playSelectiveRecall(state: GameState, source: string) {
  return apply(
    state,
    "corp",
    (action) => action.type === "play_operation" && action.source === source,
  );
}

export function chooseRecallTarget(state: GameState, definitionId: number) {
  return applyChoice(state, "corp", `recall:${definitionId}`);
}
