import {
  createGameAfterSetup,
  getLegalActions,
} from "../../../packages/engine/src/index";
import { DEMO_DECKS, type GameState } from "../../../packages/shared/src/index";
import {
  moveCorpCardToHq,
  putCorpRootInRemote,
  keepOnlyCorpHqCards,
} from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import { apply, offered } from "../final-support/fixture";
export { apply, offered, nativeInput } from "../final-support/fixture";
export { assertReplay } from "../repair-reactive-group/fixture";

export function fixture(upgrades = [672, 624], replacement = false) {
  let state = createGameAfterSetup({
    seed: "assembly-yard-seven-native",
    corpDeck: {
      ...DEMO_DECKS.demo_corp_001,
      cards: [
        ...DEMO_DECKS.demo_corp_001.cards,
        ...[707, 672, 624, 652, 29].map((id) => ({ id, quantity: 3 })),
      ],
    },
    runnerDeck: DEMO_DECKS.demo_runner_001,
  });
  state = apply(
    state,
    offered(state, "corp", (a) => a.type === "mandatory_draw"),
  );
  const source = putCorpRootInRemote(state, 707);
  Object.assign(state.cardInstances[source]!, { rezzed: true, faceup: true });
  const targets: string[] = [];
  for (const definitionId of upgrades) {
    const id = Object.values(state.cardInstances).find(
      (c) =>
        c.definitionId === definitionId &&
        !targets.includes(c.instanceId) &&
        c.zone.side === "corp" &&
        (c.zone.zone === "hq" || c.zone.zone === "rd"),
    )!.instanceId;
    state.corp.rd = state.corp.rd.filter((c) => c !== id);
    state.corp.hq = state.corp.hq.filter((c) => c !== id);
    state.corp.hq.push(id);
    state.cardInstances[id]!.zone = { side: "corp", zone: "hq" };
    targets.push(id);
  }
  keepOnlyCorpHqCards(state, targets);
  if (replacement) {
    const group = putCorpRootInRemote(state, 29);
    Object.assign(state.cardInstances[group]!, { rezzed: true, faceup: true });
  }
  state.corp.credits = 20;
  state.corp.clicks = 3;
  return { state, source, targets };
}
export function activation(state: GameState, source: string) {
  return offered(
    state,
    "corp",
    (a) => a.type === "activated_card_ability" && a.source === source,
  );
}
export function hasActivation(state: GameState, source: string) {
  return getLegalActions(state, "corp").some(
    (a) => a.type === "activated_card_ability" && a.source === source,
  );
}
export function chooseInstall(
  state: GameState,
  cardId?: string,
  serverId = "hq",
) {
  const c = state.pendingChoice!;
  const option = cardId
    ? c.options.find(
        (o) => o.value === cardId && o.metadata?.targetServerId === serverId,
      )
    : undefined;
  if (cardId && !option) throw Error("Fixture install option missing");
  return apply(
    state,
    offered(state, "corp", (a) => a.type === "resolve_choice"),
    {
      choiceId: c.choiceId,
      selectedOptionIds: option ? [option.id] : [],
    },
  );
}
