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
  add(state, 719, "prep");
  add(state, 633, "draw_filler", "stack");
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

/** Native installations on a controlled synthetic starting position. Both
 * direct guests are real 1-MU programs; the 2-MU target needs both spaces. */
export function fullImpFixture(targetDefinitionId = 271) {
  let initial = fixture();
  initial.runner.clicks = 4;
  initial.runner.credits = 40;
  const host = add(initial, 245, "full_imp");
  const guests = [
    add(initial, 224, "guest_clown"),
    add(initial, 243, "guest_hammer"),
  ];
  initial = apply(
    initial,
    offer(
      initial,
      "runner",
      (a) => a.type === "install_card" && a.source === host,
    ),
  );
  for (const guest of guests)
    initial = apply(
      initial,
      offer(
        initial,
        "runner",
        (a) =>
          a.type === "install_card" &&
          a.source === guest &&
          a.payload?.hostOnCardId === host &&
          !a.payload?.runnerProgramTrashBeforeInstall,
      ),
    );
  const target = add(initial, targetDefinitionId, "private_full_host_target");
  const secondDraw = add(initial, 633, "full_host_draw", "stack");
  const offered = play(initial);
  const option = offered.pendingChoice?.options.find(
    (o) =>
      o.value === target &&
      o.runnerInstallAction?.payload?.hostOnCardId === host &&
      o.runnerInstallAction?.payload?.runnerProgramTrashBeforeInstall === true,
  );
  if (!option) throw Error("missing native full-Imp installation");
  const opening = choose(offered, [option.id]);
  return {
    initial,
    offered,
    opening,
    option,
    host,
    guests,
    target,
    drawn: [secondDraw, "draw_filler"],
  };
}
