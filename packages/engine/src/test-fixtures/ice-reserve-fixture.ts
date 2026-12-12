import { DEMO_DECKS, type GameState } from "@netgrid/shared";
import { getLegalActions } from "../index";
import {
  apply,
  applyChoice,
  createMechanicFixtureGameAfterSetup,
  moveCorpCardToHq,
  toRunnerTurnFromCorpMain,
} from "./mechanic-smoke-fixtures";
import { removeFromAllZones } from "../game/state/zone-mutation";

export function iceReserveFixture(targetDefinition = 491) {
  const counts = new Map<number, number>();
  for (const c of [
    ...DEMO_DECKS.demo_corp_001.cards,
    { id: 1229, quantity: 2 },
    { id: targetDefinition, quantity: 2 },
    { id: 491, quantity: 6 },
    { id: 564, quantity: 1 },
    { id: 571, quantity: 1 },
  ])
    counts.set(c.id, (counts.get(c.id) ?? 0) + c.quantity);
  let state = createMechanicFixtureGameAfterSetup({
    seed: "ice-reserve",
    corpDeck: {
      ...DEMO_DECKS.demo_corp_001,
      cards: [...counts].map(([id, quantity]) => ({ id, quantity })),
    },
  });
  state = apply(state, "corp", (a) => a.type === "mandatory_draw");
  state.corp.credits = 40;
  state.corp.clicks = 12;
  const source = moveCorpCardToHq(state, 1229);
  const target = moveCorpCardToHq(state, targetDefinition);
  removeFromAllZones(state, target);
  state.corp.archives.unshift(target);
  Object.assign(state.cardInstances[target]!, {
    faceup: false,
    rezzed: false,
    zone: { side: "corp", zone: "archives" },
  });
  return { state, source, target };
}
export function prepareIceReserve(
  state: GameState,
  source: string,
  target: string,
  serverId = "hq",
) {
  let next = apply(
    state,
    "corp",
    (a) =>
      a.type === "install_card" &&
      a.source === source &&
      a.payload?.serverId === serverId,
  );
  next = apply(
    next,
    "corp",
    (a) => a.type === "rez_card" && a.source === source,
  );
  return apply(
    next,
    "corp",
    (a) =>
      a.payload?.corpIceReserveAction === "prepare" &&
      a.source === source &&
      a.payload.targetCardId === target,
  );
}
export function approachIceReserve(state: GameState, serverId = "hq") {
  let next = toRunnerTurnFromCorpMain(state);
  next = apply(
    next,
    "runner",
    (a) => a.type === "start_run" && a.payload?.serverId === serverId,
  );
  for (
    let n = 0;
    n < 60 && next.run && next.run.phase !== "access" && !next.pendingChoice;
    n++
  ) {
    const action = getLegalActions(next, next.activeSide).find((a) =>
      ["continue_run", "decline_rez"].includes(a.type),
    );
    if (!action)
      throw Error("ice_reserve_fixture_run_missing:" + next.timingPoint);
    next = apply(next, next.activeSide, (a) => a.actionId === action.actionId);
  }
  return next;
}
export function deployIceReserve(state: GameState, target: string) {
  const option = state.pendingChoice?.options.find((o) => o.value === target);
  if (!option) throw Error("ice_reserve_fixture_option_missing");
  return applyChoice(state, "corp", option.id);
}
