import { DEMO_DECKS, type GameState } from "@netgrid/shared";
import {
  apply,
  applyChoices,
  createMechanicFixtureGameAfterSetup,
  moveCorpCardToHq,
} from "./mechanic-smoke-fixtures";
import { removeFromAllZones } from "../game/state/zone-mutation";

export function scoredIceReserveFixture(
  targetDefinition = 491,
  extraDefinitions: readonly number[] = [],
) {
  const counts = new Map<number, number>();
  for (const c of [
    ...DEMO_DECKS.demo_corp_001.cards,
    { id: 1243, quantity: 2 },
    { id: targetDefinition, quantity: 3 },
    { id: 491, quantity: 12 },
    ...extraDefinitions.map((id) => ({ id, quantity: 1 })),
  ])
    counts.set(c.id, (counts.get(c.id) ?? 0) + c.quantity);
  let state = createMechanicFixtureGameAfterSetup({
    seed: "scored-ice-reserve",
    corpDeck: {
      ...DEMO_DECKS.demo_corp_001,
      cards: [...counts].map(([id, quantity]) => ({ id, quantity })),
    },
  });
  state = apply(state, "corp", (a) => a.type === "mandatory_draw");
  state.corp.credits = 60;
  state.corp.clicks = 20;
  const source = moveCorpCardToHq(state, 1243);
  const targets: string[] = [];
  for (let i = 0; i < 3; i++) {
    const id = Object.values(state.cardInstances).find(
      (c) =>
        c.definitionId === targetDefinition && !targets.includes(c.instanceId),
    )!.instanceId;
    removeFromAllZones(state, id);
    state.corp.archives.push(id);
    Object.assign(state.cardInstances[id]!, {
      faceup: i === 1,
      rezzed: false,
      zone: { side: "corp", zone: "archives" },
    });
    targets.push(id);
  }
  return { state, source, targets };
}
export function scoreReserve(state: GameState, source: string) {
  state = apply(
    state,
    "corp",
    (a) =>
      a.type === "install_card" &&
      a.source === source &&
      a.payload?.serverId === "new_remote",
  );
  for (let i = 0; i < 4; i++)
    state = apply(
      state,
      "corp",
      (a) => a.type === "advance_card" && a.source === source,
    );
  return apply(
    state,
    "corp",
    (a) => a.type === "score_agenda" && a.source === source,
  );
}
/** Advance actual turn/end/discard windows; never replace the phase or actor. */
export function nextReserveTurn(state: GameState) {
  state = apply(state, "corp", (a) => a.type === "end_turn");
  for (let n = 0; n < 40 && state.activeSide !== "runner"; n++) {
    if (state.pendingChoice?.source !== "discard_phase")
      throw Error("reserve_fixture_unexpected_corp_end");
    state = applyChoices(
      state,
      "corp",
      state.pendingChoice.options
        .slice(0, state.pendingChoice.minSelections)
        .map((o) => o.id),
    );
  }
  state = apply(state, "runner", (a) => a.type === "end_turn");
  for (let n = 0; n < 40 && state.activeSide === "runner"; n++) {
    if (state.pendingChoice?.source !== "discard_phase")
      throw Error("reserve_fixture_unexpected_runner_end");
    state = applyChoices(
      state,
      "runner",
      state.pendingChoice.options
        .slice(0, state.pendingChoice.minSelections)
        .map((o) => o.id),
    );
  }
  return state;
}
