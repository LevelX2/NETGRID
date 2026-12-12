import { createGameAfterSetup } from "../../../packages/engine/src/index";
import { DEMO_DECKS, type GameState } from "../../../packages/shared/src/index";
import {
  moveCorpCardToHq,
  putCorpRootInRemote,
  keepOnlyCorpHqCards,
} from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import { apply, offered } from "../final-support/fixture";
export { apply, offered, nativeInput } from "../final-support/fixture";
export { assertReplay } from "../repair-reactive-group/fixture";

export function fixture(
  predecessorDefinition = 624,
  replacementDefinitions = [672],
) {
  const ids = [
    ...new Set([
      1230,
      predecessorDefinition,
      ...replacementDefinitions,
      578,
      130,
      652,
      700,
      626,
      725,
      637,
      671,
      63,
      635,
    ]),
  ];
  let state = createGameAfterSetup({
    seed: "upgrade-exchange-native",
    corpDeck: {
      ...DEMO_DECKS.demo_corp_001,
      cards: [
        ...DEMO_DECKS.demo_corp_001.cards,
        ...ids.map((id) => ({ id, quantity: 3 })),
      ],
    },
    runnerDeck: DEMO_DECKS.demo_runner_001,
  });
  state = apply(
    state,
    offered(state, "corp", (a) => a.type === "mandatory_draw"),
  );
  const predecessor = putCorpRootInRemote(state, predecessorDefinition);
  Object.assign(state.cardInstances[predecessor]!, {
    rezzed: true,
    faceup: true,
  });
  const server = state.corp.servers.find((s) =>
    s.root.includes(predecessor),
  )!.id;
  const source = moveCorpCardToHq(state, 1230);
  keepOnlyCorpHqCards(state, [source]);
  const targets = replacementDefinitions.map((definitionId) => {
    const id = Object.values(state.cardInstances).find(
      (c) =>
        c.definitionId === definitionId &&
        c.zone.side === "corp" &&
        c.zone.zone === "rd",
    )!.instanceId;
    return id;
  });
  state.corp.credits = 20;
  return { state, source, predecessor, server, targets };
}
export function operation(
  state: GameState,
  source: string,
  predecessor: string,
) {
  return offered(
    state,
    "corp",
    (a) =>
      a.type === "play_operation" &&
      a.source === source &&
      a.payload?.targetCardId === predecessor,
  );
}
export function choose(state: GameState, target?: string) {
  const c = state.pendingChoice!;
  return apply(
    state,
    offered(state, "corp", (a) => a.type === "resolve_choice"),
    {
      choiceId: c.choiceId,
      selectedOptionIds: target
        ? [c.options.find((o) => o.value === target)!.id]
        : [],
    },
  );
}
