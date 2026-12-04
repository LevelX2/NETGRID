import {
  onrV1Game,
  toRunnerTurn,
} from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import type { GameState } from "../../../packages/shared/src/index";
import { CARD_DEFINITIONS } from "../../../packages/engine/src/card-definitions";
export { apply, offer, assertReplay } from "../repair-reactive-group/fixture";
import { apply, offer } from "../repair-reactive-group/fixture";

export function add(
  state: GameState,
  title: string | number,
  id: string,
  zone: "grip" | "stack" = "grip",
) {
  const definition = CARD_DEFINITIONS.find((d) =>
    typeof title === "number" ? d.id === title : d.title === title,
  );
  if (!definition) throw Error("Missing definition " + title);
  state.runner[zone].unshift(id);
  state.cardInstances[id] = {
    instanceId: id,
    definitionId: definition.id,
    owner: "runner",
    controller: "runner",
    zone: { side: "runner", zone },
    faceup: false,
    rezzed: false,
    advancementCounters: 0,
    strengthModifier: 0,
  };
  return id;
}
export function fixture() {
  const state = toRunnerTurn(onrV1Game("look-what-turned-up"));
  for (const id of state.runner.grip.splice(0)) {
    state.runner.stack.push(id);
    state.cardInstances[id]!.zone = { side: "runner", zone: "stack" };
  }
  state.runner.clicks = 1;
  state.runner.credits = 20;
  add(state, "Look What Turned Up", "prep");
  add(state, "Data Delivery", "draw_filler", "stack");
  return state;
}
export function taxedFixture(crash = false, rezzed = true) {
  let state = fixture();
  state.corp.credits = 20;
  // This fixture deliberately provides one legal installed draw-tax source.
  state.corp.servers.push({
    id: "r1",
    kind: "remote",
    label: "Remote 1",
    ice: [],
    root: ["city"],
  });
  state.cardInstances.city = {
    instanceId: "city",
    definitionId: 525,
    owner: "corp",
    controller: "corp",
    zone: { side: "corp", zone: "serverRoot", serverId: "r1" },
    faceup: rezzed,
    rezzed,
    advancementCounters: 0,
    strengthModifier: 0,
  };
  if (crash) {
    state.runner.clicks = 2;
    add(state, 369, "crash");
    state = apply(
      state,
      offer(
        state,
        "runner",
        (a) => a.type === "install_card" && a.source === "crash",
      ),
    );
  }
  add(state, "Corrosion", "drawn_program", "stack");
  return state;
}
export function play(state: GameState) {
  return apply(
    state,
    offer(
      state,
      "runner",
      (a) => a.type === "play_event" && a.source === "prep",
    ),
  );
}
export function choose(state: GameState, ids: string[]) {
  return apply(
    state,
    offer(state, state.pendingChoice!.side, (a) => a.type === "resolve_choice"),
    { choiceId: state.pendingChoice!.choiceId, selectedOptionIds: ids },
  );
}
export function installOption(
  state: GameState,
  cardId: string,
  mode = "install",
) {
  const option = state.pendingChoice?.options.find(
    (o) => o.value === cardId && o.metadata?.optionKind === mode,
  );
  if (!option) throw Error("Missing install option " + cardId);
  return option.id;
}
