import {
  createGameAfterSetup,
  getLegalActions,
} from "../../../packages/engine/src/index";
import { DEMO_DECKS, type GameState } from "../../../packages/shared/src/index";
import {
  putCorpRootInRemote,
  keepOnlyCorpHqCards,
} from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import { removeFromAllZones } from "../../../packages/engine/src/game/state/zone-mutation";
import { apply, offered } from "../final-support/fixture";
export { apply, offered, nativeInput } from "../final-support/fixture";

export function openNextCorpTurn(state: GameState) {
  for (const side of ["corp", "runner"] as const) {
    state = apply(
      state,
      offered(state, side, (a) => a.type === "end_turn"),
    );
    while (state.pendingChoice?.source === "discard_phase") {
      const current = state.pendingChoice;
      state = apply(
        state,
        offered(state, side, (a) => a.type === "resolve_choice"),
        {
          choiceId: current.choiceId,
          selectedOptionIds: current.options
            .slice(0, current.minSelections)
            .map((o) => o.id),
        },
      );
    }
  }
  return state;
}
export function nextCorpTurn(state: GameState) {
  state = openNextCorpTurn(state);
  while (state.pendingChoice?.source === "corp_start.overload_advance")
    state = place(state, "decline");
  return apply(
    state,
    offered(state, "corp", (a) => a.type === "mandatory_draw"),
  );
}
export function fixture() {
  let state = createGameAfterSetup({
    seed: "prototype-works-native",
    corpDeck: {
      ...DEMO_DECKS.demo_corp_001,
      cards: [
        ...DEMO_DECKS.demo_corp_001.cards,
        { id: 721, quantity: 3 },
        { id: 432, quantity: 3 },
        { id: 546, quantity: 1 },
        { id: 540, quantity: 1 },
        { id: 541, quantity: 1 },
        { id: 638, quantity: 1 },
      ],
    },
    runnerDeck: DEMO_DECKS.demo_runner_001,
  });
  state = apply(
    state,
    offered(state, "corp", (a) => a.type === "mandatory_draw"),
  );
  keepOnlyCorpHqCards(state, []);
  const source = putCorpRootInRemote(state, 721);
  const agenda = putCorpRootInRemote(state, 432);
  const bank = putCorpRootInRemote(state, 546);
  for (const [id, serverId] of [
    [agenda, "r2"],
    [bank, "r3"],
  ] as const) {
    state.corp.servers.find((s) => s.id === "r1")!.root = state.corp.servers
      .find((s) => s.id === "r1")!
      .root.filter((x) => x !== id);
    state.corp.servers.push({
      id: serverId,
      kind: "remote",
      label: "Remote " + serverId.slice(1),
      root: [id],
      ice: [],
    });
    state.cardInstances[id]!.zone = {
      side: "corp",
      zone: "serverRoot",
      serverId,
    };
  }
  Object.assign(state.cardInstances[source]!, { rezzed: true, faceup: true });
  state = nextCorpTurn(state);
  keepOnlyCorpHqCards(state, []);
  state.corp.credits = 20;
  state.corp.clicks = 8;
  return { state, source, agenda, bank };
}
export function installNew(state: GameState, definitionId: number) {
  const instance = Object.values(state.cardInstances).find(
    (c) =>
      c.definitionId === definitionId &&
      c.zone.side === "corp" &&
      ["hq", "rd"].includes(c.zone.zone),
  )!;
  removeFromAllZones(state, instance.instanceId);
  instance.zone = { side: "corp", zone: "hq" };
  state.corp.hq.push(instance.instanceId);
  state = apply(
    state,
    offered(
      state,
      "corp",
      (a) =>
        a.type === "install_card" &&
        a.source === instance.instanceId &&
        a.payload?.serverId === "new_remote",
    ),
  );
  return { state, id: instance.instanceId };
}
export function advance(state: GameState, target: string) {
  return offered(
    state,
    "corp",
    (a) => a.type === "advance_card" && a.source === target,
  );
}
export function overload(state: GameState, source: string) {
  return offered(
    state,
    "corp",
    (a) => a.type === "activated_card_ability" && a.source === source,
  );
}
export function place(state: GameState, target: string) {
  const option = state.pendingChoice!.options.find(
    (o) => o.value === target || o.value === target + ":2",
  );
  if (!option) throw Error("missing target " + target);
  return apply(state, getLegalActions(state, "corp")[0]!, {
    choiceId: state.pendingChoice!.choiceId,
    selectedOptionIds: [option.id],
  });
}
