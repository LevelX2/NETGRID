import {
  createGameAfterSetup,
  getLegalActions,
} from "../../../packages/engine/src/index";
import {
  DEMO_DECKS,
  type GameState,
  type ServerId,
} from "../../../packages/shared/src/index";
import {
  moveCorpCardToHq,
  putCorpIceOnServer,
  toRunnerTurnFromCorpMain,
} from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import { removeFromAllZones } from "../../../packages/engine/src/game/state/zone-mutation";
export {
  apply,
  offer,
  assertReplay,
} from "../../maintenance-window/repair-reactive-group/fixture";
import {
  apply,
  offer,
} from "../../maintenance-window/repair-reactive-group/fixture";

export const corpDeck = {
  ...DEMO_DECKS.demo_corp_001,
  id: "targeted-obsolescence-corp",
  cards: [
    ...DEMO_DECKS.demo_corp_001.cards,
    { id: 1006, quantity: 2 },
    { id: 98, quantity: 2 },
  ],
};
export function main() {
  let state = createGameAfterSetup({ seed: "targeted-obsolescence", corpDeck });
  state = apply(
    state,
    offer(state, "corp", (a) => a.type === "mandatory_draw"),
  );
  state.corp.credits = 20;
  state.runner.credits = 20;
  const source = moveCorpCardToHq(state, 1006);
  return { state, source };
}
export function fixture(
  zone: "hq" | "rd" | "archives" | "installed" = "installed",
  serverId: Exclude<ServerId, "new_remote"> = "r1",
  rezzed = false,
) {
  const f = main();
  let state = f.state;
  if (zone === "installed") {
    state = apply(
      state,
      offer(
        state,
        "corp",
        (a) =>
          a.type === "install_card" &&
          a.source === f.source &&
          a.payload?.serverId === (serverId === "r1" ? "new_remote" : serverId),
      ),
    );
    if (serverId === "r1") putCorpIceOnServer(state, serverId, 98);
    if (rezzed)
      state = apply(
        state,
        offer(
          state,
          "corp",
          (a) => a.type === "rez_card" && a.source === f.source,
        ),
      );
  } else {
    removeFromAllZones(state, f.source);
    if (zone === "hq") {
      for (const id of [...state.corp.hq]) {
        removeFromAllZones(state, id);
        state.corp.rd.push(id);
        state.cardInstances[id]!.zone = { side: "corp", zone: "rd" };
      }
    }
    state.corp[zone].unshift(f.source);
    Object.assign(state.cardInstances[f.source]!, {
      zone: { side: "corp", zone },
      rezzed: false,
      faceup: false,
    });
    serverId = zone;
  }
  state = toRunnerTurnFromCorpMain(state);
  return { state, source: f.source, serverId };
}
export function accessSource(f: ReturnType<typeof fixture>) {
  let state = apply(
    f.state,
    offer(
      f.state,
      "runner",
      (a) => a.type === "start_run" && a.payload?.serverId === f.serverId,
    ),
  );
  for (let i = 0; i < 40; i++) {
    if (state.run?.accessedCardId === f.source) return state;
    if (
      f.serverId === "archives" &&
      !state.run &&
      state.cardInstances[f.source]!.faceup
    )
      return state;
    const actions = getLegalActions(state, state.activeSide);
    const action = actions.find((a) =>
      [
        "access_card",
        "decline_rez",
        "continue_run",
        "decline_trash",
        "steal_agenda",
      ].includes(a.type),
    );
    if (!action)
      throw Error("Access fixture stuck: " + JSON.stringify(actions));
    state = apply(state, action);
  }
  throw Error("Access fixture exceeded bound");
}
export function finishRun(state: GameState, trashSource?: string) {
  for (let i = 0; i < 40 && state.run; i++) {
    const actions = getLegalActions(state, state.activeSide);
    const action =
      (state.run?.accessedCardId === trashSource
        ? actions.find((a) => a.type === "trash_accessed_card")
        : undefined) ??
      actions.find((a) =>
        [
          "access_card",
          "decline_rez",
          "continue_run",
          "decline_trash",
          "steal_agenda",
        ].includes(a.type),
      );
    if (!action)
      throw Error("Finish fixture stuck: " + JSON.stringify(actions));
    state = apply(state, action);
  }
  if (state.run) throw Error("Run did not finish");
  return state;
}
