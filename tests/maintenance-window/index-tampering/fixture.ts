import { getLegalActions } from "../../../packages/engine/src/index";
import { CARD_DEFINITIONS } from "../../../packages/engine/src/card-definitions";
import {
  onrV1Game,
  toRunnerTurn,
} from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import { passRootRezWindowBeforeAccessIfOpen } from "../../../packages/engine/src/test-fixtures/index-test-helpers";
import type { GameState } from "../../../packages/shared/src/index";
export { apply, offer, assertReplay } from "../repair-reactive-group/fixture";
import { apply, offer } from "../repair-reactive-group/fixture";

export function definitionId(title: string) {
  const d = CARD_DEFINITIONS.find((d) => d.title === title);
  if (!d) throw Error("Missing canonical fixture definition: " + title);
  return d.id;
}
export function addRunnerCard(
  state: GameState,
  definitionId: number,
  id: string,
) {
  state.runner.grip.push(id);
  state.cardInstances[id] = {
    instanceId: id,
    definitionId,
    owner: "runner",
    controller: "runner",
    zone: { side: "runner", zone: "grip" },
    faceup: false,
    rezzed: false,
    advancementCounters: 0,
    strengthModifier: 0,
  };
}
export function fixture(interfaces = 0) {
  let state = toRunnerTurn(onrV1Game("index-tampering-native"));
  state.runner.credits = 30;
  state.runner.clicks = 8; // Bounded setup budget, before the replay snapshot.
  for (let n = 0; n < interfaces; n++) {
    const id = "rd_interface_" + n;
    addRunnerCard(state, definitionId("R&D Interface"), id);
    state = apply(
      state,
      offer(
        state,
        "runner",
        (a) => a.type === "install_card" && a.source === id,
      ),
    );
  }
  const id = "index_tampering";
  addRunnerCard(state, 685, id);
  const type = (id: string) =>
    CARD_DEFINITIONS.find(
      (d) => d.id === state.cardInstances[id]!.definitionId,
    )!.type;
  const ops = state.corp.rd
    .filter((id) => type(id) === "operation")
    .slice(0, 2);
  const agendas = state.corp.rd
    .filter((id) => type(id) === "agenda")
    .slice(0, 2);
  if (ops.length !== 2 || agendas.length !== 2)
    throw Error("Fixture requires two operations and two agendas");
  const prefix = [...ops, ...agendas];
  state.corp.rd = [
    ...prefix,
    ...state.corp.rd.filter((id) => !prefix.includes(id)),
  ];
  return { state, id };
}
export function play(state: GameState, id = "index_tampering") {
  return apply(
    state,
    offer(state, "runner", (a) => a.type === "play_event" && a.source === id),
  );
}
export function toAccess(state: GameState) {
  for (let n = 0; n < 12; n++) {
    state = passRootRezWindowBeforeAccessIfOpen(state);
    if (!state.run || state.pendingChoice || state.run.phase === "access")
      return state;
    state = apply(
      state,
      offer(state, "runner", (a) => a.type === "continue_run"),
    );
  }
  throw Error("Run did not reach the preaccess boundary");
}
export function finish(state: GameState) {
  for (let n = 0; n < 30 && state.run; n++) {
    state = passRootRezWindowBeforeAccessIfOpen(state);
    const actions = getLegalActions(state, state.activeSide);
    const action = [
      "steal_agenda",
      "decline_trash",
      "access_card",
      "continue_run",
      "decline_rez",
    ]
      .map((type) => actions.find((a) => a.type === type))
      .find(Boolean);
    if (!action) throw Error("Run has no normal access continuation");
    state = apply(state, action);
  }
  if (state.run) throw Error("Run did not finish");
  return state;
}
export function chooseCards(state: GameState, ids: string[]) {
  const c = state.pendingChoice;
  if (!c) throw Error("Missing private reorder choice");
  return apply(
    state,
    offer(state, c.side, (a) => a.type === "resolve_choice"),
    { choiceId: c.choiceId, selectedOptionIds: ids },
  );
}
export function trimRd(state: GameState, count: number) {
  for (const id of state.corp.rd.splice(count)) {
    state.corp.archives.push(id);
    state.cardInstances[id]!.zone = { side: "corp", zone: "archives" };
    state.cardInstances[id]!.faceup = false;
  }
}
